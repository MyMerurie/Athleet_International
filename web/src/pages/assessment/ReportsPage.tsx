import { useState, type ReactNode } from 'react';
import {
  Alert, Box, Button, Checkbox, Divider, FormControlLabel, IconButton, Stack, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import BarChartIcon from '@mui/icons-material/BarChart';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { api, errorMessage, saveFile } from '../../api/client';
import type { Page, ReportBlock } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { EmptyState, HeaderButton, PageHeader, Panel, SearchBox, SquarePagination, Underline, useDebounced } from '../../components/common';
import { plural } from '../ClassesPage';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { NormsDialog } from './NormsDialog';

const PAGE_SIZE = 5;

/** One of the three tinted figure cards of the design, with soft arcs in the corner. */
function Figure({ color, icon, label, value, note }: {
  color: string; icon: ReactNode; label: string; value: string; note?: string;
}) {
  return (
    <Box sx={{
      position: 'relative', overflow: 'hidden', borderRadius: 2, border: `1px solid ${color}`, bgcolor: alpha(color, 0.14),
      p: 2.5, display: 'flex', alignItems: 'center', gap: 2.5, minHeight: 88, boxShadow: BRAND.cardShadow,
    }}>
      <Box component="svg" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden
        sx={{ position: 'absolute', right: 0, bottom: 0, width: '60%', height: '100%', pointerEvents: 'none' }}>
        <circle cx="300" cy="170" r="150" fill={color} opacity="0.08" />
        <circle cx="300" cy="170" r="105" fill={color} opacity="0.1" />
      </Box>
      <Box sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: '#fff', color, display: 'grid', placeItems: 'center', flexShrink: 0, zIndex: 1 }}>
        {icon}
      </Box>
      <Box sx={{ zIndex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 12, color: BRAND.text }}>{label}</Typography>
        <Typography sx={{ fontSize: 17, fontWeight: 700, color: '#111' }}>{value}</Typography>
        {note && <Typography sx={{ fontSize: 12, color: BRAND.muted }}>{note}</Typography>}
      </Box>
    </Box>
  );
}

function Meta({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ '& svg': { fontSize: 20 } }}>
      {icon}
      <Typography sx={{ fontSize: 14 }}>{text}</Typography>
    </Stack>
  );
}

