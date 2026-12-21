import { useEffect, useState } from 'react';
import { Alert, Box, Button, FormControlLabel, Grid2 as Grid, Stack, Switch, Typography } from '@mui/material';
import { api } from '../../api/client';
import type { AcademyWidget, StudentWidget } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { Underline } from '../../components/common';
import { useCanChangeSettings, useSaveSetting } from './shared';

const ACADEMY: { key: AcademyWidget; label: string }[] = [
  { key: 'HEADCOUNT', label: 'Headcount' },
  { key: 'UTILIZATION', label: 'Utilization' },
  { key: 'ATTENDANCE', label: 'Attendance' },
  { key: 'PERFORMANCE', label: 'Performance' },
];

const STUDENT: { key: StudentWidget; label: string }[] = [
  { key: 'ATTENDANCE', label: 'Attendance' },
  { key: 'PERFORMANCE', label: 'Performance' },
  { key: 'COMPETITIONS', label: 'Competitions' },
  { key: 'RATINGS', label: 'Ratings' },
  { key: 'POSTS', label: 'Posts' },
  { key: 'MESSAGES', label: 'Messages' },
];

function Widgets<T extends string>({ title, hint, all, chosen, disabled, onChange }: {
  title: string; hint: string; all: { key: T; label: string }[]; chosen: T[]; disabled: boolean; onChange: (next: T[]) => void;
}) {
  return (
    <Box component="fieldset" sx={{ border: 0, m: 0, p: 0 }}>
      <Typography component="legend" sx={{ fontWeight: 700, fontSize: 15, p: 0 }}>{title}</Typography>
      <Underline width={28} sx={{ mt: 0.5, mb: 1 }} />
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{hint}</Typography>
      <Stack>
        {all.map((w) => (
          <FormControlLabel key={w.key} label={w.label}
            control={<Switch checked={chosen.includes(w.key)} disabled={disabled} inputProps={{ 'aria-label': `${title}: ${w.label}` }}
              onChange={(e) => onChange(e.target.checked ? [...chosen, w.key] : chosen.filter((k) => k !== w.key))} />} />
        ))}
      </Stack>
    </Box>
  );
}

export function DashboardSettings() {
  const { orgId, access } = useOrg();
  const canChange = useCanChangeSettings();
  const { academyWidgets, studentWidgets } = access.settings;
  const [academy, setAcademy] = useState(academyWidgets);
  const [student, setStudent] = useState(studentWidgets);
  const saved = `${academyWidgets.join()}|${studentWidgets.join()}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setAcademy(academyWidgets); setStudent(studentWidgets); }, [saved]);
  const { save, msg, setMsg } = useSaveSetting<void>(() => api.put(`/orgs/${orgId}/settings/dashboard`,
    { academyWidgets: academy, studentWidgets: student }));

  return (
    <Stack spacing={2.5}>
      {msg && <Alert severity={msg.ok ? 'success' : 'error'} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Widgets title="Academy dashboard" hint="Tabs shown on this web dashboard. Each also needs the role's permission."
            all={ACADEMY} chosen={academy} disabled={!canChange} onChange={setAcademy} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Widgets title="Student dashboard" hint="Saved for the parent and student app, which is not available yet."
            all={STUDENT} chosen={student} disabled={!canChange} onChange={setStudent} />
        </Grid>
      </Grid>
      {canChange && <div><Button variant="contained" disabled={save.isPending} onClick={() => save.mutate()}>Save</Button></div>}
    </Stack>
  );
}
