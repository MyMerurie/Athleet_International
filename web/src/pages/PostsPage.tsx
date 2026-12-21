import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  Grid2 as Grid, IconButton, List, ListItem, ListItemText, MenuItem, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import type {
  AudienceScope, FileUploadResponse, Option, Page, PostDetail, PostStatus, PostSummary, RsvpResponse,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useOrg } from '../org/OrgContext';
import {
  ConfirmDialog, EmptyState, PageHeader, Segmented, SquarePagination, StatusPill, TableCard, useDebounced, type Tone,
} from '../components/common';
import { Loading } from '../App';
import { BRAND } from '../theme';
import { today } from './attendance/shared';

const PAGE_SIZE = 10;

const STATUS_LABEL: Record<PostStatus, string> = { DRAFT: 'Draft', PUBLISHED: 'Published', ARCHIVED: 'Archived' };
const STATUS_TONE: Record<PostStatus, Tone> = { DRAFT: 'orange', PUBLISHED: 'green', ARCHIVED: 'grey' };
const RSVP_LABEL: Record<RsvpResponse, string> = { GOING: 'Going', MAYBE: 'Maybe', NOT_GOING: 'Not Going' };

interface PostFormState {
  title: string;
  content: string;
  postedDate: string;
  status: PostStatus;
  audienceScope: AudienceScope;
  centerId: string;
  batchId: string;
  mediaFileId: string;
  mediaUrl: string;
  rsvpEnabled: boolean;
  sendNotification: boolean;
}

function emptyForm(centerId?: string, academyAllowed = true): PostFormState {
  return {
    title: '',
    content: '',
    postedDate: today(),
    status: 'PUBLISHED',
    audienceScope: centerId || !academyAllowed ? 'CENTER' : 'ACADEMY',
    centerId: centerId ?? '',
    batchId: '',
    mediaFileId: '',
    mediaUrl: '',
    rsvpEnabled: false,
    sendNotification: false,
  };
}

