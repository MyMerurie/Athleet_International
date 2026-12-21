import { useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControlLabel, Grid2 as Grid, IconButton, MenuItem, Pagination, Stack, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DownloadIcon from '@mui/icons-material/Download';
import PaymentIcon from '@mui/icons-material/Payment';
import ReceiptIcon from '@mui/icons-material/Receipt';
import EditIcon from '@mui/icons-material/Edit';
import EventRepeatIcon from '@mui/icons-material/EventRepeat';
import MoneyOffIcon from '@mui/icons-material/MoneyOff';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import RestoreIcon from '@mui/icons-material/Restore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import type {
  BillingCycle, ChequeStatus, FeeCheque, FeeInvoice, FeePayment, FeePlan, FeeReceipt, FeeSummaryReport,
  InvoiceStatus, OnlineOrderResponse, OrderType, Page, PaymentMode, StudentFeeAssignment, StudentSummary,
} from '../api/types';
import { useOrg } from '../org/OrgContext';
import { HeaderButton, PageHeader, Panel, SearchBox, emptyOption } from '../components/common';
import { Loading } from '../App';

const INV_COLOR: Record<InvoiceStatus, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  DUE: 'warning',
  PARTIALLY_PAID: 'info',
  PAID: 'success',
  OVERDUE: 'error',
  WAIVED: 'default',
  WRITTEN_OFF: 'default',
  CANCELLED: 'default',
  REFUNDED: 'default',
};

const CHQ_COLOR: Record<ChequeStatus, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  PENDING: 'warning',
  DEPOSITED: 'info',
  CLEARED: 'success',
  BOUNCED: 'error',
  CANCELLED: 'default',
};

function fmtMoney(n: number | undefined, currency: string) {
  return `${currency} ${(n ?? 0).toFixed(2)}`;
}

function FeePlanDialog({
  orgId,
  editing,
  onClose,
  onSaved,
}: {
  orgId: string;
  editing: FeePlan | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(editing?.billingCycle ?? 'MONTHLY');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [sessionCount, setSessionCount] = useState(editing?.sessionCount ? String(editing.sessionCount) : '12');
  const [taxApplicable, setTaxApplicable] = useState(editing?.taxApplicable ?? true);
  const [active, setActive] = useState(editing?.active ?? true);
  const [err, setErr] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        description: description.trim() || null,
        billingCycle,
        amount: parseFloat(amount) || 0,
        sessionCount: billingCycle === 'SESSION_PACK' ? (parseInt(sessionCount, 10) || 1) : null,
        taxApplicable,
        active,
      };
      return editing ? api.put(`/orgs/${orgId}/fees/plans/${editing.id}`, body) : api.post(`/orgs/${orgId}/fees/plans`, body);
    },
    onSuccess: () => { onSaved(); onClose(); },
    onError: (e) => { setErrors(fieldErrors(e)); setErr(errorMessage(e)); },
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{editing ? 'Edit Fee Plan' : 'New Fee Plan'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField label="Plan Name" required value={name} error={!!errors.name} helperText={errors.name}
            onChange={(e) => setName(e.target.value)} />
          <TextField select label="Billing Cycle" value={billingCycle}
            onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}>
            {(['MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUAL', 'ONE_TIME', 'SESSION_PACK'] as BillingCycle[]).map((c) => (
              <MenuItem key={c} value={c}>{c.replace('_', ' ')}</MenuItem>
            ))}
          </TextField>
          <TextField label="Amount" type="number" required value={amount} error={!!errors.amount} helperText={errors.amount}
            inputProps={{ min: 0, step: '0.01' }} onChange={(e) => setAmount(e.target.value)} />
          {billingCycle === 'SESSION_PACK' && (
            <TextField label="Number of Sessions" type="number" required value={sessionCount}
              inputProps={{ min: 1, max: 1000 }} onChange={(e) => setSessionCount(e.target.value)} />
          )}
          <TextField label="Description" multiline minRows={2} value={description}
            onChange={(e) => setDescription(e.target.value)} />
          <Stack direction="row" spacing={2}>
            <FormControlLabel label="Tax Applicable" control={<Checkbox checked={taxApplicable} onChange={(e) => setTaxApplicable(e.target.checked)} />} />
            <FormControlLabel label="Active" control={<Checkbox checked={active} onChange={(e) => setActive(e.target.checked)} />} />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={save.isPending || !name.trim()} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

