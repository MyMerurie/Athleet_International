import { useState } from 'react';
import { Alert, Box, Button, Grid2 as Grid, Link, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import type { LessonPlanDetail, LessonPlanItem } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { ConfirmDialog, EmptyState, HeaderButton, KeyValueList, PageHeader, Panel, SectionCard, StatusPill } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { CopyPlanDialog, formatMinutes, usePlanOptions, useRefreshPlans } from './planShared';

const SCREEN_ONLY = { '@media print': { display: 'none' } };
const KEEP_TOGETHER = { '@media print': { breakInside: 'avoid' } };

function Detail({ label, text }: { label: string; text?: string }) {
  if (!text) return null;
  return (
    <Box>
      <Typography sx={{ fontSize: 13, fontWeight: 700, color: BRAND.primary }}>{label}</Typography>
      <Typography sx={{ fontSize: 14, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{text}</Typography>
    </Box>
  );
}

/** One drill in running order, with the minutes of the session it fills. */
function PlanStep({ item, number, start, drillLink }: {
  item: LessonPlanItem; number: number; start: number; drillLink: string;
}) {
  return (
    <Panel sx={{ p: 2.5, ...KEEP_TOGETHER }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
        <Box sx={{
          flexShrink: 0, alignSelf: 'flex-start', minWidth: 96, px: 1.5, py: 1, borderRadius: '6px', textAlign: 'center',
          bgcolor: alpha(BRAND.primary, 0.08),
        }}>
          <Typography sx={{ fontSize: 14, fontWeight: 700, color: BRAND.primary, whiteSpace: 'nowrap' }}>
            {start}–{start + item.minutes} min
          </Typography>
          <Typography variant="caption" color="text.secondary">{formatMinutes(item.minutes)}</Typography>
        </Box>
        <Stack spacing={1.25} sx={{ flexGrow: 1, minWidth: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
            <Box sx={{ minWidth: 0 }}>
              <Link component={RouterLink} to={drillLink} underline="hover"
                sx={{ fontSize: 17, fontWeight: 700, color: '#111', wordBreak: 'break-word' }}>
                {number}. {item.drill}
              </Link>
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{item.category ?? 'No category'}</Typography>
            </Box>
            {item.drillStatus === 'INACTIVE' && <Box sx={SCREEN_ONLY}><StatusPill label="Drill inactive" tone="grey" /></Box>}
          </Stack>
          <Detail label="Notes for this session" text={item.notes} />
          <Detail label="Objective" text={item.objective} />
          <Detail label="Setup" text={item.setup} />
          <Detail label="Instructions" text={item.instructions} />
          <Detail label="Coaching Points" text={item.coachingPoints} />
        </Stack>
        {item.coverUrl && (
          <Box component="img" src={item.coverUrl} alt={`${item.drill} setup`}
            sx={{ width: { xs: '100%', sm: 180 }, maxHeight: 140, objectFit: 'cover', borderRadius: 1.5, alignSelf: 'flex-start', flexShrink: 0 }} />
        )}
      </Stack>
    </Panel>
  );
}

export function LessonPlanPage() {
  const { planId } = useParams();
  const { orgId, centerLabel, fmtDate } = useOrg();
  const navigate = useNavigate();
  const options = usePlanOptions();
  const refresh = useRefreshPlans();
  const [copying, setCopying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/org/${orgId}/coaching-drills`;
  const listPath = `${base}/lesson-plans`;

  const plan = useQuery({
    queryKey: ['lesson-plan', orgId, planId],
    queryFn: () => api.get<LessonPlanDetail>(`/orgs/${orgId}/lesson-plans/${planId}`),
  });
  const remove = useMutation({
    mutationFn: () => api.del(`/orgs/${orgId}/lesson-plans/${planId}`),
    onSuccess: () => { navigate(listPath); refresh(); },
    onError: (e) => { setError(errorMessage(e)); setDeleting(false); },
  });

  const back = (
    <Box sx={SCREEN_ONLY}>
      <Button component={RouterLink} to={listPath} startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>Lesson Plans</Button>
    </Box>
  );
  if (plan.isLoading) return <Loading />;
  const p = plan.data;
  if (!p) return <>{back}<Alert severity="error">{errorMessage(plan.error)}</Alert></>;

  let elapsed = 0;
  const steps = p.items.map((item) => {
    const start = elapsed;
    elapsed += item.minutes;
    return { item, start };
  });
  const where = p.className ? `${p.className} · ${p.batchName ?? 'All batches'}` : 'Academy-wide';

  return (
    <>
      {back}
      <PageHeader title={p.name} subtitle={p.planDate ? `${where} · ${fmtDate(p.planDate)}` : where}
        actions={(
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={SCREEN_ONLY}>
            <StatusPill label={p.status === 'PUBLISHED' ? 'Published' : 'Draft'} tone={p.status === 'PUBLISHED' ? 'green' : 'orange'} />
            <HeaderButton icon={<PrintOutlinedIcon />} onClick={() => window.print()}>Print</HeaderButton>
            {p.canCopy && <HeaderButton icon={<ContentCopyOutlinedIcon />} disabled={!options.data} onClick={() => setCopying(true)}>Copy</HeaderButton>}
            {p.canChange && (
              <>
                <HeaderButton icon={<EditOutlinedIcon />} onClick={() => navigate(`${listPath}/${p.id}/edit`)}>Edit</HeaderButton>
                <HeaderButton icon={<DeleteOutlineIcon sx={{ color: BRAND.red }} />} onClick={() => setDeleting(true)}>Delete</HeaderButton>
              </>
            )}
          </Stack>
        )} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 4 }} sx={{ order: { lg: 2 }, '@media print': { order: 0, flexBasis: '100%', maxWidth: '100%', width: '100%' } }}>
          <SectionCard title="Session" sx={{ height: 'auto', ...KEEP_TOGETHER }}>
            <KeyValueList rows={[
              { label: centerLabel, value: p.className ?? 'Academy-wide' },
              { label: 'Batch', value: p.className ? p.batchName ?? 'All batches' : undefined },
              { label: 'Date', value: p.planDate ? fmtDate(p.planDate) : undefined },
              { label: 'Total Time', value: formatMinutes(p.totalMinutes) },
              { label: 'Drills', value: p.items.length },
              { label: 'Prepared By', value: p.createdBy },
            ]} />
            {(p.objective || p.notes) && (
              <Stack spacing={2} sx={{ mt: 2 }}>
                <Detail label="Objective" text={p.objective} />
                <Detail label="Notes" text={p.notes} />
              </Stack>
            )}
          </SectionCard>
        </Grid>
        <Grid size={{ xs: 12, lg: 8 }} sx={{ '@media print': { flexBasis: '100%', maxWidth: '100%', width: '100%' } }}>
          {steps.length ? (
            <Stack spacing={2}>
              {steps.map(({ item, start }, i) => (
                <PlanStep key={item.id} item={item} number={i + 1} start={start} drillLink={`${base}/${item.drillId}`} />
              ))}
            </Stack>
          ) : <Panel><EmptyState text="This plan has no drills yet." /></Panel>}
        </Grid>
      </Grid>
      {copying && options.data && <CopyPlanDialog source={p} options={options.data} onClose={() => setCopying(false)} />}
      <ConfirmDialog open={deleting} title="Delete lesson plan" danger confirmLabel="Delete"
        text={`Delete the lesson plan "${p.name}"?`} onClose={() => setDeleting(false)} onConfirm={() => remove.mutate()} />
    </>
  );
}
