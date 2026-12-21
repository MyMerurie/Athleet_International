import { useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  Grid2 as Grid, IconButton, MenuItem, Popover, Stack, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DateRangeOutlinedIcon from '@mui/icons-material/DateRangeOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import type {
  Expense, ExpenseListResponse, ExpenseStatus, FileUploadResponse, Option, StaffOption,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useOrg } from '../org/OrgContext';
import { BRAND } from '../theme';
import {
  ConfirmDialog, FilterPopover, HeaderButton, PageHeader, Panel,
  SearchBox, SquarePagination, StatusPill, type Tone,
} from '../components/common';
import { Loading } from '../App';
import { today } from './attendance/shared';
import { Table } from '../components/Table';

const STATUS_LABEL: Record<ExpenseStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

const STATUS_TONE: Record<ExpenseStatus, Tone> = {
  PENDING: 'orange',
  APPROVED: 'green',
  REJECTED: 'red',
};

function formatAmount(value: number) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value ?? 0);
}

interface TileProps {
  label: string;
  value: string | number;
  bg: string;
  border: string;
  accent: string;
  selected?: boolean;
  onClick?: () => void;
}

function SummaryTile({ label, value, bg, border, accent, selected, onClick }: TileProps) {
  return (
    <Box
      onClick={onClick}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 2,
        py: 1.5,
        borderRadius: 1,
        bgcolor: bg,
        border: `1px solid ${selected ? accent : border}`,
        boxShadow: selected ? `0 0 0 1px ${accent}` : BRAND.cardShadow,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'box-shadow 0.15s ease',
      }}
    >
      <Box
        sx={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          bgcolor: '#fff',
          display: 'grid',
          placeItems: 'center',
          color: accent,
          flexShrink: 0,
        }}
      >
        <GroupsOutlinedIcon sx={{ fontSize: 18 }} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 11.5, color: BRAND.text, fontWeight: 500, whiteSpace: 'nowrap' }}>
          {label}
        </Typography>
        <Typography sx={{ fontSize: 21, fontWeight: 700, color: accent, lineHeight: 1.25 }}>
          {value}
        </Typography>
      </Box>
    </Box>
  );
}

interface ExpenseFormState {
  expenseDate: string;
  title: string;
  category: string;
  amount: string;
  staffUserId: string;
  centerId: string;
  description: string;
  receiptFileId: string;
}

