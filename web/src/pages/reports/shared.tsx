import { useState, type ReactNode } from 'react';
import { Alert, Box, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { api, errorMessage, saveFile } from '../../api/client';
import type { ReportOptions } from '../../api/types';
import { EmptyState, HeaderButton, PageHeader, Panel, emptyOption } from '../../components/common';
import { useOrg } from '../../org/OrgContext';
import { BRAND, TINT } from '../../theme';

/** Typing a report's address without REPORTS shows this instead of a page of refused requests. */
export function ReportsOnly({ children }: { children: ReactNode }) {
  const { can } = useOrg();
  if (can('REPORTS')) return <>{children}</>;
  return (
    <>
      <PageHeader title="Reports" />
      <Panel><EmptyState icon={<LockOutlinedIcon />} text="Your role does not include Reports." /></Panel>
    </>
  );
}

export function useReportOptions() {
  const { orgId } = useOrg();
  return useQuery({ queryKey: ['report-options', orgId], queryFn: () => api.get<ReportOptions>(`/orgs/${orgId}/reports/options`) });
}

/** Title with the back arrow of the designs, and the Export button when there is something to export. */
export function ReportHeader({ title, subtitle, onExport, exporting }: {
  title: string; subtitle: string; onExport?: () => void; exporting?: boolean;
}) {
  const { orgId } = useOrg();
  return (
    <Stack direction="row" spacing={1} alignItems="flex-start">
      <IconButton component={RouterLink} to={`/org/${orgId}/reports`} aria-label="Back to Reports" sx={{ color: '#111', mt: 0.25 }}>
        <ArrowBackIcon />
      </IconButton>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <PageHeader title={title} subtitle={subtitle}
          actions={onExport && (
            <HeaderButton icon={<FileUploadOutlinedIcon />} onClick={onExport} disabled={exporting}>
              {exporting ? 'Exporting…' : 'Export'}
            </HeaderButton>
          )} />
      </Box>
    </Stack>
  );
}

/** Downloads a report's CSV with the filters on screen. */
export function useExport(path: string, query: Record<string, string | undefined>, filename: string) {
  const { orgId } = useOrg();
  const [error, setError] = useState<string | null>(null);
  const run = useMutation({
    mutationFn: () => api.download(`/orgs/${orgId}/reports/${path}/export`, query),
    onSuccess: (blob) => { setError(null); saveFile(blob, filename); },
    onError: (e) => setError(errorMessage(e)),
  });
  const alert = error ? <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert> : null;
  return { run: () => run.mutate(), busy: run.isPending, alert };
}

export function Select({ label, value, onChange, options, all = 'All', width, disabled, empty, loading = false }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[];
  all?: string | null; width?: number; disabled?: boolean; empty?: string; loading?: boolean;
}) {
  // A value that is not offered (options still loading) would make MUI warn, so it shows as unset.
  const known = value === '' || options.some((o) => o.value === value);
  return (
    <TextField select label={label} value={known ? value : ''} disabled={disabled} onChange={(e) => onChange(e.target.value)}
      sx={width ? { width: { xs: '100%', sm: width }, flexShrink: 0 } : undefined} fullWidth={!width}>
      {all !== null && <MenuItem value="">{all}</MenuItem>}
      {options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
      {emptyOption(options, empty ?? `No ${label.toLowerCase()} to choose from yet`, { isLoading: loading, isError: false })}
    </TextField>
  );
}

export const named = (list: { id: string; name: string }[]) => list.map((o) => ({ value: o.id, label: o.name }));
export const plain = (list: string[]) => list.map((o) => ({ value: o, label: o }));

/** Batches of the chosen class; with a single class in scope its batches are offered straight away. */
export function batchesFor(options: ReportOptions | undefined, centerId: string) {
  const classes = options?.classes ?? [];
  const chosen = centerId ? classes.find((c) => c.id === centerId) : classes.length === 1 ? classes[0] : undefined;
  return chosen?.batches ?? [];
}

/** Tinted figure card with the soft arcs of the designs. {@code labelFirst} is the sign-in report's layout. */
export function FigureCard({ color, icon, label, value, labelFirst }: {
  color: string; icon: ReactNode; label: string; value: ReactNode; labelFirst?: boolean;
}) {
  const tint = TINT[color] ?? { fill: alpha(color, 0.16), arc: alpha(color, 0.16) };
  return (
    <Panel sx={{ position: 'relative', border: labelFirst ? 0 : `1px solid ${color}`, bgcolor: tint.fill, p: labelFirst ? 1.25 : 2.25, boxShadow: 'none' }}>
      {/* The sign-in report's tiles are flat. */}
      {!labelFirst && (
        <Box component="svg" aria-hidden viewBox="0 0 120 80" preserveAspectRatio="none"
          sx={{ position: 'absolute', right: 0, bottom: 0, width: '55%', height: '100%', color: tint.arc }}>
          <circle cx="105" cy="95" r="80" fill="currentColor" opacity={0.55} />
          <circle cx="125" cy="105" r="62" fill="currentColor" />
        </Box>
      )}
      <Stack direction="row" spacing={labelFirst ? 1.25 : 2} alignItems="center" sx={{ position: 'relative' }}>
        <Box sx={{ width: labelFirst ? 36 : 42, height: labelFirst ? 36 : 42, borderRadius: '50%', bgcolor: '#fff', color, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          {icon}
        </Box>
        <Stack direction={labelFirst ? 'column-reverse' : 'column'} sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: labelFirst ? 22 : 18, fontWeight: 700, color: labelFirst ? color : BRAND.text }}>{value}</Typography>
          <Typography sx={{ fontSize: 12, lineHeight: 1.35, color: BRAND.text, overflowWrap: 'break-word' }}>{label}</Typography>
        </Stack>
      </Stack>
    </Panel>
  );
}
