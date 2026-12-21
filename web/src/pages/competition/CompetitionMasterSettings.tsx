import { useState } from 'react';
import {
  Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import { useMutation } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { CompetitionLevel, CompetitionRank } from '../../api/types';
import { ConfirmDialog, EmptyState, useForm } from '../../components/common';
import { Loading } from '../../App';
import { useOrg } from '../../org/OrgContext';
import { MAX_POINTS, RowActions, moved, useCompetitionMaster, useRefreshRecords } from './shared';
import { Table } from '../../components/Table';

type Kind = 'levels' | 'ranks';
type Entry = CompetitionLevel | CompetitionRank;

const NOUN: Record<Kind, string> = { levels: 'level', ranks: 'rank' };
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const nameOf = (e: Entry) => ('label' in e ? e.label : e.name);

/** Mount it only while open, so each opening starts fresh. */
function EntryDialog({ kind, sport, entry, onClose }: { kind: Kind; sport: string; entry?: Entry; onClose: () => void }) {
  const { orgId } = useOrg();
  const refresh = useRefreshRecords();
  const form = useForm({
    name: entry ? nameOf(entry) : '',
    points: entry && 'points' in entry ? String(entry.points) : '',
  });
  const [error, setError] = useState<string | null>(null);
  const ranks = kind === 'ranks';
  const points = Number(form.values.points);
  const valid = !!form.values.name.trim() && (!ranks || (/^\d+$/.test(form.values.points) && points <= MAX_POINTS));
  const save = useMutation({
    mutationFn: () => {
      const name = form.values.name.trim();
      const data = ranks ? { label: name, points } : { name };
      const url = `/orgs/${orgId}/competition-master/${kind}`;
      return entry ? api.put(`${url}/${entry.id}`, data) : api.post(url, { ...data, sport });
    },
    onSuccess: () => { refresh(); onClose(); },
    onError: (e) => { form.setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });
  const nameError = form.errors[ranks ? 'label' : 'name'];
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{entry ? 'Edit' : 'Add'} {NOUN[kind]} · {sport}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField label={ranks ? 'Rank' : 'Level Name'} required {...form.field('name')} inputProps={{ maxLength: 60 }}
            error={!!nameError} helperText={nameError ?? (ranks ? 'For example 1st, 2nd or Participation' : 'For example District, State or National')} />
          {ranks && (
            <TextField label="Points" required type="number" {...form.field('points')} inputProps={{ min: 0, max: MAX_POINTS }}
              helperText={form.errors.points ?? `0 to ${MAX_POINTS}`} />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

function EntryList({ kind, sport, entries, canChange }: { kind: Kind; sport: string; entries: Entry[]; canChange: boolean }) {
  const { orgId } = useOrg();
  const refresh = useRefreshRecords();
  const [dialog, setDialog] = useState<{ entry?: Entry } | null>(null);
  const [del, setDel] = useState<Entry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = `/orgs/${orgId}/competition-master/${kind}`;
  const reorder = useMutation({
    mutationFn: (ids: string[]) => api.put(`${url}/order`, { sport, ids }),
    onSuccess: () => { setError(null); refresh(); },
    onError: (e) => { setError(errorMessage(e)); refresh(); },
  });
  const remove = useMutation({
    mutationFn: (e: Entry) => api.del(`${url}/${e.id}`),
    onSuccess: () => { setError(null); setDel(null); refresh(); },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });
  const ranks = kind === 'ranks';

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Typography sx={{ fontSize: 16, fontWeight: 700 }}>{ranks ? 'Ranks' : 'Competition Levels'}</Typography>
        {canChange && <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setDialog({})}>Add {NOUN[kind]}</Button>}
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setError(null)}>{error}</Alert>}
      {!entries.length ? <EmptyState text={`No ${kind} for ${sport} yet.`} icon={<EmojiEventsOutlinedIcon />} /> : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>{ranks ? 'Rank' : 'Level'}</TableCell>
              {ranks && <TableCell align="center">Points</TableCell>}
              <TableCell align="center">Results</TableCell>
              {canChange && <TableCell align="center" sx={{ width: 170 }}>Actions</TableCell>}
            </TableRow></TableHead>
            <TableBody>
              {entries.map((e, i) => (
                <TableRow key={e.id} hover>
                  <TableCell sx={{ wordBreak: 'break-word' }}>{nameOf(e)}</TableCell>
                  {'points' in e && <TableCell align="center">{e.points}</TableCell>}
                  <TableCell align="center">{e.results}</TableCell>
                  {canChange && (
                    <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                      <RowActions name={nameOf(e)} index={i} count={entries.length} busy={reorder.isPending}
                        onMove={(to) => reorder.mutate(moved(entries, i, to).map((x) => x.id))}
                        onEdit={() => setDialog({ entry: e })} onDelete={() => setDel(e)} />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
      {dialog && <EntryDialog kind={kind} sport={sport} entry={dialog.entry} onClose={() => setDialog(null)} />}
      <ConfirmDialog open={!!del} title={`Delete ${NOUN[kind]}`} danger confirmLabel="Delete"
        text={`Delete the ${NOUN[kind]} "${del ? nameOf(del) : ''}"?`}
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutate(del)} />
    </Box>
  );
}

/** Settings > Competition / Rank Master: per sport, the competition levels and the ranks a student can get. */
export function CompetitionMasterSettings() {
  const master = useCompetitionMaster();
  const [chosen, setChosen] = useState('');
  // Sports typed here are only kept once a level or a rank is saved under them.
  const [typed, setTyped] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [newSport, setNewSport] = useState('');

  if (master.isLoading) return <Loading />;
  if (!master.data) return <Alert severity="error">{errorMessage(master.error)}</Alert>;
  const { levels, ranks, canChange } = master.data;
  const inUse = (s: string) => levels.some((l) => same(l.sport, s)) || ranks.some((r) => same(r.sport, s));
  const all = canChange
    ? [...master.data.sports, ...typed.filter((t) => !master.data.sports.some((s) => same(s, t)))]
    : master.data.sports.filter(inUse);
  const sport = all.find((s) => same(s, chosen)) ?? all.find(inUse) ?? all[0];

  const addSport = () => {
    const name = newSport.trim();
    if (!name) return;
    if (!all.some((s) => same(s, name))) setTyped([...typed, name]);
    setChosen(name);
    setAdding(false);
  };

  return (
    <Stack spacing={3}>
      <Typography variant="body2" color="text.secondary">
        For each sport, list the levels a competition is held at and the ranks a student can get, with the points each rank is worth.
      </Typography>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
        {all.map((s) => {
          const on = s === sport;
          return (
            <ButtonBase key={s} onClick={() => setChosen(s)} aria-pressed={on}
              sx={{ px: 2, py: 0.75, borderRadius: 999, fontSize: 14, fontWeight: 500,
                color: on ? 'primary.contrastText' : 'primary.main', bgcolor: (t) => (on ? t.palette.primary.main : alpha(t.palette.primary.main, 0.08)) }}>
              {s}
            </ButtonBase>
          );
        })}
        {canChange && <Button startIcon={<AddIcon />} onClick={() => { setNewSport(''); setAdding(true); }}>Add sport</Button>}
      </Stack>
      {sport ? (
        <>
          <EntryList key={`levels-${sport}`} kind="levels" sport={sport} canChange={canChange}
            entries={levels.filter((l) => same(l.sport, sport))} />
          <EntryList key={`ranks-${sport}`} kind="ranks" sport={sport} canChange={canChange}
            entries={ranks.filter((r) => same(r.sport, sport))} />
        </>
      ) : <EmptyState text={canChange ? 'Add a sport to set up its levels and ranks.' : 'No competition levels or ranks yet.'} icon={<EmojiEventsOutlinedIcon />} />}
      <Dialog open={adding} onClose={() => setAdding(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Add Sport</DialogTitle>
        <DialogContent>
          <TextField sx={{ mt: 1 }} label="Sport" autoFocus value={newSport} onChange={(e) => setNewSport(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addSport(); }} inputProps={{ maxLength: 60 }}
            helperText="It is saved with the first level or rank you add" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAdding(false)}>Cancel</Button>
          <Button variant="contained" disabled={!newSport.trim()} onClick={addSport}>Add</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
