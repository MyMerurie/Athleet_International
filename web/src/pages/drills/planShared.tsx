import { useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { LessonPlanDetail, LessonPlanOptions } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { emptyOption } from '../../components/common';
import { PageTabs } from '../../components/PageTabs';

/** Mirrors the API's limits. */
export const MAX_PLAN_DRILLS = 30;
export const MAX_MINUTES = 480;

export function formatMinutes(total: number) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Switches between the drill library and the plans built from it. */
export function DrillTabs({ value }: { value: 'drills' | 'plans' }) {
  const { orgId } = useOrg();
  const navigate = useNavigate();
  const base = `/org/${orgId}/coaching-drills`;
  return (
    <Box sx={{ mb: 3 }}>
      <PageTabs value={value} onChange={(v) => navigate(v === 'plans' ? `${base}/lesson-plans` : base)}
        options={[{ value: 'drills' as const, label: 'Drills' }, { value: 'plans' as const, label: 'Lesson Plans' }]} />
    </Box>
  );
}

/** The classes and batches in the caller's scope, and what they may create. */
export function usePlanOptions() {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ['lesson-plan-options', orgId],
    queryFn: () => api.get<LessonPlanOptions>(`/orgs/${orgId}/lesson-plans/options`),
  });
}

export function useRefreshPlans() {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['lesson-plans', orgId] });
    qc.invalidateQueries({ queryKey: ['lesson-plan', orgId] });
    qc.invalidateQueries({ queryKey: ['lesson-plan-options', orgId] });
  };
}

export interface PlanTarget { centerId: string; batchId: string }

/** A plan's own class or batch stays selectable even when it is no longer offered (made inactive since). */
export interface CurrentTarget { centerId?: string; className?: string; batchId?: string; batchName?: string }

/** Class and batch pickers. Class roles always write for their own class, so theirs is chosen for them. */
export function PlanTargetFields({ options, value, onChange, current, errors = {} }: {
  options: LessonPlanOptions; value: PlanTarget; onChange: (v: PlanTarget) => void; current?: CurrentTarget;
  errors?: Record<string, string>;
}) {
  const { centerLabel, access } = useOrg();
  const classes = options.classes.map((c) => ({ ...c, batches: [...c.batches] }));
  if (current?.centerId && !classes.some((c) => c.id === current.centerId)) {
    classes.push({ id: current.centerId, name: current.className ?? centerLabel, batches: [] });
  }
  const own = classes.find((c) => c.id === current?.centerId);
  if (own && current?.batchId && !own.batches.some((b) => b.id === current.batchId)) {
    own.batches.push({ id: current.batchId, name: current.batchName ?? 'Batch' });
  }
  const centerId = access.centerId ?? value.centerId;
  const chosen = classes.find((c) => c.id === centerId);

  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
      <TextField select label={centerLabel} value={chosen ? centerId : ''} disabled={!!access.centerId}
        onChange={(e) => onChange({ centerId: e.target.value, batchId: '' })}
        error={!!errors.centerId} helperText={errors.centerId}
        SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
        {options.academyWide
          ? <MenuItem value="">Academy-wide</MenuItem>
          : <MenuItem value="" disabled>Choose</MenuItem>}
        {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
        {emptyOption(classes, `No ${centerLabel.toLowerCase()} set up yet`)}
      </TextField>
      <TextField select label="Batch" value={chosen?.batches.some((b) => b.id === value.batchId) ? value.batchId : ''}
        disabled={!chosen} onChange={(e) => onChange({ centerId, batchId: e.target.value })}
        error={!!errors.batchId} helperText={errors.batchId}
        SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
        <MenuItem value="">{chosen ? 'All batches' : '-'}</MenuItem>
        {chosen?.batches.map((b) => <MenuItem key={b.id} value={b.id}>{b.name}</MenuItem>)}
        {chosen && emptyOption(chosen.batches, `No batches in this ${centerLabel.toLowerCase()} yet`)}
      </TextField>
    </Stack>
  );
}

export interface CopySource extends CurrentTarget { id: string; name: string }

/** Copies a plan as a new draft and opens the copy. */
export function CopyPlanDialog({ source, options, onClose }: {
  source: CopySource; options: LessonPlanOptions; onClose: () => void;
}) {
  const { orgId, access } = useOrg();
  const navigate = useNavigate();
  const refresh = useRefreshPlans();
  const [name, setName] = useState(() => `${source.name.slice(0, 113)} (copy)`);
  // The source's class and batch are suggested when they can still be chosen.
  const [target, setTarget] = useState<PlanTarget>(() => {
    const home = options.classes.find((c) => c.id === (access.centerId ?? source.centerId));
    return {
      centerId: home?.id ?? '',
      batchId: home?.batches.some((b) => b.id === source.batchId) ? source.batchId! : '',
    };
  });
  const [date, setDate] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const copy = useMutation({
    mutationFn: () => api.post<LessonPlanDetail>(`/orgs/${orgId}/lesson-plans/${source.id}/copy`, {
      name: name.trim() || undefined,
      centerId: (access.centerId ?? target.centerId) || undefined,
      batchId: target.batchId || undefined,
      planDate: date || undefined,
    }),
    onSuccess: (p) => { refresh(); onClose(); navigate(`/org/${orgId}/coaching-drills/lesson-plans/${p.id}`); },
    onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Copy Lesson Plan</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)}
            error={!!errors.name} helperText={errors.name} inputProps={{ maxLength: 120 }} />
          <PlanTargetFields options={options} value={target} onChange={setTarget} />
          <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)}
            InputLabelProps={{ shrink: true }} helperText="The copy starts as a draft" />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={copy.isPending} onClick={() => copy.mutate()}>Copy</Button>
      </DialogActions>
    </Dialog>
  );
}
