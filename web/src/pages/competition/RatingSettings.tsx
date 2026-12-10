import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Rating, Stack, Switch, 
  TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import { useMutation } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { RatingCategory } from '../../api/types';
import { ConfirmDialog, EmptyState, useForm } from '../../components/common';
import { Loading } from '../../App';
import { useOrg } from '../../org/OrgContext';
import { MAX_STARS, RowActions, moved, useRatingSetup, useRefreshRecords } from './shared';
import { Table } from '../../components/Table';

/** Mount it only while open, so each opening starts fresh. */
function CategoryDialog({ category, onClose }: { category?: RatingCategory; onClose: () => void }) {
  const { orgId } = useOrg();
  const refresh = useRefreshRecords();
  const form = useForm({ name: category?.name ?? '', active: category?.active ?? true });
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const data = { name: form.values.name.trim(), active: form.values.active };
      const url = `/orgs/${orgId}/rating-categories`;
      return category ? api.put(`${url}/${category.id}`, data) : api.post(url, data);
    },
    onSuccess: () => { refresh(); onClose(); },
    onError: (e) => { form.setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{category ? 'Edit Category' : 'Add Category'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Category Name" required {...form.field('name')} inputProps={{ maxLength: 60 }}
            helperText={form.errors.name ?? 'For example Technique or Attitude'} />
          <FormControlLabel label="Active"
            control={<Switch checked={form.values.active} onChange={(e) => form.set('active')(e.target.checked)} />} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!form.values.name.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

function StarLabels({ saved, canChange }: { saved: string[]; canChange: boolean }) {
  const { orgId } = useOrg();
  const refresh = useRefreshRecords();
  const [labels, setLabels] = useState(saved);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const key = saved.join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setLabels(saved), [key]);
  const save = useMutation({
    mutationFn: () => api.put(`/orgs/${orgId}/rating-categories/labels`, { labels: labels.map((l) => l.trim()) }),
    onSuccess: () => { setMsg({ ok: true, text: 'Saved.' }); refresh(); },
    onError: (e) => setMsg({ ok: false, text: Object.values(fieldErrors(e)).join(', ') || errorMessage(e) }),
  });
  return (
    <Box>
      <Typography sx={{ fontSize: 16, fontWeight: 700, mb: 1.5 }}>Star Labels</Typography>
      {msg && <Alert severity={msg.ok ? 'success' : 'error'} sx={{ mb: 2 }} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      <Stack spacing={1.5}>
        {labels.map((label, i) => (
          <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
            <Rating value={i + 1} max={MAX_STARS} readOnly />
            <TextField value={label} disabled={!canChange} sx={{ maxWidth: 320 }}
              inputProps={{ maxLength: 40, 'aria-label': `Label for ${i + 1} star${i ? 's' : ''}` }}
              onChange={(e) => setLabels(labels.map((l, j) => (j === i ? e.target.value : l)))} />
          </Stack>
        ))}
        {canChange && (
          <div>
            <Button variant="contained" disabled={save.isPending || labels.some((l) => !l.trim())} onClick={() => save.mutate()}>
              Save labels
            </Button>
          </div>
        )}
      </Stack>
    </Box>
  );
}

/** Settings > Student Rating Categories: what students are rated on, and the wording of 1 to 5 stars. */
export function RatingSettings() {
  const { orgId } = useOrg();
  const refresh = useRefreshRecords();
  const setup = useRatingSetup();
  const [dialog, setDialog] = useState<{ category?: RatingCategory } | null>(null);
  const [del, setDel] = useState<RatingCategory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = `/orgs/${orgId}/rating-categories`;
  const done = { onSuccess: () => { setError(null); setDel(null); refresh(); }, onError: (e: unknown) => { setError(errorMessage(e)); setDel(null); refresh(); } };
  const toggle = useMutation({ mutationFn: (c: RatingCategory) => api.put(`${url}/${c.id}`, { name: c.name, active: !c.active }), ...done });
  const reorder = useMutation({ mutationFn: (ids: string[]) => api.put(`${url}/order`, { ids }), ...done });
  const remove = useMutation({ mutationFn: (c: RatingCategory) => api.del(`${url}/${c.id}`), ...done });

  if (setup.isLoading) return <Loading />;
  if (!setup.data) return <Alert severity="error">{errorMessage(setup.error)}</Alert>;
  const { categories, labels, canChange } = setup.data;

  return (
    <Stack spacing={4}>
      <Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            What students are rated on, each from 1 to {MAX_STARS} stars. An inactive category takes no new ratings.
          </Typography>
          {canChange && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog({})} sx={{ flexShrink: 0 }}>Add category</Button>}
        </Stack>
        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
        {!categories.length ? <EmptyState text="No rating categories yet." icon={<StarOutlineIcon />} /> : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow>
                <TableCell>Category</TableCell>
                <TableCell align="center">Ratings</TableCell>
                <TableCell align="center">Active</TableCell>
                {canChange && <TableCell align="center" sx={{ width: 170 }}>Actions</TableCell>}
              </TableRow></TableHead>
              <TableBody>
                {categories.map((c, i) => (
                  <TableRow key={c.id} hover>
                    <TableCell sx={{ wordBreak: 'break-word' }}>{c.name}</TableCell>
                    <TableCell align="center">{c.ratings}</TableCell>
                    <TableCell align="center">
                      <Switch checked={c.active} disabled={!canChange || toggle.isPending} onChange={() => toggle.mutate(c)}
                        inputProps={{ 'aria-label': `${c.name} is active` }} />
                    </TableCell>
                    {canChange && (
                      <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                        <RowActions name={c.name} index={i} count={categories.length} busy={reorder.isPending}
                          onMove={(to) => reorder.mutate(moved(categories, i, to).map((x) => x.id))}
                          onEdit={() => setDialog({ category: c })} onDelete={() => setDel(c)} />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Box>
      <StarLabels saved={labels} canChange={canChange} />
      {dialog && <CategoryDialog category={dialog.category} onClose={() => setDialog(null)} />}
      <ConfirmDialog open={!!del} title="Delete category" danger confirmLabel="Delete" text={`Delete the category "${del?.name}"?`}
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutate(del)} />
    </Stack>
  );
}
