import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, IconButton, InputLabel,
  Link, Menu, MenuItem, Select, Stack, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { Page, Student, StudentStatus, StudentSummary } from '../api/types';
import { useOrg } from '../org/OrgContext';
import {
  EmptyState, FilterPopover, HeaderButton, PageHeader, Segmented, SquarePagination, TableCard, useDebounced, emptyOption } from '../components/common';
import { useBatchOptions, useCenterOptions } from '../components/options';
import { StudentDialog } from './StudentDialog';
import { useIsPhone } from '../components/useIsPhone';
import { TagsDialog } from './StudentRecords';
import { RateStudentDialog } from './competition/StudentRating';
import { IdCardDialog } from './StudentIdCard';
import { TransferDialog } from './StudentTransfer';
import { BulkDialog, ImportDialog } from './StudentBulk';
import { StudentMonthDialog } from './attendance/StudentMonthDialog';
import { Loading } from '../App';
import { BRAND } from '../theme';
import { Table } from '../components/Table';

function useStudentCount(orgId: string, status: StudentStatus) {
  return useQuery({
    queryKey: ['students', orgId, 'count', status],
    queryFn: () => api.get<Page<StudentSummary>>(`/orgs/${orgId}/students`, { status, size: 1 }),
    select: (p) => p.total,
  });
}

