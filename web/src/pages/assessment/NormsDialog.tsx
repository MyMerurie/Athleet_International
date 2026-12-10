import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListSubheader, MenuItem, Stack,
  TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../../api/client';
import type { Gender, NormBand, NormParameter, NormSheet } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { ConfirmDialog, EmptyState } from '../../components/common';
import { Loading } from '../../App';
import { GENDER_LABEL } from './grades';
import { Table } from '../../components/Table';

const GRADES = ['grade2', 'grade3', 'grade4', 'grade5'] as const;
const AGE = /^\d{1,2}$/;
const VALUE = /^-?\d{1,7}(\.\d{1,3})?$/;

type Row = { gender: '' | Gender; ageFrom: string; ageTo: string } & Record<(typeof GRADES)[number], string>;

const toRow = (b: NormBand): Row => ({
  gender: b.gender ?? '', ageFrom: String(b.ageFrom), ageTo: String(b.ageTo),
  grade2: String(b.grade2), grade3: String(b.grade3), grade4: String(b.grade4), grade5: String(b.grade5),
});
const EMPTY: Row = { gender: '', ageFrom: '', ageTo: '', grade2: '', grade3: '', grade4: '', grade5: '' };
const complete = (r: Row) => AGE.test(r.ageFrom) && AGE.test(r.ageTo) && GRADES.every((g) => VALUE.test(r[g]));
const toBand = (r: Row): NormBand => ({
  gender: r.gender || null, ageFrom: Number(r.ageFrom), ageTo: Number(r.ageTo),
  grade2: Number(r.grade2), grade3: Number(r.grade3), grade4: Number(r.grade4), grade5: Number(r.grade5),
});

/**
 * Benchmark bands for the parameters an assessment measures: for each gender and age range, the result needed for
 * grades 2 to 5. A parameter's norms apply in every assessment that measures it.
 */
