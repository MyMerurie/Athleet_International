import type { ReactElement } from 'react';
import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import GroupsIcon from '@mui/icons-material/Groups';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import BarChartIcon from '@mui/icons-material/BarChart';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Link as RouterLink } from 'react-router-dom';
import { PageHeader, Panel } from '../../components/common';
import { useOrg } from '../../org/OrgContext';
import { BRAND, TINT } from '../../theme';
import { REPORT_GROUPS, type ReportGroup } from './catalog';

const LOOKS: Record<ReportGroup['key'], { tone: string; mark: string; edge: string; icon: ReactElement }> = {
  student: { tone: BRAND.pink, mark: BRAND.pink, edge: '#FFDBE8', icon: <GroupsIcon /> },
  attendance: { tone: BRAND.green, mark: '#81E1A9', edge: '#79DFA3', icon: <CalendarMonthOutlinedIcon /> },
  performance: { tone: BRAND.orange, mark: '#FFAD66', edge: '#FFAD66', icon: <BarChartIcon /> },
};

function GroupCard({ group }: { group: ReportGroup }) {
  const { orgId, can } = useOrg();
  const { tone, mark, edge, icon } = LOOKS[group.key];
  const tint = TINT[tone];
  const shown = group.reports.filter((r) =>
    !r.modules || (r.needsAll ? r.modules.every((m) => can(m)) : r.modules.some((m) => can(m))));
  return (
    <Panel sx={{ border: `1px solid ${edge}` }}>
      <Box sx={{ position: 'relative', overflow: 'hidden', bgcolor: tint.fill, p: 2.5 }}>
        <Box component="svg" aria-hidden viewBox="0 0 120 80" preserveAspectRatio="none"
          sx={{ position: 'absolute', right: 0, bottom: 0, width: '45%', height: '100%', color: tint.arc }}>
          <circle cx="105" cy="95" r="82" fill="currentColor" opacity={0.55} />
          <circle cx="122" cy="105" r="64" fill="currentColor" />
        </Box>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ position: 'relative' }}>
          <Box sx={{ width: 42, height: 42, borderRadius: '50%', bgcolor: '#fff', color: mark, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            {icon}
          </Box>
          <Box>
            <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700, color: '#111' }}>{group.title}</Typography>
            <Typography sx={{ fontSize: 12, color: BRAND.text }}>{group.text}</Typography>
          </Box>
        </Stack>
      </Box>
      {shown.map((r) => (
        <ButtonBase key={r.slug} component={RouterLink} to={`/org/${orgId}/reports/${r.slug}`}
          sx={{
            display: 'flex', width: '100%', gap: 1.5, px: 1.75, minHeight: 50, textAlign: 'left', color: BRAND.text,
            borderBottom: '1px solid #CBD5E1', '&:last-of-type': { borderBottom: 0 },
            '&:hover, &.Mui-focusVisible': { bgcolor: 'primary.main', color: 'primary.contrastText' },
          }}>
          <DescriptionOutlinedIcon sx={{ fontSize: 18 }} />
          <Typography sx={{ fontSize: 14, flexGrow: 1 }}>{r.label}</Typography>
          {r.soon && <Typography component="span" sx={{ fontSize: 12, opacity: 0.65, whiteSpace: 'nowrap' }}>Coming soon</Typography>}
          <ChevronRightIcon />
        </ButtonBase>
      ))}
    </Panel>
  );
}

export function ReportsLauncher() {
  return (
    <>
      <PageHeader title="Reports" subtitle="Access and download various reports for students, attendance and performance" />
      <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1fr 1fr 1fr' } }}>
        {REPORT_GROUPS.map((g) => <GroupCard key={g.key} group={g} />)}
      </Box>
    </>
  );
}
