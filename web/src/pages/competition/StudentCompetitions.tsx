import { useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import { useMutation } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { CompetitionMaster, CompetitionResult } from '../../api/types';
import { ConfirmDialog, CountPill, EmptyState, TableCard, clean, useForm, emptyOption } from '../../components/common';
import { Loading } from '../../App';
import { useOrg } from '../../org/OrgContext';
import { BRAND } from '../../theme';
import { todayIso, useCompetitionMaster, useRefreshRecords, useStudentCompetitions } from './shared';
import { Table } from '../../components/Table';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Mount it only while open, so each opening starts fresh. */
function ResultDialog({ studentId, master, result, onClose }: {
  studentId: string; master: CompetitionMaster; result?: CompetitionResult; onClose: () => void;
}) {
  const { orgId } = useOrg();
  const refresh = useRefreshRecords();
  // A result needs a level and a rank, so only sports that have both are offered.
  const sports = master.sports.filter((s) => master.levels.some((l) => same(l.sport, s)) && master.ranks.some((r) => same(r.sport, s)));
  const f = useForm({
    name: result?.name ?? '',
    sport: result?.sport ?? (sports.length === 1 ? sports[0] : ''),
    levelId: result?.levelId ?? '',
    rankId: result?.rankId ?? '',
    date: result?.date ?? todayIso(),
    venue: result?.venue ?? '',
    notes: result?.notes ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const v = f.values;
  const levels = master.levels.filter((l) => same(l.sport, v.sport));
  const ranks = master.ranks.filter((r) => same(r.sport, v.sport));
  const save = useMutation({
    mutationFn: () => {
      const { sport: _sport, ...rest } = v;
      const url = `/orgs/${orgId}/students/${studentId}/competitions`;
      return result ? api.put(`${url}/${result.id}`, clean(rest)) : api.post(url, clean(rest));
    },
    onSuccess: () => { refresh(); onClose(); },
    onError: (e) => { f.setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{result ? 'Edit Result' : 'Add Competition Result'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {!sports.length && (
            <Alert severity="info">Set up competition levels and ranks first, in Settings → Competition / Rank Master.</Alert>
          )}
          <TextField label="Competition Name" required {...f.field('name')} inputProps={{ maxLength: 120 }} />
          <TextField select label="Sport" required value={v.sport}
            onChange={(e) => f.setValues({ ...v, sport: e.target.value, levelId: '', rankId: '' })}>
            {sports.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            {emptyOption(sports, 'No sports set up yet. Add levels and ranks in Settings.')}
          </TextField>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField select label="Level" required disabled={!v.sport} {...f.field('levelId')}>
              {levels.map((l) => <MenuItem key={l.id} value={l.id}>{l.name}</MenuItem>)}
              {emptyOption(levels, 'No levels for this sport yet')}
            </TextField>
            <TextField select label="Rank" required disabled={!v.sport} {...f.field('rankId')}>
              {ranks.map((r) => <MenuItem key={r.id} value={r.id}>{r.label} · {r.points} pts</MenuItem>)}
              {emptyOption(ranks, 'No ranks for this sport yet')}
            </TextField>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Date" type="date" required {...f.field('date')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayIso() }} />
            <TextField label="Venue" {...f.field('venue')} inputProps={{ maxLength: 120 }} />
          </Stack>
          <TextField label="Notes" multiline minRows={2} {...f.field('notes')} inputProps={{ maxLength: 1000 }} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={save.isPending || !v.name.trim() || !v.levelId || !v.rankId || !v.date}
          onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Competitions tab of the student profile. */
export function StudentCompetitionsTab({ studentId, manage }: { studentId: string; manage: boolean }) {
  const { orgId, fmtDate } = useOrg();
  const refresh = useRefreshRecords();
  const list = useStudentCompetitions(studentId);
  const master = useCompetitionMaster();
  const [dialog, setDialog] = useState<{ result?: CompetitionResult } | null>(null);
  const [del, setDel] = useState<CompetitionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: (r: CompetitionResult) => api.del(`/orgs/${orgId}/students/${studentId}/competitions/${r.id}`),
    onSuccess: () => { setError(null); setDel(null); refresh(); },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });
  if (list.isLoading) return <Loading />;
  if (!list.data) return <Alert severity="error">{errorMessage(list.error)}</Alert>;
  const { items, totalPoints } = list.data;
  return (
    <TableCard
      toolbarLeft={(
        <Stack direction="row" spacing={2} alignItems="center">
          <Typography sx={{ fontSize: 18, fontWeight: 700 }}>Competitions</Typography>
          {!!items.length && <CountPill value={`${totalPoints} pts`} color="orange" />}
        </Stack>
      )}
      onAdd={manage && master.data ? () => setDialog({}) : undefined}
      addLabel="Add Competition Result"
    >
      {error && <Alert severity="error" sx={{ mx: 3, mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {!items.length ? <EmptyState text="No competition results yet." icon={<EmojiEventsOutlinedIcon />} /> : (
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ pl: 3 }}>Date</TableCell><TableCell>Competition</TableCell><TableCell>Sport</TableCell>
              <TableCell>Level</TableCell><TableCell>Rank</TableCell><TableCell align="center">Points</TableCell>
              {manage && <TableCell align="center">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((r) => (
              <TableRow key={r.id} hover>
                <TableCell sx={{ pl: 3, whiteSpace: 'nowrap' }}>{fmtDate(r.date)}</TableCell>
                <TableCell data-primary>
                  <Box sx={{ wordBreak: 'break-word', minWidth: 160 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{r.name}</Typography>
                    {r.venue && <Typography variant="caption" color="text.secondary" display="block">{r.venue}</Typography>}
                    {r.notes && <Typography variant="caption" color="text.secondary" display="block" sx={{ whiteSpace: 'pre-wrap' }}>{r.notes}</Typography>}
                  </Box>
                </TableCell>
                <TableCell>{r.sport}</TableCell>
                <TableCell>{r.level}</TableCell>
                <TableCell sx={{ color: BRAND.primary, fontWeight: 600 }}>{r.rank}</TableCell>
                <TableCell align="center">{r.points}</TableCell>
                {manage && (
                  <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                    <IconButton size="small" aria-label={`Edit ${r.name}`} disabled={!master.data} onClick={() => setDialog({ result: r })} sx={{ color: BRAND.primary }}>
                      <EditOutlinedIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" aria-label={`Delete ${r.name}`} onClick={() => setDel(r)} sx={{ color: BRAND.red, ml: 1 }}>
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {dialog && master.data && <ResultDialog studentId={studentId} master={master.data} result={dialog.result} onClose={() => setDialog(null)} />}
      <ConfirmDialog open={!!del} title="Delete result" danger confirmLabel="Delete" text={`Delete the result for "${del?.name}"? This cannot be undone.`}
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutate(del)} />
    </TableCard>
  );
}
