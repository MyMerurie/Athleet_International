import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack,
  TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import type {
  AssessmentParameter, AssessmentTestDetail, BetterWhen, CommentRule, ScoreType, TestStatus,
} from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { Segmented } from '../../components/common';
import { BRAND } from '../../theme';

const MAX_OPTIONS = 20;

/** Forgets every cached test bank query, so lists and counts are read again. */
export function useRefreshTestBank() {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['assessment-tests', orgId] });
    qc.invalidateQueries({ queryKey: ['assessment-test', orgId] });
  };
}

function FieldLabel({ children }: { children: string }) {
  return <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>{children}</Typography>;
}

export function TestDialog({ open, test, onClose, onSaved }: {
  open: boolean;
  test?: { id: string; name: string; description?: string; status: TestStatus };
  onClose: () => void;
  onSaved?: (saved: AssessmentTestDetail) => void;
}) {
  const { orgId } = useOrg();
  const refresh = useRefreshTestBank();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TestStatus>('ACTIVE');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(test?.name ?? '');
    setDescription(test?.description ?? '');
    setStatus(test?.status ?? 'ACTIVE');
    setErrors({});
    setError(null);
  }, [open, test?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), description: description.trim() || undefined, status };
      return test
        ? api.put<AssessmentTestDetail>(`/orgs/${orgId}/assessment/tests/${test.id}`, body)
        : api.post<AssessmentTestDetail>(`/orgs/${orgId}/assessment/tests`, body);
    },
    onSuccess: (saved) => { refresh(); onClose(); onSaved?.(saved); },
    onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{test ? 'Edit Test' : 'Add Test'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField label="Test Name" required value={name} onChange={(e) => setName(e.target.value)}
            error={!!errors.name} helperText={errors.name} inputProps={{ maxLength: 120 }} />
          <TextField label="Description" multiline minRows={3} value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={!!errors.description} helperText={errors.description} inputProps={{ maxLength: 1000 }} />
          <Box>
            <FieldLabel>Status</FieldLabel>
            <Segmented value={status} onChange={setStatus}
              options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

export function ParameterDialog({ open, testId, parameter, onClose }: {
  open: boolean; testId: string; parameter?: AssessmentParameter; onClose: () => void;
}) {
  const { orgId } = useOrg();
  const refresh = useRefreshTestBank();
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [description, setDescription] = useState('');
  const [unit, setUnit] = useState('');
  const [scoreType, setScoreType] = useState<ScoreType>('NUMERIC');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [commentRule, setCommentRule] = useState<CommentRule>('OPTIONAL');
  const [betterWhen, setBetterWhen] = useState<BetterWhen>('HIGHER');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(parameter?.name ?? '');
    setArea(parameter?.area ?? '');
    setDescription(parameter?.description ?? '');
    setUnit(parameter?.unit ?? '');
    setScoreType(parameter?.scoreType ?? 'NUMERIC');
    setOptions(parameter?.options.length ? parameter.options : ['', '']);
    setCommentRule(parameter?.commentRule ?? 'OPTIONAL');
    setBetterWhen(parameter?.betterWhen ?? 'HIGHER');
    setErrors({});
    setError(null);
  }, [open, parameter?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const dropdown = scoreType === 'DROPDOWN';
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const ready = !!name.trim() && !!area.trim() && (dropdown ? filled.length >= 2 : !!unit.trim());

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(), area: area.trim(), description: description.trim() || undefined,
        unit: unit.trim() || undefined, scoreType, commentRule, betterWhen, options: dropdown ? filled : [],
      };
      const base = `/orgs/${orgId}/assessment/tests/${testId}/parameters`;
      return parameter ? api.put(`${base}/${parameter.id}`, body) : api.post(base, body);
    },
    onSuccess: () => { refresh(); onClose(); },
    onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{parameter ? 'Edit Parameter' : 'Add Parameter'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField label="Name" required value={name} onChange={(e) => setName(e.target.value)}
            error={!!errors.name} helperText={errors.name} inputProps={{ maxLength: 120 }} />
          <TextField label="Area" required value={area} onChange={(e) => setArea(e.target.value)}
            error={!!errors.area} helperText={errors.area ?? 'For example Speed, Endurance or Flexibility'}
            inputProps={{ maxLength: 60 }} />
          <TextField label="Description" multiline minRows={2} value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={!!errors.description} helperText={errors.description} inputProps={{ maxLength: 500 }} />
          <Box>
            <FieldLabel>Measured As</FieldLabel>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'flex-start' }}>
              <Box sx={{ flexShrink: 0 }}>
                <Segmented value={scoreType} onChange={setScoreType}
                  options={[{ value: 'NUMERIC', label: 'Numeric' }, { value: 'DROPDOWN', label: 'Dropdown' }]} />
              </Box>
              <TextField label="Unit" required={!dropdown} value={unit} onChange={(e) => setUnit(e.target.value)}
                error={!!errors.unit} helperText={errors.unit ?? 'For example kg, cm, s or level'}
                inputProps={{ maxLength: 30 }} />
            </Stack>
          </Box>
          {dropdown && (
            <Box>
              <FieldLabel>Options</FieldLabel>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Add at least two choices, in order from first to last.
              </Typography>
              <Stack spacing={1.5}>
                {options.map((o, i) => (
                  <Stack key={i} direction="row" spacing={1} alignItems="center">
                    <TextField label={`Option ${i + 1}`} value={o} inputProps={{ maxLength: 60 }}
                      onChange={(e) => setOptions(options.map((x, n) => (n === i ? e.target.value : x)))} />
                    <Tooltip title="Remove option">
                      <span>
                        <IconButton aria-label={`Remove option ${i + 1}`} disabled={options.length <= 2}
                          onClick={() => setOptions(options.filter((_, n) => n !== i))} sx={{ color: BRAND.red }}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                ))}
              </Stack>
              <Button startIcon={<AddIcon />} sx={{ mt: 1 }} disabled={options.length >= MAX_OPTIONS}
                onClick={() => setOptions([...options, ''])}>
                Add option
              </Button>
            </Box>
          )}
          <Box>
            <FieldLabel>Comments are</FieldLabel>
            <Segmented value={commentRule} onChange={setCommentRule}
              options={[{ value: 'OPTIONAL', label: 'Optional' }, { value: 'MANDATORY', label: 'Mandatory' }]} />
          </Box>
          <TextField select label="Better when" value={betterWhen} onChange={(e) => setBetterWhen(e.target.value as BetterWhen)}
            helperText="Used to rank students on leaderboards">
            <MenuItem value="HIGHER">{dropdown ? 'A later option is chosen' : 'The value is higher'}</MenuItem>
            <MenuItem value="LOWER">{dropdown ? 'An earlier option is chosen' : 'The value is lower'}</MenuItem>
            <MenuItem value="NOT_RANKED">Not ranked</MenuItem>
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!ready || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}
