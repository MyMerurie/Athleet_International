import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import { plural } from './ClassesPage';
import { MODULES, type AccessLevel, type AppModule, type Page, type Role, type RoleSummary, type RoleType } from '../api/types';
import { useOrg } from '../org/OrgContext';
import {
  ConfirmDialog, EmptyState, PageHeader, Segmented, SquarePagination, TableCard, TypeChip, useDebounced,
} from '../components/common';
import { Loading } from '../App';
import { BRAND } from '../theme';

const PAGE_SIZE = 10;

export function roleTypeLabel(t: RoleType, centerLabel: string) {
  return t === 'HEAD_OFFICE' ? 'Head Office' : t === 'CLUSTER' ? 'Cluster' : t === 'CENTER' ? centerLabel : 'Student';
}

export function roleTypeTone(t: RoleType): 'blue' | 'green' | 'orange' {
  return t === 'HEAD_OFFICE' || t === 'CLUSTER' ? 'blue' : t === 'CENTER' ? 'green' : 'orange';
}

function TypeCard({ selected, disabled, title, text, onClick }: {
  selected: boolean; disabled: boolean; title: string; text: string; onClick: () => void;
}) {
  return (
    <ButtonBase onClick={onClick} disabled={disabled} aria-pressed={selected}
      sx={{
        flex: 1, p: 2, borderRadius: 2, textAlign: 'left', justifyContent: 'flex-start', display: 'block',
        border: `1.5px solid ${selected ? BRAND.primary : BRAND.border}`, bgcolor: selected ? alpha(BRAND.primary, 0.06) : '#fff',
        opacity: disabled && !selected ? 0.5 : 1,
      }}>
      <Typography fontWeight={700} color={selected ? 'primary' : 'text.primary'}>{title}</Typography>
      <Typography variant="body2" color="text.secondary">{text}</Typography>
    </ButtonBase>
  );
}

