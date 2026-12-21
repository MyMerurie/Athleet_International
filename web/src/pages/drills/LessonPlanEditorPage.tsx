import { useRef, useState } from 'react';
import { Alert, Box, Button, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import SportsOutlinedIcon from '@mui/icons-material/SportsOutlined';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { LessonPlanDetail, LessonPlanOptions, LessonPlanStatus } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { EmptyState, PageHeader, SectionCard, Segmented, StatusPill } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';
import { DrillPickerDialog } from './DrillPickerDialog';
import { formatMinutes, MAX_MINUTES, MAX_PLAN_DRILLS, PlanTargetFields, useRefreshPlans, usePlanOptions, type PlanTarget } from './planShared';

const DEFAULT_MINUTES = 10;

interface Row {
  key: number; id?: string; drillId: string; drill: string; category?: string; inactive: boolean;
  minutes: string; notes: string;
}

const validMinutes = (v: string) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_MINUTES;

function PlanForm({ plan, options }: { plan?: LessonPlanDetail; options: LessonPlanOptions }) {
  const { orgId, access } = useOrg();
  const navigate = useNavigate();
  const refresh = useRefreshPlans();
  const listPath = `/org/${orgId}/coaching-drills/lesson-plans`;
  const backPath = plan ? `${listPath}/${plan.id}` : listPath;
  const nextKey = useRef(plan?.items.length ?? 0);

  const [name, setName] = useState(plan?.name ?? '');
  const [target, setTarget] = useState<PlanTarget>({
    centerId: access.centerId ?? plan?.centerId ?? '', batchId: plan?.batchId ?? '',
  });
  const [date, setDate] = useState(plan?.planDate ?? '');
  const [objective, setObjective] = useState(plan?.objective ?? '');
  const [notes, setNotes] = useState(plan?.notes ?? '');
  const [status, setStatus] = useState<LessonPlanStatus>(plan?.status ?? 'DRAFT');
  const [rows, setRows] = useState<Row[]>(() => (plan?.items ?? []).map((i, key) => ({
    key, id: i.id, drillId: i.drillId, drill: i.drill, category: i.category, inactive: i.drillStatus === 'INACTIVE',
    minutes: String(i.minutes), notes: i.notes ?? '',
  })));
  const [picking, setPicking] = useState(false);
  // A row is draggable only while its handle is held, so text in its fields can still be selected.
  const [held, setHeld] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const total = rows.reduce((n, r) => n + (validMinutes(r.minutes) ? Number(r.minutes) : 0), 0);
  const ready = !!name.trim() && rows.every((r) => validMinutes(r.minutes)) && (status === 'DRAFT' || rows.length > 0);

  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (from: number, to: number) => setRows((all) => {
    if (from === to || to < 0 || to >= all.length) return all;
    const next = [...all];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });
  const endDrag = () => { setHeld(null); setDragging(null); };

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(), centerId: target.centerId || undefined, batchId: target.batchId || undefined,
        planDate: date || undefined, objective: objective.trim() || undefined, notes: notes.trim() || undefined, status,
        items: rows.map((r) => ({ id: r.id, drillId: r.drillId, minutes: Number(r.minutes), notes: r.notes.trim() || undefined })),
      };
      const url = `/orgs/${orgId}/lesson-plans`;
      return plan ? api.put<LessonPlanDetail>(`${url}/${plan.id}`, body) : api.post<LessonPlanDetail>(url, body);
    },
    onSuccess: (p) => { refresh(); navigate(`${listPath}/${p.id}`, { replace: true }); },
    onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); window.scrollTo({ top: 0 }); },
  });

  return (
    <>
      <Button component={RouterLink} to={backPath} startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        {plan ? 'Back to plan' : 'Lesson Plans'}
      </Button>
      <PageHeader title={plan ? 'Edit Lesson Plan' : 'New Lesson Plan'} subtitle="Pick drills, set their minutes and put them in order" />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <Stack spacing={3}>
        <SectionCard title="Details" sx={{ height: 'auto' }}>
          <Stack spacing={2.5}>
            <TextField label="Name" required value={name} onChange={(e) => setName(e.target.value)}
              error={!!errors.name} helperText={errors.name} inputProps={{ maxLength: 120 }} />
            <PlanTargetFields options={options} value={target} onChange={setTarget} current={plan} errors={errors} />
            <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)}
              InputLabelProps={{ shrink: true }} error={!!errors.planDate} helperText={errors.planDate ?? 'Leave empty for a reusable plan'}
              sx={{ maxWidth: { sm: 320 } }} />
            <TextField label="Objective" multiline minRows={2} value={objective} onChange={(e) => setObjective(e.target.value)}
              error={!!errors.objective} helperText={errors.objective} inputProps={{ maxLength: 1000 }} />
            <TextField label="Notes" multiline minRows={2} value={notes} onChange={(e) => setNotes(e.target.value)}
              error={!!errors.notes} helperText={errors.notes} inputProps={{ maxLength: 2000 }} />
          </Stack>
        </SectionCard>

        <SectionCard title="Drills" sx={{ height: 'auto' }}
          action={(
            <Stack direction="row" spacing={2} alignItems="center">
              <Typography sx={{ fontWeight: 700, color: BRAND.primary, whiteSpace: 'nowrap' }} aria-live="polite">
                Total {formatMinutes(total)}
              </Typography>
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => setPicking(true)}>Add Drills</Button>
            </Stack>
          )}>
          {!rows.length ? <EmptyState text="No drills added yet." icon={<SportsOutlinedIcon />} /> : (
            <Stack component="ol" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {rows.map((r, i) => (
                <Box component="li" key={r.key}
                  draggable={held === r.key}
                  onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; setDragging(i); }}
                  onDragOver={(e) => { if (dragging !== null) e.preventDefault(); }}
                  onDrop={(e) => { e.preventDefault(); if (dragging !== null) move(dragging, i); endDrag(); }}
                  onDragEnd={endDrag}
                  sx={{
                    border: `1px solid ${BRAND.border}`, borderRadius: 1.5, p: 1.5, bgcolor: dragging === i ? alpha(BRAND.primary, 0.06) : '#fff',
                  }}>
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, width: { md: 260 }, flexShrink: 0 }}>
                      <Box onMouseDown={() => setHeld(r.key)} onMouseUp={() => setHeld(null)} title="Drag to reorder"
                        sx={{ cursor: 'grab', color: BRAND.muted, display: 'flex' }}>
                        <DragIndicatorIcon />
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600, wordBreak: 'break-word' }}>{i + 1}. {r.drill}</Typography>
                        <Typography variant="caption" color="text.secondary">{r.category ?? 'No category'}</Typography>
                        {r.inactive && <Box sx={{ mt: 0.5 }}><StatusPill label="Drill inactive" tone="grey" /></Box>}
                      </Box>
                    </Stack>
                    <TextField label="Minutes" type="number" value={r.minutes} onChange={(e) => change(r.key, { minutes: e.target.value })}
                      error={!validMinutes(r.minutes)} helperText={validMinutes(r.minutes) ? undefined : `1 to ${MAX_MINUTES}`}
                      inputProps={{ min: 1, max: MAX_MINUTES, 'aria-label': `Minutes for ${r.drill}` }} sx={{ width: { md: 110 }, flexShrink: 0 }} />
                    <TextField label="Notes for this session" value={r.notes} onChange={(e) => change(r.key, { notes: e.target.value })}
                      inputProps={{ maxLength: 500 }} sx={{ flexGrow: 1 }} />
                    <Stack direction="row" justifyContent="flex-end" sx={{ flexShrink: 0 }}>
                      <IconButton size="small" aria-label={`Move ${r.drill} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                        <ArrowUpwardIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" aria-label={`Move ${r.drill} down`} disabled={i === rows.length - 1} onClick={() => move(i, i + 1)}>
                        <ArrowDownwardIcon fontSize="small" />
                      </IconButton>
                      <Tooltip title="Remove">
                        <IconButton size="small" aria-label={`Remove ${r.drill}`} sx={{ color: BRAND.red }}
                          onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>
                </Box>
              ))}
            </Stack>
          )}
        </SectionCard>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ sm: 'center' }}>
          <Box>
            <Segmented<LessonPlanStatus> value={status} onChange={setStatus}
              options={[{ value: 'DRAFT', label: 'Draft' }, { value: 'PUBLISHED', label: 'Published' }]} />
            {status === 'PUBLISHED' && !rows.length && (
              <Typography variant="body2" color="error" sx={{ mt: 0.5 }}>Add a drill before publishing.</Typography>
            )}
          </Box>
          <Stack direction="row" spacing={1.5} justifyContent="flex-end">
            <Button onClick={() => navigate(backPath)}>Cancel</Button>
            <Button variant="contained" disabled={!ready || save.isPending} onClick={() => { setErrors({}); setError(null); save.mutate(); }}>
              Save Plan
            </Button>
          </Stack>
        </Stack>
      </Stack>

      {picking && (
        <DrillPickerDialog chosen={rows.map((r) => r.drillId)} full={rows.length >= MAX_PLAN_DRILLS}
          onClose={() => setPicking(false)}
          onAdd={(d) => {
            const key = nextKey.current++;
            setRows((all) => (all.length >= MAX_PLAN_DRILLS ? all : [...all, {
              key, drillId: d.id, drill: d.name, category: d.category, inactive: false, minutes: String(DEFAULT_MINUTES), notes: '',
            }]));
          }} />
      )}
    </>
  );
}

export function LessonPlanEditorPage() {
  const { planId } = useParams();
  const { orgId } = useOrg();
  const options = usePlanOptions();
  const plan = useQuery({
    queryKey: ['lesson-plan', orgId, planId],
    queryFn: () => api.get<LessonPlanDetail>(`/orgs/${orgId}/lesson-plans/${planId}`),
    enabled: !!planId,
    // The form takes its starting values once, so they must be the current ones.
    refetchOnMount: 'always',
  });
  const back = (
    <Button component={RouterLink} to={`/org/${orgId}/coaching-drills/lesson-plans`} startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
      Lesson Plans
    </Button>
  );

  if (options.isLoading || (planId && !plan.isFetchedAfterMount)) return <Loading />;
  if (!options.data) return <>{back}<Alert severity="error">{errorMessage(options.error)}</Alert></>;
  if (planId && !plan.data) return <>{back}<Alert severity="error">{errorMessage(plan.error)}</Alert></>;
  const allowed = planId ? plan.data!.canChange : options.data.canCreate;
  if (!allowed) return <>{back}<Alert severity="warning">You can view lesson plans but not change this one.</Alert></>;

  return <PlanForm key={planId ?? 'new'} plan={planId ? plan.data : undefined} options={options.data} />;
}