function ExpenseFormDialog({
  orgId,
  centerLabel,
  centerRestrictedId,
  staffOptions,
  categories,
  canActForOthers,
  editing,
  onClose,
  onSaved,
}: {
  orgId: string;
  centerLabel: string;
  centerRestrictedId?: string;
  staffOptions: StaffOption[];
  categories: string[];
  canActForOthers: boolean;
  editing: Expense | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [form, setForm] = useState<ExpenseFormState>(() =>
    editing
      ? {
          expenseDate: editing.expenseDate,
          title: editing.title,
          category: editing.category,
          amount: String(editing.amount),
          staffUserId: editing.staffUserId,
          centerId: editing.centerId ?? '',
          description: editing.description ?? '',
          receiptFileId: editing.receiptFileId ?? '',
        }
      : {
          expenseDate: today(),
          title: '',
          category: categories[0] ?? '',
          amount: '',
          staffUserId: user?.id ?? staffOptions[0]?.id ?? '',
          centerId: centerRestrictedId ?? '',
          description: '',
          receiptFileId: '',
        },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [uploading, setUploading] = useState(false);

  // Keep a saved category selectable even if it is no longer on the offered list.
  const categoryOptions = form.category && !categories.includes(form.category) ? [...categories, form.category] : categories;
  const staffChoices = canActForOthers ? staffOptions : staffOptions.filter((s) => s.id === user?.id);

  const centersQuery = useQuery({
    queryKey: ['center-options', orgId],
    queryFn: () => api.get<Option[]>(`/orgs/${orgId}/centers/options`),
    enabled: !centerRestrictedId,
  });

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        expenseDate: form.expenseDate,
        title: form.title.trim(),
        category: form.category.trim(),
        amount: Number(form.amount),
        staffUserId: form.staffUserId || undefined,
        centerId: form.centerId || undefined,
        description: form.description.trim() || undefined,
        receiptFileId: form.receiptFileId || undefined,
      };
      return editing
        ? api.put<Expense>(`/orgs/${orgId}/expenses/${editing.id}`, payload)
        : api.post<Expense>(`/orgs/${orgId}/expenses`, payload);
    },
    onSuccess: () => onSaved(),
    onError: (e) => {
      setErrors(fieldErrors(e));
      setErr(errorMessage(e));
    },
  });

  async function handleReceiptUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.upload<FileUploadResponse>(`/orgs/${orgId}/files`, fd, { purpose: 'EXPENSE_RECEIPT' });
      setForm((f) => ({ ...f, receiptFileId: res.id }));
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{editing ? 'Edit Expense' : 'Add Expense'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Date"
                type="date"
                fullWidth
                required
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                error={!!errors.expenseDate}
                helperText={errors.expenseDate}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today() } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Amount"
                type="number"
                fullWidth
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                error={!!errors.amount}
                helperText={errors.amount}
                slotProps={{ htmlInput: { min: 0.01, step: '0.01' } }}
              />
            </Grid>
          </Grid>

          <TextField
            label="Expense Title"
            fullWidth
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            error={!!errors.title}
            helperText={errors.title}
          />

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Category"
                fullWidth
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                error={!!errors.category}
                helperText={errors.category}
              >
                {categoryOptions.map((c) => (
                  <MenuItem key={c} value={c}>{c}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Staff"
                fullWidth
                value={form.staffUserId}
                disabled={!canActForOthers}
                onChange={(e) => setForm({ ...form, staffUserId: e.target.value })}
                error={!!errors.staffUserId}
                helperText={errors.staffUserId}
              >
                {staffChoices.map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>

          {!centerRestrictedId && (centersQuery.data?.length ?? 0) > 0 && (
            <TextField
              select
              label={`${centerLabel} (optional)`}
              fullWidth
              value={form.centerId}
              onChange={(e) => setForm({ ...form, centerId: e.target.value })}
            >
              <MenuItem value="">All / Head Office</MenuItem>
              {centersQuery.data?.map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
              ))}
            </TextField>
          )}

          <TextField
            label="Description (optional)"
            fullWidth
            multiline
            minRows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            error={!!errors.description}
            helperText={errors.description}
          />

          <Stack direction="row" spacing={1.5} alignItems="center">
            <Button
              component="label"
              variant="outlined"
              size="small"
              startIcon={<UploadFileIcon />}
              disabled={uploading}
            >
              {uploading ? 'Uploading...' : form.receiptFileId ? 'Replace Receipt' : 'Upload Receipt (optional)'}
              <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleReceiptUpload(e.target.files?.[0])}
              />
            </Button>
            {form.receiptFileId && (
              <Button size="small" color="inherit" onClick={() => setForm({ ...form, receiptFileId: '' })}>
                Remove
              </Button>
            )}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={save.isPending || uploading || !form.title.trim() || !form.category || !form.amount || !form.expenseDate}
          onClick={() => { setErr(''); save.mutate(); }}
        >
          {save.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Submit Expense'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function ExpenseDetailDialog({
  expense,
  currency,
  fmtDate,
  fmtDateTime,
  onClose,
}: {
  expense: Expense;
  currency: string;
  fmtDate: (v?: string | null) => string;
  fmtDateTime: (v?: string | null) => string;
  onClose: () => void;
}) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Expense Details</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6" sx={{ fontWeight: 700 }}>{expense.title}</Typography>
            <StatusPill label={STATUS_LABEL[expense.status]} tone={STATUS_TONE[expense.status]} />
          </Stack>
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 6 }}>
              <Typography variant="caption" color="text.secondary">Date</Typography>
              <Typography variant="body2">{fmtDate(expense.expenseDate)}</Typography>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Typography variant="caption" color="text.secondary">Amount ({currency})</Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatAmount(expense.amount)}</Typography>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Typography variant="caption" color="text.secondary">Category</Typography>
              <Typography variant="body2">{expense.category}</Typography>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Typography variant="caption" color="text.secondary">Staff</Typography>
              <Typography variant="body2">{expense.staffName}</Typography>
            </Grid>
            {expense.centerName && (
              <Grid size={{ xs: 6 }}>
                <Typography variant="caption" color="text.secondary">Location</Typography>
                <Typography variant="body2">{expense.centerName}</Typography>
              </Grid>
            )}
          </Grid>
          {expense.description && (
            <Box>
              <Typography variant="caption" color="text.secondary">Description</Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{expense.description}</Typography>
            </Box>
          )}
          {expense.reviewedAt && (
            <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <Typography variant="caption" color="text.secondary">
                Reviewed by {expense.reviewedByName ?? 'Admin'} on {fmtDateTime(expense.reviewedAt)}
              </Typography>
              {expense.rejectionReason && (
                <Typography variant="body2" color="error.main" sx={{ mt: 0.5 }}>
                  Reason: {expense.rejectionReason}
                </Typography>
              )}
            </Box>
          )}
          {expense.receiptUrl && (
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Receipt</Typography>
              <Box
                component="img"
                src={expense.receiptUrl}
                alt="Expense receipt"
                sx={{ maxWidth: '100%', maxHeight: 260, borderRadius: 1.5, border: '1px solid #E2E8F0' }}
              />
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export function ExpensePage() {
  const { orgId, access, can, centerLabel, fmtDate, fmtDateTime } = useOrg();
  const currency = access.organization.currency || 'INR';
  const restrictedCenterId = access.centerId ?? undefined;
  const canManage = can('EXPENSE', 'MANAGE');
  const qc = useQueryClient();

  const [staffUserId, setStaffUserId] = useState('');
  const [status, setStatus] = useState<ExpenseStatus | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [dateAnchor, setDateAnchor] = useState<HTMLElement | null>(null);
  const [page, setPage] = useState(0);
  const size = 20;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [viewing, setViewing] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [actionErr, setActionErr] = useState('');

  const staffQuery = useQuery({
    queryKey: ['expense-staff-options', orgId],
    queryFn: () => api.get<StaffOption[]>(`/orgs/${orgId}/expenses/staff-options`),
  });

  const categoriesQuery = useQuery({
    queryKey: ['expense-categories', orgId],
    queryFn: () => api.get<string[]>(`/orgs/${orgId}/expenses/categories`),
  });

  const listQuery = useQuery({
    queryKey: ['expenses', orgId, staffUserId, status, fromDate, toDate, search, page],
    queryFn: () =>
      api.get<ExpenseListResponse>(`/orgs/${orgId}/expenses`, {
        staffUserId: staffUserId || undefined,
        status: status || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        search: search || undefined,
        page,
        size,
      }),
  });

  const delMutation = useMutation({
    mutationFn: (id: string) => api.del(`/orgs/${orgId}/expenses/${id}`),
    onSuccess: () => {
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ['expenses', orgId] });
    },
    onError: (e) => {
      setDeleting(null);
      setActionErr(errorMessage(e));
    },
  });

  async function handleExport() {
    setActionErr('');
    try {
      const blob = await api.download(`/orgs/${orgId}/expenses/export`, {
        staffUserId: staffUserId || undefined,
        status: status || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        search: search || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'expenses.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setActionErr(errorMessage(e));
    }
  }

  if ((listQuery.isLoading && !listQuery.data) || categoriesQuery.isLoading) return <Loading />;

  const items = listQuery.data?.page.items ?? [];
  const total = listQuery.data?.page.total ?? 0;
  const summary = listQuery.data?.summary ?? {
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    pendingAmount: 0,
    approvedAmount: 0,
    rejectedAmount: 0,
  };

  const allSelected = items.length > 0 && items.every((i) => selectedIds.includes(i.id));

  function toggleAll(checked: boolean) {
    setSelectedIds(checked ? items.map((i) => i.id) : []);
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <Box>
      <PageHeader
        title="Expense"
        subtitle="Track, manage and monitor all expenses"
        actions={
          <HeaderButton icon={<FileUploadOutlinedIcon />} onClick={handleExport}>
            Export
          </HeaderButton>
        }
      />

      {actionErr && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionErr('')}>
          {actionErr}
        </Alert>
      )}

      {/* Filter row matching Figma */}
      <Stack
        direction="row"
        spacing={1.5}
        justifyContent="flex-end"
        alignItems="center"
        flexWrap="wrap"
        useFlexGap
        sx={{ mb: 2.5 }}
      >
        <TextField
          select
          size="small"
          fullWidth={false}
          value={staffUserId}
          onChange={(e) => { setStaffUserId(e.target.value); setPage(0); }}
          sx={{
            minWidth: 170,
            bgcolor: '#fff',
            borderRadius: 1.5,
            boxShadow: BRAND.cardShadow,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: BRAND.border },
          }}
          SelectProps={{ displayEmpty: true }}
        >
          <MenuItem value="">All Staff</MenuItem>
          {staffQuery.data?.map((s) => (
            <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
          ))}
        </TextField>

        <TextField
          select
          size="small"
          fullWidth={false}
          value={status}
          onChange={(e) => { setStatus(e.target.value as ExpenseStatus | ''); setPage(0); }}
          sx={{
            minWidth: 150,
            bgcolor: '#fff',
            borderRadius: 1.5,
            boxShadow: BRAND.cardShadow,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: BRAND.border },
          }}
          SelectProps={{ displayEmpty: true }}
        >
          <MenuItem value="">Status</MenuItem>
          <MenuItem value="PENDING">Pending</MenuItem>
          <MenuItem value="APPROVED">Approved</MenuItem>
          <MenuItem value="REJECTED">Rejected</MenuItem>
        </TextField>

        <Tooltip title="Search & Filters">
          <IconButton
            aria-label="Search & Filters"
            onClick={(e) => { setDraftSearch(search); setFilterAnchor(e.currentTarget); }}
            sx={{
              width: 40,
              height: 40,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              boxShadow: '0 4px 10px rgba(42,108,179,0.28)',
              '&:hover': { bgcolor: 'primary.dark' },
            }}
          >
            <FilterAltOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <Tooltip title="Date Range">
          <IconButton
            aria-label="Date Range"
            onClick={(e) => { setDraftFrom(fromDate); setDraftTo(toDate); setDateAnchor(e.currentTarget); }}
            sx={{
              width: 40,
              height: 40,
              bgcolor: BRAND.red,
              color: '#fff',
              boxShadow: '0 4px 10px rgba(231,76,60,0.32)',
              '&:hover': { bgcolor: '#DC2626' },
            }}
          >
            <DateRangeOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>

      <FilterPopover
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        onApply={() => { setSearch(draftSearch); setPage(0); setFilterAnchor(null); }}
        onClear={() => { setDraftSearch(''); setSearch(''); setPage(0); setFilterAnchor(null); }}
      >
        <SearchBox value={draftSearch} onChange={setDraftSearch} placeholder="Search title, category, staff" />
      </FilterPopover>

      <Popover
        open={!!dateAnchor}
        anchorEl={dateAnchor}
        onClose={() => setDateAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { p: 2, width: 260, borderRadius: 2 } } }}
      >
        <Stack spacing={1.5}>
          <TextField
            label="From Date"
            type="date"
            size="small"
            value={draftFrom}
            onChange={(e) => setDraftFrom(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="To Date"
            type="date"
            size="small"
            value={draftTo}
            onChange={(e) => setDraftTo(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Stack direction="row" spacing={1} justifyContent="flex-end">
            <Button
              size="small"
              onClick={() => { setDraftFrom(''); setDraftTo(''); setFromDate(''); setToDate(''); setPage(0); setDateAnchor(null); }}
            >
              Clear
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={() => { setFromDate(draftFrom); setToDate(draftTo); setPage(0); setDateAnchor(null); }}
            >
              Apply
            </Button>
          </Stack>
        </Stack>
      </Popover>

      {/* 6 Summary Tiles */}
      <Grid container spacing={1.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <SummaryTile
            label="Pending Expense"
            value={summary.pendingCount}
            bg="#FFE8CC"
            border="#F59E0B"
            accent={BRAND.orange}
            selected={status === 'PENDING'}
            onClick={() => { setStatus((s) => (s === 'PENDING' ? '' : 'PENDING')); setPage(0); }}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <SummaryTile
            label="Approved Expense"
            value={summary.approvedCount}
            bg="#DCEBFA"
            border="#60A5FA"
            accent={BRAND.primary}
            selected={status === 'APPROVED'}
            onClick={() => { setStatus((s) => (s === 'APPROVED' ? '' : 'APPROVED')); setPage(0); }}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <SummaryTile
            label="Rejected Expense"
            value={summary.rejectedCount}
            bg="#FADAE7"
            border="#F472B6"
            accent={BRAND.pink}
            selected={status === 'REJECTED'}
            onClick={() => { setStatus((s) => (s === 'REJECTED' ? '' : 'REJECTED')); setPage(0); }}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <SummaryTile
            label="Pending Amount"
            value={formatAmount(summary.pendingAmount)}
            bg="#C8F2D6"
            border="#4ADE80"
            accent="#15803D"
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <SummaryTile
            label="Approved Amount"
            value={formatAmount(summary.approvedAmount)}
            bg="#FDE2DF"
            border="#F87171"
            accent={BRAND.red}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <SummaryTile
            label="Rejected Amount"
            value={formatAmount(summary.rejectedAmount)}
            bg="#D5DCE6"
            border="#94A3B8"
            accent="#475569"
          />
        </Grid>
      </Grid>

      {/* Expense List Card */}
      <Panel>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ px: 2.5, py: 2 }}
        >
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Expense List
          </Typography>
          {canManage && items.length > 0 && (
            <Button
              variant="contained"
              color="secondary"
              startIcon={<AddIcon />}
              onClick={() => { setEditing(null); setFormOpen(true); }}
            >
              Add Expense
            </Button>
          )}
        </Stack>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={allSelected}
                    indeterminate={selectedIds.length > 0 && !allSelected}
                    onChange={(e) => toggleAll(e.target.checked)}
                    disabled={items.length === 0}
                  />
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Expense Title</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Category</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Staff</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Amount ({currency})</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} sx={{ py: 8, textAlign: 'center', borderBottom: 'none' }}>
                    <Stack spacing={1.25} alignItems="center">
                      <DescriptionOutlinedIcon sx={{ fontSize: 64, color: '#CBD5E1' }} />
                      <Typography sx={{ fontSize: 18, fontWeight: 700, color: BRAND.primary }}>
                        No Data Available
                      </Typography>
                      <Typography variant="body2" sx={{ color: BRAND.muted, fontSize: 12.5 }}>
                        There are no expenses found for the selected filters
                      </Typography>
                      {canManage && (
                        <Button
                          variant="contained"
                          color="secondary"
                          startIcon={<AddIcon />}
                          onClick={() => { setEditing(null); setFormOpen(true); }}
                          sx={{ mt: 1, fontWeight: 600 }}
                        >
                          Add Expense
                        </Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ) : (
                items.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleOne(row.id)}
                      />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {fmtDate(row.expenseDate)}
                    </TableCell>
                    <TableCell data-primary>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>{row.title}</Typography>
                        {row.receiptUrl && (
                          <Tooltip title="Has receipt">
                            <ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell>{row.category}</TableCell>
                    <TableCell>{row.staffName}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{formatAmount(row.amount)}</TableCell>
                    <TableCell>
                      <StatusPill label={STATUS_LABEL[row.status]} tone={STATUS_TONE[row.status]} />
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="View details">
                        <IconButton size="small" onClick={() => setViewing(row)}>
                          <VisibilityOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {row.canEdit && (
                        <>
                          <Tooltip title="Edit">
                            <IconButton size="small" onClick={() => { setEditing(row); setFormOpen(true); }}>
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Delete">
                            <IconButton size="small" color="error" onClick={() => setDeleting(row)}>
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {total > size && (
          <Box sx={{ p: 2, display: 'flex', justifyContent: 'flex-end' }}>
            <SquarePagination page={page} size={size} total={total} onPage={setPage} />
          </Box>
        )}
      </Panel>

      {formOpen && (
        <ExpenseFormDialog
          orgId={orgId}
          centerLabel={centerLabel}
          centerRestrictedId={restrictedCenterId}
          staffOptions={staffQuery.data ?? []}
          categories={categoriesQuery.data ?? []}
          canActForOthers={can('REQUEST', 'MANAGE')}
          editing={editing}
          onClose={() => { setFormOpen(false); setEditing(null); }}
          onSaved={() => {
            setFormOpen(false);
            setEditing(null);
            qc.invalidateQueries({ queryKey: ['expenses', orgId] });
          }}
        />
      )}

      {viewing && (
        <ExpenseDetailDialog
          expense={viewing}
          currency={currency}
          fmtDate={fmtDate}
          fmtDateTime={fmtDateTime}
          onClose={() => setViewing(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Delete Expense"
        text={`Are you sure you want to delete "${deleting?.title}"?`}
        confirmLabel="Delete"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && delMutation.mutate(deleting.id)}
      />
    </Box>
  );
}
