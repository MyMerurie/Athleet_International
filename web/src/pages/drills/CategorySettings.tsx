import { useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, MenuItem, Stack,
  Switch, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import { useMutation } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { ActivityCategory, CategoryScope } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { ConfirmDialog, EmptyState, TypeChip, useForm } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import {
  MAX_LEVELS, isSameOrBelow, useCanEditCategories, useCategories, useRefreshDrills, useScopeLabels,
} from './shared';
import { Table } from '../../components/Table';

const SCOPES: CategoryScope[] = ['STAFF', 'CENTER', 'ACADEMY'];

const body = (c: ActivityCategory) => ({ name: c.name, parentId: c.parentId, scope: c.scope, active: c.active });

/** Mount it only while open, so each opening starts fresh. */
function CategoryDialog({ all, category, parentId, onClose }: {
  all: ActivityCategory[]; category?: ActivityCategory; parentId?: string; onClose: () => void;
}) {
  const { orgId } = useOrg();
  const refresh = useRefreshDrills();
  const scopes = useScopeLabels();
  const form = useForm({
    name: category?.name ?? '',
    parentId: category?.parentId ?? parentId ?? '',
    scope: (category?.scope ?? all.find((c) => c.id === parentId)?.scope ?? 'ACADEMY') as CategoryScope,
    active: category?.active ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const data = { ...form.values, name: form.values.name.trim(), parentId: form.values.parentId || undefined };
      return category
        ? api.put<ActivityCategory>(`/orgs/${orgId}/activity-categories/${category.id}`, data)
        : api.post<ActivityCategory>(`/orgs/${orgId}/activity-categories`, data);
    },
    onSuccess: () => { refresh(); onClose(); },
    onError: (e) => { form.setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });
  const parents = all.filter((c) => c.level < MAX_LEVELS && !(category && isSameOrBelow(all, c.id, category.id)));

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{category ? 'Edit Category' : 'Add Category'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField label="Category Name" required {...form.field('name')} inputProps={{ maxLength: 80 }} />
          <TextField select label="Under" {...form.field('parentId')} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
            <MenuItem value="">Top level</MenuItem>
            {parents.map((c) => <MenuItem key={c.id} value={c.id} sx={{ pl: 2 + (c.level - 1) * 2 }}>{c.name}</MenuItem>)}
          </TextField>
          <TextField select label="Scope" {...form.field('scope')}>
            {SCOPES.map((s) => <MenuItem key={s} value={s}>{scopes[s]}</MenuItem>)}
          </TextField>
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

/** Settings > Activity Categories: the tree drills are filed under. */
export function CategorySettings() {
  const { orgId } = useOrg();
  const canEdit = useCanEditCategories();
  const refresh = useRefreshDrills();
  const scopes = useScopeLabels();
  const categories = useCategories();
  const [dialog, setDialog] = useState<{ category?: ActivityCategory; parentId?: string } | null>(null);
  const [del, setDel] = useState<ActivityCategory | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = useMutation({
    mutationFn: (c: ActivityCategory) => api.put(`/orgs/${orgId}/activity-categories/${c.id}`, { ...body(c), active: !c.active }),
    onSuccess: () => { setError(null); refresh(); },
    onError: (e) => setError(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (c: ActivityCategory) => api.del(`/orgs/${orgId}/activity-categories/${c.id}`),
    onSuccess: () => { setError(null); setDel(null); refresh(); },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });

  if (categories.isLoading) return <Loading />;
  if (!categories.data) return <Alert severity="error">{errorMessage(categories.error)}</Alert>;
  const all = categories.data;

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary">
          Group coaching drills, for example Age → U10. An inactive category and everything under it takes no new drills.
        </Typography>
        {canEdit && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog({})} sx={{ flexShrink: 0 }}>Add category</Button>
        )}
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {!all.length ? <EmptyState text="No categories yet." icon={<AccountTreeOutlinedIcon />} /> : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>Category</TableCell>
              <TableCell align="center">Scope</TableCell>
              <TableCell align="center">Drills</TableCell>
              <TableCell align="center">Active</TableCell>
              {canEdit && <TableCell align="center" sx={{ width: 150 }}>Actions</TableCell>}
            </TableRow></TableHead>
            <TableBody>
              {all.map((c) => (
                <TableRow key={c.id} hover>
                  <TableCell sx={{ pl: 2 + (c.level - 1) * 3, wordBreak: 'break-word', fontWeight: c.level === 1 ? 700 : 400 }}>
                    {c.name}
                  </TableCell>
                  <TableCell align="center"><TypeChip label={scopes[c.scope]} tone="blue" /></TableCell>
                  <TableCell align="center">{c.drills}</TableCell>
                  <TableCell align="center">
                    <Switch checked={c.active} disabled={!canEdit || toggle.isPending} onChange={() => toggle.mutate(c)}
                      inputProps={{ 'aria-label': `${c.path} is active` }} />
                  </TableCell>
                  {canEdit && (
                    <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title={c.level < MAX_LEVELS ? 'Add sub-category' : `Up to ${MAX_LEVELS} levels`}>
                        <span>
                          <IconButton size="small" aria-label={`Add sub-category to ${c.path}`} disabled={c.level >= MAX_LEVELS}
                            onClick={() => setDialog({ parentId: c.id })} sx={{ color: BRAND.primary }}>
                            <AddIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Edit">
                        <IconButton size="small" aria-label={`Edit ${c.path}`} onClick={() => setDialog({ category: c })} sx={{ color: BRAND.primary }}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" aria-label={`Delete ${c.path}`} onClick={() => setDel(c)} sx={{ color: BRAND.red }}>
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
      {dialog && <CategoryDialog all={all} category={dialog.category} parentId={dialog.parentId} onClose={() => setDialog(null)} />}
      <ConfirmDialog open={!!del} title="Delete category" danger confirmLabel="Delete" text={`Delete the category "${del?.path}"?`}
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutate(del)} />
    </Box>
  );
}
