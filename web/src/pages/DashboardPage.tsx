import { useState, type ReactNode } from 'react';
import {
  Alert, Box, Grid2 as Grid, LinearProgress, Stack, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import GroupsIcon from '@mui/icons-material/Groups';
import BarChartIcon from '@mui/icons-material/BarChart';
import EventSeatOutlinedIcon from '@mui/icons-material/EventSeatOutlined';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { GeneralDashboard } from '../api/types';
import { useOrg } from '../org/OrgContext';
import { isPrimaryView } from '../components/Shell';
import { Loading } from '../App';
import { CountPill, EmptyState, PageHeader, Panel, SectionCard } from '../components/common';
import { BarChart, DonutChart } from '../components/charts';
import { AttendanceDashboard } from './attendance/AttendanceDashboard';
import { PerformanceDashboard } from './assessment/PerformanceDashboard';
import { plural } from './ClassesPage';
import { BRAND } from '../theme';
import { Table } from '../components/Table';
import { PageTabs } from '../components/PageTabs';
import { useIsPhone } from '../components/useIsPhone';

type DashTab = 'HEADCOUNT' | 'UTILIZATION' | 'ATTENDANCE' | 'PERFORMANCE';

const pct = (part: number, whole: number) => (whole ? Math.round((part * 100) / whole) : 0);

/** Soft decorative arcs in the corner of the KPI cards (as in the design). */
function Arcs({ color }: { color: string }) {
  return (
    <Box component="svg" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden
      sx={{ position: 'absolute', right: 0, bottom: 0, width: '55%', height: '100%', pointerEvents: 'none' }}>
      <circle cx="300" cy="150" r="130" fill={color} opacity="0.35" />
      <circle cx="300" cy="150" r="90" fill={color} opacity="0.5" />
    </Box>
  );
}

export function KpiCard({ tone, icon, value, label, sub }: {
  tone: 'blue' | 'orange'; icon: ReactNode; value: ReactNode; label: string; sub?: ReactNode;
}) {
  const blue = tone === 'blue';
  return (
    <Box sx={{
      position: 'relative', overflow: 'hidden', borderRadius: 2, p: 3, minHeight: 112, height: '100%',
      bgcolor: blue ? BRAND.primary : '#FFE3CC', color: blue ? '#fff' : '#111',
      boxShadow: BRAND.cardShadow, display: 'flex', alignItems: 'center', gap: 2.5,
    }}>
      <Arcs color={blue ? '#3B7FC4' : '#FFC999'} />
      <Box sx={{
        width: 56, height: 56, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', zIndex: 1,
        bgcolor: blue ? '#fff' : BRAND.orange, color: blue ? BRAND.primary : '#fff',
      }}>
        {icon}
      </Box>
      <Box sx={{ alignSelf: 'stretch', width: 2, bgcolor: blue ? 'rgba(255,255,255,0.5)' : BRAND.orange, zIndex: 1 }} />
      <Box sx={{ zIndex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>{value}</Typography>
        <Typography sx={{ fontWeight: 500 }}>{label}</Typography>
        {sub && <Typography variant="body2" sx={{ opacity: blue ? 0.85 : 0.75, mt: 0.25 }}>{sub}</Typography>}
      </Box>
    </Box>
  );
}

function Headcount({ d, groupLabel }: { d: GeneralDashboard; groupLabel: string }) {
  const byAcademy = d.groupedBy === 'ACADEMY';
  const groups = byAcademy ? 'Academies' : plural(groupLabel);
  const used = pct(d.totalStudents, d.totalCapacity);
  const rows = [...d.headcount].sort((a, b) => b.total - a.total);
  const util = [...d.utilization].sort((a, b) => b.utilization - a.utilization);
  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: 6 }}>
        <KpiCard tone="blue" icon={<GroupsIcon fontSize="large" />} value={d.totalStudents.toLocaleString()} label="Current Headcount"
          sub={`${groups}: ${byAcademy ? d.headcount.length : d.totalCenters}  |  Batches: ${d.totalBatches}`} />
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <KpiCard tone="orange" icon={<BarChartIcon fontSize="large" />} value={`${used}%`} label="Capacity utilization"
          sub={`${d.totalStudents.toLocaleString()} of ${d.totalCapacity.toLocaleString()} places used`} />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <SectionCard title="Age wise breakup" info="Active students by age group">
          <BarChart data={Object.entries(d.ageBuckets).map(([label, value]) => ({ label, value }))} />
        </SectionCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <SectionCard title="Gender Ratio" info="Active students by gender" bodySx={{ display: 'flex', alignItems: 'center' }}>
          <DonutChart segments={[
            { label: 'Male', value: d.male, color: BRAND.primary },
            { label: 'Female', value: d.female, color: BRAND.pink },
            ...(d.other > 0 ? [{ label: 'Other', value: d.other, color: '#9CA3AF' }] : []),
          ]} />
        </SectionCard>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <SectionCard title={`${byAcademy ? 'Academy' : groupLabel} Headcount`} info={`Active students per ${byAcademy ? 'academy' : groupLabel.toLowerCase()}`}
          bodySx={{ pt: 1 }}>
          {!rows.length ? <EmptyState text="No data yet." /> : (
            <Box sx={{ maxHeight: 280, overflowY: 'auto', pr: 1 }}>
              {rows.map((r, i) => (
                <Stack key={r.id} direction="row" alignItems="center" spacing={2}
                  sx={{ py: 1.75, borderBottom: i < rows.length - 1 ? `1px solid ${BRAND.border}` : 0 }}>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography noWrap>{r.name}</Typography>
                    <Typography variant="caption" color="text.secondary">Male {r.male} · Female {r.female}{r.other ? ` · Other ${r.other}` : ''}</Typography>
                  </Box>
                  <CountPill value={r.total} color="orange" />
                </Stack>
              ))}
            </Box>
          )}
        </SectionCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <SectionCard title="Utilization" info="Students against batch capacity" bodySx={{ pt: 1 }}>
          {!util.length ? <EmptyState text="No data yet." /> : (
            <Box sx={{ maxHeight: 280, overflowY: 'auto', pr: 1 }}>
              {util.map((r) => <UtilRow key={r.id} name={r.name} students={r.students} capacity={r.capacity} value={r.utilization} />)}
            </Box>
          )}
        </SectionCard>
      </Grid>
    </Grid>
  );
}

