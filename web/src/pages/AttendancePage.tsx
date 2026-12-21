import { useState } from 'react';
import { Alert, Box, Button, Stack, TableBody, TableCell, TableHead, TableRow, TextField } from '@mui/material';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';
import type { Page, SessionBatch, SessionSummary } from '../api/types';
import { useOrg } from '../org/OrgContext';
import { EmptyState, HeaderButton, PageHeader, Segmented, SquarePagination, TableCard } from '../components/common';
import { MyAttendanceDialog } from '../components/MyAttendanceDialog';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import { Loading } from '../App';
import { SessionDialog } from './attendance/SessionDialog';
import { StaffInOut } from './attendance/StaffInOut';
import { CenterSelect, StatusChip, today } from './attendance/shared';
import { BRAND } from '../theme';
import { Table } from '../components/Table';
import { PageTabs } from '../components/PageTabs';

const PAGE_SIZE = 10;

/** Green / red numbers for present / absent counts. */
export function Count({ n, tone }: { n: number | string; tone: 'green' | 'red' }) {
  return <Box component="span" sx={{ fontWeight: 500, color: tone === 'green' ? BRAND.green : BRAND.red }}>{n}</Box>;
}

function MarkStudents() {
  const { orgId, access, centerLabel } = useOrg();
  const allCenters = !access.centerId;
  const [date, setDate] = useState(today());
  const [centerId, setCenterId] = useState('');
  const [open, setOpen] = useState<{ batchId: string; date: string } | null>(null);
  const list = useQuery({
    queryKey: ['att-batches', orgId, date, centerId],
    queryFn: () => api.get<SessionBatch[]>(`/orgs/${orgId}/attendance/session-batches`, { date, centerId }),
    enabled: !!date,
  });
  return (
    <>
      {list.isError && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(list.error)}</Alert>}
      <TableCard
        toolbarLeft={
          <Stack direction="row" spacing={2}>
            <TextField type="date" label="Date" value={date} onChange={(e) => setDate(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 180 }} />
            {allCenters && <CenterSelect orgId={orgId} label={centerLabel} value={centerId} onChange={setCenterId} width={220} />}
          </Stack>
        }
      >
        {list.isLoading ? <Loading /> : !list.data?.length ? <EmptyState text="No batches train on this date." /> : (
          <Table>
            <TableHead><TableRow>
              <TableCell sx={{ pl: 4 }}>Batch</TableCell><TableCell>{centerLabel}</TableCell><TableCell align="center">Status</TableCell>
              <TableCell align="center">Present</TableCell><TableCell align="center">Absent</TableCell><TableCell align="center">Students</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {list.data.map((b) => (
                <TableRow key={b.batchId} hover sx={{ cursor: 'pointer' }} onClick={() => setOpen({ batchId: b.batchId, date })}>
                  <TableCell sx={{ pl: 4, color: BRAND.primary, fontWeight: 500 }}>{b.batchName}</TableCell>
                  <TableCell>{b.centerName}</TableCell>
                  <TableCell align="center"><StatusChip status={b.status} /></TableCell>
                  <TableCell align="center"><Count n={b.present} tone="green" /></TableCell>
                  <TableCell align="center"><Count n={b.absent} tone="red" /></TableCell>
                  <TableCell align="center">{b.sessionId ? b.total : '-'}</TableCell>
                  <TableCell sx={{ display: { md: 'none' } }}><Button variant="outlined" size="small">Open attendance</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
      <SessionDialog batchId={open?.batchId ?? null} date={open?.date ?? date} onClose={() => setOpen(null)} />
    </>
  );
}

const FILTERS = {
  PENDING: 'SUBMITTED,RESUBMITTED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  ALL: 'SUBMITTED,RESUBMITTED,APPROVED,REJECTED',
} as const;

function Approvals() {
  const { orgId, centerLabel, fmtDate } = useOrg();
  const [filter, setFilter] = useState<keyof typeof FILTERS>('PENDING');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<SessionSummary | null>(null);
  const list = useQuery({
    queryKey: ['att-approvals', orgId, filter, page, PAGE_SIZE],
    queryFn: () => api.get<Page<SessionSummary>>(`/orgs/${orgId}/attendance/sessions`, { status: FILTERS[filter], page, size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      {list.isError && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(list.error)}</Alert>}
      <TableCard
        toolbarLeft={
          <Segmented value={filter} onChange={(v) => { setFilter(v); setPage(0); }} options={[
            { value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' },
            { value: 'REJECTED', label: 'Rejected' }, { value: 'ALL', label: 'All' },
          ]} />
        }
        footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />}
      >
        {list.isLoading ? <Loading /> : !list.data?.items.length ? <EmptyState text="Nothing here." /> : (
          <Table>
            <TableHead><TableRow>
              <TableCell sx={{ pl: 4 }}>Date</TableCell><TableCell>Batch</TableCell><TableCell>{centerLabel}</TableCell>
              <TableCell align="center">Status</TableCell><TableCell align="center">Present</TableCell><TableCell align="center">Absent</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {list.data.items.map((s) => (
                <TableRow key={s.id} hover sx={{ cursor: 'pointer' }} onClick={() => setOpen(s)}>
                  <TableCell sx={{ pl: 4, whiteSpace: 'nowrap' }}>{fmtDate(s.date)}</TableCell>
                  <TableCell sx={{ color: BRAND.primary, fontWeight: 500 }}>{s.batchName}</TableCell>
                  <TableCell>{s.centerName}</TableCell>
                  <TableCell align="center"><StatusChip status={s.status} /></TableCell>
                  <TableCell align="center"><Count n={s.present} tone="green" /></TableCell>
                  <TableCell align="center"><Count n={s.absent} tone="red" /></TableCell>
                  <TableCell sx={{ display: { md: 'none' } }}><Button variant="outlined" size="small">Open attendance</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
      <SessionDialog batchId={open?.batchId ?? null} date={open?.date ?? today()} onClose={() => setOpen(null)} />
    </>
  );
}

type AttTab = 'mark' | 'approvals' | 'staff';

export function AttendancePage() {
  const { can } = useOrg();
  const approver = can('ATTENDANCE_APPROVAL', 'MANAGE');
  const [tab, setTab] = useState<AttTab>('mark');
  const [punching, setPunching] = useState(false);
  // Approvals and other people's shifts are a supervisor's job; a coach marks students and punches in for themselves.
  const tabs: { value: AttTab; label: string }[] = [
    { value: 'mark', label: 'Mark Students' },
    ...(approver ? [{ value: 'approvals' as const, label: 'Approvals' }, { value: 'staff' as const, label: 'Staff In/Out' }] : []),
  ];
  return (
    <>
      <PageHeader title="Attendance" subtitle="Mark, approve and track attendance"
        actions={
          <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" alignItems="center">
            {tabs.length > 1 && <PageTabs value={tab} options={tabs} onChange={setTab} />}
            <HeaderButton icon={<AccessTimeOutlinedIcon />} onClick={() => setPunching(true)}>My attendance</HeaderButton>
          </Stack>
        } />
      <MyAttendanceDialog open={punching} onClose={() => setPunching(false)} />
      {tab === 'mark' && <MarkStudents />}
      {tab === 'approvals' && approver && <Approvals />}
      {tab === 'staff' && approver && <StaffInOut />}
    </>
  );
}
