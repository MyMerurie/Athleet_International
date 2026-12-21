import { useState } from 'react';
import {
  Alert, Box, Grid2 as Grid, MenuItem, Stack, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, errorMessage } from '../../api/client';
import type { LiveAttendance, TrackerGrid } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { isPrimaryView } from '../../components/Shell';
import { EmptyState, Panel, SectionCard, Segmented, SquarePagination, StatusPill, TableCard, type Tone } from '../../components/common';
import { Loading } from '../../App';
import { CenterSelect, StatusChip, addDays, today } from './shared';
import { BRAND } from '../../theme';
import { Table } from '../../components/Table';

const STAFF_TONE: Record<'IN' | 'OUT' | 'NOT_IN', Tone> = { IN: 'green', OUT: 'grey', NOT_IN: 'orange' };
const STAFF_LABEL = { IN: 'In', OUT: 'Out', NOT_IN: 'Not in' } as const;

function SubTitle({ children }: { children: string }) {
  return <Typography sx={{ fontWeight: 700, mb: 1, mt: 1 }}>{children}</Typography>;
}

function Live() {
  const { orgId, access, fmtDate, fmtDateTime } = useOrg();
  const primary = isPrimaryView(access);
  const q = useQuery({
    queryKey: ['att-live', orgId, primary],
    queryFn: () => api.get<LiveAttendance>(`/orgs/${orgId}/attendance/live`, { includeAffiliates: primary }),
    refetchInterval: 60000,
  });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Alert severity="error">{errorMessage(q.error)}</Alert>;
  if (!q.data.groups.length) return <Panel><EmptyState text="Nothing to show for today." /></Panel>;
  return (
    <Stack spacing={3}>
      <Typography sx={{ color: BRAND.primary }}>Today · {fmtDate(q.data.date)}</Typography>
      <Grid container spacing={3}>
        {q.data.groups.map((g) => (
          <Grid key={g.id} size={{ xs: 12, lg: 6 }}>
            <SectionCard title={g.name} bodySx={{ px: 0 }}>
              <Box sx={{ px: 3 }}><SubTitle>Staff</SubTitle></Box>
              {!g.staff.length ? <Typography variant="body2" color="text.secondary" sx={{ px: 3, mb: 2 }}>No staff.</Typography> : (
                <Box sx={{ overflowX: 'auto', mb: 2 }}>
                  <Table size="small">
                    <TableHead><TableRow>
                      <TableCell sx={{ pl: 3 }}>Name</TableCell><TableCell>Status</TableCell><TableCell>In</TableCell><TableCell>Out</TableCell><TableCell>Batch</TableCell>
                    </TableRow></TableHead>
                    <TableBody>
                      {g.staff.map((s) => (
                        <TableRow key={s.userId}>
                          <TableCell sx={{ pl: 3 }}>{s.name}</TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1}>
                              <StatusPill label={STAFF_LABEL[s.status]} tone={STAFF_TONE[s.status]} />
                              {s.outsideGeofence && <StatusPill label="Outside geofence" tone="orange" />}
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDateTime(s.inAt)}</TableCell>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDateTime(s.outAt)}</TableCell>
                          <TableCell>{s.batchName ?? '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              )}
              <Box sx={{ px: 3 }}><SubTitle>Sessions</SubTitle></Box>
              {!g.sessions.length ? <Typography variant="body2" color="text.secondary" sx={{ px: 3 }}>No batches train today.</Typography> : (
                <Box sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead><TableRow>
                      <TableCell sx={{ pl: 3 }}>Batch</TableCell><TableCell>Status</TableCell><TableCell align="center">Present / Total</TableCell>
                    </TableRow></TableHead>
                    <TableBody>
                      {g.sessions.map((s) => (
                        <TableRow key={s.batchId}>
                          <TableCell sx={{ pl: 3 }}>{s.batchName}</TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                              {(s.status || s.staffOnGround) && <StatusChip status={s.status} />}
                              {!s.staffOnGround && <StatusPill label="No staff on ground" tone="orange" />}
                            </Stack>
                          </TableCell>
                          <TableCell align="center">
                            <Box component="span" sx={{ color: BRAND.green, fontWeight: 500 }}>{s.present}</Box> / {s.total}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              )}
            </SectionCard>
          </Grid>
        ))}
      </Grid>
    </Stack>
  );
}

function Tracker() {
  const { orgId, access, centerLabel } = useOrg();
  const [type, setType] = useState<'STAFF' | 'STUDENT'>('STUDENT');
  const [from, setFrom] = useState(addDays(today(), -6));
  const [to, setTo] = useState(today());
  const [centerId, setCenterId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const days = (new Date(to).getTime() - new Date(from).getTime()) / 86400000 + 1;
  const rangeError = days < 1 ? 'The end date is before the start date.' : days > 31 ? 'Pick at most 31 days.' : null;
  const q = useQuery({
    queryKey: ['att-tracker', orgId, type, from, to, centerId, status, page],
    queryFn: () => api.get<TrackerGrid>(`/orgs/${orgId}/attendance/tracker`, { type, from, to, centerId, status, page, size: 25 }),
    enabled: !rangeError && !!from && !!to,
    placeholderData: keepPreviousData,
  });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0); };
  return (
    <>
      {rangeError && <Alert severity="warning" sx={{ mb: 2 }}>{rangeError}</Alert>}
      {q.isError && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(q.error)}</Alert>}
      {type === 'STUDENT' && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          P and A count every marked day shown, including faded ones awaiting approval. R = rejected, not counted.
        </Typography>
      )}
      <TableCard
        toolbarLeft={
          <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" alignItems="center">
            <Segmented value={type} onChange={reset(setType)} options={[{ value: 'STUDENT', label: 'Students' }, { value: 'STAFF', label: 'Staff' }]} />
            <TextField type="date" label="From" value={from} onChange={(e) => reset(setFrom)(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 160 }} />
            <TextField type="date" label="To" value={to} onChange={(e) => reset(setTo)(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 160 }} />
            {!access.centerId && <CenterSelect orgId={orgId} label={centerLabel} value={centerId} onChange={reset(setCenterId)} width={180} />}
            <TextField select label="Status" value={status} onChange={(e) => reset(setStatus)(e.target.value)} sx={{ width: 150 }}>
              <MenuItem value="">All</MenuItem>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="DEREGISTERED">Deregistered</MenuItem>
            </TextField>
          </Stack>
        }
        footer={!rangeError && <SquarePagination page={page} size={25} total={q.data?.total ?? 0} onPage={setPage} />}
      >
        {rangeError ? null : q.isLoading ? <Loading /> : !q.data?.rows.length ? <EmptyState text="No one to show." /> : (
          <Table size="small">
            <TableHead><TableRow>
              <TableCell sx={{ minWidth: 180, pl: 3 }}>Name</TableCell>
              {q.data.days.map((d) => <TableCell key={d} align="center" sx={{ px: 0.5 }}>{d.slice(8)}</TableCell>)}
              <TableCell align="center">{type === 'STUDENT' ? 'P' : 'In'}</TableCell>
              {type === 'STUDENT' && <TableCell align="center">A</TableCell>}
              <TableCell align="center" sx={{ pr: 3 }}>%</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {q.data.rows.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell sx={{ pl: 3 }}>{r.name}{r.subtitle && <Typography variant="caption" display="block" color="text.secondary">{r.subtitle}</Typography>}</TableCell>
                  {q.data.days.map((d) => {
                    // The API returns a cell only for days with attendance data.
                    const c = r.cells.find((x) => x.date === d);
                    const color = c?.code === 'A' ? BRAND.red : c?.code === 'P' || c?.code === 'IN' ? BRAND.green
                      : c?.code === 'R' ? BRAND.orange : BRAND.muted;
                    return (
                      <TableCell key={d} align="center" sx={{ px: 0.5, opacity: c?.pending ? 0.45 : 1 }}>
                        {c?.code ? (
                          <Box component="span" sx={{
                            display: 'inline-grid', placeItems: 'center', minWidth: 26, height: 26, px: 0.5, borderRadius: '6px',
                            fontSize: 12, fontWeight: 700, color, bgcolor: `${color}1A`,
                          }}>{c.code}</Box>
                        ) : <Box component="span" sx={{ color: BRAND.border }}>·</Box>}
                      </TableCell>
                    );
                  })}
                  <TableCell align="center" sx={{ color: BRAND.green, fontWeight: 500 }}>{r.present}</TableCell>
                  {type === 'STUDENT' && <TableCell align="center" sx={{ color: BRAND.red, fontWeight: 500 }}>{r.absent}</TableCell>}
                  <TableCell align="center" sx={{ pr: 3, fontWeight: 500 }}>{r.percent}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </>
  );
}

export function AttendanceDashboard() {
  const [sub, setSub] = useState<'LIVE' | 'TRACKER'>('LIVE');
  return (
    <>
      <Box sx={{ mb: 3 }}>
        <Segmented value={sub} onChange={setSub} options={[{ value: 'LIVE', label: 'Live' }, { value: 'TRACKER', label: 'Tracker' }]} />
      </Box>
      {sub === 'LIVE' ? <Live /> : <Tracker />}
    </>
  );
}