function RoleDialog({ open, role, onClose }: { open: boolean; role?: Role; onClose: () => void }) {
  const { orgId, centerLabel, access } = useOrg();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [roleType, setRoleType] = useState<RoleType>('HEAD_OFFICE');
  const [perms, setPerms] = useState<Partial<Record<AppModule, AccessLevel>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const rank = { NONE: 0, VIEW: 1, MANAGE: 2 } as const;

  useEffect(() => {
    if (!open) return;
    setError(null);
    setErrors({});
    setName(role?.name ?? '');
    setRoleType(role?.roleType ?? 'HEAD_OFFICE');
    setPerms(role?.permissions ?? { DASHBOARD: 'VIEW' });
  }, [open, role]);

  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), roleType, permissions: perms };
      return role ? api.put(`/orgs/${orgId}/roles/${role.id}`, body) : api.post(`/orgs/${orgId}/roles`, body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roles', orgId] });
      qc.invalidateQueries({ queryKey: ['roles-assignable', orgId] });
      onClose();
    },
    onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });

  const locked = role?.systemRole;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{role ? 'Edit Role' : 'Add Role'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {locked && <Alert severity="info" sx={{ mb: 2 }}>System roles keep their name and type; only permissions can change.</Alert>}
        <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>Role Type</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2.5 }}>
          <TypeCard selected={roleType === 'HEAD_OFFICE'} disabled={!!role} title="Head Office" text="Administrative roles"
            onClick={() => setRoleType('HEAD_OFFICE')} />
          <TypeCard selected={roleType === 'CLUSTER'} disabled={!!role} title="Cluster"
            text={`Head office for chosen ${plural(centerLabel).toLowerCase()}`} onClick={() => setRoleType('CLUSTER')} />
          <TypeCard selected={roleType === 'CENTER'} disabled={!!role} title={centerLabel} text="Premise coaching roles"
            onClick={() => setRoleType('CENTER')} />
        </Stack>
        <TextField label="Role Name" required value={name} disabled={locked} error={!!errors.name} helperText={errors.name}
          onChange={(e) => setName(e.target.value)} inputProps={{ maxLength: 60 }} sx={{ mb: 3 }} />
        <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>Permissions</Typography>
        <Box sx={{ border: `1px solid ${BRAND.border}`, borderRadius: 2, overflow: 'hidden' }}>
          <Table size="small">
            <TableHead><TableRow><TableCell>Module</TableCell><TableCell align="right">Access</TableCell></TableRow></TableHead>
            <TableBody>
              {MODULES.map((m) => {
                const mine = access.permissions[m.key] ?? 'NONE';
                // You can't grant more than you have (the server enforces this too).
                const options = (['NONE', 'VIEW', 'MANAGE'] as AccessLevel[])
                  .filter((l) => rank[l] <= rank[mine] || l === (perms[m.key] ?? 'NONE'))
                  .map((l) => ({ value: l, label: l === 'NONE' ? 'None' : l === 'VIEW' ? 'View' : 'Manage' }));
                return (
                  <TableRow key={m.key}>
                    <TableCell>{m.key === 'CENTER' ? centerLabel : m.label}</TableCell>
                    <TableCell align="right">
                      <Segmented value={perms[m.key] ?? 'NONE'} options={options} onChange={(v) => setPerms({ ...perms, [m.key]: v })} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

export function RolesPage() {
  const { orgId, can, centerLabel } = useOrg();
  const qc = useQueryClient();
  const manage = can('ROLE', 'MANAGE');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<{ open: boolean; role?: Role }>({ open: false });
  const [del, setDel] = useState<RoleSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['roles', orgId, q, page, PAGE_SIZE],
    queryFn: () => api.get<Page<RoleSummary>>(`/orgs/${orgId}/roles`, { search: q, page, size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (r: RoleSummary) => api.del(`/orgs/${orgId}/roles/${r.id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles', orgId] }); setDel(null); },
    onError: (e) => { setError(errorMessage(e)); setDel(null); },
  });
  const edit = async (r: RoleSummary) => {
    try { setDialog({ open: true, role: await api.get<Role>(`/orgs/${orgId}/roles/${r.id}`) }); }
    catch (e) { setError(errorMessage(e)); }
  };

  return (
    <>
      <PageHeader title="Roles" subtitle="Manage user roles and access across the platform" />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <TableCard
        search={search}
        onSearch={(v) => { setSearch(v); setPage(0); }}
        onAdd={manage ? () => setDialog({ open: true }) : undefined}
        addLabel="Add Role"
        footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />}
      >
        {list.isLoading ? <Loading /> : !list.data?.items.length ? <EmptyState text="No roles found." /> : (
          <Table>
            <TableHead><TableRow>
              <TableCell sx={{ pl: 4 }}>Role</TableCell>
              <TableCell align="center">Type</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="center" sx={{ width: 140 }}>Actions</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {list.data.items.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell sx={{ pl: 4 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <span>{r.name}</span>
                      {r.systemRole && (
                        <Tooltip title="System role"><LockOutlinedIcon sx={{ fontSize: 16, color: BRAND.muted }} aria-label="System role" /></Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell align="center"><TypeChip label={roleTypeLabel(r.roleType, centerLabel)} tone={roleTypeTone(r.roleType)} /></TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>
                    {r.systemRole ? 'System role — its name and type are fixed.' : `Custom ${roleTypeLabel(r.roleType, centerLabel).toLowerCase()} role.`}
                  </TableCell>
                  <TableCell align="center">
                    {manage && r.roleType !== 'STUDENT' && (
                      <Tooltip title="Edit">
                        <IconButton size="small" aria-label={`Edit ${r.name}`} onClick={() => edit(r)} sx={{ color: BRAND.primary }}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    {manage && !r.systemRole && (
                      <Tooltip title="Delete">
                        <IconButton size="small" aria-label={`Delete ${r.name}`} onClick={() => setDel(r)} sx={{ color: BRAND.red, ml: 1 }}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
      <RoleDialog open={dialog.open} role={dialog.role} onClose={() => setDialog({ open: false })} />
      <ConfirmDialog open={!!del} title="Delete role" danger confirmLabel="Delete" text={`Delete the role "${del?.name}"?`}
        onClose={() => setDel(null)} onConfirm={() => del && remove.mutateAsync(del)} />
    </>
  );
}
