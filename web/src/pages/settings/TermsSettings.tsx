import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { Page, TermsAcceptanceRow, TermsDraft, TermsOverview, TermsVersion, TermsVersionSummary } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { ConfirmDialog, EmptyState, SquarePagination, Underline } from '../../components/common';
import { Loading } from '../../App';
import { useCanChangeSettings, type Message } from './shared';
import { Table } from '../../components/Table';

const MAX = 20000;
const PAGE_SIZE = 10;

/** The text being edited. `version` is the saved draft's, absent while the draft has never been saved. */
interface Editing { body: string; savedBody?: string; version?: number }

function VersionDialog({ summary, onClose }: { summary: TermsVersionSummary; onClose: () => void }) {
  const { orgId, fmtDateTime } = useOrg();
  const q = useQuery({
    queryKey: ['terms-version', orgId, summary.id],
    queryFn: () => api.get<TermsVersion>(`/orgs/${orgId}/terms/versions/${summary.id}`),
  });
  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Terms &amp; Conditions, version {summary.versionNo}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Published {fmtDateTime(summary.publishedAt)}</Typography>
        {q.isLoading ? <Loading /> : !q.data ? <Alert severity="error">{errorMessage(q.error)}</Alert>
          : <Typography sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 14 }}>{q.data.body}</Typography>}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