function Block({ block: b, onHome, busy, onNorms }: {
  block: ReportBlock; onHome: (show: boolean) => void; busy: boolean; onNorms: () => void;
}) {
  const { orgId, allCenters, can, fmtDate } = useOrg();
  const editsNorms = can('ASSESSMENT', 'MANAGE') && allCenters;
  const to = `/org/${orgId}/reports/assessments/${b.id}`;
  const dates = !b.assessedFrom ? '-'
    : b.assessedFrom === b.assessedTo ? fmtDate(b.assessedFrom) : `${fmtDate(b.assessedFrom)} to ${fmtDate(b.assessedTo)}`;
  return (
    <Box component="section" aria-label={b.name} sx={{ borderTop: `1px solid ${BRAND.border}` }}>
      <Box sx={{ px: 3, pt: 3 }}>
        <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700, color: '#111' }}>{b.name}</Typography>
        <Underline width={42} sx={{ mt: 0.5 }} />
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 1, md: 3 }} sx={{ py: 2.5 }}
          divider={<Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', md: 'block' } }} />}>
          <Meta icon={<CalendarMonthOutlinedIcon />} text={`${fmtDate(b.startDate)} to ${fmtDate(b.endDate)}`} />
          <Meta icon={<DescriptionOutlinedIcon />} text={`Test(s): ${b.tests.join(', ')}`} />
          <Meta icon={<AutorenewIcon />} text="Frequency : One Time" />
        </Stack>
      </Box>
      <Box sx={{ bgcolor: '#F4F8FC', px: 3, py: 2.5, display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
        <Figure color={BRAND.pink} icon={<CalendarMonthOutlinedIcon />} label="Assessment Date" value={dates} />
        <Figure color={BRAND.green} icon={<GroupsOutlinedIcon />} label="Attendees"
          value={`${b.students.toLocaleString()} Students / ${b.staff} Staff`} />
        <Figure color={BRAND.primary} icon={<BarChartIcon />} label="Players Assessed"
          value={`${b.studentsAssessed.toLocaleString()} / ${b.students.toLocaleString()}`}
          note={b.batchesCompleted < b.batches ? `${b.batchesCompleted} of ${b.batches} batches completed` : undefined} />
      </Box>
      <Box sx={{ px: 3, py: 2.5 }}>
        <FormControlLabel label="Add Leaderboard to Home Page" disabled={!b.canSetHome || busy}
          control={<Checkbox checked={b.showOnHome} onChange={(e) => onHome(e.target.checked)} />} />
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between" sx={{ mt: 2 }}>
          <Stack direction="row" spacing={2} alignItems="center">
            <Typography sx={{ fontSize: 14 }}>Norms :</Typography>
            <Box sx={{ px: 2, py: 0.75, borderRadius: '4px', bgcolor: '#DCE6F1', fontSize: 14, fontWeight: 500 }}>
              {b.parametersWithNorms ? `${b.parametersWithNorms} of ${b.gradableParameters} parameters` : 'NA'}
            </Box>
            {b.gradableParameters > 0 && (editsNorms || b.parametersWithNorms > 0) && (
              <>
                <Divider orientation="vertical" flexItem />
                <Button onClick={onNorms} startIcon={editsNorms ? <EditOutlinedIcon /> : <VisibilityOutlinedIcon />}
                  aria-label={`${editsNorms ? 'Edit' : 'View'} norms for ${b.name}`}>
                  {editsNorms ? 'Edit' : 'View'}
                </Button>
              </>
            )}
          </Stack>
          <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
            <Button component={RouterLink} to={to} variant="outlined" startIcon={<DescriptionOutlinedIcon />}
              sx={{ color: '#111', borderColor: '#111', px: 3, py: 1.25, '&:hover': { borderColor: '#111' } }}>
              View Reports
            </Button>
            <Button component={RouterLink} to={`${to}?view=leaderboard`} variant="contained" color="secondary"
              startIcon={<EmojiEventsOutlinedIcon />} sx={{ px: 3, py: 1.25 }}>
              View Leaderboard
            </Button>
          </Stack>
        </Stack>
      </Box>
    </Box>
  );
}

export function ReportsPage() {
  const { orgId, access, allCenters, centerLabel } = useOrg();
  const label = centerLabel.toLowerCase();
  // Class and cluster roles only get their own classes' reports, so the heading must not promise more.
  const reach = allCenters ? `all ${plural(label)} and batches`
    : access.centerId ? `your ${label} and its batches` : `your ${plural(label)} and their batches`;
  const client = useQueryClient();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);
  const [norms, setNorms] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['assessment-reports', orgId, q, page],
    queryFn: () => api.get<Page<ReportBlock>>(`/orgs/${orgId}/assessment/reports`, { search: q, page, size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const home = useMutation({
    mutationFn: (v: { id: string; show: boolean }) => api.put(`/orgs/${orgId}/assessment/reports/${v.id}/home`, { show: v.show }),
    onSuccess: async () => {
      setError(null);
      await Promise.all(['assessment-reports', 'assessment-report', 'performance']
        .map((key) => client.invalidateQueries({ queryKey: [key] })));
    },
    onError: (e) => setError(errorMessage(e)),
  });
  const exportList = useMutation({
    mutationFn: () => api.download(`/orgs/${orgId}/assessment/reports/export`, { search: q }),
    onSuccess: (blob) => saveFile(blob, 'assessment-reports.csv'),
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <>
      <Stack direction="row" spacing={1} alignItems="flex-start">
        <IconButton component={RouterLink} to={`/org/${orgId}/assessment`} aria-label="Back to Assessment" sx={{ color: '#111', mt: 0.25 }}>
          <ArrowBackIcon />
        </IconButton>
        <Box sx={{ flexGrow: 1 }}>
          <PageHeader title="Reports/Leaderboards"
            subtitle={`View assessment reports & leaderboards for ${reach}`}
            actions={(
              <HeaderButton icon={<FileUploadOutlinedIcon />} disabled={exportList.isPending || !list.data?.total}
                onClick={() => exportList.mutate()}>
                Export
              </HeaderButton>
            )} />
        </Box>
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <Panel>
        <Stack direction="row" justifyContent="flex-end" sx={{ px: 3, py: 3 }}>
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(0); }} />
        </Stack>
        {list.isLoading ? <Loading />
          : list.isError ? <Alert severity="error" sx={{ m: 3 }}>{errorMessage(list.error)}</Alert>
          : !list.data?.items.length ? (
            <EmptyState text={q ? 'No reports match.' : 'No reports yet. A report appears once a batch’s scores are completed.'}
              icon={<EmojiEventsOutlinedIcon />} />
          ) : (
            list.data.items.map((b) => (
              <Block key={b.id} block={b} busy={home.isPending} onNorms={() => setNorms(b.id)}
                onHome={(show) => home.mutate({ id: b.id, show })} />
            ))
          )}
        {(list.data?.total ?? 0) > PAGE_SIZE && (
          <Box sx={{ borderTop: `1px solid ${BRAND.border}` }}>
            <SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />
          </Box>
        )}
      </Panel>
      <NormsDialog assessmentId={norms} onClose={() => setNorms(null)} />
    </>
  );
}