export function NormsDialog({ assessmentId, onClose }: { assessmentId: string | null; onClose: () => void }) {
  const { orgId } = useOrg();
  const client = useQueryClient();
  const [selected, setSelected] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Row[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const sheet = useQuery({
    queryKey: ['norms', orgId, assessmentId],
    queryFn: () => api.get<NormSheet>(`/orgs/${orgId}/assessment/reports/${assessmentId}/norms`),
    enabled: !!assessmentId,
  });
  useEffect(() => { setSelected(''); setDrafts({}); setError(null); setSaved(null); }, [assessmentId]);

  const all: NormParameter[] = sheet.data?.tests.flatMap((t) => t.parameters) ?? [];
  const parameter = all.find((p) => p.id === selected) ?? all[0];
  const rows = parameter ? drafts[parameter.id] ?? parameter.bands.map(toRow) : [];
  const canEdit = !!sheet.data?.canEdit;
  const dirty = !!parameter && !!drafts[parameter.id];
  const unsaved = Object.keys(drafts).length > 0;

  const change = (next: Row[]) => {
    if (!parameter) return;
    setDrafts((d) => ({ ...d, [parameter.id]: next }));
    setSaved(null);
    setError(null);
  };
  const forget = (id: string) => setDrafts((d) => { const next = { ...d }; delete next[id]; return next; });

  const save = useMutation({
    mutationFn: (v: { id: string; bands: NormBand[] }) =>
      api.put(`/orgs/${orgId}/assessment/parameters/${v.id}/norms`, { bands: v.bands }),
    onSuccess: async (_r, v) => {
      await Promise.all(['norms', 'assessment-reports', 'assessment-report', 'leaderboard', 'performance', 'student-assessments']
        .map((key) => client.invalidateQueries({ queryKey: [key] })));
      forget(v.id);
      setSaved('Norms saved.');
    },
    onError: (e) => setError(errorMessage(e)),
  });
  const submit = () => {
    if (!parameter) return;
    const bad = rows.findIndex((r) => !complete(r));
    if (bad >= 0) {
      setError(`Row ${bad + 1}: fill in both ages and all four grade values with numbers.`);
      return;
    }
    save.mutate({ id: parameter.id, bands: rows.map(toBand) });
  };
  const close = () => (unsaved ? setLeaving(true) : onClose());

  const number = (r: Row, i: number, key: 'ageFrom' | 'ageTo' | (typeof GRADES)[number], label: string, width: number) => (
    <TextField size="small" value={r[key]} disabled={!canEdit} sx={{ width }}
      inputProps={{ inputMode: 'decimal', maxLength: 12, 'aria-label': `${label}, row ${i + 1}` }}
      onChange={(e) => change(rows.map((x, j) => (j === i ? { ...x, [key]: e.target.value.trim() } : x)))} />
  );

  return (
    <Dialog open={!!assessmentId} onClose={close} maxWidth="md" fullWidth>
      <DialogTitle>Norms</DialogTitle>
      <DialogContent>
        {sheet.isLoading ? <Loading />
          : sheet.isError ? <Alert severity="error">{errorMessage(sheet.error)}</Alert>
          : !parameter ? <EmptyState text="This assessment has no numeric, ranked parameters to grade." />
          : (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField select label="Parameter" value={parameter.id}
                onChange={(e) => { setSelected(e.target.value); setError(null); setSaved(null); }}>
                {sheet.data!.tests.flatMap((t) => [
                  <ListSubheader key={t.id}>{t.name}</ListSubheader>,
                  ...t.parameters.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name} · {drafts[p.id] ? 'unsaved changes' : p.bands.length ? `${p.bands.length} band${p.bands.length > 1 ? 's' : ''}` : 'no norms'}
                    </MenuItem>
                  )),
                ])}
              </TextField>
              <Typography variant="body2" color="text.secondary">
                {parameter.betterWhen === 'HIGHER' ? 'Higher' : 'Lower'} is better. Enter the result needed for each grade
                {parameter.unit ? ` (in ${parameter.unit})` : ''}: a student gets a grade by reaching
                {parameter.betterWhen === 'HIGHER' ? ' at least ' : ' at most '}its value; anything short of grade 2 is grade 1.
                A band for a gender is used before a band for all. These norms apply in every assessment that measures
                this parameter.{!canEdit && ' Only head office can change them.'}
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
              {saved && <Alert severity="success">{saved}</Alert>}
              {!rows.length ? <EmptyState text="No norms for this parameter yet." /> : (
                <Box sx={{ overflowX: 'auto' }}>
                  <Table size="small" phone="open">
                    <TableHead><TableRow>
                      <TableCell>Gender</TableCell>
                      <TableCell>Age from</TableCell>
                      <TableCell>Age to</TableCell>
                      <TableCell>Grade 2</TableCell>
                      <TableCell>Grade 3</TableCell>
                      <TableCell>Grade 4</TableCell>
                      <TableCell>Grade 5</TableCell>
                      {canEdit && <TableCell />}
                    </TableRow></TableHead>
                    <TableBody>
                      {rows.map((r, i) => (
                        <TableRow key={i}>
                          <TableCell sx={{ px: 1 }}>
                            <TextField select size="small" value={r.gender || 'ALL'} disabled={!canEdit} sx={{ width: 105 }}
                              inputProps={{ 'aria-label': `Gender, row ${i + 1}` }}
                              onChange={(e) => change(rows.map((x, j) => (j === i
                                ? { ...x, gender: e.target.value === 'ALL' ? '' : (e.target.value as Gender) } : x)))}>
                              <MenuItem value="ALL">All</MenuItem>
                              {(Object.keys(GENDER_LABEL) as Gender[]).map((g) => <MenuItem key={g} value={g}>{GENDER_LABEL[g]}</MenuItem>)}
                            </TextField>
                          </TableCell>
                          <TableCell sx={{ px: 1 }}>{number(r, i, 'ageFrom', 'Age from', 68)}</TableCell>
                          <TableCell sx={{ px: 1 }}>{number(r, i, 'ageTo', 'Age to', 68)}</TableCell>
                          {GRADES.map((g, n) => <TableCell key={g} sx={{ px: 1 }}>{number(r, i, g, `Grade ${n + 2}`, 82)}</TableCell>)}
                          {canEdit && (
                            <TableCell sx={{ px: 0.5 }}>
                              <Tooltip title="Remove band">
                                <IconButton size="small" aria-label={`Remove row ${i + 1}`} onClick={() => change(rows.filter((_, j) => j !== i))}>
                                  <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              )}
              {canEdit && (
                <Box>
                  <Button startIcon={<AddIcon />} disabled={rows.length >= 100} onClick={() => change([...rows, EMPTY])}>Add band</Button>
                </Box>
              )}
            </Stack>
          )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Close</Button>
        {canEdit && parameter && (
          <Button variant="contained" disabled={!dirty || save.isPending} onClick={submit}>Save norms</Button>
        )}
      </DialogActions>
      <ConfirmDialog open={leaving} title="Discard changes" confirmLabel="Discard" danger
        text="Some norms have changes that are not saved. Close without saving them?"
        onClose={() => setLeaving(false)}
        onConfirm={() => { setLeaving(false); setDrafts({}); onClose(); }} />
    </Dialog>
  );
}
