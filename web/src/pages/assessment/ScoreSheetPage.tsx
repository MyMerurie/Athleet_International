import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TableBody,
  TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage, isStale } from '../../api/client';
import type { AssessmentParameter, ScoreCell, ScoreSheet, ScoreSheetStudent } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import {
  ConfirmDialog, EmptyState, HeaderButton, PageHeader, StatusPill, TableCard,
} from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { useRefreshAssessments } from './AssessmentDialog';
import { sheetStatus } from './AssessmentRunPage';
import { ScoreImportDialog } from './ScoreImportDialog';
import { Table } from '../../components/Table';

/** What is typed into one cell. */
interface Entry {
  value: string;
  option: string;
  comment: string;
}

const NUMBER = /^-?\d{1,7}(\.\d{1,3})?$/;
const keyOf = (studentId: string, parameterId: string) => `${studentId}:${parameterId}`;
const badNumber = (e: Entry) => e.value.trim() !== '' && !NUMBER.test(e.value.trim());

function stored(cell?: ScoreCell): Entry {
  return { value: cell?.value == null ? '' : String(cell.value), option: cell?.option ?? '', comment: cell?.comment ?? '' };
}

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The saved date, otherwise today pulled into the assessment's range. Empty while the assessment has not started. */
function defaultDate(sheet: ScoreSheet) {
  if (sheet.assessedOn) return sheet.assessedOn;
  const today = localToday();
  if (today < sheet.startDate) return '';
  return today > sheet.endDate ? sheet.endDate : today;
}

function CommentDialog({ target, onClose, onSave }: {
  target: { title: string; comment: string; readOnly: boolean } | null; onClose: () => void; onSave: (text: string) => void;
}) {
  const [text, setText] = useState('');
  useEffect(() => { if (target) setText(target.comment); }, [target]);
  const markup = /[<>]/.test(text);
  return (
    <Dialog open={!!target} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Comment</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{target?.title}</Typography>
        {target?.readOnly ? <Typography sx={{ whiteSpace: 'pre-wrap' }}>{target.comment || 'No comment.'}</Typography> : (
          <TextField autoFocus fullWidth multiline minRows={3} value={text} onChange={(e) => setText(e.target.value)}
            inputProps={{ maxLength: 500, 'aria-label': 'Comment' }} error={markup}
            helperText={markup ? 'The characters < and > are not allowed.' : `${text.length} / 500`} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{target?.readOnly ? 'Close' : 'Cancel'}</Button>
        {!target?.readOnly && <Button variant="contained" disabled={markup} onClick={() => onSave(text)}>OK</Button>}
      </DialogActions>
    </Dialog>
  );
}

function ReopenDialog({ open, onClose, onReopen, busy }: {
  open: boolean; onClose: () => void; onReopen: (reason: string) => void; busy: boolean;
}) {
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Reopen scores</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          The scores go back to draft and leave reports until completed again.
        </Typography>
        <TextField autoFocus fullWidth required label="Reason" multiline minRows={2} value={reason}
          onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 500 }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={reason.trim().length < 3 || busy} onClick={() => onReopen(reason.trim())}>Reopen</Button>
      </DialogActions>
    </Dialog>
  );
}

