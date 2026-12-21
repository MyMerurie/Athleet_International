import { useEffect, useState } from 'react';
import { Alert, Button, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import { api } from '../../api/client';
import { useOrg } from '../../org/OrgContext';
import { useCanChangeSettings, useSaveSetting } from './shared';

export function SocialMediaSettings() {
  const { orgId, access } = useOrg();
  const canChange = useCanChangeSettings();
  const saved = access.settings.socialMediaHandles;
  const [enabled, setEnabled] = useState(saved);
  useEffect(() => setEnabled(saved), [saved]);
  const { save, msg, setMsg } = useSaveSetting<void>(() => api.put(`/orgs/${orgId}/settings/social-media`, { enabled }));

  return (
    <Stack spacing={2} alignItems="flex-start">
      {msg && <Alert severity={msg.ok ? 'success' : 'error'} onClose={() => setMsg(null)} sx={{ alignSelf: 'stretch' }}>{msg.text}</Alert>}
      <FormControlLabel label="Get Social Media Handles of the Athlete"
        control={<Switch checked={enabled} disabled={!canChange} onChange={(e) => setEnabled(e.target.checked)} />} />
      <Typography variant="body2" color="text.secondary">
        When on, the student form asks for Instagram, Facebook and LinkedIn, and the student profile shows them.
        Switching it off hides the handles; the ones already entered are kept.
      </Typography>
      {canChange && <Button variant="contained" disabled={save.isPending || enabled === saved} onClick={() => save.mutate()}>Save</Button>}
    </Stack>
  );
}
