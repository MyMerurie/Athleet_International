import { useState } from 'react';
import {
  Alert, Box, Button, Checkbox, FormControlLabel, Grid2 as Grid, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../../api/client';
import type { CascadeChoice, CascadeOptions, CascadeResult, CascadeType } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { SearchBox } from '../../components/common';
import { Loading } from '../../App';
import { BRAND } from '../../theme';

/** Mirrors the API's limits. */
const MAX_ITEMS = 100;
const MAX_ACADEMIES = 20;

function Checklist({ title, choices, selected, onChange, max, empty, searchable, readOnly }: {
  title: string; choices: CascadeChoice[]; selected: string[]; onChange: (ids: string[]) => void; max: number;
  empty: string; searchable?: boolean; readOnly?: boolean;
}) {
  const [search, setSearch] = useState('');
  const shown = choices.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));
  const allOn = shown.length > 0 && shown.every((c) => selected.includes(c.id));
  const toggleAll = () => {
    const ids = shown.map((c) => c.id);
    onChange(allOn ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])].slice(0, max));
  };
  return (
    <Box>
      <Typography sx={{ fontSize: 14, fontWeight: 700, mb: 1 }}>
        {title} ({readOnly ? choices.length : `${selected.length} selected`})
      </Typography>
      {searchable && choices.length > 8 && <Box sx={{ mb: 1 }}><SearchBox value={search} onChange={setSearch} /></Box>}
      <Box sx={{ border: `1px solid ${BRAND.border}`, borderRadius: 1, maxHeight: 280, overflowY: 'auto', px: 1.5, py: 0.5 }}>
        {!choices.length ? <Typography variant="body2" color="text.secondary" sx={{ py: 1.5 }}>{empty}</Typography> : (
          <Stack>
            {!readOnly && (
              <FormControlLabel label={<Typography variant="body2" fontWeight={500}>Select all</Typography>}
                control={<Checkbox size="small" checked={allOn} onChange={toggleAll} />} />
            )}
            {shown.map((c) => {
              const on = selected.includes(c.id);
              if (readOnly) {
                return <Typography key={c.id} variant="body2" sx={{ py: 0.75, wordBreak: 'break-word' }}>{c.name}</Typography>;
              }
              return (
                <FormControlLabel key={c.id} label={<Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{c.name}</Typography>}
                  control={<Checkbox size="small" checked={on} disabled={!on && selected.length >= max}
                    onChange={() => onChange(on ? selected.filter((id) => id !== c.id) : [...selected, c.id])} />} />
              );
            })}
          </Stack>
        )}
      </Box>
    </Box>
  );
}

/** Settings > Cascade Activities (primary academy only): copies definitions into affiliated academies. */
export function CascadeSettings() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  // Without Settings: Manage the lists can be read but nothing can be copied.
  const readOnly = !can('SETTINGS', 'MANAGE');
  const level = readOnly ? 'VIEW' : 'MANAGE';
  const types: { value: CascadeType; label: string; allowed: boolean }[] = [
    { value: 'DRILLS', label: 'Coaching Drills', allowed: can('COACHING_DRILLS', level) },
    { value: 'CATEGORIES', label: 'Activity Categories', allowed: can('SETTINGS', level) },
    { value: 'TESTS', label: 'Assessment Tests', allowed: can('ASSESSMENT', level) },
  ];
  const allowed = types.filter((t) => t.allowed);
  const [type, setType] = useState<CascadeType>(allowed[0]?.value ?? 'CATEGORIES');
  const [items, setItems] = useState<string[]>([]);
  const [academies, setAcademies] = useState<string[]>([]);
  const [result, setResult] = useState<CascadeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const options = useQuery({
    queryKey: ['cascade-options', orgId, type],
    queryFn: () => api.get<CascadeOptions>(`/orgs/${orgId}/cascade/options`, { type }),
    staleTime: 0,
  });
  const run = useMutation({
    mutationFn: () => api.post<CascadeResult>(`/orgs/${orgId}/cascade`, { type, itemIds: items, academyIds: academies }),
    onSuccess: (r) => {
      setResult(r);
      setError(null);
      setItems([]);
      // The affiliates' lists changed.
      for (const key of ['drills', 'drill', 'activity-categories', 'assessment-tests', 'assessment-areas']) {
        qc.removeQueries({ predicate: (q) => q.queryKey[0] === key && q.queryKey[1] !== orgId });
      }
    },
    onError: (e) => { setResult(null); setError(errorMessage(e)); },
  });

  const choose = (t: CascadeType) => { setType(t); setItems([]); setResult(null); setError(null); };

  return (
    <Stack spacing={2.5}>
      <Typography variant="body2" color="text.secondary">
        Copy activities from this academy into its child academies. Each gets its own copy, so later changes here do not
        reach it. Anything a child academy already has by the same name is skipped.
      </Typography>
      {readOnly && <Alert severity="info">You can see what can be copied. Copying needs Settings: Manage.</Alert>}
      {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
      {result?.academies.map((a) => (
        <Alert key={a.academyId} severity={a.copied.length ? 'success' : 'info'}>
          <strong>{a.academy}:</strong> {a.copied.length} copied{a.copied.length ? ` (${a.copied.join(', ')})` : ''}
          {a.skipped.length ? `; ${a.skipped.length} skipped, already there (${a.skipped.join(', ')})` : ''}.
        </Alert>
      ))}
      <TextField select label="Activity Type" value={type} onChange={(e) => choose(e.target.value as CascadeType)} sx={{ maxWidth: 320 }}>
        {allowed.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
      </TextField>
      {options.isLoading ? <Loading /> : !options.data ? <Alert severity="error">{errorMessage(options.error)}</Alert> : (
        <>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 7 }}>
              <Checklist key={type} title="Activities" choices={options.data.items} selected={items} onChange={setItems}
                max={MAX_ITEMS} searchable readOnly={readOnly} empty="Nothing of this type to copy yet." />
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <Checklist title="Child academies" choices={options.data.academies} selected={academies} onChange={setAcademies}
                max={MAX_ACADEMIES} readOnly={readOnly}
                empty={readOnly ? 'This academy has no child academies.' : 'This academy has no child academies you can copy into.'} />
            </Grid>
          </Grid>
          {type === 'CATEGORIES' && (
            <Typography variant="body2" color="text.secondary">A category is copied together with its sub-categories.</Typography>
          )}
          {type === 'DRILLS' && (
            <Typography variant="body2" color="text.secondary">A drill is copied with its pictures and category.</Typography>
          )}
          {type === 'TESTS' && (
            <Typography variant="body2" color="text.secondary">A test is copied with its parameters and norms.</Typography>
          )}
          {!readOnly && (
            <div>
              <Button variant="contained" disabled={!items.length || !academies.length || run.isPending} onClick={() => run.mutate()}>
                {run.isPending ? 'Copying…' : 'Cascade'}
              </Button>
            </div>
          )}
        </>
      )}
    </Stack>
  );
}
