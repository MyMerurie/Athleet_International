import { useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  Grid2 as Grid, IconButton, MenuItem, Stack, Tab, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';
import type {
  DeleteRequestItem, DeleteTargetType, Expense, ExpenseListResponse, ExpenseStatus,
  ItemRequestItem, Page, RequestStatus, StaffOption, TargetOption,
} from '../api/types';
import { useOrg } from '../org/OrgContext';
import {
  CountPill, EmptyState, PageHeader, Panel, SearchBox, SquarePagination,
  StatusPill, TypeChip, useDebounced, type Tone,
} from '../components/common';
import { Loading } from '../App';
import { Table } from '../components/Table';
import { PageTabs } from '../components/PageTabs';
import { useIsPhone } from '../components/useIsPhone';

const STATUS_LABEL: Record<RequestStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

const STATUS_TONE: Record<RequestStatus, Tone> = {
  PENDING: 'orange',
  APPROVED: 'green',
  REJECTED: 'red',
};

const TARGET_LABEL: Record<DeleteTargetType, string> = {
  STUDENT: 'Student',
  CENTER: 'Center',
  BATCH: 'Batch',
};

const TARGET_TONE: Record<DeleteTargetType, 'blue' | 'green' | 'orange'> = {
  STUDENT: 'blue',
  CENTER: 'green',
  BATCH: 'orange',
};

const OWN_REQUEST_NOTE = 'You cannot approve your own request. Someone else needs to approve it.';

function formatAmount(value: number) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value ?? 0);
}

