import { Alert, Box, Stack, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import LeaderboardOutlinedIcon from '@mui/icons-material/LeaderboardOutlined';
import { api, errorMessage } from '../../api/client';
import type { StudentAssessment, StudentAssessmentResult, Trend } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { EmptyState, Panel, SectionCard, StatusPill, type Tone } from '../../components/common';
import { Loading } from '../../App';
import { GradeBadge } from './grades';
import { Table } from '../../components/Table';

const TREND: Record<Trend, { label: string; tone: Tone }> = {
  BETTER: { label: 'Better', tone: 'green' },
  WORSE: { label: 'Worse', tone: 'red' },
  SAME: { label: 'Same', tone: 'grey' },
};

function reading(value: number | undefined, option: string | undefined, unit: string | undefined) {
  if (option) return option;
  if (value == null) return '-';
  return unit ? `${value} ${unit}` : String(value);
}

/** A student's results from completed score sheets, newest assessment first. */
export function StudentPerformance({ studentId }: { studentId: string }) {
  const { orgId, fmtDate } = useOrg();
  const q = useQuery({
    queryKey: ['student-assessments', orgId, studentId],
    queryFn: () => api.get<StudentAssessment[]>(`/orgs/${orgId}/students/${studentId}/assessments`),
  });

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Alert severity="error">{errorMessage(q.error)}</Alert>;
  if (!q.data.length) {
    return <Panel><EmptyState text="No completed assessments yet." icon={<LeaderboardOutlinedIcon />} /></Panel>;
  }

  const previous = (r: StudentAssessmentResult) => (r.previousOn ? (
    <>
      {reading(r.previousValue, r.previousOption, r.unit)}
      <Typography variant="caption" display="block" color="text.secondary">{fmtDate(r.previousOn)}</Typography>
    </>
  ) : '-');

  return (
    <Stack spacing={3}>
      {q.data.map((a) => (
        <SectionCard key={`${a.assessmentId}-${a.batchName}`} title={a.assessmentName} bodySx={{ p: 0 }}
          action={<Typography variant="body2" color="text.secondary">{a.batchName} · {fmtDate(a.assessedOn)}</Typography>}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow>
                <TableCell sx={{ pl: 3 }}>Parameter</TableCell>
                <TableCell>Area</TableCell>
                <TableCell>Result</TableCell>
                <TableCell align="center">Grade</TableCell>
                <TableCell>Previous</TableCell>
                <TableCell align="center">Change</TableCell>
                <TableCell>Comment</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {a.results.map((r) => (
                  <TableRow key={r.parameterId} hover>
                    <TableCell sx={{ pl: 3 }}>
                      <Typography variant="body2" fontWeight={500}>{r.parameterName}</Typography>
                      <Typography variant="caption" color="text.secondary">{r.testName}</Typography>
                    </TableCell>
                    <TableCell>{r.area}</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>{reading(r.value, r.option, r.unit)}</TableCell>
                    <TableCell align="center"><GradeBadge grade={r.grade} /></TableCell>
                    <TableCell>{previous(r)}</TableCell>
                    <TableCell align="center">
                      {r.trend ? <StatusPill label={TREND[r.trend].label} tone={TREND[r.trend].tone} /> : '-'}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 260, whiteSpace: 'pre-wrap' }}>{r.comment ?? '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </SectionCard>
      ))}
    </Stack>
  );
}
