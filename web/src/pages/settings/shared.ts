import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorMessage, fieldErrors } from '../../api/client';
import { useOrg } from '../../org/OrgContext';

/** Academy-wide settings are changed only by head-office staff with Settings: Manage. */
export function useCanChangeSettings() {
  const { access, can } = useOrg();
  return can('SETTINGS', 'MANAGE') && !access.centerId;
}

export interface Message { ok: boolean; text: string }

/**
 * Saving one academy setting. The signed-in user's access carries the settings, so it is reloaded (and with it every
 * screen the setting shapes).
 */
export function useSaveSetting<T>(send: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  const [msg, setMsg] = useState<Message | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: send,
    onSuccess: () => { setErrors({}); setMsg({ ok: true, text: 'Saved.' }); return qc.invalidateQueries(); },
    onError: (e) => { setErrors(fieldErrors(e)); setMsg({ ok: false, text: errorMessage(e) }); },
  });
  return { save, msg, setMsg, errors };
}