function AssignPlanDialog({ orgId, onClose, onSaved }: { orgId: string; onClose: () => void; onSaved: () => void }) {
  const studentsQ = useQuery({
    queryKey: ['students-picker', orgId],
    queryFn: () => api.get<Page<StudentSummary>>(`/orgs/${orgId}/students`, { status: 'ACTIVE', page: 0, size: 100 }),
  });
  const plansQ = useQuery({
    queryKey: ['fee-plans-active', orgId],
    queryFn: () => api.get<FeePlan[]>(`/orgs/${orgId}/fees/plans`, { activeOnly: true }),
  });
  const [studentId, setStudentId] = useState('');
  const [feePlanId, setFeePlanId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [emiInstallments, setEmiInstallments] = useState('1');
  const [customAmount, setCustomAmount] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [err, setErr] = useState('');

  const save = useMutation({
    mutationFn: () => api.post(`/orgs/${orgId}/fees/assignments`, {
      studentId,
      feePlanId,
      startDate,
      emiInstallments: Math.max(1, parseInt(emiInstallments, 10) || 1),
      customAmount: customAmount ? parseFloat(customAmount) : null,
      discountAmount: parseFloat(discountAmount) || 0,
    }),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (e) => setErr(errorMessage(e)),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Assign Fee Plan to Student</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField select label="Student" required value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            {(studentsQ.data?.items ?? []).map((s) => (
              <MenuItem key={s.id} value={s.id}>{s.firstName} {s.lastName ?? ''} (#{s.studentNo})</MenuItem>
            ))}
            {emptyOption(studentsQ.data?.items, 'No active students yet. Add them under Students.', studentsQ)}
          </TextField>
          <TextField select label="Fee Plan" required value={feePlanId} onChange={(e) => setFeePlanId(e.target.value)}>
            {(plansQ.data ?? []).map((p) => (
              <MenuItem key={p.id} value={p.id}>{p.name} — {p.currency} {p.amount.toFixed(2)} ({p.billingCycle})</MenuItem>
            ))}
            {emptyOption(plansQ.data, 'No fee plans yet. Create a fee plan first.', plansQ)}
          </TextField>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Start Date" type="date" fullWidth InputLabelProps={{ shrink: true }}
                value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="EMI Installments (1 = full)" type="number" fullWidth
                inputProps={{ min: 1, max: 24 }} value={emiInstallments} onChange={(e) => setEmiInstallments(e.target.value)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Custom Override Amount (optional)" type="number" fullWidth
                inputProps={{ min: 0, step: '0.01' }} value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Discount Amount" type="number" fullWidth
                inputProps={{ min: 0, step: '0.01' }} value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} />
            </Grid>
          </Grid>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={save.isPending || !studentId || !feePlanId} onClick={() => save.mutate()}>
          Assign &amp; Generate Invoices
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function CreateInvoiceDialog({ orgId, onClose, onSaved }: { orgId: string; onClose: () => void; onSaved: () => void }) {
  const studentsQ = useQuery({
    queryKey: ['students-picker', orgId],
    queryFn: () => api.get<Page<StudentSummary>>(`/orgs/${orgId}/students`, { status: 'ACTIVE', page: 0, size: 100 }),
  });
  const [studentId, setStudentId] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('FEE_INVOICE');
  const [description, setDescription] = useState('');
  const [baseAmount, setBaseAmount] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [taxApplicable, setTaxApplicable] = useState(true);
  const [err, setErr] = useState('');

  const save = useMutation({
    mutationFn: () => api.post(`/orgs/${orgId}/fees/invoices`, {
      studentId,
      orderType,
      description: description.trim(),
      baseAmount: parseFloat(baseAmount) || 0,
      discountAmount: parseFloat(discountAmount) || 0,
      taxApplicable,
      dueDate,
    }),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (e) => setErr(errorMessage(e)),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Create Invoice / Sales Order</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField select label="Student" required value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            {(studentsQ.data?.items ?? []).map((s) => (
              <MenuItem key={s.id} value={s.id}>{s.firstName} {s.lastName ?? ''} (#{s.studentNo})</MenuItem>
            ))}
            {emptyOption(studentsQ.data?.items, 'No active students yet. Add them under Students.', studentsQ)}
          </TextField>
          <TextField select label="Type" value={orderType} onChange={(e) => setOrderType(e.target.value as OrderType)}>
            <MenuItem value="FEE_INVOICE">Fee Invoice</MenuItem>
            <MenuItem value="SALES_ORDER">Sales Order (Kit / Merchandise)</MenuItem>
          </TextField>
          <TextField label="Description" required value={description} onChange={(e) => setDescription(e.target.value)} />
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField label="Base Amount" type="number" required fullWidth inputProps={{ min: 0, step: '0.01' }}
                value={baseAmount} onChange={(e) => setBaseAmount(e.target.value)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField label="Discount" type="number" fullWidth inputProps={{ min: 0, step: '0.01' }}
                value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField label="Due Date" type="date" fullWidth InputLabelProps={{ shrink: true }}
                value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Grid>
          </Grid>
          <FormControlLabel label="Tax Applicable" control={<Checkbox checked={taxApplicable} onChange={(e) => setTaxApplicable(e.target.checked)} />} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={save.isPending || !studentId || !description.trim()} onClick={() => save.mutate()}>
          Create
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function CollectPaymentDialog({
  orgId,
  invoice,
  currency,
  onClose,
  onPaid,
}: {
  orgId: string;
  invoice: FeeInvoice;
  currency: string;
  onClose: () => void;
  onPaid: (msg: string) => void;
}) {
  const [mode, setMode] = useState<PaymentMode>('CASH');
  const [amount, setAmount] = useState(String(invoice.balanceDue));
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [chequeNumber, setChequeNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [chequeDate, setChequeDate] = useState(new Date().toISOString().slice(0, 10));
  const [onlineOrder, setOnlineOrder] = useState<OnlineOrderResponse | null>(null);
  const [err, setErr] = useState('');

  const manualMut = useMutation({
    mutationFn: () => api.post(`/orgs/${orgId}/fees/payments/manual`, {
      invoiceId: invoice.id,
      amount: parseFloat(amount) || 0,
      paymentMode: mode,
      idempotencyKey: crypto.randomUUID(),
      referenceNo: referenceNo.trim() || null,
      notes: notes.trim() || null,
      chequeNumber: mode === 'CHEQUE' ? chequeNumber.trim() : null,
      bankName: mode === 'CHEQUE' ? bankName.trim() : null,
      branchName: mode === 'CHEQUE' ? branchName.trim() || null : null,
      chequeDate: mode === 'CHEQUE' ? chequeDate : null,
    }),
    onSuccess: () => {
      onPaid(mode === 'CHEQUE' ? 'Cheque recorded as Pending in Cheque Tracker.' : 'Payment recorded and receipt generated.');
      onClose();
    },
    onError: (e) => setErr(errorMessage(e)),
  });

  const onlineOrderMut = useMutation({
    mutationFn: () => api.post<OnlineOrderResponse>(`/orgs/${orgId}/fees/payments/online-order`, {
      invoiceId: invoice.id,
      amount: parseFloat(amount) || 0,
      idempotencyKey: crypto.randomUUID(),
    }),
    onSuccess: (res) => setOnlineOrder(res),
    onError: (e) => setErr(errorMessage(e)),
  });

  const verifyPlaceholderMut = useMutation({
    mutationFn: () => api.post(`/orgs/${orgId}/fees/payments/verify-online`, {
      paymentId: onlineOrder!.paymentId,
      gatewayPaymentId: `pay_sim_${Date.now()}`,
      signature: 'placeholder-valid',
    }),
    onSuccess: () => {
      onPaid('Online payment verified and receipt generated.');
      onClose();
    },
    onError: (e) => setErr(errorMessage(e)),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Collect Payment — {invoice.invoiceNumber}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Alert severity="info">
            Student: <strong>{invoice.studentName}</strong> · Balance Due: <strong>{fmtMoney(invoice.balanceDue, currency)}</strong>
          </Alert>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField select label="Payment Mode" value={mode} disabled={!!onlineOrder}
            onChange={(e) => setMode(e.target.value as PaymentMode)}>
            <MenuItem value="CASH">Cash</MenuItem>
            <MenuItem value="UPI">UPI</MenuItem>
            <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
            <MenuItem value="CARD">Card</MenuItem>
            <MenuItem value="CHEQUE">Cheque</MenuItem>
            <MenuItem value="ONLINE_RAZORPAY">Online (Razorpay / Placeholder)</MenuItem>
          </TextField>
          <TextField label="Amount" type="number" required disabled={!!onlineOrder}
            inputProps={{ min: 0.01, max: invoice.balanceDue, step: '0.01' }}
            value={amount} onChange={(e) => setAmount(e.target.value)} />

          {mode === 'CHEQUE' && (
            <>
              <TextField label="Cheque Number" required value={chequeNumber} onChange={(e) => setChequeNumber(e.target.value)} />
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField label="Bank Name" required fullWidth value={bankName} onChange={(e) => setBankName(e.target.value)} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField label="Cheque Date" type="date" required fullWidth InputLabelProps={{ shrink: true }}
                    value={chequeDate} onChange={(e) => setChequeDate(e.target.value)} />
                </Grid>
              </Grid>
              <TextField label="Branch Name (optional)" value={branchName} onChange={(e) => setBranchName(e.target.value)} />
            </>
          )}

          {mode !== 'CHEQUE' && mode !== 'ONLINE_RAZORPAY' && (
            <TextField label="Reference / UTR / Transaction ID (optional)" value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)} />
          )}

          {mode !== 'ONLINE_RAZORPAY' && (
            <TextField label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          )}

          {onlineOrder && (
            <Alert severity="success">
              Order created: <strong>{onlineOrder.orderId}</strong> ({onlineOrder.provider}).
              {onlineOrder.paymentLinkUrl && ` Link: ${onlineOrder.paymentLinkUrl}`}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        {mode === 'ONLINE_RAZORPAY' ? (
          !onlineOrder ? (
            <Button variant="contained" disabled={onlineOrderMut.isPending} onClick={() => onlineOrderMut.mutate()}>
              Create Online Order
            </Button>
          ) : (
            <Button variant="contained" color="success" disabled={verifyPlaceholderMut.isPending} onClick={() => verifyPlaceholderMut.mutate()}>
              Simulate Payment Success
            </Button>
          )
        ) : (
          <Button variant="contained" disabled={manualMut.isPending} onClick={() => manualMut.mutate()}>
            Record Payment
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function ReceiptDialog({ orgId, paymentId, currency, onClose }: { orgId: string; paymentId: string; currency: string; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['fee-receipt', orgId, paymentId],
    queryFn: () => api.get<FeeReceipt>(`/orgs/${orgId}/fees/payments/${paymentId}/receipt`),
  });
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Payment Receipt</DialogTitle>
      <DialogContent>
        {q.isLoading ? <Loading /> : q.isError ? <Alert severity="error">{errorMessage(q.error)}</Alert> : q.data && (
          <Stack spacing={1.25} sx={{ mt: 1 }}>
            <Typography variant="h6" fontWeight={700}>{q.data.organizationName}</Typography>
            {q.data.gstin && <Typography variant="caption" color="text.secondary">GSTIN: {q.data.gstin}</Typography>}
            <Divider />
            <Typography variant="body2"><strong>Receipt #:</strong> {q.data.receiptNumber}</Typography>
            <Typography variant="body2"><strong>Invoice #:</strong> {q.data.invoiceNumber} ({q.data.financialYear})</Typography>
            <Typography variant="body2"><strong>Student:</strong> {q.data.studentName} (#{q.data.studentNo})</Typography>
            <Typography variant="body2"><strong>Center:</strong> {q.data.centerName}</Typography>
            <Typography variant="body2"><strong>Item:</strong> {q.data.description}</Typography>
            <Divider />
            <Typography variant="body2">Base: {fmtMoney(q.data.baseAmount, currency)} · Discount: {fmtMoney(q.data.discountAmount, currency)} · Tax: {fmtMoney(q.data.taxAmount, currency)}</Typography>
            <Typography variant="body1" fontWeight={700}>Amount Paid: {fmtMoney(q.data.amountPaid, currency)}</Typography>
            <Typography variant="body2"><strong>Mode:</strong> {q.data.paymentMode}{q.data.referenceNo ? ` (${q.data.referenceNo})` : ''}</Typography>
            <Typography variant="caption" color="text.secondary">Paid at {new Date(q.data.paidAt).toLocaleString()}</Typography>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => window.print()}>Print</Button>
        <Button variant="contained" onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export function FeesPage() {
  const { orgId, access, can } = useOrg();
  const qc = useQueryClient();
  const manage = can('FEES', 'MANAGE');
  const currency = access.organization.currency || 'INR';

  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [invPage, setInvPage] = useState(0);
  const [payPage, setPayPage] = useState(0);
  const [chqPage, setChqPage] = useState(0);
  const [planDialog, setPlanDialog] = useState<{ open: boolean; editing: FeePlan | null }>({ open: false, editing: null });
  const [assignOpen, setAssignOpen] = useState(false);
  const [createInvOpen, setCreateInvOpen] = useState(false);
  const [collectInv, setCollectInv] = useState<FeeInvoice | null>(null);
  const [receiptPayId, setReceiptPayId] = useState<string | null>(null);
  const [actionDlg, setActionDlg] = useState<{ type: 'EXTEND' | 'EXEMPT' | 'WRITEOFF' | 'BOUNCE'; id: string; max?: number } | null>(null);
  const [actionDate, setActionDate] = useState('');
  const [actionAmount, setActionAmount] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const summaryQ = useQuery({
    queryKey: ['fee-summary', orgId],
    queryFn: () => api.get<FeeSummaryReport>(`/orgs/${orgId}/fees/reports/summary`),
  });

  const invoicesQ = useQuery({
    queryKey: ['fee-invoices', orgId, statusFilter, search, invPage],
    queryFn: () => api.get<Page<FeeInvoice>>(`/orgs/${orgId}/fees/invoices`, {
      status: statusFilter || undefined, search: search || undefined, page: invPage, size: 20,
    }),
    enabled: tab === 0,
  });

  const plansQ = useQuery({
    queryKey: ['fee-plans', orgId],
    queryFn: () => api.get<FeePlan[]>(`/orgs/${orgId}/fees/plans`),
    enabled: tab === 1,
  });

  const paymentsQ = useQuery({
    queryKey: ['fee-payments', orgId, payPage],
    queryFn: () => api.get<Page<FeePayment>>(`/orgs/${orgId}/fees/payments`, { page: payPage, size: 20 }),
    enabled: tab === 2,
  });

  const chequesQ = useQuery({
    queryKey: ['fee-cheques', orgId, chqPage],
    queryFn: () => api.get<Page<FeeCheque>>(`/orgs/${orgId}/fees/cheques`, { page: chqPage, size: 20 }),
    enabled: tab === 3,
  });

  const assignmentsQ = useQuery({
    queryKey: ['fee-assignments', orgId],
    queryFn: () => api.get<StudentFeeAssignment[]>(`/orgs/${orgId}/fees/assignments`),
    enabled: tab === 4,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['fee-summary', orgId] });
    qc.invalidateQueries({ queryKey: ['fee-invoices', orgId] });
    qc.invalidateQueries({ queryKey: ['fee-payments', orgId] });
    qc.invalidateQueries({ queryKey: ['fee-cheques', orgId] });
    qc.invalidateQueries({ queryKey: ['fee-plans', orgId] });
    qc.invalidateQueries({ queryKey: ['fee-assignments', orgId] });
  };

  const quickMut = useMutation({
    mutationFn: ({ path }: { path: string }) => api.post(path, {}),
    onSuccess: () => { setFeedback({ ok: true, text: 'Updated.' }); invalidateAll(); },
    onError: (e) => setFeedback({ ok: false, text: errorMessage(e) }),
  });

  const modalActionMut = useMutation({
    mutationFn: () => {
      if (!actionDlg) return Promise.resolve();
      if (actionDlg.type === 'EXTEND') {
        return api.post(`/orgs/${orgId}/fees/invoices/${actionDlg.id}/extend-due-date`, { newDueDate: actionDate, reason: actionReason.trim() });
      }
      if (actionDlg.type === 'EXEMPT') {
        return api.post(`/orgs/${orgId}/fees/invoices/${actionDlg.id}/exempt`, { waiveAmount: parseFloat(actionAmount) || 0, reason: actionReason.trim() });
      }
      if (actionDlg.type === 'WRITEOFF') {
        return api.post(`/orgs/${orgId}/fees/invoices/${actionDlg.id}/write-off`, { reason: actionReason.trim() });
      }
      return api.post(`/orgs/${orgId}/fees/cheques/${actionDlg.id}/bounce`, { reason: actionReason.trim() });
    },
    onSuccess: () => {
      setActionDlg(null);
      setActionReason('');
      setFeedback({ ok: true, text: 'Action completed.' });
      invalidateAll();
    },
    onError: (e) => setFeedback({ ok: false, text: errorMessage(e) }),
  });

  const exportCsv = async () => {
    try {
      const blob = await api.download(`/orgs/${orgId}/fees/reports/export.csv`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'fee-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setFeedback({ ok: false, text: errorMessage(e) });
    }
  };

  const s = summaryQ.data;

  return (
    <>
      <PageHeader
        title="Fees"
        subtitle="Fee plans, invoices, online & manual payments, cheque tracker, and reports"
        actions={
          <Stack direction="row" spacing={1}>
            <HeaderButton icon={<DownloadIcon />} onClick={exportCsv}>Export CSV</HeaderButton>
            {manage && (
              <>
                <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setCreateInvOpen(true)}>
                  Invoice / Sales Order
                </Button>
                <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAssignOpen(true)}>
                  Assign Fee Plan
                </Button>
              </>
            )}
          </Stack>
        }
      />

      <Stack spacing={2.5}>
        {feedback && <Alert severity={feedback.ok ? 'success' : 'error'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

        {s && (
          <Grid container spacing={2}>
            {[
              ['Total Invoiced', fmtMoney(s.totalInvoiced, currency)],
              ['Collected', fmtMoney(s.totalCollected, currency)],
              ['Outstanding', fmtMoney(s.totalOutstanding, currency)],
              ['Tax Collected', fmtMoney(s.totalTaxCollected, currency)],
              ['Waived / Written Off', fmtMoney(s.totalWaived + s.totalWrittenOff, currency)],
              ['Pending Cheques', `${s.pendingChequesCount} (${fmtMoney(s.pendingChequesAmount, currency)})`],
            ].map(([label, val]) => (
              <Grid key={label} size={{ xs: 6, sm: 4, md: 2 }}>
                <Card variant="outlined">
                  <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Typography variant="caption" color="text.secondary">{label}</Typography>
                    <Typography variant="subtitle1" fontWeight={700}>{val}</Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}

        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab label="Invoices & Billing" />
          <Tab label="Fee Plans" />
          <Tab label="Payment Tracker" />
          <Tab label="Cheque Tracker" />
          <Tab label="Session Packs & EMI" />
        </Tabs>

        {tab === 0 && (
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <SearchBox value={search} onChange={(v) => { setSearch(v); setInvPage(0); }} />
              <TextField select label="Status" size="small" sx={{ minWidth: 170 }} value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setInvPage(0); }}>
                <MenuItem value="">All</MenuItem>
                {(['DUE', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'WAIVED', 'WRITTEN_OFF', 'CANCELLED'] as InvoiceStatus[]).map((st) => (
                  <MenuItem key={st} value={st}>{st.replace('_', ' ')}</MenuItem>
                ))}
              </TextField>
            </Stack>
            {invoicesQ.isLoading ? <Loading /> : invoicesQ.isError ? <Alert severity="error">{errorMessage(invoicesQ.error)}</Alert> : (
              <Panel>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Invoice #</TableCell>
                        <TableCell>Student</TableCell>
                        <TableCell>Description</TableCell>
                        <TableCell align="right">Total</TableCell>
                        <TableCell align="right">Paid</TableCell>
                        <TableCell align="right">Balance</TableCell>
                        <TableCell>Due Date</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {invoicesQ.data?.items.length === 0 ? (
                        <TableRow><TableCell colSpan={9}><Typography color="text.secondary">No invoices found.</Typography></TableCell></TableRow>
                      ) : invoicesQ.data?.items.map((inv) => {
                        const collectible = inv.status === 'DUE' || inv.status === 'PARTIALLY_PAID' || inv.status === 'OVERDUE';
                        return (
                          <TableRow key={inv.id}>
                            <TableCell>{inv.invoiceNumber}</TableCell>
                            <TableCell>{inv.studentName}</TableCell>
                            <TableCell>{inv.description}</TableCell>
                            <TableCell align="right">{fmtMoney(inv.totalAmount, currency)}</TableCell>
                            <TableCell align="right">{fmtMoney(inv.paidAmount, currency)}</TableCell>
                            <TableCell align="right">{fmtMoney(inv.balanceDue, currency)}</TableCell>
                            <TableCell>{inv.extendedDueDate ?? inv.dueDate}</TableCell>
                            <TableCell><Chip size="small" label={inv.status.replace('_', ' ')} color={INV_COLOR[inv.status]} /></TableCell>
                            <TableCell align="right">
                              {manage && collectible && (
                                <>
                                  <Tooltip title="Collect Payment">
                                    <IconButton size="small" color="primary" onClick={() => setCollectInv(inv)}><PaymentIcon fontSize="small" /></IconButton>
                                  </Tooltip>
                                  <Tooltip title="Extend Due Date">
                                    <IconButton size="small" onClick={() => { setActionDate(inv.extendedDueDate ?? inv.dueDate); setActionReason(''); setActionDlg({ type: 'EXTEND', id: inv.id }); }}>
                                      <EventRepeatIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Exempt / Waive">
                                    <IconButton size="small" onClick={() => { setActionAmount(String(inv.balanceDue)); setActionReason(''); setActionDlg({ type: 'EXEMPT', id: inv.id, max: inv.balanceDue }); }}>
                                      <MoneyOffIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Write Off">
                                    <IconButton size="small" color="warning" onClick={() => { setActionReason(''); setActionDlg({ type: 'WRITEOFF', id: inv.id }); }}>
                                      <CancelIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                </>
                              )}
                              {manage && inv.status === 'WRITTEN_OFF' && (
                                <Tooltip title="Revert Write-Off">
                                  <IconButton size="small" onClick={() => quickMut.mutate({ path: `/orgs/${orgId}/fees/invoices/${inv.id}/revert-write-off` })}>
                                    <RestoreIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Panel>
            )}
            {invoicesQ.data && invoicesQ.data.total > invoicesQ.data.size && (
              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                <Pagination count={Math.ceil(invoicesQ.data.total / invoicesQ.data.size)} page={invPage + 1} onChange={(_, p) => setInvPage(p - 1)} />
              </Box>
            )}
          </Stack>
        )}

        {tab === 1 && (
          <Stack spacing={2}>
            {manage && (
              <Box>
                <Button variant="contained" startIcon={<AddIcon />} onClick={() => setPlanDialog({ open: true, editing: null })}>
                  Add Fee Plan
                </Button>
              </Box>
            )}
            {plansQ.isLoading ? <Loading /> : plansQ.isError ? <Alert severity="error">{errorMessage(plansQ.error)}</Alert> : (
              <Panel>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Name</TableCell>
                        <TableCell>Billing Cycle</TableCell>
                        <TableCell align="right">Amount</TableCell>
                        <TableCell align="right">Sessions</TableCell>
                        <TableCell>Tax</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {plansQ.data?.length === 0 ? (
                        <TableRow><TableCell colSpan={7}><Typography color="text.secondary">No fee plans yet.</Typography></TableCell></TableRow>
                      ) : plansQ.data?.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>{p.name}</TableCell>
                          <TableCell>{p.billingCycle.replace('_', ' ')}</TableCell>
                          <TableCell align="right">{fmtMoney(p.amount, p.currency)}</TableCell>
                          <TableCell align="right">{p.sessionCount ?? '—'}</TableCell>
                          <TableCell>{p.taxApplicable ? 'Yes' : 'No'}</TableCell>
                          <TableCell><Chip size="small" label={p.active ? 'Active' : 'Inactive'} color={p.active ? 'success' : 'default'} /></TableCell>
                          <TableCell align="right">
                            {manage && (
                              <IconButton size="small" onClick={() => setPlanDialog({ open: true, editing: p })}><EditIcon fontSize="small" /></IconButton>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Panel>
            )}
          </Stack>
        )}

        {tab === 2 && (
          paymentsQ.isLoading ? <Loading /> : paymentsQ.isError ? <Alert severity="error">{errorMessage(paymentsQ.error)}</Alert> : (
            <Stack spacing={2}>
              <Panel>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Receipt #</TableCell>
                        <TableCell>Invoice #</TableCell>
                        <TableCell>Student</TableCell>
                        <TableCell>Mode</TableCell>
                        <TableCell align="right">Amount</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell>Paid At</TableCell>
                        <TableCell align="right">Receipt</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {paymentsQ.data?.items.length === 0 ? (
                        <TableRow><TableCell colSpan={8}><Typography color="text.secondary">No payments recorded yet.</Typography></TableCell></TableRow>
                      ) : paymentsQ.data?.items.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>{p.receiptNumber ?? '—'}</TableCell>
                          <TableCell>{p.invoiceNumber}</TableCell>
                          <TableCell>{p.studentName}</TableCell>
                          <TableCell>{p.paymentMode.replace('_', ' ')}</TableCell>
                          <TableCell align="right">{fmtMoney(p.amount, currency)}</TableCell>
                          <TableCell><Chip size="small" label={p.status} color={p.status === 'COMPLETED' ? 'success' : p.status === 'FAILED' ? 'error' : 'warning'} /></TableCell>
                          <TableCell>{p.paidAt ? new Date(p.paidAt).toLocaleString() : '—'}</TableCell>
                          <TableCell align="right">
                            {p.status === 'COMPLETED' && (
                              <Tooltip title="View Receipt">
                                <IconButton size="small" onClick={() => setReceiptPayId(p.id)}><ReceiptIcon fontSize="small" /></IconButton>
                              </Tooltip>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Panel>
              {paymentsQ.data && paymentsQ.data.total > paymentsQ.data.size && (
                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                  <Pagination count={Math.ceil(paymentsQ.data.total / paymentsQ.data.size)} page={payPage + 1} onChange={(_, p) => setPayPage(p - 1)} />
                </Box>
              )}
            </Stack>
          )
        )}

        {tab === 3 && (
          chequesQ.isLoading ? <Loading /> : chequesQ.isError ? <Alert severity="error">{errorMessage(chequesQ.error)}</Alert> : (
            <Stack spacing={2}>
              <Panel>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Cheque #</TableCell>
                        <TableCell>Bank</TableCell>
                        <TableCell>Date</TableCell>
                        <TableCell>Invoice #</TableCell>
                        <TableCell>Student</TableCell>
                        <TableCell align="right">Amount</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {chequesQ.data?.items.length === 0 ? (
                        <TableRow><TableCell colSpan={8}><Typography color="text.secondary">No cheques tracked yet.</Typography></TableCell></TableRow>
                      ) : chequesQ.data?.items.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell>{c.chequeNumber}</TableCell>
                          <TableCell>{c.bankName}</TableCell>
                          <TableCell>{c.chequeDate}</TableCell>
                          <TableCell>{c.invoiceNumber}</TableCell>
                          <TableCell>{c.studentName}</TableCell>
                          <TableCell align="right">{fmtMoney(c.amount, currency)}</TableCell>
                          <TableCell><Chip size="small" label={c.status} color={CHQ_COLOR[c.status]} /></TableCell>
                          <TableCell align="right">
                            {manage && c.status === 'PENDING' && (
                              <Tooltip title="Mark Deposited">
                                <IconButton size="small" onClick={() => quickMut.mutate({ path: `/orgs/${orgId}/fees/cheques/${c.id}/deposit` })}>
                                  <AccountBalanceIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            )}
                            {manage && (c.status === 'PENDING' || c.status === 'DEPOSITED') && (
                              <>
                                <Tooltip title="Clear Cheque">
                                  <IconButton size="small" color="success" onClick={() => quickMut.mutate({ path: `/orgs/${orgId}/fees/cheques/${c.id}/clear` })}>
                                    <CheckCircleIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Bounce Cheque">
                                  <IconButton size="small" color="error" onClick={() => { setActionReason(''); setActionDlg({ type: 'BOUNCE', id: c.id }); }}>
                                    <CancelIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Panel>
              {chequesQ.data && chequesQ.data.total > chequesQ.data.size && (
                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                  <Pagination count={Math.ceil(chequesQ.data.total / chequesQ.data.size)} page={chqPage + 1} onChange={(_, p) => setChqPage(p - 1)} />
                </Box>
              )}
            </Stack>
          )
        )}

        {tab === 4 && (
          assignmentsQ.isLoading ? <Loading /> : assignmentsQ.isError ? <Alert severity="error">{errorMessage(assignmentsQ.error)}</Alert> : (
            <Panel>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Student</TableCell>
                      <TableCell>Fee Plan</TableCell>
                      <TableCell>Cycle</TableCell>
                      <TableCell>EMI</TableCell>
                      <TableCell>Sessions (Used / Total)</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {assignmentsQ.data?.length === 0 ? (
                      <TableRow><TableCell colSpan={7}><Typography color="text.secondary">No fee assignments yet.</Typography></TableCell></TableRow>
                    ) : assignmentsQ.data?.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>{a.studentName}</TableCell>
                        <TableCell>{a.feePlanName}</TableCell>
                        <TableCell>{a.billingCycle.replace('_', ' ')}</TableCell>
                        <TableCell>{a.emiInstallments}x</TableCell>
                        <TableCell>{a.totalSessions != null ? `${a.usedSessions} / ${a.totalSessions} (${a.remainingSessions} left)` : '—'}</TableCell>
                        <TableCell><Chip size="small" label={a.status} /></TableCell>
                        <TableCell align="right">
                          {manage && a.totalSessions != null && (a.remainingSessions ?? 0) > 0 && (
                            <Button size="small" onClick={() => quickMut.mutate({ path: `/orgs/${orgId}/fees/assignments/${a.id}/consume-sessions?count=1` })}>
                              Consume 1 Session
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Panel>
          )
        )}
      </Stack>

      {planDialog.open && (
        <FeePlanDialog orgId={orgId} editing={planDialog.editing}
          onClose={() => setPlanDialog({ open: false, editing: null })}
          onSaved={() => { setFeedback({ ok: true, text: 'Fee plan saved.' }); invalidateAll(); }} />
      )}
      {assignOpen && (
        <AssignPlanDialog orgId={orgId} onClose={() => setAssignOpen(false)}
          onSaved={() => { setFeedback({ ok: true, text: 'Fee plan assigned and invoices generated.' }); invalidateAll(); }} />
      )}
      {createInvOpen && (
        <CreateInvoiceDialog orgId={orgId} onClose={() => setCreateInvOpen(false)}
          onSaved={() => { setFeedback({ ok: true, text: 'Invoice created.' }); invalidateAll(); }} />
      )}
      {collectInv && (
        <CollectPaymentDialog orgId={orgId} invoice={collectInv} currency={currency}
          onClose={() => setCollectInv(null)}
          onPaid={(txt) => { setFeedback({ ok: true, text: txt }); invalidateAll(); }} />
      )}
      {receiptPayId && (
        <ReceiptDialog orgId={orgId} paymentId={receiptPayId} currency={currency} onClose={() => setReceiptPayId(null)} />
      )}
      {actionDlg && (
        <Dialog open onClose={() => setActionDlg(null)} fullWidth maxWidth="xs">
          <DialogTitle>
            {actionDlg.type === 'EXTEND' ? 'Extend Due Date'
              : actionDlg.type === 'EXEMPT' ? 'Apply Fee Exemption'
              : actionDlg.type === 'WRITEOFF' ? 'Write Off Invoice'
              : 'Mark Cheque Bounced'}
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {actionDlg.type === 'EXTEND' && (
                <TextField label="New Due Date" type="date" InputLabelProps={{ shrink: true }}
                  value={actionDate} onChange={(e) => setActionDate(e.target.value)} />
              )}
              {actionDlg.type === 'EXEMPT' && (
                <TextField label="Waive Amount" type="number" inputProps={{ min: 0.01, max: actionDlg.max, step: '0.01' }}
                  value={actionAmount} onChange={(e) => setActionAmount(e.target.value)} />
              )}
              <TextField label="Reason" required multiline minRows={2} value={actionReason}
                onChange={(e) => setActionReason(e.target.value)} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setActionDlg(null)}>Cancel</Button>
            <Button variant="contained" disabled={modalActionMut.isPending || !actionReason.trim()} onClick={() => modalActionMut.mutate()}>
              Confirm
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
