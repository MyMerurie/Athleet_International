import { useEffect, useState } from 'react';
import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { api, errorMessage } from '../../api/client';
import type { AppLinks } from '../../api/types';
import { useOrg } from '../../org/OrgContext';
import { Loading } from '../../App';
import { useCanChangeSettings, useSaveSetting } from './shared';

const FIELDS = [
  { key: 'playStoreUrl', label: 'Play Store link (Android)', example: 'https://play.google.com/store/apps/details?id=com.example.app' },
  { key: 'appStoreUrl', label: 'App Store link (iOS)', example: 'https://apps.apple.com/in/app/example/id123456789' },
] as const;

export function MobileAppsSettings() {
  const { orgId } = useOrg();
  const canChange = useCanChangeSettings();
  const q = useQuery({ queryKey: ['app-links', orgId], queryFn: () => api.get<AppLinks>(`/orgs/${orgId}/app-links`) });
  const [v, setV] = useState({ playStoreUrl: '', appStoreUrl: '' });
  useEffect(() => { if (q.data) setV({ playStoreUrl: q.data.playStoreUrl ?? '', appStoreUrl: q.data.appStoreUrl ?? '' }); }, [q.data]);
  const { save, msg, setMsg, errors } = useSaveSetting<void>(() => api.put(`/orgs/${orgId}/app-links`,
    { playStoreUrl: v.playStoreUrl.trim(), appStoreUrl: v.appStoreUrl.trim() }));

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Alert severity="error">{errorMessage(q.error)}</Alert>;
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 640 }}>
      {msg && <Alert severity={msg.ok ? 'success' : 'error'} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      <Typography variant="body2" color="text.secondary">
        Where parents and students download your academy&apos;s apps. Leave a field empty if there is no app yet.
      </Typography>
      {FIELDS.map((f) => (
        <Stack key={f.key} spacing={0.5}>
          <TextField label={f.label} type="url" value={v[f.key]} disabled={!canChange} placeholder={f.example}
            InputLabelProps={{ shrink: true }} inputProps={{ maxLength: 500 }}
            error={!!errors[f.key]} helperText={errors[f.key]}
            onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
          {q.data[f.key] && (
            <Typography variant="body2">
              <Link href={q.data[f.key]} target="_blank" rel="noopener noreferrer">Open saved link</Link>
            </Typography>
          )}
        </Stack>
      ))}
      {canChange && <div><Button variant="contained" disabled={save.isPending} onClick={() => save.mutate()}>Save</Button></div>}
    </Stack>
  );
}
