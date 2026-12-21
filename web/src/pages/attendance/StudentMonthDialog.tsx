import { useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TableBody, TableCell, TableHead,
  TableRow, TextField, Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { api, errorMessage } from '../../api/client';
import type { StudentMonth, StudentSummary } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { Loading } from '../../App';
import { MarkChip, StatusChip, today } from './shared';
import { BRAND } from '../../theme';
import { Table } from '../../components/Table';

function Stat({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <Box sx={{ flex: 1, p: 2, borderRadius: 2, bgcolor: `${color}12`, border: `1px solid ${color}33` }}>
      <Typography sx={{ fontSize: 24, fontWeight: 700, color, lineHeight: 1.2 }}>{value}</Typography>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
    </Box>
  );
}

/** One student's attendance for a month: summary and the day list. Used by the dialog and the profile's Attendance tab. */
export function StudentMonthPanel({ studentId }: { studentId: string }) {
  const { orgId, fmtDate } = useOrg();
  const [month, setMonth] = useState(today().slice(0, 7));
  const q = useQuery({
    queryKey: ['att-student-month', orgId, studentId, month],
    queryFn: () => api.get<StudentMonth>(`/orgs/${orgId}/attendance/students/${studentId}`, { month }),
    enabled: !!month,
  });
  const d = q.data;
  return (
    <Stack spacing={2} sx={{ mt: 1 }}>
      <TextField type="month" label="Month" value={month} onChange={(e) => setMonth(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 200 }} />
      {q.isLoading ? <Loading /> : !d ? (q.isError ? <Alert severity="error">{errorMessage(q.error)}</Alert> : null) : (
        <>
          <Stack direction="row" spacing={2}>
            <Stat label="Present" value={d.present} color={BRAND.green} />
            <Stat label="Absent" value={d.absent} color={BRAND.red} />
            <Stat label="Attendance" value={`${d.percent}%`} color={BRAND.primary} />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Counted by day, including sessions awaiting approval. Rejected sessions are not counted.
          </Typography>
          {!d.days.length ? <Typography color="text.secondary">No attendance recorded this month.</Typography> : (
            <Table size="small">
              <TableHead><TableRow><TableCell>Date</TableCell><TableCell>Batch</TableCell><TableCell>Attendance</TableCell><TableCell>Session</TableCell></TableRow></TableHead>
              <TableBody>
                {d.days.map((x, i) => (
                  <TableRow key={`${x.date}-${i}`}>
                    <TableCell>{fmtDate(x.date)}</TableCell>
                    <TableCell>{x.batchName}</TableCell>
                    <TableCell data-keep><MarkChip status={x.status} /></TableCell>
                    <TableCell><StatusChip status={x.sessionStatus} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}
    </Stack>
  );
}

export function StudentMonthDialog({ student, onClose }: { student: StudentSummary | null; onClose: () => void }) {
  return (
    <Dialog open={!!student} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Attendance · {student?.firstName} {student?.lastName ?? ''}</DialogTitle>
      <DialogContent>{student && <StudentMonthPanel studentId={student.id} />}</DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}
