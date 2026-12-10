import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormHelperText,
  Grid2 as Grid, IconButton, InputLabel, Link, ListItemText, MenuItem, OutlinedInput, Select, Stack,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PersonRemoveOutlinedIcon from '@mui/icons-material/PersonRemoveOutlined';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import type { Page, Staff } from '../api/types';
import { useOrg } from '../org/OrgContext';
import {
  ConfirmDialog, EmptyState, FilterPopover, KeyValueList, PageHeader, Segmented, SquarePagination, StatusPill,
  TableCard, clean, useDebounced, useForm, emptyOption } from '../components/common';
import { countryCodes, useAssignableRoles, useCenterOptions } from '../components/options';
import { roleTypeLabel } from './RolesPage';
import { plural } from './ClassesPage';
import { useAuth } from '../auth/AuthContext';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { Loading } from '../App';
import { BRAND } from '../theme';

const PAGE_SIZE = 10;

const EMPTY = {
  roleType: 'HEAD_OFFICE', roleId: '', centerId: '', email: '', countryCode: '+91', mobile: '', firstName: '', lastName: '',
  dateOfJoining: '', qualifications: '', profile: '',
};

function StaffDialog({ open, staff, onClose }: { open: boolean; staff?: Staff; onClose: () => void }) {
  const { orgId, centerLabel, access, allCenters } = useOrg();
  const qc = useQueryClient();
  const f = useForm({ ...EMPTY });
  /** The classes of a cluster role. */
  const [clusterIds, setClusterIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const roles = useAssignableRoles(orgId);
  const centers = useCenterOptions(orgId);
  const { user } = useAuth();
  const self = !!staff && staff.userId === user?.id;

  useEffect(() => {
    if (!open) return;
    setError(null);
    f.setErrors({});
    if (staff) {
      f.setValues({
        roleType: staff.roleType, roleId: staff.roleId, centerId: staff.centerId ?? '', email: staff.email ?? '',
        countryCode: staff.countryCode ?? '+91', mobile: staff.mobile ?? '', firstName: staff.firstName,
        lastName: staff.lastName ?? '', dateOfJoining: staff.dateOfJoining ?? '', qualifications: staff.qualifications ?? '',
        profile: staff.profile ?? '',
      });
      setClusterIds(staff.centerIds ?? []);
    } else {
      f.setValues({ ...EMPTY, roleType: allCenters ? 'HEAD_OFFICE' : 'CENTER', centerId: access.centerId ?? '' });
      setClusterIds([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, staff]);

  const typeRoles = (roles.data ?? []).filter((r) => r.roleType === f.values.roleType);
  const save = useMutation({
    mutationFn: () => {
      const { roleType, ...rest } = f.values;
      const body = {
        ...clean({ ...rest, centerId: roleType === 'CENTER' ? rest.centerId : '' }),
        centerIds: roleType === 'CLUSTER' ? clusterIds : undefined,
      };
      return staff ? api.put(`/orgs/${orgId}/staff/${staff.membershipId}`, body) : api.post(`/orgs/${orgId}/staff`, body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff', orgId] }); onClose(); },
    onError: (e) => { f.setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });
  const valid = f.values.roleId && f.values.email.trim() && f.values.firstName.trim()
    && (f.values.roleType !== 'CENTER' || f.values.centerId)
    && (f.values.roleType !== 'CLUSTER' || clusterIds.length > 0);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{staff ? 'Edit Staff' : 'Add Staff'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {!staff && <Alert severity="info" sx={{ mb: 2 }}>The staff member gets an email invite to set their own password.</Alert>}
        <Typography variant="overline" color="text.secondary">Role</Typography>
        <Grid container spacing={2} sx={{ mb: 2, mt: 0 }}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField select label="Role Type" required value={f.values.roleType} disabled={!allCenters || self}
              onChange={(e) => f.setValues((s) => ({ ...s, roleType: e.target.value, roleId: '' }))}>
              <MenuItem value="HEAD_OFFICE">Head Office</MenuItem>
              <MenuItem value="CLUSTER">Cluster</MenuItem>
              <MenuItem value="CENTER">{centerLabel}</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField select label="Role" required {...f.field('roleId')} disabled={self}
              helperText={f.errors.roleId ?? (self ? 'You cannot change your own role' : undefined)}>
              {typeRoles.map((r) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
              {emptyOption(typeRoles, 'No roles of this type. Add one under Roles.', roles)}
            </TextField>
          </Grid>
          {f.values.roleType === 'CENTER' && (
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField select label={centerLabel} required {...f.field('centerId')} disabled={!!access.centerId}>
                {(centers.data ?? []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                {emptyOption(centers.data, `No ${centerLabel.toLowerCase()} set up yet. Add one first.`, centers)}
              </TextField>
            </Grid>
          )}
          {f.values.roleType === 'CLUSTER' && (
            <Grid size={12}>
              <FormControl required>
                <InputLabel id="staff-cluster-label">{plural(centerLabel)}</InputLabel>
                <Select multiple labelId="staff-cluster-label" value={clusterIds} input={<OutlinedInput label={plural(centerLabel)} />}
                  onChange={(e) => setClusterIds(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
                  renderValue={(ids) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {ids.map((id) => <Chip key={id} size="small" label={(centers.data ?? []).find((c) => c.id === id)?.name ?? '…'} />)}
                    </Box>
                  )}>
                  {emptyOption(centers.data, `No ${centerLabel.toLowerCase()} set up yet. Add one first.`, centers)}
                  {(centers.data ?? []).map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      <Checkbox size="small" checked={clusterIds.includes(c.id)} />
                      <ListItemText primary={c.name} />
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>Pick the {plural(centerLabel).toLowerCase()} this person looks after</FormHelperText>
              </FormControl>
            </Grid>
          )}
        </Grid>
        <Typography variant="overline" color="text.secondary">Personal details</Typography>
        <Grid container spacing={2} sx={{ mt: 0 }}>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="First Name" required {...f.field('firstName')} inputProps={{ maxLength: 60 }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Last Name" {...f.field('lastName')} inputProps={{ maxLength: 60 }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Email Address" type="email" required {...f.field('email')} inputProps={{ maxLength: 254 }} /></Grid>
          <Grid size={{ xs: 4, sm: 2 }}>
            <TextField select label="Code" {...f.field('countryCode')}>{countryCodes(f.values.countryCode).map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}</TextField>
          </Grid>
          <Grid size={{ xs: 8, sm: 4 }}><TextField label="Mobile" {...f.field('mobile')} inputProps={{ inputMode: 'numeric', maxLength: 15 }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Date Of Joining" type="date" InputLabelProps={{ shrink: true }} {...f.field('dateOfJoining')}
              inputProps={{ max: new Date().toISOString().slice(0, 10) }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Qualifications" {...f.field('qualifications')} inputProps={{ maxLength: 300 }} /></Grid>
          <Grid size={12}><TextField label="Profile" multiline minRows={3} {...f.field('profile')} inputProps={{ maxLength: 1000 }} /></Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Read-only profile, for anyone who may view Staff. */
function StaffDetailsDialog({ staff, onClose }: { staff: Staff; onClose: () => void }) {
  const { orgId, centerLabel, fmtDate } = useOrg();
  const centers = useCenterOptions(orgId);
  // Class-limited viewers get only their own classes back, so a cluster member's other classes are not named.
  const ids = staff.centerId ? [staff.centerId] : staff.centerIds ?? [];
  const names = (centers.data ?? []).filter((c) => ids.includes(c.id)).map((c) => c.name).join(', ');
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{staff.firstName} {staff.lastName ?? ''}</DialogTitle>
      <DialogContent>
        <KeyValueList rows={[
          { label: 'Role', value: `${staff.roleName} (${roleTypeLabel(staff.roleType, centerLabel)})` },
          ...(staff.roleType === 'HEAD_OFFICE' ? []
            : [{ label: staff.roleType === 'CLUSTER' ? plural(centerLabel) : centerLabel, value: names }]),
          { label: 'Status', value: staff.status === 'ACTIVE' ? (staff.passwordSet ? 'Active' : 'Invite pending') : 'Deregistered' },
          { label: 'Email Address', value: staff.email },
          { label: 'Mobile', value: staff.mobile && `${staff.countryCode ?? ''} ${staff.mobile}` },
          { label: 'Date Of Joining', value: staff.dateOfJoining && fmtDate(staff.dateOfJoining) },
          { label: 'Qualifications', value: staff.qualifications },
          { label: 'Profile', value: staff.profile },
        ]} />
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

export function StaffPage() {
  const { orgId, can, centerLabel, access, allCenters } = useOrg();
  const qc = useQueryClient();
  const manage = can('STAFF', 'MANAGE');
  const { user } = useAuth();
  const [status, setStatus] = useState<'ACTIVE' | 'DEREGISTERED'>('ACTIVE');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);
  const [centerId, setCenterId] = useState('');
  const [draftCenter, setDraftCenter] = useState('');
  const [filterEl, setFilterEl] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; staff?: Staff }>({ open: false });
  const [dereg, setDereg] = useState<Staff | null>(null);
  const [viewing, setViewing] = useState<Staff | null>(null);
  const [error, setError] = useState<string | null>(null);
  const centers = useCenterOptions(orgId);
  const list = useQuery({
    queryKey: ['staff', orgId, status, q, centerId, page, PAGE_SIZE],
    queryFn: () => api.get<Page<Staff>>(`/orgs/${orgId}/staff`, { status, search: q, centerId: centerId || undefined, page, size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const deregister = useMutation({
    mutationFn: (s: Staff) => api.post(`/orgs/${orgId}/staff/${s.membershipId}/deregister`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff', orgId] }); setDereg(null); },
    onError: (e) => { setError(errorMessage(e)); setDereg(null); },
  });
  const actions = manage && status === 'ACTIVE';
  // A class-limited role may change class staff only; cluster staff covering the class are listed but not editable.
  const canChange = (s: Staff) => allCenters || s.roleType === 'CENTER';

  return (
    <>
      <PageHeader title="Staff" subtitle="Manage staff members, their roles and access" />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <TableCard
        toolbarLeft={
          <Segmented value={status} onChange={(v) => { setStatus(v); setPage(0); }}
            options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'DEREGISTERED', label: 'Deregistered' }]} />
        }
        search={search}
        onSearch={(v) => { setSearch(v); setPage(0); }}
        onFilter={access.centerId ? undefined : (e) => { setDraftCenter(centerId); setFilterEl(e.currentTarget); }}
        filterActive={!!centerId}
        onAdd={manage ? () => setDialog({ open: true }) : undefined}
        addLabel="Add Staff"
        footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />}
      >
        {list.isLoading ? <Loading /> : !list.data?.items.length ? <EmptyState text="No staff found." /> : (
          <Table>
            <TableHead><TableRow>
              <TableCell sx={{ pl: 4 }}>Staff Member</TableCell>
              <TableCell>Role Type</TableCell>
              <TableCell>Contact</TableCell>
              {actions && <TableCell align="center" sx={{ width: 140 }}>Actions</TableCell>}
            </TableRow></TableHead>
            <TableBody>
              {list.data.items.map((s) => (
                <TableRow key={s.membershipId} hover>
                  <TableCell sx={{ pl: 4 }}>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Link component="button" type="button" underline="hover" onClick={() => setViewing(s)}
                        sx={{ font: 'inherit', textAlign: 'left' }}>
                        {s.firstName} {s.lastName ?? ''}
                      </Link>
                      {!s.passwordSet && s.status === 'ACTIVE' && <StatusPill label="Invite pending" tone="orange" />}
                    </Stack>
                  </TableCell>
                  <TableCell sx={{ color: BRAND.primary }}>
                    <Box component="span" sx={{ fontWeight: 500 }}>{s.roleName}</Box> ({roleTypeLabel(s.roleType, centerLabel)})
                  </TableCell>
                  <TableCell sx={{ color: 'text.secondary', wordBreak: 'break-all' }}>
                    {s.email}{s.mobile ? ` · ${s.countryCode ?? ''} ${s.mobile}` : ''}
                  </TableCell>
                  {actions && (
                    <TableCell align="center">
                      {canChange(s) && (
                        <>
                          <Tooltip title="Edit">
                            <IconButton size="small" aria-label={`Edit ${s.firstName}`} onClick={() => setDialog({ open: true, staff: s })} sx={{ color: BRAND.primary }}>
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {s.userId === user?.id ? (
                            // The server refuses this too; the lock says why before anyone tries.
                            <Tooltip title="You cannot deregister yourself">
                              <Box component="span" sx={{ ml: 1, display: 'inline-block' }}>
                                <IconButton size="small" aria-label="You cannot deregister yourself" disabled>
                                  <LockOutlinedIcon fontSize="small" />
                                </IconButton>
                              </Box>
                            </Tooltip>
                          ) : (
                            <Tooltip title="Deregister">
                              <IconButton size="small" aria-label={`Deregister ${s.firstName}`} onClick={() => setDereg(s)} sx={{ color: BRAND.red, ml: 1 }}>
                                <PersonRemoveOutlinedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>

      <FilterPopover anchorEl={filterEl} onClose={() => setFilterEl(null)}
        onApply={() => { setCenterId(draftCenter); setPage(0); setFilterEl(null); }}
        onClear={() => { setDraftCenter(''); setCenterId(''); setPage(0); setFilterEl(null); }}>
        <TextField select label={centerLabel} value={draftCenter} onChange={(e) => setDraftCenter(e.target.value)}>
          <MenuItem value="">All</MenuItem>
          {(centers.data ?? []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          {emptyOption(centers.data, `No ${centerLabel.toLowerCase()} set up yet`, centers)}
        </TextField>
      </FilterPopover>

      {viewing && <StaffDetailsDialog staff={viewing} onClose={() => setViewing(null)} />}
      <StaffDialog open={dialog.open} staff={dialog.staff} onClose={() => setDialog({ open: false })} />
      <ConfirmDialog open={!!dereg} title="Deregister staff" danger confirmLabel="Deregister"
        text={`${dereg?.firstName} will lose access to this academy and be signed out.`}
        onClose={() => setDereg(null)} onConfirm={() => dereg && deregister.mutateAsync(dereg)} />
    </>
  );
}