export function ScoreSheetPage() {
  const { orgId, fmtDate } = useOrg();
  const { assessmentId = '', batchId = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const refresh = useRefreshAssessments();
  const [edits, setEdits] = useState<Record<string, Entry>>({});
  const [date, setDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [comment, setComment] = useState<{ key: string; base: Entry; title: string; comment: string; readOnly: boolean } | null>(null);
  const [importing, setImporting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const url = `/orgs/${orgId}/assessments/${assessmentId}/batches/${batchId}`;
  const back = `/org/${orgId}/assessment/${assessmentId}`;
  const queryKey = ['assessment-sheet', orgId, assessmentId, batchId];

  const query = useQuery({ queryKey, queryFn: () => api.get<ScoreSheet>(url), staleTime: 0 });
  const sheet = query.data;
  const savedDate = sheet ? defaultDate(sheet) : '';
  const assessedOn = date ?? savedDate;
  const dateChanged = date !== null && date !== savedDate;
  const changes = Object.keys(edits).length;
  const dirty = changes > 0 || dateChanged;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** Takes a sheet the server returned as the new truth. */
  const accept = (next: ScoreSheet) => {
    refresh();
    qc.setQueryData(queryKey, next);
    setEdits({});
    setDate(null);
  };
  const fail = (e: unknown) => {
    setNotice(null);
    setError(errorMessage(e));
    if (isStale(e)) query.refetch();
  };
  const sendScores = (current: ScoreSheet) => api.put<ScoreSheet>(`${url}/scores`, {
    version: current.version,
    assessedOn,
    cells: Object.entries(edits).map(([key, e]) => {
      const [studentId, parameterId] = key.split(':');
      return {
        studentId, parameterId,
        value: e.value.trim() === '' ? null : Number(e.value.trim()),
        option: e.option || null,
        comment: e.comment.trim() || null,
      };
    }),
  });
  const save = useMutation({
    mutationFn: () => sendScores(sheet!),
    onSuccess: (next) => { accept(next); setError(null); setNotice('Draft saved.'); },
    onError: fail,
  });
  const complete = useMutation({
    mutationFn: async () => {
      let current = sheet!;
      if (dirty || !current.assessedOn) {
        current = await sendScores(current);
        accept(current);
      }
      return api.post<ScoreSheet>(`${url}/complete`, { version: current.version });
    },
    onSuccess: (next) => { accept(next); setError(null); setNotice('Scores completed.'); },
    onError: fail,
  });
  const reopen = useMutation({
    mutationFn: (reason: string) => api.post<ScoreSheet>(`${url}/reopen`, { version: sheet!.version, reason }),
    onSuccess: (next) => { accept(next); setReopening(false); setError(null); setNotice('Scores reopened.'); },
    onError: (e) => { setReopening(false); fail(e); },
  });

  const backButton = (
    <Button component={RouterLink} to={back} startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}
      onClick={(e) => { if (dirty) { e.preventDefault(); setLeaving(true); } }}>
      {sheet?.assessmentName ?? 'Assessment'}
    </Button>
  );
  if (query.isLoading) return <Loading />;
  if (!sheet) return <>{backButton}<Alert severity="error">{errorMessage(query.error)}</Alert></>;

  const parameters = sheet.tests.flatMap((t) => t.parameters);
  const entryFor = (s: ScoreSheetStudent, parameterId: string) =>
    edits[keyOf(s.studentId, parameterId)] ?? stored(s.cells.find((c) => c.parameterId === parameterId));
  const change = (key: string, base: Entry, patch: Partial<Entry>) => {
    setNotice(null);
    setEdits((all) => {
      const next = { ...(all[key] ?? base), ...patch };
      const { [key]: _, ...rest } = all;
      const same = next.value === base.value && next.option === base.option && next.comment === base.comment;
      return same ? rest : { ...rest, [key]: next };
    });
  };
  const invalid = Object.values(edits).some(badNumber);
  const busy = save.isPending || complete.isPending;
  const datable = assessedOn !== '' && assessedOn >= sheet.startDate && assessedOn <= sheet.endDate && assessedOn <= localToday();
  const status = sheetStatus({ status: sheet.status, started: !!sheet.assessedOn });
  const lastDay = sheet.endDate < localToday() ? sheet.endDate : localToday();

  const cellFor = (s: ScoreSheetStudent, p: AssessmentParameter) => {
    const key = keyOf(s.studentId, p.id);
    const base = stored(s.cells.find((c) => c.parameterId === p.id));
    const entry = entryFor(s, p.id);
    const editable = sheet.editable && s.onRoster;
    const needsComment = p.commentRule === 'MANDATORY' && (entry.value.trim() !== '' || entry.option !== '') && !entry.comment.trim();
    const label = `${p.name} for ${s.name}`;
    return (
      <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center">
        {!editable ? (
          <Typography sx={{ minWidth: 70, textAlign: 'center' }}>{entry.value || entry.option || '-'}</Typography>
        ) : p.scoreType === 'NUMERIC' ? (
          <TextField size="small" value={entry.value} error={badNumber(entry)} sx={{ width: 104 }}
            onChange={(e) => change(key, base, { value: e.target.value })}
            inputProps={{ inputMode: 'decimal', maxLength: 12, 'aria-label': label, style: { textAlign: 'center' } }} />
        ) : (
          <TextField select size="small" value={entry.option} sx={{ width: 140 }}
            onChange={(e) => change(key, base, { option: e.target.value })}
            SelectProps={{ displayEmpty: true, SelectDisplayProps: { 'aria-label': label } as Record<string, string> }}>
            <MenuItem value="">-</MenuItem>
            {p.options.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
          </TextField>
        )}
        {(editable || entry.comment) && (
          <Tooltip title={needsComment ? 'A comment is required' : entry.comment || 'Add a comment'}>
            <IconButton size="small" aria-label={`Comment on ${label}${needsComment ? ' (required)' : ''}`}
              sx={{ color: needsComment ? BRAND.red : entry.comment ? BRAND.primary : BRAND.muted }}
              onClick={() => setComment({ key, base, title: `${s.name} · ${p.name}`, comment: entry.comment, readOnly: !editable })}>
              {entry.comment ? <ChatBubbleIcon sx={{ fontSize: 18 }} /> : <ChatBubbleOutlineIcon sx={{ fontSize: 18 }} />}
            </IconButton>
          </Tooltip>
        )}
      </Stack>
    );
  };

  const stickyName = { position: 'sticky', left: 0, zIndex: 1, minWidth: 200, pl: 3, borderRight: `1px solid ${BRAND.border}` } as const;
  return (
    <>
      {backButton}
      <PageHeader title={sheet.batchName}
        subtitle={`${sheet.centerName} · ${sheet.assessmentName} · ${fmtDate(sheet.startDate)} – ${fmtDate(sheet.endDate)}`}
        actions={(
          <>
            <StatusPill label={status.label} tone={status.tone} />
            {sheet.editable && (
              <>
                <Tooltip title={changes ? 'Save your changes first' : ''}>
                  <span>
                    <HeaderButton icon={<UploadFileOutlinedIcon />} disabled={changes > 0 || !datable || busy}
                      onClick={() => setImporting(true)}>Import CSV</HeaderButton>
                  </span>
                </Tooltip>
                <Button variant="outlined" disabled={!dirty || invalid || !datable || busy} onClick={() => save.mutate()}>Save draft</Button>
                <Button variant="contained" disabled={invalid || !datable || busy} onClick={() => setCompleting(true)}>Complete</Button>
              </>
            )}
            {sheet.canReopen && <Button variant="contained" onClick={() => setReopening(true)}>Reopen</Button>}
          </>
        )} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}
      {sheet.status === 'DRAFT' && sheet.reopenReason && (
        <Alert severity="info" sx={{ mb: 2 }}>Reopened: {sheet.reopenReason}</Alert>
      )}
      {sheet.editable && sheet.startDate > localToday() && (
        <Alert severity="info" sx={{ mb: 2 }}>Scores can be entered from {fmtDate(sheet.startDate)}, when the assessment starts.</Alert>
      )}
      <TableCard
        toolbarLeft={sheet.editable ? (
          <TextField type="date" size="small" label="Assessment date" value={assessedOn} sx={{ width: 200 }}
            InputLabelProps={{ shrink: true }} inputProps={{ min: sheet.startDate, max: lastDay }}
            error={assessedOn !== '' && !datable} onChange={(e) => setDate(e.target.value)} />
        ) : (
          <Typography variant="body2" color="text.secondary">Assessment date: {fmtDate(sheet.assessedOn)}</Typography>
        )}
        toolbar={(
          <Typography variant="body2" color={dirty ? BRAND.orange : 'text.secondary'} fontWeight={500}>
            {dirty ? `Unsaved changes: ${changes + (dateChanged ? 1 : 0)}` : `${sheet.students.length} student(s)`}
          </Typography>
        )}
      >
        {!sheet.students.length ? <EmptyState text="No active students in this batch." icon={<GroupsOutlinedIcon />} />
          : !parameters.length ? <EmptyState text="The tests of this assessment have no parameters." />
          : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell rowSpan={2} sx={{ ...stickyName, zIndex: 2, bgcolor: BRAND.tableHead }}>Student</TableCell>
                  {sheet.tests.filter((t) => t.parameters.length).map((t) => (
                    <TableCell key={t.id} align="center" colSpan={t.parameters.length}
                      sx={{ borderBottom: `1px solid ${BRAND.border}`, fontWeight: 700 }}>{t.name}</TableCell>
                  ))}
                </TableRow>
                <TableRow>
                  {parameters.map((p) => (
                    <TableCell key={p.id} align="center" sx={{ minWidth: p.scoreType === 'NUMERIC' ? 150 : 190 }}>
                      {p.name}
                      <Typography variant="caption" display="block" color="text.secondary">
                        {[p.unit, p.commentRule === 'MANDATORY' ? 'comment required' : null].filter(Boolean).join(' · ') || ' '}
                      </Typography>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {sheet.students.map((s) => (
                  <TableRow key={s.studentId} hover>
                    <TableCell sx={{ ...stickyName, bgcolor: '#fff' }}>
                      <Typography variant="body2" fontWeight={500}>{s.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        ID {s.studentNo}{s.onRoster ? '' : ' · left the batch'}
                      </Typography>
                      {!s.onRoster && sheet.editable && s.cells.length > 0 && (
                        <Box>
                          <Button size="small" color="error" sx={{ px: 0 }}
                            onClick={() => s.cells.forEach((c) => change(keyOf(s.studentId, c.parameterId), stored(c), { value: '', option: '', comment: '' }))}>
                            Clear scores
                          </Button>
                        </Box>
                      )}
                    </TableCell>
                    {s.lockedBy ? (
                      <TableCell colSpan={parameters.length} sx={{ color: 'text.secondary' }}>
                        Already scored in {s.lockedBy} for this assessment.
                      </TableCell>
                    ) : parameters.map((p) => <TableCell key={p.id} align="center">{cellFor(s, p)}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
      </TableCard>
      <CommentDialog target={comment} onClose={() => setComment(null)}
        onSave={(text) => { if (comment) change(comment.key, comment.base, { comment: text }); setComment(null); }} />
      <ScoreImportDialog open={importing} path={`${url}/import`} assessedOn={assessedOn} onClose={() => setImporting(false)}
        onImported={() => { setDate(null); setNotice(null); refresh(); }} />
      <ConfirmDialog open={completing} title="Complete scores" confirmLabel="Complete"
        text={`Complete the scores of ${sheet.batchName}? They then count in results, and only head office can reopen them.`}
        onClose={() => setCompleting(false)}
        onConfirm={() => complete.mutateAsync().catch(() => {}).finally(() => setCompleting(false))} />
      <ReopenDialog open={reopening} busy={reopen.isPending} onClose={() => setReopening(false)} onReopen={(r) => reopen.mutate(r)} />
      <ConfirmDialog open={leaving} title="Leave without saving?" danger confirmLabel="Discard changes"
        text="The scores you changed have not been saved." onClose={() => setLeaving(false)}
        onConfirm={() => { setLeaving(false); navigate(back); }} />
    </>
  );
}
