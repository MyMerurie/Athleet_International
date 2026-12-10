import { MenuItem, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { useCenterOptions } from '../../components/options';
import { StatusPill, emptyOption, type Tone } from '../../components/common';
import type { MarkStatus, SessionStatus } from '../../api/types';

export function isoDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const today = () => isoDate(new Date());

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

export const fmtTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

/** Value for <input type="datetime-local"> (local time) from an ISO instant, and back. */
export function toLocalInput(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${isoDate(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : undefined);

const TONES: Record<SessionStatus, Tone> = {
  DRAFT: 'grey', SUBMITTED: 'blue', RESUBMITTED: 'blue', APPROVED: 'green', REJECTED: 'red',
};
const LABELS: Record<SessionStatus, string> = {
  DRAFT: 'Draft', SUBMITTED: 'Submitted', RESUBMITTED: 'Resubmitted', APPROVED: 'Approved', REJECTED: 'Rejected',
};

export function StatusChip({ status }: { status?: SessionStatus }) {
  if (!status) return <StatusPill label="Not marked" tone="grey" />;
  return <StatusPill label={LABELS[status]} tone={TONES[status]} />;
}

export function MarkChip({ status }: { status?: MarkStatus }) {
  if (!status) return <StatusPill label="Not marked" tone="grey" />;
  return <StatusPill label={status === 'PRESENT' ? 'Present' : 'Absent'} tone={status === 'PRESENT' ? 'green' : 'red'} />;
}

export interface StaffPick { userId: string; name: string }

/**
 * Active staff in the caller's attendance scope, for "Add shift" and the In/Out filter. Needs only Attendance view;
 * a class-scoped role (e.g. Center Manager) gets the staff assigned to its class.
 */
export function useStaffOptions(orgId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['att-staff-people', orgId],
    queryFn: () => api.get<StaffPick[]>(`/orgs/${orgId}/attendance/staff/people`),
    enabled,
  });
}

/** Class filter. Mount it only for users with all-class scope: a class-scoped user's options hold just their own class. */
export function CenterSelect({ orgId, label, value, onChange, size, width = 200 }: {
  orgId: string; label: string; value: string; onChange: (v: string) => void; size?: 'small'; width?: number;
}) {
  const centers = useCenterOptions(orgId);
  return (
    <TextField select size={size} label={label} value={value} onChange={(e) => onChange(e.target.value)} sx={{ width }}>
      <MenuItem value="">All</MenuItem>
      {(centers.data ?? []).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
      {emptyOption(centers.data, `No ${label.toLowerCase()} set up yet`, centers)}
    </TextField>
  );
}
