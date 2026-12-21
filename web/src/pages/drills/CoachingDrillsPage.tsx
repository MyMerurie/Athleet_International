import { useState, type ReactNode } from 'react';
import { Alert, Box, Button, ButtonBase, Grid2 as Grid, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import SportsOutlinedIcon from '@mui/icons-material/SportsOutlined';
import PhotoOutlinedIcon from '@mui/icons-material/PhotoOutlined';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import type { DrillStatus, DrillSummary, Page } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import {
  EmptyState, PageHeader, Panel, Segmented, SquarePagination, StatusPill, TableCard, Underline, useDebounced,
} from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { DrillDialog } from './DrillDialog';
import { DrillTabs } from './planShared';
import { drillsBelow, useCanEditCategories, useCanEditDrills, useCategories } from './shared';

const PAGE_SIZE = 12;
type StatusTab = 'ALL' | DrillStatus;

function CategoryRow({ on, level, muted, count, onClick, children }: {
  on: boolean; level: number; muted?: boolean; count?: number; onClick: () => void; children: ReactNode;
}) {
  return (
    <ButtonBase onClick={onClick} aria-current={on ? 'true' : undefined}
      sx={{
        width: '100%', justifyContent: 'space-between', gap: 1, pr: 1.5, pl: 1.5 + (level - 1) * 2, py: 1, borderRadius: '6px',
        fontSize: 14, textAlign: 'left', flexShrink: 0,
        bgcolor: on ? 'primary.main' : 'transparent', color: on ? 'primary.contrastText' : muted ? BRAND.muted : BRAND.text,
        '&:hover': { bgcolor: (t) => (on ? t.palette.primary.main : alpha(t.palette.primary.main, 0.06)) },
      }}>
      <Box component="span" sx={{ minWidth: 0, wordBreak: 'break-word' }}>{children}</Box>
      {count !== undefined && <Box component="span" sx={{ fontSize: 12, opacity: 0.75 }}>{count}</Box>}
    </ButtonBase>
  );
}

function DrillCard({ drill, to }: { drill: DrillSummary; to: string }) {
  return (
    <ButtonBase component={RouterLink} to={to} aria-label={drill.name}
      sx={{
        display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', width: '100%', height: '100%',
        textAlign: 'left', border: `1px solid ${BRAND.border}`, borderRadius: 2, overflow: 'hidden', bgcolor: '#fff',
        '&:hover': { boxShadow: BRAND.cardShadow, borderColor: BRAND.primary },
      }}>
      <Box sx={{ aspectRatio: '16 / 9', bgcolor: alpha(BRAND.primary, 0.06), display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
        {drill.coverUrl
          ? <Box component="img" src={drill.coverUrl} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <SportsOutlinedIcon sx={{ fontSize: 40, color: alpha(BRAND.primary, 0.45) }} />}
      </Box>
      <Stack spacing={0.75} sx={{ p: 2, flexGrow: 1 }}>
        <Typography sx={{ fontWeight: 700, color: '#111', wordBreak: 'break-word' }}>{drill.name}</Typography>
        <Typography sx={{ fontSize: 13, color: BRAND.primary }}>{drill.category ?? 'No category'}</Typography>
        {drill.objective && (
          <Typography variant="body2" color="text.secondary"
            sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' }}>
            {drill.objective}
          </Typography>
        )}
        {(drill.pictures > 0 || drill.hasVideo || drill.status === 'INACTIVE') && (
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 'auto', pt: 1, color: BRAND.muted }}>
            {drill.pictures > 0 && (
              <Stack direction="row" spacing={0.5} alignItems="center">
                <PhotoOutlinedIcon sx={{ fontSize: 18 }} /><Typography variant="caption">{drill.pictures}</Typography>
              </Stack>
            )}
            {drill.hasVideo && (
              <Stack direction="row" spacing={0.5} alignItems="center">
                <PlayCircleOutlineIcon sx={{ fontSize: 18 }} /><Typography variant="caption">Video</Typography>
              </Stack>
            )}
            {drill.status === 'INACTIVE' && <Box sx={{ ml: 'auto' }}><StatusPill label="Inactive" tone="grey" /></Box>}
          </Stack>
        )}
      </Stack>
    </ButtonBase>
  );
}

export function CoachingDrillsPage() {
  const { orgId } = useOrg();
  const navigate = useNavigate();
  const canEdit = useCanEditDrills();
  const canEditCategories = useCanEditCategories();
  const categories = useCategories();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const [tab, setTab] = useState<StatusTab>('ALL');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);
  const base = `/org/${orgId}/coaching-drills`;

  const list = useQuery({
    queryKey: ['drills', orgId, category, tab, q, page],
    queryFn: () => api.get<Page<DrillSummary>>(`/orgs/${orgId}/coaching-drills`, {
      categoryId: category || undefined, status: tab === 'ALL' ? undefined : tab, search: q, page, size: PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
  });

  const all = categories.data ?? [];
  const choose = (id: string) => { setParams(id ? { category: id } : {}, { replace: true }); setPage(0); };
  const unfiltered = !category && tab === 'ALL' && !q;

  return (
    <>
      <PageHeader title="Coaching Drills" subtitle="Your drill library, organised by activity category" />
      <DrillTabs value="drills" />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4, lg: 3 }}>
          <Panel sx={{ p: 1.5 }}>
            <Box sx={{ px: 1.5, pt: 1, pb: 1.5 }}>
              <Typography sx={{ fontSize: 17, fontWeight: 700, color: '#111' }}>Categories</Typography>
              <Underline width={28} sx={{ mt: 0.5 }} />
            </Box>
            <Stack component="nav" aria-label="Drill categories" spacing={0.5} sx={{ maxHeight: { xs: 220, md: 520 }, overflowY: 'auto' }}>
              <CategoryRow on={!category} level={1} onClick={() => choose('')}>All drills</CategoryRow>
              {all.map((c) => (
                <CategoryRow key={c.id} on={category === c.id} level={c.level} muted={!c.active} count={drillsBelow(all, c.id)}
                  onClick={() => choose(c.id)}>
                  {c.name}{c.active ? '' : ' (inactive)'}
                </CategoryRow>
              ))}
            </Stack>
            {categories.isError && <Alert severity="error" sx={{ mt: 1 }}>{errorMessage(categories.error)}</Alert>}
            {!categories.isLoading && !categories.isError && !all.length && (
              <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, py: 1 }}>No categories yet.</Typography>
            )}
            {canEditCategories && (
              <Button component={RouterLink} to={`/org/${orgId}/settings?section=CATEGORIES`} sx={{ mt: 1 }}>Manage categories</Button>
            )}
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 8, lg: 9 }}>
          <TableCard
            toolbarLeft={(
              <Segmented<StatusTab> value={tab} onChange={(v) => { setTab(v); setPage(0); }}
                options={[{ value: 'ALL', label: 'All' }, { value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />
            )}
            search={search}
            onSearch={(v) => { setSearch(v); setPage(0); }}
            onAdd={canEdit ? () => setAdding(true) : undefined}
            addLabel="Add Drills"
            footer={<SquarePagination page={page} size={PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} />}
          >
            {list.isLoading ? <Loading /> : list.isError ? <Alert severity="error" sx={{ m: 3 }}>{errorMessage(list.error)}</Alert>
              : !list.data?.items.length
                ? <EmptyState text={unfiltered ? 'No drills yet.' : 'No drills match.'} icon={<SportsOutlinedIcon />} />
                : (
                  <Grid container spacing={2} sx={{ px: 3, pb: 1, pt: 0.5 }}>
                    {list.data.items.map((d) => (
                      <Grid key={d.id} size={{ xs: 12, sm: 6, lg: 4 }}><DrillCard drill={d} to={`${base}/${d.id}`} /></Grid>
                    ))}
                  </Grid>
                )}
          </TableCard>
        </Grid>
      </Grid>
      {adding && (
        <DrillDialog categoryId={all.find((c) => c.id === category)?.active ? category : undefined}
          onClose={() => setAdding(false)} onSaved={(d) => navigate(`${base}/${d.id}`)} />
      )}
    </>
  );
}