function AcceptancesDialog({ summary, onClose }: { summary: TermsVersionSummary; onClose: () => void }) {
  const { orgId, fmtDateTime } = useOrg();
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ['terms-acceptances', orgId, summary.id, page],
    queryFn: () => api.get<Page<TermsAcceptanceRow>>(`/orgs/${orgId}/terms/versions/${summary.id}/acceptances`, { page, size: PAGE_SIZE }),
  });
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Who accepted version {summary.versionNo}</DialogTitle>
      <DialogContent>
        {q.isLoading ? <Loading /> : !q.data ? <Alert severity="error">{errorMessage(q.error)}</Alert>
          : !q.data.total ? <EmptyState text="No one has accepted this version yet. Parents accept the terms in the parent app, which is not available yet." />
          : (
            <>
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Accepted</TableCell></TableRow></TableHead>
                  <TableBody>
                    {q.data.items.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell>{r.name}</TableCell>
                        <TableCell sx={{ wordBreak: 'break-all' }}>{r.email ?? '-'}</TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDateTime(r.acceptedAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
              <SquarePagination page={page} size={PAGE_SIZE} total={q.data.total} onPage={setPage} />
            </>
          )}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

export function TermsSettings() {
  const { orgId, allCenters, fmtDateTime } = useOrg();
  const canChange = useCanChangeSettings();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['terms', orgId], queryFn: () => api.get<TermsOverview>(`/orgs/${orgId}/terms`) });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [msg, setMsg] = useState<Message | null>(null);
  const [fieldError, setFieldError] = useState<string>();
  const [confirm, setConfirm] = useState<'publish' | 'discard' | null>(null);
  const [viewing, setViewing] = useState<TermsVersionSummary | null>(null);
  const [accepted, setAccepted] = useState<TermsVersionSummary | null>(null);
  const draft = q.data?.draft;
  // The editor follows the saved draft: it opens with it, and closes when there is none.
  useEffect(() => {
    setEditing(draft ? { body: draft.body, savedBody: draft.body, version: draft.version } : null);
  }, [draft?.body, draft?.version]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => qc.invalidateQueries({ queryKey: ['terms', orgId] });
  const failed = (e: unknown) => {
    setFieldError(fieldErrors(e).body);
    setMsg({ ok: false, text: errorMessage(e) });
    return refresh();
  };
  const saveDraft = (e: Editing) => api.put<TermsDraft>(`/orgs/${orgId}/terms/draft`, { body: e.body, version: e.version });
  const save = useMutation({
    mutationFn: saveDraft,
    onSuccess: () => { setFieldError(undefined); setMsg({ ok: true, text: 'Draft saved.' }); return refresh(); },
    onError: (e) => {
      // A rejected text stays in the editor so it can be corrected.
      setFieldError(fieldErrors(e).body);
      setMsg({ ok: false, text: errorMessage(e) });
    },
  });
  const publish = useMutation({
    mutationFn: async (e: Editing) => {
      const version = e.version !== undefined && e.body === e.savedBody ? e.version : (await saveDraft(e)).version;
      return api.post<TermsVersion>(`/orgs/${orgId}/terms/draft/publish`, { version });
    },
    // Closed here too: text published without ever being saved leaves no draft behind for the effect above to notice.
    onSuccess: (v) => { setEditing(null); setFieldError(undefined); setMsg({ ok: true, text: `Version ${v.versionNo} published.` }); return refresh(); },
    onError: failed,
  });
  const discard = useMutation({
    mutationFn: () => api.del(`/orgs/${orgId}/terms/draft`),
    onSuccess: () => { setMsg({ ok: true, text: 'Draft discarded.' }); return refresh(); },
    onError: failed,
  });
  const start = useMutation({
    mutationFn: async () => {
      const latest = q.data?.versions[0];
      return latest ? (await api.get<TermsVersion>(`/orgs/${orgId}/terms/versions/${latest.id}`)).body : '';
    },
    onSuccess: (body) => { setMsg(null); setEditing({ body }); },
    onError: failed,
  });

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Alert severity="error">{errorMessage(q.error)}</Alert>;
  const { versions } = q.data;
  const next = (versions[0]?.versionNo ?? 0) + 1;
  const busy = save.isPending || publish.isPending || discard.isPending;
  const changed = !!editing && editing.body !== editing.savedBody;

  return (
    <Stack spacing={3}>
      {msg && <Alert severity={msg.ok ? 'success' : 'error'} onClose={() => setMsg(null)}>{msg.text}</Alert>}

      <Typography variant="body2" color="text.secondary">
        {versions.length ? `Version ${versions[0].versionNo} is in force.` : 'No terms have been published yet.'}
        {canChange && ' Write in plain text or Markdown. A published version never changes; to alter it, publish a new one.'}
      </Typography>

      {canChange && (editing ? (
        <Stack spacing={1.5}>
          <TextField multiline minRows={10} maxRows={24} label={`Draft of version ${next}`} value={editing.body}
            inputProps={{ maxLength: MAX }} error={!!fieldError}
            helperText={fieldError ?? `${editing.body.length.toLocaleString()} of ${MAX.toLocaleString()} characters`}
            onChange={(e) => setEditing({ ...editing, body: e.target.value })} />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button variant="outlined" disabled={busy || !changed || !editing.body.trim()} onClick={() => save.mutate(editing)}>Save draft</Button>
            <Button variant="contained" disabled={busy || !editing.body.trim()} onClick={() => setConfirm('publish')}>Publish</Button>
            <Button disabled={busy} onClick={() => (editing.version === undefined ? setEditing(null) : setConfirm('discard'))}>
              {editing.version === undefined ? 'Cancel' : 'Discard draft'}
            </Button>
          </Stack>
        </Stack>
      ) : (
        <div>
          <Button variant="contained" disabled={start.isPending} onClick={() => start.mutate()}>
            {versions.length ? 'Write a new version' : 'Write terms'}
          </Button>
        </div>
      ))}

      <Box>
        <Typography sx={{ fontWeight: 700, fontSize: 15 }}>Version history</Typography>
        <Underline width={28} sx={{ mt: 0.5, mb: 1.5 }} />
        {!versions.length ? <EmptyState text="Published versions will be listed here." /> : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Version</TableCell><TableCell>Published</TableCell><TableCell>By</TableCell><TableCell align="center">Accepted</TableCell><TableCell align="right">Actions</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {versions.map((v, i) => (
                  <TableRow key={v.id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {v.versionNo} {i === 0 && <Chip size="small" label="In force" color="primary" variant="outlined" sx={{ ml: 0.5 }} />}
                    </TableCell>
                    <TableCell>{fmtDateTime(v.publishedAt)}</TableCell>
                    <TableCell>{v.publishedBy ?? '-'}</TableCell>
                    <TableCell align="center">{v.accepted}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Button size="small" aria-label={`View version ${v.versionNo}`} onClick={() => setViewing(v)}>View</Button>
                      {allCenters && (
                        <Button size="small" aria-label={`Acceptances of version ${v.versionNo}`} onClick={() => setAccepted(v)}>Acceptances</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Box>

      {viewing && <VersionDialog summary={viewing} onClose={() => setViewing(null)} />}
      {accepted && <AcceptancesDialog summary={accepted} onClose={() => setAccepted(null)} />}
      <ConfirmDialog open={confirm === 'publish'} title={`Publish version ${next}`} confirmLabel="Publish"
        text="This becomes the version in force. It cannot be edited or removed afterwards."
        onClose={() => setConfirm(null)}
        onConfirm={() => { setConfirm(null); if (editing) publish.mutate(editing); }} />
      <ConfirmDialog open={confirm === 'discard'} title="Discard draft" confirmLabel="Discard" danger
        text="The saved draft is deleted. Published versions are not affected."
        onClose={() => setConfirm(null)}
        onConfirm={() => { setConfirm(null); discard.mutate(); }} />
    </Stack>
  );
}