function ExpenseReviewDialog({
  orgId,
  expense,
  currency,
  canManage,
  fmtDate,
  fmtDateTime,
  onClose,
  onReviewed,
}: {
  orgId: string;
  expense: Expense;
  currency: string;
  canManage: boolean;
  fmtDate: (v?: string | null) => string;
  fmtDateTime: (v?: string | null) => string;
  onClose: () => void;
  onReviewed: () => void;
}) {
  const [mode, setMode] = useState<'view' | 'reject'>('view');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  const review = useMutation({
    mutationFn: (approved: boolean) =>
      api.post<Expense>(`/orgs/${orgId}/requests/expenses/${expense.id}/review`, {
        approved,
        reason: approved ? undefined : reason.trim(),
      }),
    onSuccess: () => onReviewed(),
    onError: (e) => setErr(errorMessage(e)),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Expense Request</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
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
          </Grid>
          {expense.description && (
            <Box>
              <Typography variant="caption" color="text.secondary">Description</Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{expense.description}</Typography>
            </Box>
          )}
          {expense.receiptUrl && (
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Receipt</Typography>
              <Box
                component="img"
                src={expense.receiptUrl}
                alt="Expense receipt"
                sx={{ maxWidth: '100%', maxHeight: 240, borderRadius: 1.5, border: '1px solid #E2E8F0' }}
              />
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
          {canManage && expense.status === 'PENDING' && !expense.canApprove && (
            <Alert severity="info">{OWN_REQUEST_NOTE}</Alert>
          )}
          {mode === 'reject' && (
            <TextField
              label="Rejection Reason"
              required
              multiline
              minRows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              helperText="Minimum 3 characters"
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {canManage && expense.status === 'PENDING' && mode === 'view' && (
          <>
            <Button color="error" variant="outlined" onClick={() => setMode('reject')} disabled={review.isPending}>
              Reject
            </Button>
            {expense.canApprove && (
              <Button color="success" variant="contained" onClick={() => review.mutate(true)} disabled={review.isPending}>
                {review.isPending ? 'Saving...' : 'Approve'}
              </Button>
            )}
          </>
        )}
        {canManage && expense.status === 'PENDING' && mode === 'reject' && (
          <>
            <Button onClick={() => setMode('view')} disabled={review.isPending}>Back</Button>
            <Button
              color="error"
              variant="contained"
              disabled={review.isPending || reason.trim().length < 3}
              onClick={() => review.mutate(false)}
            >
              {review.isPending ? 'Rejecting...' : 'Confirm Reject'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

function CreateDeleteRequestDialog({
  orgId,
  centerLabel,
  onClose,
  onCreated,
}: {
  orgId: string;
  centerLabel: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [targetType, setTargetType] = useState<DeleteTargetType>('STUDENT');
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 250);
  const [targetId, setTargetId] = useState('');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  const targetsQuery = useQuery({
    queryKey: ['delete-targets', orgId, targetType, debounced],
    queryFn: () =>
      api.get<TargetOption[]>(`/orgs/${orgId}/requests/delete-targets`, {
        targetType,
        search: debounced || undefined,
      }),
  });

  const submit = useMutation({
    mutationFn: () =>
      api.post<DeleteRequestItem>(`/orgs/${orgId}/requests/deletes`, {
        targetType,
        targetId,
        reason: reason.trim(),
      }),
    onSuccess: () => onCreated(),
    onError: (e) => setErr(errorMessage(e)),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>New Delete Request</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField
            select
            label="Record Type"
            value={targetType}
            onChange={(e) => {
              setTargetType(e.target.value as DeleteTargetType);
              setTargetId('');
              setSearch('');
            }}
          >
            <MenuItem value="STUDENT">Student</MenuItem>
            <MenuItem value="CENTER">{centerLabel}</MenuItem>
            <MenuItem value="BATCH">Batch</MenuItem>
          </TextField>

          <TextField
            label={`Search ${targetType === 'CENTER' ? centerLabel : TARGET_LABEL[targetType]}`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type name to filter..."
          />

          <TextField
            select
            label={`Select ${targetType === 'CENTER' ? centerLabel : TARGET_LABEL[targetType]}`}
            required
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
          >
            {(targetsQuery.data ?? []).map((t) => (
              <MenuItem key={t.id} value={t.id}>{t.label}</MenuItem>
            ))}
          </TextField>

          <TextField
            label="Reason for Deletion"
            required
            multiline
            minRows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            helperText="Minimum 3 characters"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={submit.isPending || !targetId || reason.trim().length < 3}
          onClick={() => { setErr(''); submit.mutate(); }}
        >
          {submit.isPending ? 'Submitting...' : 'Submit Request'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function DeleteReviewDialog({
  orgId,
  item,
  centerLabel,
  canManage,
  fmtDateTime,
  onClose,
  onReviewed,
}: {
  orgId: string;
  item: DeleteRequestItem;
  centerLabel: string;
  canManage: boolean;
  fmtDateTime: (v?: string | null) => string;
  onClose: () => void;
  onReviewed: () => void;
}) {
  const [mode, setMode] = useState<'view' | 'reject'>('view');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  const review = useMutation({
    mutationFn: (approved: boolean) =>
      api.post<DeleteRequestItem>(`/orgs/${orgId}/requests/deletes/${item.id}/review`, {
        approved,
        reason: approved ? undefined : reason.trim(),
      }),
    onSuccess: () => onReviewed(),
    onError: (e) => setErr(errorMessage(e)),
  });

  const typeLabel = item.targetType === 'CENTER' ? centerLabel : TARGET_LABEL[item.targetType];
  const { can } = useOrg();
  const mayChangeRecord = can(item.targetType === 'STUDENT' ? 'STUDENT' : 'CENTER', 'MANAGE');

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Delete Request</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Stack direction="row" spacing={1} alignItems="center">
              <TypeChip label={typeLabel} tone={TARGET_TONE[item.targetType]} />
              <Typography variant="h6" sx={{ fontWeight: 700 }}>{item.targetLabel}</Typography>
            </Stack>
            <StatusPill label={STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />
          </Stack>
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 6 }}>
              <Typography variant="caption" color="text.secondary">Requested By</Typography>
              <Typography variant="body2">{item.requestedByName}</Typography>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Typography variant="caption" color="text.secondary">Requested On</Typography>
              <Typography variant="body2">{fmtDateTime(item.createdAt)}</Typography>
            </Grid>
          </Grid>
          <Box>
            <Typography variant="caption" color="text.secondary">Reason</Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{item.reason}</Typography>
          </Box>
          {item.status === 'PENDING' && canManage && (
            <Alert severity="info">
              {item.canApprove
                ? `Approving this request will ${item.targetType === 'STUDENT' ? 'deregister the student' : `deactivate the ${typeLabel.toLowerCase()}`}.`
                : mayChangeRecord
                  ? OWN_REQUEST_NOTE
                  : `Approving this needs permission to manage ${item.targetType === 'STUDENT' ? 'students' : 'classes and batches'}.`}
            </Alert>
          )}
          {item.reviewedAt && (
            <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <Typography variant="caption" color="text.secondary">
                Reviewed by {item.reviewedByName ?? 'Admin'} on {fmtDateTime(item.reviewedAt)}
              </Typography>
              {item.reviewNote && (
                <Typography variant="body2" color="error.main" sx={{ mt: 0.5 }}>
                  Note: {item.reviewNote}
                </Typography>
              )}
            </Box>
          )}
          {mode === 'reject' && (
            <TextField
              label="Rejection Reason"
              required
              multiline
              minRows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              helperText="Minimum 3 characters"
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {canManage && item.status === 'PENDING' && mode === 'view' && (
          <>
            <Button color="error" variant="outlined" onClick={() => setMode('reject')} disabled={review.isPending}>
              Reject
            </Button>
            {item.canApprove && (
              <Button color="success" variant="contained" onClick={() => review.mutate(true)} disabled={review.isPending}>
                {review.isPending ? 'Approving...' : 'Approve'}
              </Button>
            )}
          </>
        )}
        {canManage && item.status === 'PENDING' && mode === 'reject' && (
          <>
            <Button onClick={() => setMode('view')} disabled={review.isPending}>Back</Button>
            <Button
              color="error"
              variant="contained"
              disabled={review.isPending || reason.trim().length < 3}
              onClick={() => review.mutate(false)}
            >
              {review.isPending ? 'Rejecting...' : 'Confirm Reject'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

interface DraftItemLine {
  item: string;
  size: string;
  qty: string;
  desc: string;
}

function RaiseRequestDialog({
  orgId,
  onClose,
  onCreated,
}: {
  orgId: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [chosen, setRequestFor] = useState('');
  const typesQuery = useQuery({
    queryKey: ['item-request-types', orgId],
    queryFn: () => api.get<string[]>(`/orgs/${orgId}/requests/item-types`),
  });
  const types = typesQuery.data ?? [];
  const requestFor = chosen || types[0] || '';
  const [lines, setLines] = useState<DraftItemLine[]>([{ item: '', size: '', qty: '1', desc: '' }]);
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');

  const submit = useMutation({
    mutationFn: () =>
      api.post<ItemRequestItem>(`/orgs/${orgId}/requests/items`, {
        requestFor,
        notes: notes.trim() || undefined,
        items: lines.map((l) => ({
          item: l.item.trim(),
          size: l.size.trim() || undefined,
          qty: Math.max(1, Number(l.qty) || 1),
          desc: l.desc.trim() || undefined,
        })),
      }),
    onSuccess: () => onCreated(),
    onError: (e) => setErr(errorMessage(e)),
  });

  const valid = requestFor.trim().length > 0 && lines.every((l) => l.item.trim().length > 0 && Number(l.qty) >= 1);

  function updateLine(idx: number, patch: Partial<DraftItemLine>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Raise Request</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField
            select
            label="Request For"
            required
            value={requestFor}
            onChange={(e) => setRequestFor(e.target.value)}
          >
            {types.map((opt) => (
              <MenuItem key={opt} value={opt}>{opt}</MenuItem>
            ))}
          </TextField>

          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Request Items
            </Typography>
            <Stack spacing={1.5}>
              {lines.map((line, idx) => (
                <Grid container spacing={1.5} alignItems="center" key={idx}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      label="Item"
                      required
                      value={line.item}
                      onChange={(e) => updateLine(idx, { item: e.target.value })}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 2 }}>
                    <TextField
                      label="Size"
                      value={line.size}
                      onChange={(e) => updateLine(idx, { size: e.target.value })}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 2 }}>
                    <TextField
                      label="Qty"
                      type="number"
                      required
                      value={line.qty}
                      onChange={(e) => updateLine(idx, { qty: e.target.value })}
                      slotProps={{ htmlInput: { min: 1 } }}
                    />
                  </Grid>
                  <Grid size={{ xs: lines.length > 1 ? 10 : 12, sm: lines.length > 1 ? 3 : 4 }}>
                    <TextField
                      label="Desc"
                      value={line.desc}
                      onChange={(e) => updateLine(idx, { desc: e.target.value })}
                    />
                  </Grid>
                  {lines.length > 1 && (
                    <Grid size={{ xs: 2, sm: 1 }}>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Grid>
                  )}
                </Grid>
              ))}
            </Stack>
            <Button
              size="small"
              startIcon={<AddIcon />}
              sx={{ mt: 1.5 }}
              onClick={() => setLines((prev) => [...prev, { item: '', size: '', qty: '1', desc: '' }])}
            >
              ADD ANOTHER ITEM
            </Button>
          </Box>

          <TextField
            label="Notes"
            multiline
            minRows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={submit.isPending || !valid}
          onClick={() => { setErr(''); submit.mutate(); }}
        >
          {submit.isPending ? 'Submitting...' : 'Submit'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function ItemReviewDialog({
  orgId,
  item,
  canManage,
  fmtDateTime,
  onClose,
  onReviewed,
}: {
  orgId: string;
  item: ItemRequestItem;
  canManage: boolean;
  fmtDateTime: (v?: string | null) => string;
  onClose: () => void;
  onReviewed: () => void;
}) {
  const [mode, setMode] = useState<'view' | 'reject'>('view');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  const review = useMutation({
    mutationFn: (approved: boolean) =>
      api.post<ItemRequestItem>(`/orgs/${orgId}/requests/items/${item.id}/review`, {
        approved,
        reason: approved ? undefined : reason.trim(),
      }),
    onSuccess: () => onReviewed(),
    onError: (e) => setErr(errorMessage(e)),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Raised Request</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6" sx={{ fontWeight: 700 }}>{item.requestFor}</Typography>
            <StatusPill label={STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />
          </Stack>
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 6 }}>
              <Typography variant="caption" color="text.secondary">Requested By</Typography>
              <Typography variant="body2">{item.requestedByName}</Typography>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <Typography variant="caption" color="text.secondary">Requested On</Typography>
              <Typography variant="body2">{fmtDateTime(item.createdAt)}</Typography>
            </Grid>
          </Grid>

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
              Items ({item.items.length})
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Item</TableCell>
                  <TableCell>Size</TableCell>
                  <TableCell>Qty</TableCell>
                  <TableCell>Desc</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {item.items.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{l.item}</TableCell>
                    <TableCell>{l.size || '-'}</TableCell>
                    <TableCell>{l.qty}</TableCell>
                    <TableCell>{l.desc || '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>

          {canManage && item.status === 'PENDING' && !item.canApprove && (
            <Alert severity="info">{OWN_REQUEST_NOTE}</Alert>
          )}

          {item.notes && (
            <Box>
              <Typography variant="caption" color="text.secondary">Notes</Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{item.notes}</Typography>
            </Box>
          )}

          {item.reviewedAt && (
            <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <Typography variant="caption" color="text.secondary">
                Reviewed by {item.reviewedByName ?? 'Admin'} on {fmtDateTime(item.reviewedAt)}
              </Typography>
              {item.reviewNote && (
                <Typography variant="body2" color="error.main" sx={{ mt: 0.5 }}>
                  Note: {item.reviewNote}
                </Typography>
              )}
            </Box>
          )}

          {mode === 'reject' && (
            <TextField
              label="Rejection Reason"
              required
              multiline
              minRows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              helperText="Minimum 3 characters"
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {canManage && item.status === 'PENDING' && mode === 'view' && (
          <>
            <Button color="error" variant="outlined" onClick={() => setMode('reject')} disabled={review.isPending}>
              Reject
            </Button>
            {item.canApprove && (
              <Button color="success" variant="contained" onClick={() => review.mutate(true)} disabled={review.isPending}>
                {review.isPending ? 'Approving...' : 'Approve'}
              </Button>
            )}
          </>
        )}
        {canManage && item.status === 'PENDING' && mode === 'reject' && (
          <>
            <Button onClick={() => setMode('view')} disabled={review.isPending}>Back</Button>
            <Button
              color="error"
              variant="contained"
              disabled={review.isPending || reason.trim().length < 3}
              onClick={() => review.mutate(false)}
            >
              {review.isPending ? 'Rejecting...' : 'Confirm Reject'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

export function RequestPage() {
  const phone = useIsPhone();
  const { orgId, access, can, centerLabel, fmtDate, fmtDateTime } = useOrg();
  const currency = access.organization.currency || 'INR';
  const canManage = can('REQUEST', 'MANAGE');
  const qc = useQueryClient();

  const [tab, setTab] = useState<'expenses' | 'deletes' | 'items'>('expenses');

  // Expense Requests state
  const [expStaffId, setExpStaffId] = useState('');
  const [expStatus, setExpStatus] = useState<ExpenseStatus | ''>('PENDING');
  const [expSearch, setExpSearch] = useState('');
  const expSearchDebounced = useDebounced(expSearch, 250);
  const [expPage, setExpPage] = useState(0);
  const [reviewingExpense, setReviewingExpense] = useState<Expense | null>(null);

  // Delete Requests state
  const [delType, setDelType] = useState<DeleteTargetType | ''>('');
  const [delStatus, setDelStatus] = useState<RequestStatus | ''>('PENDING');
  const [delSearch, setDelSearch] = useState('');
  const delSearchDebounced = useDebounced(delSearch, 250);
  const [delPage, setDelPage] = useState(0);
  const [createDelOpen, setCreateDelOpen] = useState(false);
  const [reviewingDelete, setReviewingDelete] = useState<DeleteRequestItem | null>(null);

  // Raise / Item Requests state
  const [itemStatus, setItemStatus] = useState<RequestStatus | ''>('PENDING');
  const [itemSearch, setItemSearch] = useState('');
  const itemSearchDebounced = useDebounced(itemSearch, 250);
  const [itemPage, setItemPage] = useState(0);
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [reviewingItem, setReviewingItem] = useState<ItemRequestItem | null>(null);

  const size = 20;

  const staffQuery = useQuery({
    queryKey: ['request-expense-staff', orgId],
    queryFn: () => api.get<StaffOption[]>(`/orgs/${orgId}/requests/expenses/staff-options`),
  });

  const expQuery = useQuery({
    queryKey: ['request-expenses', orgId, expStaffId, expStatus, expSearchDebounced, expPage],
    queryFn: () =>
      api.get<ExpenseListResponse>(`/orgs/${orgId}/requests/expenses`, {
        staffUserId: expStaffId || undefined,
        status: expStatus || undefined,
        search: expSearchDebounced || undefined,
        page: expPage,
        size,
      }),
  });

  const delQuery = useQuery({
    queryKey: ['request-deletes', orgId, delType, delStatus, delSearchDebounced, delPage],
    queryFn: () =>
      api.get<Page<DeleteRequestItem>>(`/orgs/${orgId}/requests/deletes`, {
        targetType: delType || undefined,
        status: delStatus || undefined,
        search: delSearchDebounced || undefined,
        page: delPage,
        size,
      }),
  });

  const itemQuery = useQuery({
    queryKey: ['request-items', orgId, itemStatus, itemSearchDebounced, itemPage],
    queryFn: () =>
      api.get<Page<ItemRequestItem>>(`/orgs/${orgId}/requests/items`, {
        status: itemStatus || undefined,
        search: itemSearchDebounced || undefined,
        page: itemPage,
        size,
      }),
  });

  if (expQuery.isLoading && !expQuery.data) return <Loading />;

  const expItems = expQuery.data?.page.items ?? [];
  const expTotal = expQuery.data?.page.total ?? 0;
  const pendingExpCount = expQuery.data?.summary.pendingCount ?? 0;

  const delItems = delQuery.data?.items ?? [];
  const delTotal = delQuery.data?.total ?? 0;

  const itemRows = itemQuery.data?.items ?? [];
  const itemTotal = itemQuery.data?.total ?? 0;

  return (
    <Box>
      <PageHeader
        title="Request"
        subtitle="Review and approve expense, delete, and item requests"
      />

      {phone ? (
        <PageTabs value={tab} onChange={setTab} options={[
          { value: 'expenses', label: 'Expense Requests' }, { value: 'deletes', label: 'Delete Requests' },
          { value: 'items', label: 'Raise Requests' },
        ]} />
      ) : <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2.5 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab
            value="expenses"
            label={
              <Stack direction="row" spacing={1} alignItems="center">
                <span>Expense Requests</span>
                {pendingExpCount > 0 && <CountPill value={pendingExpCount} color="orange" />}
              </Stack>
            }
          />
          <Tab value="deletes" label="Delete Requests" />
          <Tab value="items" label="Raise Requests" />
        </Tabs>
      </Box>}

      {tab === 'expenses' && (
        <Panel>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            sx={{ p: 2 }}
          >
            <SearchBox
              value={expSearch}
              onChange={(v) => { setExpSearch(v); setExpPage(0); }}
              placeholder="Search title, category, staff"
            />
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
              <TextField
                select
                size="small"
                fullWidth={false}
                value={expStaffId}
                onChange={(e) => { setExpStaffId(e.target.value); setExpPage(0); }}
                sx={{ minWidth: 160 }}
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
                value={expStatus}
                onChange={(e) => { setExpStatus(e.target.value as ExpenseStatus | ''); setExpPage(0); }}
                sx={{ minWidth: 140 }}
                SelectProps={{ displayEmpty: true }}
              >
                <MenuItem value="">All Status</MenuItem>
                <MenuItem value="PENDING">Pending</MenuItem>
                <MenuItem value="APPROVED">Approved</MenuItem>
                <MenuItem value="REJECTED">Rejected</MenuItem>
              </TextField>
            </Stack>
          </Stack>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Expense Title</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Staff</TableCell>
                  <TableCell>Amount ({currency})</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {expItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ borderBottom: 'none' }}>
                      <EmptyState text="No expense requests found for the selected filters" />
                    </TableCell>
                  </TableRow>
                ) : (
                  expItems.map((row) => (
                    <TableRow key={row.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDate(row.expenseDate)}</TableCell>
                      <TableCell>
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
                        <Tooltip title={canManage && row.status === 'PENDING' ? 'Review' : 'View'}>
                          <IconButton size="small" onClick={() => setReviewingExpense(row)}>
                            {canManage && row.status === 'PENDING'
                              ? <CheckCircleOutlineIcon fontSize="small" color="primary" />
                              : <VisibilityOutlinedIcon fontSize="small" />}
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          {expTotal > size && (
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <SquarePagination page={expPage} size={size} total={expTotal} onPage={setExpPage} />
            </Box>
          )}
        </Panel>
      )}

      {tab === 'deletes' && (
        <Panel>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            sx={{ p: 2 }}
          >
            <SearchBox
              value={delSearch}
              onChange={(v) => { setDelSearch(v); setDelPage(0); }}
              placeholder="Search record, requester, reason"
            />
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <TextField
                select
                size="small"
                fullWidth={false}
                value={delType}
                onChange={(e) => { setDelType(e.target.value as DeleteTargetType | ''); setDelPage(0); }}
                sx={{ minWidth: 140 }}
                SelectProps={{ displayEmpty: true }}
              >
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="STUDENT">Student</MenuItem>
                <MenuItem value="CENTER">{centerLabel}</MenuItem>
                <MenuItem value="BATCH">Batch</MenuItem>
              </TextField>

              <TextField
                select
                size="small"
                fullWidth={false}
                value={delStatus}
                onChange={(e) => { setDelStatus(e.target.value as RequestStatus | ''); setDelPage(0); }}
                sx={{ minWidth: 140 }}
                SelectProps={{ displayEmpty: true }}
              >
                <MenuItem value="">All Status</MenuItem>
                <MenuItem value="PENDING">Pending</MenuItem>
                <MenuItem value="APPROVED">Approved</MenuItem>
                <MenuItem value="REJECTED">Rejected</MenuItem>
              </TextField>

              {canManage && (
                <Button
                  variant="contained"
                  color="secondary"
                  startIcon={<AddIcon />}
                  onClick={() => setCreateDelOpen(true)}
                >
                  New Delete Request
                </Button>
              )}
            </Stack>
          </Stack>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Requested On</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Record</TableCell>
                  <TableCell>Requested By</TableCell>
                  <TableCell>Reason</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {delItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ borderBottom: 'none' }}>
                      <EmptyState text="No delete requests found for the selected filters" />
                    </TableCell>
                  </TableRow>
                ) : (
                  delItems.map((row) => (
                    <TableRow key={row.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDate(row.createdAt)}</TableCell>
                      <TableCell>
                        <TypeChip
                          label={row.targetType === 'CENTER' ? centerLabel : TARGET_LABEL[row.targetType]}
                          tone={TARGET_TONE[row.targetType]}
                        />
                      </TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>{row.targetLabel}</TableCell>
                      <TableCell>{row.requestedByName}</TableCell>
                      <TableCell
                        sx={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        title={row.reason}
                      >
                        {row.reason}
                      </TableCell>
                      <TableCell>
                        <StatusPill label={STATUS_LABEL[row.status]} tone={STATUS_TONE[row.status]} />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title={canManage && row.status === 'PENDING' ? 'Review' : 'View'}>
                          <IconButton size="small" onClick={() => setReviewingDelete(row)}>
                            {canManage && row.status === 'PENDING'
                              ? <CancelOutlinedIcon fontSize="small" color="primary" />
                              : <VisibilityOutlinedIcon fontSize="small" />}
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          {delTotal > size && (
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <SquarePagination page={delPage} size={size} total={delTotal} onPage={setDelPage} />
            </Box>
          )}
        </Panel>
      )}

      {tab === 'items' && (
        <Panel>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            sx={{ p: 2 }}
          >
            <SearchBox
              value={itemSearch}
              onChange={(v) => { setItemSearch(v); setItemPage(0); }}
              placeholder="Search request for, requester, notes"
            />
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <TextField
                select
                size="small"
                fullWidth={false}
                value={itemStatus}
                onChange={(e) => { setItemStatus(e.target.value as RequestStatus | ''); setItemPage(0); }}
                sx={{ minWidth: 140 }}
                SelectProps={{ displayEmpty: true }}
              >
                <MenuItem value="">All Status</MenuItem>
                <MenuItem value="PENDING">Pending</MenuItem>
                <MenuItem value="APPROVED">Approved</MenuItem>
                <MenuItem value="REJECTED">Rejected</MenuItem>
              </TextField>

              {canManage && (
                <Button
                  variant="contained"
                  color="secondary"
                  startIcon={<AddIcon />}
                  onClick={() => setRaiseOpen(true)}
                >
                  Raise Request
                </Button>
              )}
            </Stack>
          </Stack>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Requested On</TableCell>
                  <TableCell>Request For</TableCell>
                  <TableCell>Items</TableCell>
                  <TableCell>Requested By</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {itemRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ borderBottom: 'none' }}>
                      <EmptyState text="No raised requests found for the selected filters" />
                    </TableCell>
                  </TableRow>
                ) : (
                  itemRows.map((row) => (
                    <TableRow key={row.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDate(row.createdAt)}</TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>{row.requestFor}</TableCell>
                      <TableCell>
                        {row.items.length === 1
                          ? `${row.items[0].item} (×${row.items[0].qty})`
                          : `${row.items.length} items (${row.items[0]?.item ?? ''}, ...)`}
                      </TableCell>
                      <TableCell>{row.requestedByName}</TableCell>
                      <TableCell>
                        <StatusPill label={STATUS_LABEL[row.status]} tone={STATUS_TONE[row.status]} />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title={canManage && row.status === 'PENDING' ? 'Review' : 'View'}>
                          <IconButton size="small" onClick={() => setReviewingItem(row)}>
                            {canManage && row.status === 'PENDING'
                              ? <CheckCircleOutlineIcon fontSize="small" color="primary" />
                              : <VisibilityOutlinedIcon fontSize="small" />}
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          {itemTotal > size && (
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <SquarePagination page={itemPage} size={size} total={itemTotal} onPage={setItemPage} />
            </Box>
          )}
        </Panel>
      )}

      {reviewingExpense && (
        <ExpenseReviewDialog
          orgId={orgId}
          expense={reviewingExpense}
          currency={currency}
          canManage={canManage}
          fmtDate={fmtDate}
          fmtDateTime={fmtDateTime}
          onClose={() => setReviewingExpense(null)}
          onReviewed={() => {
            setReviewingExpense(null);
            qc.invalidateQueries({ queryKey: ['request-expenses', orgId] });
            qc.invalidateQueries({ queryKey: ['expenses', orgId] });
          }}
        />
      )}

      {createDelOpen && (
        <CreateDeleteRequestDialog
          orgId={orgId}
          centerLabel={centerLabel}
          onClose={() => setCreateDelOpen(false)}
          onCreated={() => {
            setCreateDelOpen(false);
            qc.invalidateQueries({ queryKey: ['request-deletes', orgId] });
          }}
        />
      )}

      {reviewingDelete && (
        <DeleteReviewDialog
          orgId={orgId}
          item={reviewingDelete}
          centerLabel={centerLabel}
          canManage={canManage}
          fmtDateTime={fmtDateTime}
          onClose={() => setReviewingDelete(null)}
          onReviewed={() => {
            setReviewingDelete(null);
            qc.invalidateQueries({ queryKey: ['request-deletes', orgId] });
            qc.invalidateQueries({ queryKey: ['students', orgId] });
          }}
        />
      )}

      {raiseOpen && (
        <RaiseRequestDialog
          orgId={orgId}
          onClose={() => setRaiseOpen(false)}
          onCreated={() => {
            setRaiseOpen(false);
            qc.invalidateQueries({ queryKey: ['request-items', orgId] });
          }}
        />
      )}

      {reviewingItem && (
        <ItemReviewDialog
          orgId={orgId}
          item={reviewingItem}
          canManage={canManage}
          fmtDateTime={fmtDateTime}
          onClose={() => setReviewingItem(null)}
          onReviewed={() => {
            setReviewingItem(null);
            qc.invalidateQueries({ queryKey: ['request-items', orgId] });
          }}
        />
      )}
    </Box>
  );
}
