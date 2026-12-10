import { useEffect, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack,
  TextField,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type { AssessmentDetail, AssessmentSetupOptions, NamedItem } from '../../api/types';
import { useOrg } from '../../org/OrgContext';

interface BatchChoice {
  id: string;
  name: string;
  group: string;
}

/** Forgets cached assessments, sheets and student results after a change. */
export function useRefreshAssessments() {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  return () => {
    for (const key of ['assessments', 'assessment-run', 'assessment-sheet', 'student-assessments', 'assessment-reports', 'assessment-report', 'leaderboard', 'performance']) {
      qc.invalidateQueries({ queryKey: [key, orgId] });
    }
  };
}

/** Choices already on the assessment stay selectable even when they are no longer offered (e.g. a test made inactive). */
function withCurrent<T extends { id: string }>(offered: T[], current: T[]): T[] {
  return [...offered, ...current.filter((c) => !offered.some((o) => o.id === c.id))];
}

function MultiSelect<T extends { id: string; name: string }>({ label, options, value, onChange, groupBy, helper, required, empty, loading }: {
  label: string; options: T[]; value: string[]; onChange: (ids: string[]) => void;
  groupBy?: (o: T) => string; helper?: string; required?: boolean; empty: string; loading: boolean;
}) {
  return (
    <Autocomplete
      multiple disableCloseOnSelect
      noOptionsText={empty}
      loading={loading}
      options={options}
      groupBy={groupBy}
      value={options.filter((o) => value.includes(o.id))}
      onChange={(_, next) => onChange(next.map((o) => o.id))}
      getOptionLabel={(o) => o.name}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      renderOption={(props, o, { selected }) => (
        <li {...props} key={o.id}><Checkbox size="small" checked={selected} sx={{ mr: 1 }} />{o.name}</li>
      )}
      renderTags={(items, tagProps) => items.map((o, index) => {
        const { key, ...rest } = tagProps({ index });
        return <Chip key={key} size="small" label={groupBy ? `${groupBy(o)} · ${o.name}` : o.name} {...rest} />;
      })}
      renderInput={(params) => (
        <TextField {...params} label={label} required={required && value.length === 0} helperText={helper} />
      )}
    />
  );
}

export function AssessmentDialog({ open, assessmentId, onClose, onSaved }: {
  open: boolean; assessmentId?: string; onClose: () => void; onSaved?: (saved: AssessmentDetail) => void;
}) {
  const { orgId, centerLabel } = useOrg();
  const refresh = useRefreshAssessments();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [testIds, setTestIds] = useState<string[]>([]);
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const options = useQuery({
    queryKey: ['assessment-options', orgId],
    queryFn: () => api.get<AssessmentSetupOptions>(`/orgs/${orgId}/assessments/options`),
    enabled: open,
    staleTime: 0,
  });
  const existing = useQuery({
    queryKey: ['assessment-run', orgId, assessmentId],
    queryFn: () => api.get<AssessmentDetail>(`/orgs/${orgId}/assessments/${assessmentId}`),
    enabled: open && !!assessmentId,
  });
  const current = assessmentId ? existing.data : undefined;

  useEffect(() => {
    if (!open) return;
    setName(current?.name ?? '');
    setStartDate(current?.startDate ?? '');
    setEndDate(current?.endDate ?? '');
    setTestIds(current?.tests.map((t) => t.id) ?? []);
    setBatchIds(current?.batches.map((b) => b.batchId) ?? []);
    setStaffIds(current?.staff.map((s) => s.id) ?? []);
    setErrors({});
    setError(null);
  }, [open, assessmentId, current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const tests: NamedItem[] = withCurrent<NamedItem>(options.data?.tests ?? [], current?.tests ?? []);
  const batches = withCurrent<BatchChoice>(
    (options.data?.classes ?? []).flatMap((c) => c.batches.map((b) => ({ id: b.id, name: b.name, group: c.name }))),
    (current?.batches ?? []).map((b) => ({ id: b.batchId, name: b.batchName, group: b.centerName })),
  ).sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  const staff = withCurrent<NamedItem>(options.data?.staff ?? [], current?.staff ?? []);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(), startDate, endDate, frequency: 'ONE_TIME', testIds, batchIds, staffUserIds: staffIds,
      };
      return assessmentId
        ? api.put<AssessmentDetail>(`/orgs/${orgId}/assessments/${assessmentId}`, body)
        : api.post<AssessmentDetail>(`/orgs/${orgId}/assessments`, body);
    },
    onSuccess: (saved) => { refresh(); onClose(); onSaved?.(saved); },
    onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });

  const loading = options.isLoading || (!!assessmentId && existing.isLoading);
  const badRange = !!startDate && !!endDate && endDate < startDate;
  const ready = !!name.trim() && !!startDate && !!endDate && !badRange && testIds.length > 0 && batchIds.length > 0;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{assessmentId ? 'Edit Assessment' : 'New Assessment'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {(options.isError || existing.isError) && (
          <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(options.error ?? existing.error)}</Alert>
        )}
        {options.data && options.data.tests.length === 0 && (
          <Alert severity="info" sx={{ mb: 2 }}>There is no active test with parameters yet. Add one under Create/View Test.</Alert>
        )}
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField label="Assessment Name" required value={name} onChange={(e) => setName(e.target.value)}
            error={!!errors.name} helperText={errors.name} inputProps={{ maxLength: 120 }} />
          <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField label="Start Date" type="date" required value={startDate} InputLabelProps={{ shrink: true }}
              onChange={(e) => setStartDate(e.target.value)} />
            <TextField label="End Date" type="date" required value={endDate} InputLabelProps={{ shrink: true }}
              onChange={(e) => setEndDate(e.target.value)} inputProps={{ min: startDate || undefined }}
              error={badRange} helperText={badRange ? 'Must be on or after the start date.' : undefined} />
          </Box>
          <TextField label="Frequency" select value="ONE_TIME">
            <MenuItem value="ONE_TIME">One Time</MenuItem>
          </TextField>
          <MultiSelect label="Tests" required loading={options.isLoading} empty="No active tests. Add one in the test bank." options={tests} value={testIds} onChange={setTestIds} />
          <MultiSelect<BatchChoice> label="Batches" required loading={options.isLoading} empty="No batches yet. Add them under Classes." options={batches} value={batchIds} onChange={setBatchIds}
            groupBy={(o) => o.group} helper={`Grouped by ${centerLabel.toLowerCase()}.`} />
          <MultiSelect label="Assessors" loading={options.isLoading} empty="No staff to choose from yet." options={staff} value={staffIds} onChange={setStaffIds}
            helper="Optional. The staff taking the measurements." />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!ready || loading || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}