function PostDialog({
  orgId,
  centerRestrictedId,
  centerLabel,
  editing,
  onClose,
  onSaved,
}: {
  orgId: string;
  centerRestrictedId?: string;
  centerLabel: string;
  editing: PostSummary | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  // Only head office posts to the whole academy; class and cluster roles post to their own classes or batches.
  const academyAllowed = useOrg().allCenters;
  const [form, setForm] = useState<PostFormState>(() => emptyForm(centerRestrictedId, academyAllowed));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [uploading, setUploading] = useState(false);

  const centersQuery = useQuery({
    queryKey: ['center-options', orgId],
    queryFn: () => api.get<Option[]>(`/orgs/${orgId}/centers/options`),
  });

  const batchesQuery = useQuery({
    queryKey: ['batch-options', orgId, form.centerId],
    queryFn: () => api.get<Option[]>(`/orgs/${orgId}/centers/${form.centerId}/batches/options`),
    enabled: !!form.centerId && form.audienceScope === 'BATCH',
  });

  useEffect(() => {
    if (editing) {
      setForm({
        title: editing.title,
        content: editing.content,
        postedDate: editing.postedDate,
        status: editing.status,
        audienceScope: editing.audienceScope,
        centerId: editing.audienceScope === 'CENTER' ? (editing.audienceTargetId ?? '') : (centerRestrictedId ?? ''),
        batchId: editing.audienceScope === 'BATCH' ? (editing.audienceTargetId ?? '') : '',
        mediaFileId: editing.mediaFileId ?? '',
        mediaUrl: editing.mediaUrl ?? '',
        rsvpEnabled: editing.rsvpEnabled,
        sendNotification: false,
      });
    } else {
      setForm(emptyForm(centerRestrictedId, academyAllowed));
    }
    setErrors({});
    setErr('');
  }, [editing, centerRestrictedId, academyAllowed]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.upload<FileUploadResponse>(`/orgs/${orgId}/files`, fd, { purpose: 'POST_MEDIA' });
      setForm((prev) => ({ ...prev, mediaFileId: res.id }));
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const save = useMutation({
    mutationFn: () => {
      const targetId = form.audienceScope === 'CENTER'
        ? form.centerId || null
        : form.audienceScope === 'BATCH'
          ? form.batchId || null
          : null;
      const body = {
        title: form.title.trim(),
        content: form.content.trim(),
        postedDate: form.postedDate,
        status: form.status,
        audienceScope: form.audienceScope,
        audienceTargetId: targetId,
        mediaFileId: form.mediaFileId || null,
        mediaUrl: form.mediaUrl.trim() || null,
        rsvpEnabled: form.rsvpEnabled,
        sendNotification: form.sendNotification,
      };
      return editing
        ? api.put<PostSummary>(`/orgs/${orgId}/posts/${editing.id}`, body)
        : api.post<PostSummary>(`/orgs/${orgId}/posts`, body);
    },
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (e) => {
      setErrors(fieldErrors(e));
      setErr(errorMessage(e));
    },
  });

  const authorName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Staff';

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{editing ? 'Edit Post' : 'Create Post'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField
            label="Post Title"
            required
            value={form.title}
            error={!!errors.title}
            helperText={errors.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            inputProps={{ maxLength: 200 }}
          />
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Author" value={editing ? editing.authorName : authorName} disabled fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Posted Date"
                type="date"
                required
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={form.postedDate}
                onChange={(e) => setForm({ ...form, postedDate: e.target.value })}
              />
            </Grid>
          </Grid>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Post Status"
                fullWidth
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as PostStatus })}
              >
                <MenuItem value="DRAFT">Draft</MenuItem>
                <MenuItem value="PUBLISHED">Published</MenuItem>
                <MenuItem value="ARCHIVED">Archived</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Post To (Audience)"
                fullWidth
                value={form.audienceScope}
                onChange={(e) => setForm({ ...form, audienceScope: e.target.value as AudienceScope, batchId: '' })}
              >
                {academyAllowed && <MenuItem value="ACADEMY">Entire Academy</MenuItem>}
                <MenuItem value="CENTER">{centerLabel}</MenuItem>
                <MenuItem value="BATCH">Batch</MenuItem>
              </TextField>
            </Grid>
          </Grid>
          {(form.audienceScope === 'CENTER' || form.audienceScope === 'BATCH') && (
            <TextField
              select
              label={centerLabel}
              required
              value={form.centerId}
              disabled={!!centerRestrictedId}
              onChange={(e) => setForm({ ...form, centerId: e.target.value, batchId: '' })}
            >
              {(centersQuery.data ?? []).map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
              ))}
            </TextField>
          )}
          {form.audienceScope === 'BATCH' && (
            <TextField
              select
              label="Batch"
              required
              value={form.batchId}
              disabled={!form.centerId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
            >
              {(batchesQuery.data ?? []).map((b) => (
                <MenuItem key={b.id} value={b.id}>{b.name}</MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            label="Post Content"
            required
            multiline
            minRows={4}
            value={form.content}
            error={!!errors.content}
            helperText={errors.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
            <Button component="label" variant="outlined" startIcon={<UploadFileIcon />} disabled={uploading}>
              {uploading ? 'Uploading...' : (form.mediaFileId ? 'Photo Attached (Replace)' : 'Upload Photo')}
              <input type="file" hidden accept="image/jpeg,image/png" onChange={(e) => handleFile(e.target.files?.[0])} />
            </Button>
            <TextField
              label="Video / External Media URL (optional)"
              size="small"
              fullWidth
              value={form.mediaUrl}
              onChange={(e) => setForm({ ...form, mediaUrl: e.target.value })}
              inputProps={{ maxLength: 500 }}
            />
          </Stack>
          <Stack direction="row" spacing={2} flexWrap="wrap">
            <FormControlLabel
              control={<Checkbox checked={form.rsvpEnabled} onChange={(e) => setForm({ ...form, rsvpEnabled: e.target.checked })} />}
              label="Enable RSVP"
            />
            {form.status === 'PUBLISHED' && (
              <FormControlLabel
                control={<Checkbox checked={form.sendNotification} onChange={(e) => setForm({ ...form, sendNotification: e.target.checked })} />}
                label="Send Email/SMS Notification"
              />
            )}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={save.isPending || uploading} onClick={() => save.mutate()}>
          {form.sendNotification && form.status === 'PUBLISHED' ? (editing ? 'Save & Send' : 'Send') : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function AttendeesDialog({ orgId, postId, onClose }: { orgId: string; postId: string; onClose: () => void }) {
  const { fmtDateTime } = useOrg();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['post-detail', orgId, postId],
    queryFn: () => api.get<PostDetail>(`/orgs/${orgId}/posts/${postId}`),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>RSVP Attendees</DialogTitle>
      <DialogContent>
        {isLoading ? <Loading /> : isError ? <Alert severity="error">{errorMessage(error)}</Alert> : (
          data?.attendees.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 2 }}>No RSVP responses yet.</Typography>
          ) : (
            <List dense>
              {data?.attendees.map((a) => (
                <ListItem key={a.userId} secondaryAction={<Chip size="small" label={RSVP_LABEL[a.response]} />}>
                  <ListItemText primary={a.userName} secondary={fmtDateTime(a.respondedAt)} />
                </ListItem>
              ))}
            </List>
          )
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export function PostsPage() {
  const { orgId, access, can, centerLabel, fmtDate } = useOrg();
  const qc = useQueryClient();
  const manage = can('POSTS', 'MANAGE');
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search);
  const [statusFilter, setStatusFilter] = useState<PostStatus | ''>('');
  const [page, setPage] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PostSummary | null>(null);
  const [deleting, setDeleting] = useState<PostSummary | null>(null);
  const [attendeesPostId, setAttendeesPostId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['posts', orgId, statusFilter, debounced, page],
    queryFn: () => api.get<Page<PostSummary>>(`/orgs/${orgId}/posts`, {
      status: statusFilter || undefined,
      search: debounced || undefined,
      page,
      size: PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['posts', orgId] });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.del(`/orgs/${orgId}/posts/${id}`),
    onSuccess: () => {
      setDeleting(null);
      setFeedback({ ok: true, text: 'Post deleted.' });
      invalidate();
    },
    onError: (e) => { setDeleting(null); setFeedback({ ok: false, text: errorMessage(e) }); },
  });

  const rsvpMut = useMutation({
    mutationFn: ({ postId, response }: { postId: string; response: RsvpResponse }) =>
      api.post<PostDetail>(`/orgs/${orgId}/posts/${postId}/rsvp`, { response }),
    onSuccess: () => invalidate(),
    onError: (e) => setFeedback({ ok: false, text: errorMessage(e) }),
  });

  const notifyMut = useMutation({
    mutationFn: (postId: string) => api.post<{ recipientCount: number; channelSummary: string }>(`/orgs/${orgId}/posts/${postId}/notify`),
    onSuccess: (res) => setFeedback({ ok: true, text: `Dispatched ${res.recipientCount} notification(s) via ${res.channelSummary}.` }),
    onError: (e) => setFeedback({ ok: false, text: errorMessage(e) }),
  });

  const openCreate = () => { setEditing(null); setDialogOpen(true); };

  return (
    <>
      <PageHeader title="Posts" subtitle="Share news and announcements with your academy" />
      {feedback && (
        <Alert severity={feedback.ok ? 'success' : 'error'} onClose={() => setFeedback(null)} sx={{ mb: 2 }}>{feedback.text}</Alert>
      )}
      <TableCard
        toolbarLeft={
          <Segmented<PostStatus | ''>
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(0); }}
            options={[
              { value: '', label: 'All' },
              { value: 'PUBLISHED', label: 'Published' },
              { value: 'DRAFT', label: 'Draft' },
              { value: 'ARCHIVED', label: 'Archived' },
            ]}
          />
        }
        search={search}
        onSearch={(v) => { setSearch(v); setPage(0); }}
        onAdd={manage ? openCreate : undefined}
        addLabel="Create Post"
        footer={data && data.total > 0
          ? <SquarePagination page={page} size={PAGE_SIZE} total={data.total} onPage={setPage} />
          : undefined}
      >
        {isLoading ? <Loading /> : isError ? <Alert severity="error" sx={{ m: 3 }}>{errorMessage(error)}</Alert> : (
          data?.items.length === 0 ? (
            <Box sx={{ borderTop: `1px solid ${BRAND.border}` }}><EmptyState text="No posts found." /></Box>
          ) : (
            data?.items.map((p) => (
              <Box key={p.id} component="article" sx={{ px: 3, py: 2.5, borderTop: `1px solid ${BRAND.border}` }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'flex-start' }} spacing={1.5}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 17, fontWeight: 700, color: '#111', wordBreak: 'break-word' }}>{p.title}</Typography>
                    <Typography sx={{ fontSize: 13, color: BRAND.primary }}>
                      By {p.authorName} · {fmtDate(p.postedDate)} · Audience: {p.audienceLabel}
                    </Typography>
                  </Box>
                  <StatusPill label={STATUS_LABEL[p.status]} tone={STATUS_TONE[p.status]} />
                </Stack>
                <Typography sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 14, mt: 1.5 }}>{p.content}</Typography>
                {p.mediaDownloadUrl && (
                  <Box component="img" src={p.mediaDownloadUrl} alt={p.title}
                    sx={{ maxHeight: 260, maxWidth: '100%', borderRadius: 1, display: 'block', mt: 1.5 }} />
                )}
                {p.mediaUrl && (
                  <Typography variant="body2" sx={{ mt: 1, wordBreak: 'break-all' }}>
                    Media: <a href={p.mediaUrl} target="_blank" rel="noreferrer">{p.mediaUrl}</a>
                  </Typography>
                )}
                {(p.rsvpEnabled || p.canManage) && (
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={1} sx={{ mt: 1.5 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      {p.rsvpEnabled && p.status === 'PUBLISHED' && (['GOING', 'MAYBE', 'NOT_GOING'] as RsvpResponse[]).map((r) => (
                        <Button
                          key={r}
                          size="small"
                          variant={p.myRsvp === r ? 'contained' : 'outlined'}
                          onClick={() => rsvpMut.mutate({ postId: p.id, response: r })}
                        >
                          {RSVP_LABEL[r]}
                        </Button>
                      ))}
                      {p.rsvpEnabled && (
                        <Button size="small" startIcon={<PeopleOutlineIcon />} onClick={() => setAttendeesPostId(p.id)}>
                          Attendees ({p.rsvpCounts.going + p.rsvpCounts.maybe + p.rsvpCounts.notGoing})
                        </Button>
                      )}
                    </Stack>
                    {p.canManage && (
                      <Stack direction="row" spacing={0.5} sx={{ ml: 'auto' }}>
                        {p.status === 'PUBLISHED' && (
                          <Tooltip title="Send Email/SMS Notification">
                            <IconButton size="small" onClick={() => notifyMut.mutate(p.id)} aria-label="Notify">
                              <NotificationsActiveOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => { setEditing(p); setDialogOpen(true); }} aria-label="Edit">
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => setDeleting(p)} aria-label="Delete">
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    )}
                  </Stack>
                )}
              </Box>
            ))
          )
        )}
      </TableCard>

      {dialogOpen && (
        <PostDialog
          orgId={orgId}
          centerRestrictedId={access.centerId}
          centerLabel={centerLabel}
          editing={editing}
          onClose={() => setDialogOpen(false)}
          onSaved={() => {
            setFeedback({ ok: true, text: editing ? 'Post updated.' : 'Post created.' });
            invalidate();
          }}
        />
      )}

      {attendeesPostId && (
        <AttendeesDialog orgId={orgId} postId={attendeesPostId} onClose={() => setAttendeesPostId(null)} />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Delete post?"
        text={`Delete "${deleting?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
      />
    </>
  );
}
