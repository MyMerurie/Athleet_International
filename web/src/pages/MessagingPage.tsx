import { useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, IconButton, List, ListItemButton, ListItemText, MenuItem, Pagination, Stack, Step, StepLabel,
  Stepper, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Tooltip,
  Typography,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import MarkEmailReadIcon from '@mui/icons-material/MarkEmailRead';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import type {
  InboxMessage, MessageCampaign, MessageChannel, MessageTemplate, Option, Page, RecipientScope, StaffOption,
  StudentSummary,
} from '../api/types';
import { useOrg } from '../org/OrgContext';
import { ConfirmDialog, EmptyState, PageHeader, Panel } from '../components/common';
import { Loading } from '../App';

function NewMessageWizard({
  orgId,
  centerRestrictedId,
  centerLabel,
  onClose,
  onSent,
}: {
  orgId: string;
  centerRestrictedId?: string;
  centerLabel: string;
  onClose: () => void;
  onSent: (count: number, channel: MessageChannel) => void;
}) {
  const [step, setStep] = useState(0);
  // Only head office messages the whole academy; class and cluster roles message their own classes or batches.
  const academyAllowed = useOrg().allCenters;
  const [scope, setScope] = useState<RecipientScope>(academyAllowed ? 'ACADEMY' : 'CENTER');
  const [centerId, setCenterId] = useState(centerRestrictedId ?? '');
  const [batchId, setBatchId] = useState('');
  const [selectedStudents, setSelectedStudents] = useState<StudentSummary[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<StaffOption[]>([]);
  const [channel, setChannel] = useState<MessageChannel>('EMAIL');
  const [templateId, setTemplateId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [err, setErr] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const centersQuery = useQuery({
    queryKey: ['center-options', orgId],
    queryFn: () => api.get<Option[]>(`/orgs/${orgId}/centers/options`),
  });

  const batchesQuery = useQuery({
    queryKey: ['batch-options', orgId, centerId],
    queryFn: () => api.get<Option[]>(`/orgs/${orgId}/centers/${centerId}/batches/options`),
    enabled: !!centerId && scope === 'BATCH',
  });

  const studentsQuery = useQuery({
    queryKey: ['students-picker', orgId],
    queryFn: () => api.get<Page<StudentSummary>>(`/orgs/${orgId}/students`, { status: 'ACTIVE', page: 0, size: 100 }),
    enabled: scope === 'STUDENT_STAFF',
  });

  const staffQuery = useQuery({
    queryKey: ['staff-picker', orgId],
    queryFn: () => api.get<StaffOption[]>(`/orgs/${orgId}/messaging/staff-options`),
    enabled: scope === 'STUDENT_STAFF',
  });

  const templatesQuery = useQuery({
    queryKey: ['message-templates', orgId, channel],
    queryFn: () => api.get<MessageTemplate[]>(`/orgs/${orgId}/messaging/templates`, { channel }),
  });

  const sendMut = useMutation({
    mutationFn: () => {
      const targetId = scope === 'CENTER' ? centerId || null : scope === 'BATCH' ? batchId || null : null;
      return api.post<MessageCampaign>(`/orgs/${orgId}/messaging/send`, {
        recipientScope: scope,
        targetId,
        studentIds: scope === 'STUDENT_STAFF' ? selectedStudents.map((s) => s.id) : [],
        staffUserIds: scope === 'STUDENT_STAFF' ? selectedStaff.map((s) => s.id) : [],
        channel,
        subject: channel === 'EMAIL' ? subject.trim() : null,
        body: body.trim(),
      });
    },
    onSuccess: (res) => {
      onSent(res.recipientCount, res.channel);
      onClose();
    },
    onError: (e) => {
      setErrors(fieldErrors(e));
      setErr(errorMessage(e));
    },
  });

  const canNext =
    scope === 'ACADEMY'
    || (scope === 'CENTER' && !!centerId)
    || (scope === 'BATCH' && !!batchId)
    || (scope === 'STUDENT_STAFF' && (selectedStudents.length > 0 || selectedStaff.length > 0));

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    const t = (templatesQuery.data ?? []).find((x) => x.id === id);
    if (t) {
      if (t.subject) setSubject(t.subject);
      setBody(t.body);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>New Message</DialogTitle>
      <DialogContent>
        <Stepper activeStep={step} sx={{ my: 2 }}>
          <Step><StepLabel>Send to</StepLabel></Step>
          <Step><StepLabel>Template &amp; Channel</StepLabel></Step>
        </Stepper>
        {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}

        {step === 0 ? (
          <Stack spacing={2}>
            <TextField
              select
              label="Send to"
              value={scope}
              onChange={(e) => { setScope(e.target.value as RecipientScope); setBatchId(''); }}
            >
              {academyAllowed && <MenuItem value="ACADEMY">Academy</MenuItem>}
              <MenuItem value="CENTER">{centerLabel}</MenuItem>
              <MenuItem value="BATCH">Batch</MenuItem>
              <MenuItem value="STUDENT_STAFF">Student / Staff</MenuItem>
            </TextField>

            {(scope === 'CENTER' || scope === 'BATCH') && (
              <TextField
                select
                label={centerLabel}
                value={centerId}
                disabled={!!centerRestrictedId}
                onChange={(e) => { setCenterId(e.target.value); setBatchId(''); }}
              >
                {(centersQuery.data ?? []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>
            )}

            {scope === 'BATCH' && (
              <TextField
                select
                label="Batch"
                value={batchId}
                disabled={!centerId}
                onChange={(e) => setBatchId(e.target.value)}
              >
                {(batchesQuery.data ?? []).map((b) => <MenuItem key={b.id} value={b.id}>{b.name}</MenuItem>)}
              </TextField>
            )}

            {scope === 'STUDENT_STAFF' && (
              <>
                <Autocomplete
                  multiple
                  options={studentsQuery.data?.items ?? []}
                  getOptionLabel={(s) => `${s.firstName} ${s.lastName ?? ''} (#${s.studentNo})`.trim()}
                  value={selectedStudents}
                  loading={studentsQuery.isLoading}
                  noOptionsText="No students to message"
                  onChange={(_, v) => setSelectedStudents(v)}
                  renderInput={(p) => <TextField {...p} label="Students" placeholder="Select students" />}
                />
                <Autocomplete
                  multiple
                  options={staffQuery.data ?? []}
                  getOptionLabel={(s) => s.name}
                  getOptionKey={(s) => s.id}
                  isOptionEqualToValue={(a, b) => a.id === b.id}
                  value={selectedStaff}
                  loading={staffQuery.isLoading}
                  noOptionsText="No staff to message"
                  onChange={(_, v) => setSelectedStaff(v)}
                  renderInput={(p) => <TextField {...p} label="Staff" placeholder="Select staff" />}
                />
              </>
            )}
          </Stack>
        ) : (
          <Stack spacing={2}>
            <Alert severity="info">
              Email and SMS are running in placeholder mode. Dispatches are recorded in Sent History and logged in dev mode.
            </Alert>
            <TextField
              select
              label="Channel"
              value={channel}
              onChange={(e) => { setChannel(e.target.value as MessageChannel); setTemplateId(''); }}
            >
              <MenuItem value="EMAIL">Email</MenuItem>
              <MenuItem value="SMS">SMS</MenuItem>
            </TextField>
            <TextField
              select
              label="Message Template (optional)"
              value={templateId}
              onChange={(e) => applyTemplate(e.target.value)}
            >
              <MenuItem value="">None (custom message)</MenuItem>
              {(templatesQuery.data ?? []).map((t) => (
                <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
              ))}
            </TextField>
            {channel === 'EMAIL' && (
              <TextField
                label="Subject"
                required
                value={subject}
                error={!!errors.subject}
                helperText={errors.subject}
                onChange={(e) => setSubject(e.target.value)}
                inputProps={{ maxLength: 200 }}
              />
            )}
            <TextField
              label="Message"
              required
              multiline
              minRows={4}
              value={body}
              error={!!errors.body}
              helperText={errors.body}
              onChange={(e) => setBody(e.target.value)}
              inputProps={{ maxLength: 5000 }}
            />
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        {step === 1 && <Button onClick={() => setStep(0)}>Back</Button>}
        {step === 0 ? (
          <Button variant="contained" disabled={!canNext} onClick={() => setStep(1)}>Next</Button>
        ) : (
          <Button variant="contained" disabled={sendMut.isPending || !body.trim()} onClick={() => sendMut.mutate()}>
            Send
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function TemplateDialog({ orgId, onClose, onSaved }: { orgId: string; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<MessageChannel>('EMAIL');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [err, setErr] = useState('');

  const save = useMutation({
    mutationFn: () => api.post(`/orgs/${orgId}/messaging/templates`, {
      name: name.trim(),
      channel,
      subject: channel === 'EMAIL' ? subject.trim() || null : null,
      body: body.trim(),
    }),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (e) => setErr(errorMessage(e)),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>New Message Template</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField label="Template Name" required value={name} onChange={(e) => setName(e.target.value)} inputProps={{ maxLength: 120 }} />
          <TextField select label="Channel" value={channel} onChange={(e) => setChannel(e.target.value as MessageChannel)}>
            <MenuItem value="EMAIL">Email</MenuItem>
            <MenuItem value="SMS">SMS</MenuItem>
          </TextField>
          {channel === 'EMAIL' && (
            <TextField label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} inputProps={{ maxLength: 200 }} />
          )}
          <TextField label="Body" required multiline minRows={4} value={body} onChange={(e) => setBody(e.target.value)} inputProps={{ maxLength: 5000 }} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={save.isPending || !name.trim() || !body.trim()} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

export function MessagingPage() {
  const { orgId, access, can, fmtDateTime } = useOrg();
  const qc = useQueryClient();
  const manage = can('MESSAGING', 'MANAGE');
  const centerLabel = access.organization.centerLabel || 'Center';
  const [tab, setTab] = useState(0);
  const [inboxPage, setInboxPage] = useState(0);
  const [campaignsPage, setCampaignsPage] = useState(0);
  const [composeOpen, setComposeOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [deleting, setDeleting] = useState<MessageTemplate | null>(null);

  const inboxQuery = useQuery({
    queryKey: ['messaging-inbox', orgId, inboxPage],
    queryFn: () => api.get<Page<InboxMessage>>(`/orgs/${orgId}/messaging/inbox`, { page: inboxPage, size: 20 }),
    enabled: tab === 0,
  });

  const campaignsQuery = useQuery({
    queryKey: ['messaging-campaigns', orgId, campaignsPage],
    queryFn: () => api.get<Page<MessageCampaign>>(`/orgs/${orgId}/messaging/campaigns`, { page: campaignsPage, size: 20 }),
    enabled: tab === 1,
  });

  const templatesQuery = useQuery({
    queryKey: ['messaging-templates', orgId],
    queryFn: () => api.get<MessageTemplate[]>(`/orgs/${orgId}/messaging/templates`),
    enabled: tab === 2,
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => api.put(`/orgs/${orgId}/messaging/inbox/${id}/read`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messaging-inbox', orgId] });
      qc.invalidateQueries({ queryKey: ['messaging-unread', orgId] });
    },
  });

  const deleteTemplateMut = useMutation({
    mutationFn: (id: string) => api.del(`/orgs/${orgId}/messaging/templates/${id}`),
    onSuccess: () => {
      setFeedback({ ok: true, text: 'Template deleted.' });
      qc.invalidateQueries({ queryKey: ['messaging-templates', orgId] });
    },
    onError: (e) => setFeedback({ ok: false, text: errorMessage(e) }),
    onSettled: () => setDeleting(null),
  });

  return (
    <>
      <PageHeader
        title="Messaging"
        actions={manage && (
          <Button variant="contained" startIcon={<EditIcon />} onClick={() => setComposeOpen(true)}>
            New Message
          </Button>
        )}
      />
      <Stack spacing={2}>
        {feedback && <Alert severity={feedback.ok ? 'success' : 'error'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Inbox" />
          <Tab label="Sent History" />
          <Tab label="Templates" />
        </Tabs>

        {tab === 0 && (
          inboxQuery.isLoading ? <Loading /> : inboxQuery.isError ? <Alert severity="error">{errorMessage(inboxQuery.error)}</Alert> : (
            inboxQuery.data?.items.length === 0 ? (
              <Panel><EmptyState text="No messages yet." /></Panel>
            ) : (
              <Stack spacing={2}>
                <Card variant="outlined">
                  <List disablePadding>
                    {inboxQuery.data?.items.map((m) => (
                      <ListItemButton
                        key={m.id}
                        divider
                        onClick={() => !m.readAt && markReadMut.mutate(m.id)}
                        sx={{ bgcolor: m.readAt ? 'transparent' : 'action.hover' }}
                      >
                        <ListItemText
                          primary={
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Typography fontWeight={m.readAt ? 400 : 700}>
                                {m.subject || `${m.channel} from ${m.senderName}`}
                              </Typography>
                              <Chip size="small" label={m.channel} />
                              {!m.readAt && <Chip size="small" color="primary" label="Unread" />}
                            </Stack>
                          }
                          secondary={`${m.body} · ${fmtDateTime(m.sentAt)}`}
                        />
                        {!m.readAt && (
                          <Tooltip title="Mark as read">
                            <IconButton size="small" onClick={(e) => { e.stopPropagation(); markReadMut.mutate(m.id); }}>
                              <MarkEmailReadIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </ListItemButton>
                    ))}
                  </List>
                </Card>
                {inboxQuery.data && inboxQuery.data.total > inboxQuery.data.size && (
                  <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                    <Pagination
                      count={Math.ceil(inboxQuery.data.total / inboxQuery.data.size)}
                      page={inboxPage + 1}
                      onChange={(_, p) => setInboxPage(p - 1)}
                    />
                  </Box>
                )}
              </Stack>
            )
          )
        )}

        {tab === 1 && (
          campaignsQuery.isLoading ? <Loading /> : campaignsQuery.isError ? <Alert severity="error">{errorMessage(campaignsQuery.error)}</Alert> : (
            <>
              <Card variant="outlined">
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Sent At</TableCell>
                      <TableCell>Target</TableCell>
                      <TableCell>Channel</TableCell>
                      <TableCell>Message</TableCell>
                      <TableCell align="right">Recipients</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {campaignsQuery.data?.items.length === 0 ? (
                      <TableRow><TableCell colSpan={6}><Typography color="text.secondary">No messages sent yet.</Typography></TableCell></TableRow>
                    ) : campaignsQuery.data?.items.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDateTime(c.sentAt)}</TableCell>
                        <TableCell>{c.targetLabel}</TableCell>
                        <TableCell><Chip size="small" label={c.channel} /></TableCell>
                        <TableCell>
                          {c.subject && <Typography variant="body2" fontWeight={600}>{c.subject}</Typography>}
                          <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: 320 }}>{c.body}</Typography>
                        </TableCell>
                        <TableCell align="right">{c.recipientCount}</TableCell>
                        <TableCell><Chip size="small" label={c.status} variant="outlined" /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
            {campaignsQuery.data && campaignsQuery.data.total > campaignsQuery.data.size && (
              <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                <Pagination
                  count={Math.ceil(campaignsQuery.data.total / campaignsQuery.data.size)}
                  page={campaignsPage + 1}
                  onChange={(_, p) => setCampaignsPage(p - 1)}
                />
              </Box>
            )}
          </>
          )
        )}

        {tab === 2 && (
          <Stack spacing={2}>
            {manage && (
              <Box>
                <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setTemplateOpen(true)}>
                  Add Template
                </Button>
              </Box>
            )}
            {templatesQuery.isLoading ? <Loading /> : templatesQuery.isError ? <Alert severity="error">{errorMessage(templatesQuery.error)}</Alert> : (
              templatesQuery.data?.length === 0 ? (
                <Card variant="outlined"><CardContent><Typography color="text.secondary">No message templates yet.</Typography></CardContent></Card>
              ) : (
                <Stack spacing={1.5}>
                  {templatesQuery.data?.map((t) => (
                    <Card key={t.id} variant="outlined">
                      <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
                        <Box>
                          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                            <Typography fontWeight={600}>{t.name}</Typography>
                            <Chip size="small" label={t.channel} />
                          </Stack>
                          {t.subject && <Typography variant="body2" fontWeight={500}>{t.subject}</Typography>}
                          <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{t.body}</Typography>
                        </Box>
                        {t.canDelete && (
                          <IconButton size="small" color="error" onClick={() => setDeleting(t)} aria-label="Delete template">
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )
            )}
          </Stack>
        )}
      </Stack>

      <ConfirmDialog open={!!deleting} danger title="Delete template" confirmLabel="Delete"
        text={`Delete the template "${deleting?.name}"? This cannot be undone.`} onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteTemplateMut.mutateAsync(deleting.id).catch(() => {})} />

      {composeOpen && (
        <NewMessageWizard
          orgId={orgId}
          centerRestrictedId={access.centerId}
          centerLabel={centerLabel}
          onClose={() => setComposeOpen(false)}
          onSent={(count, ch) => {
            setFeedback({ ok: true, text: `Message queued (${ch} placeholder) for ${count} recipient(s).` });
            qc.invalidateQueries({ queryKey: ['messaging-campaigns', orgId] });
            qc.invalidateQueries({ queryKey: ['messaging-inbox', orgId] });
            qc.invalidateQueries({ queryKey: ['messaging-unread', orgId] });
          }}
        />
      )}

      {templateOpen && (
        <TemplateDialog
          orgId={orgId}
          onClose={() => setTemplateOpen(false)}
          onSaved={() => {
            setFeedback({ ok: true, text: 'Template saved.' });
            qc.invalidateQueries({ queryKey: ['messaging-templates', orgId] });
          }}
        />
      )}
    </>
  );
}