function BatchesDialog({ student, onClose }: { student: Student | null; onClose: () => void }) {
  const { orgId, centerLabel } = useOrg();
  const qc = useQueryClient();
  const [centerId, setCenterId] = useState<string>('');
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const centers = useCenterOptions(orgId);
  const current = centerId || student?.center.id || '';
  const batches = useBatchOptions(orgId, current || undefined);
  const selected = centerId || batchIds.length ? batchIds : (student?.batches.map((b) => b.id) ?? []);
  const save = useMutation({
    mutationFn: () => api.put(`/orgs/${orgId}/students/${student!.id}/batches`, { centerId: current, batchIds: selected }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['students', orgId] }); close(); },
    onError: (e) => setError(errorMessage(e)),
  });
  const close = () => { setCenterId(''); setBatchIds([]); setError(null); onClose(); };
  return (
    <Dialog open={!!student} onClose={close} maxWidth="xs" fullWidth>
      <DialogTitle>Batches · Transfer</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <FormControl>
            <InputLabel id="move-center-label">{centerLabel}</InputLabel>
            <Select labelId="move-center-label" label={centerLabel} value={current} onChange={(e) => { setCenterId(e.target.value); setBatchIds([]); }}>
              {(centers.data ?? []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              {emptyOption(centers.data, `No ${centerLabel.toLowerCase()} set up yet`, centers)}
            </Select>
          </FormControl>
          <FormControl>
            <InputLabel id="move-batch-label">Batch</InputLabel>
            <Select multiple labelId="move-batch-label" label="Batch" value={selected}
              onChange={(e) => setBatchIds(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}>
              {(batches.data ?? []).map((b) => <MenuItem key={b.id} value={b.id}>{b.name}</MenuItem>)}
              {emptyOption(batches.data, `No batches in this ${centerLabel.toLowerCase()} yet`, batches)}
            </Select>
          </FormControl>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Cancel</Button>
        <Button variant="contained" disabled={!selected.length || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

function DeregisterDialog({ student, onClose }: { student: StudentSummary | null; onClose: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const close = () => { setReason(''); setError(null); onClose(); };
  const save = useMutation({
    mutationFn: () => api.post(`/orgs/${orgId}/students/${student!.id}/deregister`, { reason: reason.trim() }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['students', orgId] }); qc.invalidateQueries({ queryKey: ['dashboard', orgId] }); close(); },
    onError: (e) => setError(errorMessage(e)),
  });
  return (
    <Dialog open={!!student} onClose={close} maxWidth="xs" fullWidth>
      <DialogTitle>Deregistration</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField sx={{ mt: 1 }} label="Reason" required multiline minRows={3} value={reason}
          onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 500 }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Cancel</Button>
        <Button color="error" variant="contained" disabled={!reason.trim() || save.isPending} onClick={() => save.mutate()}>Deregister</Button>
      </DialogActions>
    </Dialog>
  );
}


const PAGE_SIZE = 10;

export function StudentsPage() {
  const { orgId, can, centerLabel, access } = useOrg();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const manage = can('STUDENT', 'MANAGE');
  const viewAttendance = can('ATTENDANCE');
  const phone = useIsPhone();
  const [status, setStatus] = useState<StudentStatus>('ACTIVE');
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [page, setPage] = useState(0);
  const q = useDebounced(search);
  const [filter, setFilter] = useState({ centerId: '', batchId: '' });
  const [draft, setDraft] = useState({ centerId: '', batchId: '' });
  const [filterEl, setFilterEl] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; student?: Student }>({ open: false });
  const [menu, setMenu] = useState<{ el: HTMLElement; row: StudentSummary } | null>(null);
  const [batchesFor, setBatchesFor] = useState<Student | null>(null);
  const [deregFor, setDeregFor] = useState<StudentSummary | null>(null);
  const [attendanceFor, setAttendanceFor] = useState<StudentSummary | null>(null);
  const [tagsFor, setTagsFor] = useState<Student | null>(null);
  const [cardFor, setCardFor] = useState<Student | null>(null);
  const [transferFor, setTransferFor] = useState<Student | null>(null);
  const [rateFor, setRateFor] = useState<StudentSummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  // Bulk actions work on the Active and Inactive tabs; the selection belongs to the page that is on screen.
  const selectable = manage && (status === 'ACTIVE' || status === 'INACTIVE');
  const centers = useCenterOptions(orgId);
  const draftCenter = access.centerId ?? draft.centerId;
  const draftBatches = useBatchOptions(orgId, draftCenter || undefined);

  // The top-bar search sends ?search=…; pick it up when it changes while this page is open.
  const urlSearch = params.get('search') ?? '';
  useEffect(() => { setSearch(urlSearch); setPage(0); }, [urlSearch]);

  const active = useStudentCount(orgId, 'ACTIVE');
  const submitted = useStudentCount(orgId, 'SUBMITTED');
  const inactive = useStudentCount(orgId, 'INACTIVE');
  const list = useQuery({
    queryKey: ['students', orgId, status, q, filter.centerId, filter.batchId, page, PAGE_SIZE],
    queryFn: () => api.get<Page<StudentSummary>>(`/orgs/${orgId}/students`, {
      status, search: q, centerId: filter.centerId, batchId: filter.batchId, page, size: PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
  });

  const loadFull = (id: string) => api.get<Student>(`/orgs/${orgId}/students/${id}`);
  const approve = useMutation({
    mutationFn: (id: string) => api.post(`/orgs/${orgId}/students/${id}/approve`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['students', orgId] }),
    onError: (e) => setActionError(errorMessage(e)),
  });

  async function act(action: string, row: StudentSummary) {
    setMenu(null);
    setActionError(null);
    try {
      if (action === 'profile') navigate(`/org/${orgId}/students/${row.id}`);
      if (action === 'injuries') navigate(`/org/${orgId}/students/${row.id}?tab=injuries`);
      if (action === 'history') navigate(`/org/${orgId}/students/${row.id}?tab=history`);
      if (action === 'tags') setTagsFor(await loadFull(row.id));
      if (action === 'idcard') setCardFor(await loadFull(row.id));
      if (action === 'transfer') setTransferFor(await loadFull(row.id));
      if (action === 'edit') setDialog({ open: true, student: await loadFull(row.id) });
      if (action === 'batches') setBatchesFor(await loadFull(row.id));
      if (action === 'deregister') setDeregFor(row);
      if (action === 'approve') approve.mutate(row.id);
      if (action === 'attendance') setAttendanceFor(row);
      if (action === 'rate') setRateFor(row);
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  const onSearch = (v: string) => {
    setSearch(v);
    setPage(0);
    setSelected([]);
    // Keep ?search= in step with the box so the top-bar search and this box never fight.
    const next = new URLSearchParams(params);
    if (v) next.set('search', v); else next.delete('search');
    setParams(next, { replace: true });
  };
  const items = list.data?.items ?? [];
  const allOnPage = items.length > 0 && items.every((s) => selected.includes(s.id));

  const selectionBar = (
    <Stack direction="row" spacing={{ xs: 1, md: 2 }} alignItems="center"
      sx={{ bgcolor: alpha(BRAND.primary, 0.08), borderRadius: 2, px: 2, py: 1, width: '100%', whiteSpace: 'nowrap' }}>
      <Typography fontWeight={500} color="primary">{selected.length} selected</Typography>
      <Box sx={{ flexGrow: 1 }} />
      <Button onClick={() => setSelected([])}>Clear</Button>
      <Button variant="contained" onClick={() => setBulkOpen(true)}>Bulk action</Button>
    </Stack>
  );

  return (
    <>
      <PageHeader
        title="Students"
        subtitle="Manage and view student details, status and records"
        actions={manage && <HeaderButton icon={<FileUploadOutlinedIcon />} onClick={() => setImportOpen(true)}>Import Students</HeaderButton>}
      />
      {actionError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError(null)}>{actionError}</Alert>}
      <TableCard
        toolbarLeft={selected.length ? undefined : (
          <Segmented value={status} onChange={(v) => { setStatus(v); setPage(0); setSelected([]); }}
            options={[
              { value: 'ACTIVE', label: `Active (${active.data ?? 0})` },
              { value: 'SUBMITTED', label: `Submitted (${submitted.data ?? 0})` },
              { value: 'INACTIVE', label: `Inactive (${inactive.data ?? 0})` },
            ]} />
        )}
        toolbar={selected.length ? selectionBar : undefined}
        search={search}
        onSearch={onSearch}
        onFilter={(e) => { setDraft(filter); setFilterEl(e.currentTarget); }}
        filterActive={!!(filter.centerId || filter.batchId)}
        onAdd={manage ? () => setDialog({ open: true }) : undefined}
        addLabel="Add Student"
        footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={(p) => { setPage(p); setSelected([]); }} />}
      >
        {list.isLoading ? <Loading /> : !items.length ? <EmptyState text="No students found." /> : (
          <Table>
            <TableHead>
              <TableRow>
                {selectable && (
                  <TableCell padding="checkbox" sx={{ pl: 2 }}>
                    <Checkbox size="small" inputProps={{ 'aria-label': 'Select all students on this page' }}
                      checked={allOnPage} indeterminate={selected.length > 0 && !allOnPage}
                      onChange={(e) => setSelected(e.target.checked ? items.map((s) => s.id) : [])} />
                  </TableCell>
                )}
                <TableCell sx={{ pl: selectable ? 1 : 4 }}>Student Name</TableCell>
                <TableCell align="center">ID</TableCell>
                <TableCell align="center">{centerLabel} Name</TableCell>
                <TableCell align="center">Batch</TableCell>
                <TableCell align="center">Age</TableCell>
                <TableCell align="center">Grade</TableCell>
                <TableCell align="center">Email</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((s) => (
                <TableRow key={s.id} hover selected={selected.includes(s.id)}>
                  {selectable && (
                    <TableCell padding="checkbox" sx={{ pl: 2 }}>
                      <Checkbox size="small" inputProps={{ 'aria-label': `Select ${s.firstName}` }} checked={selected.includes(s.id)}
                        onChange={(e) => setSelected((cur) => (e.target.checked ? [...cur, s.id] : cur.filter((x) => x !== s.id)))} />
                    </TableCell>
                  )}
                  <TableCell sx={{ pl: selectable ? 1 : 4 }}>
                    <Link component={RouterLink} to={`/org/${orgId}/students/${s.id}`} underline="hover" color="inherit">
                      {s.firstName} {s.lastName ?? ''}
                    </Link>
                  </TableCell>
                  <TableCell align="center">{s.studentNo}</TableCell>
                  <TableCell align="center">{s.center.name}</TableCell>
                  <TableCell align="center">{s.batches.map((b) => b.name).join(', ') || '-'}</TableCell>
                  <TableCell align="center">{s.age != null ? `${s.age} ${s.age === 1 ? 'Year' : 'Years'}` : '-'}</TableCell>
                  <TableCell align="center">{s.grade ?? '-'}</TableCell>
                  <TableCell align="center" sx={{ wordBreak: 'break-all' }}>{s.email ?? 'N/A'}</TableCell>
                  <TableCell align="center">
                    {phone ? (
                      <Button variant="outlined" startIcon={<MoreVertIcon />} aria-label={`Actions for ${s.firstName}`}
                        onClick={(e) => setMenu({ el: e.currentTarget, row: s })}>Actions</Button>
                    ) : (
                      <IconButton size="small" aria-label={`Actions for ${s.firstName}`} onClick={(e) => setMenu({ el: e.currentTarget, row: s })}>
                        <MoreVertIcon fontSize="small" />
                      </IconButton>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>

      <FilterPopover anchorEl={filterEl} onClose={() => setFilterEl(null)}
        onApply={() => { setFilter(draft); setPage(0); setSelected([]); setFilterEl(null); }}
        onClear={() => { const none = { centerId: '', batchId: '' }; setDraft(none); setFilter(none); setPage(0); setFilterEl(null); }}>
        {!access.centerId && (
          <TextField select label={centerLabel} value={draft.centerId} onChange={(e) => setDraft({ centerId: e.target.value, batchId: '' })}>
            <MenuItem value="">All</MenuItem>
            {(centers.data ?? []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            {emptyOption(centers.data, `No ${centerLabel.toLowerCase()} set up yet`, centers)}
          </TextField>
        )}
        <TextField select label="Batch" value={draft.batchId} disabled={!draftCenter}
          helperText={draftCenter ? undefined : `Choose a ${centerLabel.toLowerCase()} first`}
          onChange={(e) => setDraft({ ...draft, batchId: e.target.value })}>
          <MenuItem value="">All</MenuItem>
          {(draftBatches.data ?? []).map((b) => <MenuItem key={b.id} value={b.id}>{b.name}</MenuItem>)}
          {emptyOption(draftBatches.data, `No batches in this ${centerLabel.toLowerCase()} yet`, draftBatches)}
        </TextField>
      </FilterPopover>

      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => menu && act('profile', menu.row)}>Profile</MenuItem>
        {manage && menu?.row.status === 'SUBMITTED' && <MenuItem onClick={() => act('approve', menu.row)}>Approve</MenuItem>}
        {manage && <MenuItem onClick={() => menu && act('edit', menu.row)}>Edit</MenuItem>}
        {manage && <MenuItem onClick={() => menu && act('batches', menu.row)}>Batches</MenuItem>}
        {manage && <MenuItem onClick={() => menu && act('transfer', menu.row)}>Transfer Student</MenuItem>}
        {viewAttendance && <MenuItem onClick={() => menu && act('attendance', menu.row)}>Attendance</MenuItem>}
        {manage && <MenuItem onClick={() => menu && act('tags', menu.row)}>Tag Student</MenuItem>}
        {manage && <MenuItem onClick={() => menu && act('rate', menu.row)}>Rate Student</MenuItem>}
        <MenuItem onClick={() => menu && act('injuries', menu.row)}>Injury Log</MenuItem>
        <MenuItem onClick={() => menu && act('history', menu.row)}>Student History</MenuItem>
        <MenuItem onClick={() => menu && act('idcard', menu.row)}>ID Card</MenuItem>
        {manage && <MenuItem onClick={() => menu && act('deregister', menu.row)} sx={{ color: 'error.main' }}>Deregistration</MenuItem>}
      </Menu>

      <StudentDialog open={dialog.open} student={dialog.student} onClose={() => setDialog({ open: false })} />
      <BatchesDialog student={batchesFor} onClose={() => setBatchesFor(null)} />
      <DeregisterDialog student={deregFor} onClose={() => setDeregFor(null)} />
      <StudentMonthDialog student={attendanceFor} onClose={() => setAttendanceFor(null)} />
      <TagsDialog student={tagsFor} onClose={() => setTagsFor(null)} />
      {rateFor && <RateStudentDialog student={{ id: rateFor.id, name: `${rateFor.firstName} ${rateFor.lastName ?? ''}`.trim() }} onClose={() => setRateFor(null)} />}
      <IdCardDialog student={cardFor} onClose={() => setCardFor(null)} />
      <TransferDialog student={transferFor} onClose={() => setTransferFor(null)} />
      <BulkDialog open={bulkOpen} status={status} ids={selected} onClose={() => setBulkOpen(false)}
        onDone={() => { setBulkOpen(false); setSelected([]); }} />
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </>
  );
}
