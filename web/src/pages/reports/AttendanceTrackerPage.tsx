import { useState } from 'react';
import { Alert, Box, Button, Popover, Stack, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import GroupsIcon from '@mui/icons-material/Groups';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, errorMessage } from '../../api/client';
import type { AttendanceTrackerReport, TrackerCell } from '../../api/types';
import { EmptyState, Panel, RoundButton, SearchBox, SquarePagination, StatusPill, Underline, useDebounced } from '../../components/common';
import { Loading } from '../../App';
import { useOrg } from '../../org/OrgContext';
import { BRAND } from '../../theme';
import { addDays, today } from '../attendance/shared';
import { FigureCard, ReportHeader, Select, batchesFor, named, useExport, useReportOptions } from './shared';
import { Table } from '../../components/Table';

const SIZE = 25;
const MAX_DAYS = 31;

const dayLabel = (iso: string) => iso.split('-').reverse().join('-');

function Mark({ cell }: { cell?: TrackerCell }) {
  if (!cell) return <>-</>;
  if (cell.code === 'R') {
    return (
      <Tooltip title="Rejected, not counted">
        <Box role="img" aria-label="Rejected, not counted" sx={{
          width: 32, height: 32, mx: 'auto', borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff',
          bgcolor: BRAND.orange, fontSize: 14, fontWeight: 700,
        }}>
          R
        </Box>
      </Tooltip>
    );
  }
  const present = cell.code === 'P';
  const text = `${present ? 'Present' : 'Absent'}${cell.pending ? ' (not approved yet)' : ''}`;
  return (
    <Tooltip title={text}>
      <Box role="img" aria-label={text} sx={{
        width: 32, height: 32, mx: 'auto', borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff',
        bgcolor: present ? BRAND.green : BRAND.red, opacity: cell.pending ? 0.45 : 1,
      }}>
        {present ? <CheckIcon sx={{ fontSize: 18 }} /> : <CloseIcon sx={{ fontSize: 18 }} />}
      </Box>
    </Tooltip>
  );
}

function RangePopover({ anchorEl, from, to, onClose, onApply }: {
  anchorEl: HTMLElement; from: string; to: string; onClose: () => void; onApply: (from: string, to: string) => void;
}) {
  const [a, setA] = useState(from);
  const [b, setB] = useState(to);
  const error = !a || !b ? 'Choose both dates' : b < a ? 'The end date is before the start date'
    : b > addDays(a, MAX_DAYS - 1) ? `Choose at most ${MAX_DAYS} days` : null;
  return (
    <Popover open anchorEl={anchorEl} onClose={onClose} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }} slotProps={{ paper: { sx: { mt: 1, p: 2.5, width: 300, borderRadius: 2 } } }}>
      <Typography fontWeight={700}>Date range</Typography>
      <Underline width={28} sx={{ mt: 0.5, mb: 2 }} />
      <Stack spacing={2}>
        <TextField label="From" type="date" value={a} onChange={(e) => setA(e.target.value)} InputLabelProps={{ shrink: true }} />
        <TextField label="To" type="date" value={b} onChange={(e) => setB(e.target.value)} InputLabelProps={{ shrink: true }}
          error={!!error} helperText={error ?? `Up to ${MAX_DAYS} days`} />
      </Stack>
      <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!!error} onClick={() => onApply(a, b)}>Apply</Button>
      </Stack>
    </Popover>
  );
}

