import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Divider, FormControlLabel, Stack, Switch, TextField, Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';
import type { NotificationSetting } from '../api/types';
import { Loading } from '../App';

export function NotificationSettingsSection({ orgId, manage }: { orgId: string; manage: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['notification-settings', orgId],
    queryFn: () => api.get<NotificationSetting[]>(`/orgs/${orgId}/settings/notifications`),
  });
  const [items, setItems] = useState<NotificationSetting[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (data) setItems(data);
  }, [data]);

  const save = useMutation({
    mutationFn: () => api.put<NotificationSetting[]>(`/orgs/${orgId}/settings/notifications`, {
      items: items.map((i) => ({
        key: i.key,
        enabled: i.enabled,
        emailEnabled: i.emailEnabled,
        smsEnabled: i.smsEnabled,
        messageText: i.messageText.trim() || i.label,
      })),
    }),
    onSuccess: (updated) => {
      qc.setQueryData(['notification-settings', orgId], updated);
      setMsg({ ok: true, text: 'Notification settings saved.' });
    },
    onError: (e) => setMsg({ ok: false, text: errorMessage(e) }),
  });

  if (isLoading) return <Loading />;
  if (isError) return <Alert severity="error">{errorMessage(error)}</Alert>;

  const updateItem = (idx: number, patch: Partial<NotificationSetting>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.ok ? 'success' : 'error'} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      {/* Focusable so the list can be scrolled from the keyboard even when its fields are disabled. */}
      <Box tabIndex={0} role="region" aria-label="Notification list"
        sx={{ maxHeight: { md: 'max(280px, calc(100vh - 425px))' }, overflowY: { md: 'auto' }, pr: { md: 1.5 } }}>
      <Alert severity="info" sx={{ mb: 2 }}>
        Email and SMS delivery are currently running in placeholder mode. Toggles and message templates are saved per organization.
      </Alert>
      <Stack divider={<Divider />} spacing={2}>
        {items.map((item, idx) => (
          <Box key={item.key}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1}>
              <Box>
                <Typography fontWeight={600}>{item.label}</Typography>
                <Typography variant="body2" color="text.secondary">{item.description}</Typography>
              </Box>
              <Stack direction="row" alignItems="center" spacing={1}>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={item.emailEnabled}
                      disabled={!manage || !item.enabled}
                      onChange={(e) => updateItem(idx, { emailEnabled: e.target.checked })}
                    />
                  }
                  label="Email"
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={item.smsEnabled}
                      disabled={!manage || !item.enabled}
                      onChange={(e) => updateItem(idx, { smsEnabled: e.target.checked })}
                    />
                  }
                  label="SMS"
                />
                <Switch
                  checked={item.enabled}
                  disabled={!manage}
                  onChange={(e) => updateItem(idx, { enabled: e.target.checked })}
                  inputProps={{ 'aria-label': item.label }}
                />
              </Stack>
            </Stack>
            <TextField
              fullWidth
              multiline
              minRows={2}
              size="small"
              sx={{ mt: 1 }}
              label="Message text"
              value={item.messageText}
              disabled={!manage || !item.enabled}
              onChange={(e) => updateItem(idx, { messageText: e.target.value })}
              inputProps={{ maxLength: 2000 }}
            />
          </Box>
        ))}
      </Stack>
      </Box>
      {manage && (
        <Box>
          <Button variant="contained" disabled={save.isPending} onClick={() => save.mutate()}>
            Save Notifications
          </Button>
        </Box>
      )}
    </Stack>
  );
}
