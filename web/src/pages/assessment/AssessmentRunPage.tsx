import { useState } from 'react';
import {
  Alert, Box, Button, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import type { AssessmentBatchProgress, AssessmentDetail } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { ConfirmDialog, HeaderButton, PageHeader, Panel, StatusPill, TableCard, type Tone } from '../../components/common';
import { Loading } from '../../App';
import { AssessmentDialog, useRefreshAssessments } from './AssessmentDialog';
import { Table } from '../../components/Table';

export function sheetStatus(b: { status: string; started: boolean }): { label: string; tone: Tone } {
  if (b.status === 'COMPLETED') return { label: 'Completed', tone: 'green' };
  return b.started ? { label: 'Draft', tone: 'blue' } : { label: 'Not started', tone: 'grey' };
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Panel sx={{ p: 3 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700, color: '#111', mt: 0.5 }}>{value}</Typography>
      {note && <Typography variant="body2" color="text.secondary">{note}</Typography>}
    </Panel>
  );
}

export function AssessmentRunPage() {
  const { orgId, can, centerLabel, fmtDate } = useOrg();
  const { assessmentId = '' } = useParams();
  const navigate = useNavigate();
  const refresh = useRefreshAssessments();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/org/${orgId}/assessment`;

  const run = useQuery({
    queryKey: ['assessment-run', orgId, assessmentId],
    queryFn: () => api.get<AssessmentDetail>(`/orgs/${orgId}/assessments/${assessmentId}`),
  });
  const remove = useMutation({
    mutationFn: () => api.del(`/orgs/${orgId}/assessments/${assessmentId}`),
    onSuccess: () => { navigate(base); refresh(); },
    onError: (e) => setError(errorMessage(e)),
  });

  const back = <Button component={RouterLink} to={base} startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>Assessment</Button>;
  if (run.isLoading) return <Loading />;
  if (!run.data) return <>{back}<Alert severity="error">{errorMessage(run.error)}</Alert></>;
  const a = run.data;
  const completed = a.batches.filter((b) => b.status === 'COMPLETED').length;
  const sheetLabel = (b: AssessmentBatchProgress) => (can('ASSESSMENT', 'MANAGE') && b.status === 'DRAFT' ? 'Enter scores' : 'View');

  return (
    <>
      {back}
      <PageHeader title={a.name}
        subtitle={`${fmtDate(a.startDate)} – ${fmtDate(a.endDate)} · ${a.tests.map((t) => t.name).join(', ')} · One Time`}
        actions={a.canEdit ? (
          <>
            <HeaderButton icon={<DeleteOutlineIcon />} onClick={() => setDeleting(true)}
              disabled={a.hasScores}>Delete</HeaderButton>
            <Button variant="contained" startIcon={<EditOutlinedIcon />} onClick={() => setEditing(true)}>Edit</Button>
          </>
        ) : undefined} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <Box sx={{ display: 'grid', gap: 3, mb: 3, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
        <Figure label="Batches completed" value={`${completed} / ${a.batches.length}`} />
        <Figure label="Players assessed" value={`${a.studentsAssessed} / ${a.students}`} />
        <Figure label="Assessors" value={String(a.staff.length)}
          note={a.staff.length ? a.staff.map((s) => s.name).join(', ') : 'None named'} />
      </Box>
      <TableCard>
        <Table>
          <TableHead><TableRow>
            <TableCell sx={{ pl: 4 }}>Batch</TableCell>
            <TableCell>{centerLabel}</TableCell>
            <TableCell>Assessment date</TableCell>
            <TableCell align="center">Players assessed</TableCell>
            <TableCell align="center">Status</TableCell>
            <TableCell align="center" sx={{ width: 170 }}>Scores</TableCell>
          </TableRow></TableHead>
          <TableBody>
            {a.batches.map((b) => {
              const status = sheetStatus(b);
              return (
                <TableRow key={b.batchId} hover>
                  <TableCell sx={{ pl: 4, fontWeight: 500 }}>{b.batchName}</TableCell>
                  <TableCell>{b.centerName}</TableCell>
                  <TableCell>{fmtDate(b.assessedOn)}</TableCell>
                  <TableCell align="center">{b.studentsAssessed} / {b.students}</TableCell>
                  <TableCell align="center"><StatusPill label={status.label} tone={status.tone} /></TableCell>
                  <TableCell align="center">
                    <Button component={RouterLink} to={`${base}/${a.id}/batches/${b.batchId}`} size="small" variant="outlined"
                      aria-label={`${sheetLabel(b)} for ${b.batchName}`}>
                      {sheetLabel(b)}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableCard>
      <AssessmentDialog open={editing} assessmentId={a.id} onClose={() => setEditing(false)} />
      <ConfirmDialog open={deleting} title="Delete assessment" danger confirmLabel="Delete"
        text={`Delete the assessment "${a.name}"?`}
        onClose={() => setDeleting(false)}
        onConfirm={() => remove.mutateAsync().catch(() => {}).finally(() => setDeleting(false))} />
    </>
  );
}