export function AttendanceTrackerPage() {
  const { orgId, centerLabel, fmtDate } = useOrg();
  const options = useReportOptions();
  const [search, setSearch] = useState('');
  const [centerId, setCenterId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  // This month so far; a calendar month never exceeds the 31 days the report allows.
  const [range, setRange] = useState(() => ({ from: `${today().slice(0, 8)}01`, to: today() }));
  const [rangeEl, setRangeEl] = useState<HTMLElement | null>(null);
  const [page, setPage] = useState(0);
  const term = useDebounced(search.trim());
  const query = { ...range, centerId: centerId || undefined, batchId: batchId || undefined, status, search: term || undefined };
  const report = useQuery({
    queryKey: ['report', orgId, 'attendance-tracker', query, page],
    queryFn: () => api.get<AttendanceTrackerReport>(`/orgs/${orgId}/reports/attendance-tracker`, { ...query, page, size: SIZE }),
    placeholderData: keepPreviousData,
  });
  const csv = useExport('attendance-tracker', query, `attendance-tracker-${range.from}-to-${range.to}.csv`);
  const data = report.data;
  const s = data?.summary;
  const batches = batchesFor(options.data, centerId);
  const change = (apply: () => void) => { apply(); setPage(0); };
  const dayCell = { borderLeft: `1px solid ${BRAND.border}`, minWidth: 108 };
  return (
    <>
      <ReportHeader title="Attendance Tracker" subtitle={`Track & manage student attendance across ${centerLabel.toLowerCase()} and batches`}
        onExport={data?.total ? csv.run : undefined} exporting={csv.busy} />
      {csv.alert}
      <Box sx={{ display: 'grid', gap: 3, mb: 3, gridTemplateColumns: { xs: '1fr 1fr', lg: 'repeat(4, 1fr)' } }}>
        <FigureCard color={BRAND.pink} icon={<GroupsIcon />} label="Total Students" value={s ? s.totalStudents : '…'} />
        <FigureCard color={BRAND.green} icon={<CheckIcon />} label="Present (Average)" value={s ? s.presentAverage : '…'} />
        <FigureCard color={BRAND.red} icon={<CloseIcon />} label="Absent (Average)" value={s ? s.absentAverage : '…'} />
        <FigureCard color={BRAND.primary} icon={<CalendarMonthOutlinedIcon />} label="Attendance (%)" value={s ? s.attendancePercent : '…'} />
      </Box>
      <Panel>
        <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap sx={{ px: 3, pt: 2.5 }}>
          <Box sx={{ flex: '1 1 220px', '& > div': { width: '100%' } }}>
            <SearchBox placeholder="Search student" value={search} onChange={(v) => change(() => setSearch(v))} />
          </Box>
          <Select width={150} label={centerLabel} value={centerId} options={named(options.data?.classes ?? [])}
            onChange={(v) => change(() => { setCenterId(v); setBatchId(''); })} />
          <Select width={150} label="Status" value={status} all={null} onChange={(v) => change(() => setStatus(v))}
            options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'DEREGISTERED', label: 'Deregistered' }]} />
          <Select width={160} label="Batch" value={batchId} options={named(batches)} loading={options.isLoading}
            empty={centerId || options.data?.classes.length === 1 ? `No batches in this ${centerLabel.toLowerCase()} yet` : `Choose a ${centerLabel.toLowerCase()} first`}
            onChange={(v) => change(() => setBatchId(v))} />
          <RoundButton title="Choose date range" tone="add" onClick={(e) => setRangeEl(e.currentTarget)}>
            <CalendarMonthOutlinedIcon fontSize="small" />
          </RoundButton>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ px: 3, py: 1.5 }}>
          {fmtDate(range.from)} to {fmtDate(range.to)} · totals include faded marks awaiting approval; rejected days (R) are not counted
        </Typography>
        {report.isError ? <Alert severity="error" sx={{ mx: 3, mb: 3 }}>{errorMessage(report.error)}</Alert>
          : !data ? <Loading />
            : !data.rows.length ? <EmptyState text="No students match." />
              : (
                <Box sx={{ overflowX: 'auto', scrollbarWidth: 'thin', scrollbarColor: `${BRAND.red} transparent` }}
                  tabIndex={0} role="region" aria-label="Attendance by day">
                  <Table sx={{ '& td, & th': { whiteSpace: 'nowrap' } }}>
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ pl: 3 }}>Sl.</TableCell><TableCell>Name</TableCell><TableCell>Age</TableCell>
                        <TableCell>Student ID</TableCell><TableCell align="center">Status</TableCell><TableCell>{centerLabel}</TableCell>
                        <TableCell>Batch</TableCell><TableCell align="center">Days Attended</TableCell>
                        {data.days.map((d) => <TableCell key={d} align="center" sx={dayCell}>{dayLabel(d)}</TableCell>)}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.rows.map((r, i) => {
                        const cells = new Map(r.cells.map((c) => [c.date, c]));
                        return (
                          <TableRow key={r.id} hover>
                            <TableCell sx={{ pl: 3 }}>{data.page * data.size + i + 1}</TableCell>
                            <TableCell data-primary sx={{ fontWeight: 500 }}>{r.name}</TableCell>
                            <TableCell>{r.age ?? '-'}</TableCell>
                            <TableCell>{r.studentNo}</TableCell>
                            <TableCell align="center"><StatusPill label={r.status} tone={r.status === 'Active' ? 'green' : 'grey'} /></TableCell>
                            <TableCell>{r.className ?? '-'}</TableCell>
                            <TableCell>{r.batches ?? '-'}</TableCell>
                            <TableCell align="center">{r.daysAttended}</TableCell>
                            {data.days.map((d) => <TableCell key={d} align="center" sx={dayCell}><Mark cell={cells.get(d)} /></TableCell>)}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </Box>
              )}
        {data && <SquarePagination page={page} size={SIZE} total={data.total} onPage={setPage} />}
      </Panel>
      {rangeEl && (
        <RangePopover anchorEl={rangeEl} from={range.from} to={range.to} onClose={() => setRangeEl(null)}
          onApply={(from, to) => { change(() => setRange({ from, to })); setRangeEl(null); }} />
      )}
    </>
  );
}