function utilColor(v: number) {
  return v > 75 ? BRAND.green : v >= 50 ? BRAND.primary : BRAND.orange;
}

function UtilRow({ name, students, capacity, value }: { name: string; students: number; capacity: number; value: number }) {
  return (
    <Box sx={{ py: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.75 }}>
        <Typography noWrap sx={{ pr: 2 }}>{name}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
          {students}/{capacity} · <Box component="span" sx={{ color: utilColor(value), fontWeight: 500 }}>{value}%</Box>
        </Typography>
      </Stack>
      <LinearProgress variant="determinate" value={Math.min(100, value)}
        sx={{ height: 8, borderRadius: 4, bgcolor: '#EEF2F7', '& .MuiLinearProgress-bar': { bgcolor: utilColor(value), borderRadius: 4 } }} />
    </Box>
  );
}

function Utilization({ d, groupLabel }: { d: GeneralDashboard; groupLabel: string }) {
  const byAcademy = d.groupedBy === 'ACADEMY';
  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: 6 }}>
        <KpiCard tone="blue" icon={<EventSeatOutlinedIcon fontSize="large" />}
          value={Math.max(0, d.totalCapacity - d.totalStudents).toLocaleString()} label="Available Capacity"
          sub={`Total capacity: ${d.totalCapacity.toLocaleString()}`} />
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <KpiCard tone="orange" icon={<BarChartIcon fontSize="large" />} value={`${pct(d.totalStudents, d.totalCapacity)}%`}
          label="Utilization" sub={`Used capacity: ${d.totalStudents.toLocaleString()}`} />
      </Grid>
      <Grid size={12}>
        <SectionCard title="Real time utilization" info="Students enrolled against capacity" bodySx={{ px: 0, pb: 1 }}>
          {!d.utilization.length ? <EmptyState text="No data yet." /> : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table>
                <TableHead><TableRow>
                  <TableCell sx={{ pl: 3 }}>{byAcademy ? 'Academy' : groupLabel} Name</TableCell>
                  <TableCell align="center">Capacity</TableCell>
                  <TableCell align="center">Students</TableCell>
                  <TableCell sx={{ minWidth: 220, pr: 3 }}>Utilization</TableCell>
                </TableRow></TableHead>
                <TableBody>
                  {d.utilization.map((r) => (
                    <TableRow key={r.id} hover>
                      <TableCell sx={{ pl: 3 }}>{r.name}</TableCell>
                      <TableCell align="center">{r.capacity}</TableCell>
                      <TableCell align="center"><CountPill value={r.students} color="pink" /></TableCell>
                      <TableCell sx={{ pr: 3 }}>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <LinearProgress variant="determinate" value={Math.min(100, r.utilization)}
                            sx={{ flexGrow: 1, height: 8, borderRadius: 4, bgcolor: '#EEF2F7', '& .MuiLinearProgress-bar': { bgcolor: utilColor(r.utilization), borderRadius: 4 } }} />
                          <Typography variant="body2" sx={{ width: 44, color: utilColor(r.utilization), fontWeight: 500 }}>{r.utilization}%</Typography>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </SectionCard>
      </Grid>
    </Grid>
  );
}

const SUBTITLE: Record<DashTab, string> = {
  HEADCOUNT: 'Headcount overview',
  UTILIZATION: 'Capacity and utilization',
  ATTENDANCE: 'Live attendance and tracker',
  PERFORMANCE: 'Assessment results and leaderboards',
};

export function DashboardPage() {
  const { orgId, access, allCenters, can, centerLabel } = useOrg();
  const primary = isPrimaryView(access);
  const [chosen, setTab] = useState<DashTab>('HEADCOUNT');
  // Settings > Dashboard Configuration decides which widgets the academy shows; the role decides who may see them.
  const shown = access.settings.academyWidgets;
  const phone = useIsPhone();
  const allowed = ([
    { value: 'HEADCOUNT', label: 'Headcount' },
    { value: 'UTILIZATION', label: 'Utilization' },
    ...(can('ATTENDANCE') ? [{ value: 'ATTENDANCE' as const, label: 'Attendance' }] : []),
    ...(can('ASSESSMENT') ? [{ value: 'PERFORMANCE' as const, label: 'Performance' }] : []),
  ] satisfies { value: DashTab; label: string }[]).filter((t) => shown.includes(t.value));
  // The dashboard's attendance view is for laptops.
  const tabs = phone ? allowed.filter((t) => t.value !== 'ATTENDANCE') : allowed;
  const tab: DashTab | undefined = tabs.some((t) => t.value === chosen) ? chosen : tabs[0]?.value;
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', orgId, primary],
    queryFn: () => api.get<GeneralDashboard>(`/orgs/${orgId}/dashboard/general`, { includeAffiliates: primary }),
    enabled: tab === 'HEADCOUNT' || tab === 'UTILIZATION',
  });

  if (!tab) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Panel>
          <EmptyState text={allowed.length ? 'Open the dashboard on a laptop to see attendance.'
            : can('SETTINGS', 'MANAGE') && allCenters
            ? 'All dashboard widgets are switched off. Turn them on in Settings > Dashboard Configuration.'
            : 'There is nothing to show on the dashboard.'} />
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Dashboard" subtitle={SUBTITLE[tab]} actions={<PageTabs value={tab} options={tabs} onChange={setTab} />} />
      {tab === 'ATTENDANCE' ? <AttendanceDashboard />
        : tab === 'PERFORMANCE' ? <PerformanceDashboard />
        : isLoading ? <Loading />
        : isError || !data ? <Alert severity="error">Could not load the dashboard.</Alert>
        : tab === 'HEADCOUNT' ? <Headcount d={data} groupLabel={centerLabel} />
        : <Utilization d={data} groupLabel={centerLabel} />}
    </>
  );
}
