import { useEffect, useState, type ReactElement } from 'react';
import {
  Alert, Box, Button, ButtonBase, FormControlLabel, Grid2 as Grid, MenuItem, Stack, Switch, TextField,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import CallSplitOutlinedIcon from '@mui/icons-material/CallSplitOutlined';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import PhoneIphoneOutlinedIcon from '@mui/icons-material/PhoneIphoneOutlined';
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined';
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined';
import DashboardCustomizeOutlinedIcon from '@mui/icons-material/DashboardCustomizeOutlined';
import CurrencyRupeeOutlinedIcon from '@mui/icons-material/CurrencyRupeeOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import { useOrg } from '../org/OrgContext';
import { HeaderButton, PageHeader, Panel, SectionCard, Segmented } from '../components/common';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BRAND } from '../theme';
import type { AttendanceConfig, StudentConfig } from '../api/types';
import { Loading } from '../App';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import { isPrimaryView } from '../components/Shell';
import { CategorySettings } from './drills/CategorySettings';
import { CascadeSettings } from './drills/CascadeSettings';
import { CompetitionMasterSettings } from './competition/CompetitionMasterSettings';
import { RatingSettings } from './competition/RatingSettings';
import { AppearanceSettings } from './settings/AppearanceSettings';
import { MobileAppsSettings } from './settings/MobileAppsSettings';
import { SocialMediaSettings } from './settings/SocialMediaSettings';
import { TermsSettings } from './settings/TermsSettings';
import { DashboardSettings } from './settings/DashboardSettings';
import { FeeSettingsSection } from './FeeSettingsSection';
import { BootstrapAdminSettings } from './settings/BootstrapAdminSettings';
import { useAuth } from '../auth/AuthContext';
import { PageTabs } from '../components/PageTabs';
import { useIsPhone } from '../components/useIsPhone';

/** Common choices; the academy's saved currency is always offered too (the API accepts any 3-letter ISO code). */
const CURRENCIES = ['INR', 'AED', 'SAR', 'QAR', 'KWD', 'OMR', 'BHD', 'GBP', 'USD'];

type SectionKey = 'BRANDING' | 'UNIQUE_ID' | 'ATTENDANCE' | 'NOTIFICATIONS' | 'CATEGORIES' | 'CASCADE' | 'COMPETITION' | 'RATING'
  | 'MOBILE_APPS' | 'SOCIAL' | 'TERMS' | 'DASHBOARD' | 'FEES' | 'BOOTSTRAP_ADMIN';

/** Only the sections the backend supports today; others are added as their APIs land. */
const SECTIONS: { key: SectionKey; label: string; icon: ReactElement }[] = [
  { key: 'BRANDING', label: 'Branding Preference', icon: <PaletteOutlinedIcon /> },
  { key: 'UNIQUE_ID', label: 'Player Unique ID', icon: <BadgeOutlinedIcon /> },
  { key: 'ATTENDANCE', label: 'Attendance Configuration', icon: <EventAvailableOutlinedIcon /> },
  { key: 'NOTIFICATIONS', label: 'Notifications', icon: <NotificationsNoneOutlinedIcon /> },
  { key: 'FEES', label: 'Fee Settings', icon: <CurrencyRupeeOutlinedIcon /> },
  { key: 'CATEGORIES', label: 'Activity Categories', icon: <AccountTreeOutlinedIcon /> },
  { key: 'CASCADE', label: 'Cascade Activities', icon: <CallSplitOutlinedIcon /> },
  { key: 'COMPETITION', label: 'Competition / Rank Master', icon: <EmojiEventsOutlinedIcon /> },
  { key: 'RATING', label: 'Student Rating Categories', icon: <StarOutlineIcon /> },
  { key: 'MOBILE_APPS', label: 'Mobile Apps', icon: <PhoneIphoneOutlinedIcon /> },
  { key: 'SOCIAL', label: 'Social Media Handles', icon: <ShareOutlinedIcon /> },
  { key: 'TERMS', label: 'Terms & Conditions', icon: <GavelOutlinedIcon /> },
  { key: 'DASHBOARD', label: 'Dashboard Configuration', icon: <DashboardCustomizeOutlinedIcon /> },
  { key: 'BOOTSTRAP_ADMIN', label: 'Platform Admins', icon: <AdminPanelSettingsOutlinedIcon /> },
];

function AttendanceConfigForm({ manage }: { manage: boolean }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const [v, setV] = useState<AttendanceConfig | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const q = useQuery({ queryKey: ['att-config', orgId], queryFn: () => api.get<AttendanceConfig>(`/orgs/${orgId}/attendance/config`) });
  useEffect(() => { if (q.data) setV(q.data); }, [q.data]);
  const save = useMutation({
    mutationFn: () => api.put<AttendanceConfig>(`/orgs/${orgId}/attendance/config`, v),
    onSuccess: (r) => { qc.setQueryData(['att-config', orgId], r); setMsg({ ok: true, text: 'Saved.' }); },
    onError: (e) => setMsg({ ok: false, text: errorMessage(e) }),
  });
  if (q.isLoading) return <Loading />;
  if (!v) return <Alert severity="error">{errorMessage(q.error)}</Alert>;
  const sw = (key: 'selfieRequired' | 'tasksOnOut' | 'showDeviceInfo' | 'allowDateOverride', label: string) => (
    <FormControlLabel label={label} control={<Switch checked={v[key]} disabled={!manage} onChange={(e) => setV({ ...v, [key]: e.target.checked })} />} />
  );
  const num = (key: 'maxBackDays' | 'maxForwardDays', label: string, max: number) => (
    <TextField type="number" label={label} value={v[key]} disabled={!manage} sx={{ width: 200 }}
      inputProps={{ min: 0, max }} helperText={`0 to ${max}`}
      onChange={(e) => setV({ ...v, [key]: Math.min(max, Math.max(0, parseInt(e.target.value || '0', 10) || 0)) })} />
  );
  return (
    <Stack spacing={1}>
      {msg && <Alert severity={msg.ok ? 'success' : 'error'} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      {sw('selfieRequired', 'Selfie required when punching in or out')}
      {sw('tasksOnOut', 'Tasks accomplished required with the out punch')}
      {sw('showDeviceInfo', 'Show device info (phone, device id) on staff attendance')}
      {sw('allowDateOverride', 'Allow backdated / forward-dated student attendance')}
      {v.allowDateOverride && (
        <Stack direction="row" spacing={2} sx={{ pt: 1 }}>
          {num('maxBackDays', 'Days back', 31)}
          {num('maxForwardDays', 'Days forward', 7)}
        </Stack>
      )}
      {manage && <div><Button variant="contained" disabled={save.isPending} onClick={() => save.mutate()}>Save</Button></div>}
    </Stack>
  );
}

/** Player Unique ID Auto-generation: switch + prefix; the Unique ID becomes prefix + student number. */
function UniqueIdForm({ manage }: { manage: boolean }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const [v, setV] = useState<StudentConfig | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const q = useQuery({ queryKey: ['student-config', orgId], queryFn: () => api.get<StudentConfig>(`/orgs/${orgId}/student-config`) });
  useEffect(() => { if (q.data) setV(q.data); }, [q.data]);
  const save = useMutation({
    mutationFn: () => api.put<StudentConfig>(`/orgs/${orgId}/student-config`, v),
    onSuccess: (r) => { qc.setQueryData(['student-config', orgId], r); setMsg({ ok: true, text: 'Saved.' }); },
    onError: (e) => setMsg({ ok: false, text: Object.values(fieldErrors(e)).join(', ') || errorMessage(e) }),
  });
  const apply = useMutation({
    mutationFn: () => api.post<{ updated: number; skipped: number }>(`/orgs/${orgId}/student-config/apply`),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['students', orgId] });
      setMsg({ ok: true, text: `${r.updated} student(s) updated${r.skipped ? `, ${r.skipped} skipped because that Unique ID is already in use` : ''}.` });
    },
    onError: (e) => setMsg({ ok: false, text: errorMessage(e) }),
  });
  if (q.isLoading) return <Loading />;
  if (!v) return <Alert severity="error">{errorMessage(q.error)}</Alert>;
  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.ok ? 'success' : 'error'} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      <FormControlLabel label="Generate the Unique ID automatically (prefix + student number)"
        control={<Switch checked={v.uniqueIdAuto} disabled={!manage} onChange={(e) => setV({ ...v, uniqueIdAuto: e.target.checked })} />} />
      <TextField label="Prefix" value={v.uniqueIdPrefix} disabled={!manage || !v.uniqueIdAuto} sx={{ width: 240 }}
        inputProps={{ maxLength: 10 }} helperText={`Example: ${v.uniqueIdPrefix}100001`}
        onChange={(e) => setV({ ...v, uniqueIdPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} />
      {manage && (
        <Stack direction="row" spacing={1}>
          <Button variant="contained" disabled={save.isPending} onClick={() => save.mutate()}>Save</Button>
          <Button disabled={apply.isPending || !q.data?.uniqueIdAuto} onClick={() => apply.mutate()}>Apply to students without a Unique ID</Button>
        </Stack>
      )}
    </Stack>
  );
}

export function SettingsPage() {
  const phone = useIsPhone();
  const { orgId, access, allCenters, can } = useOrg();
  const qc = useQueryClient();
  const org = access.organization;
  const manage = can('SETTINGS', 'MANAGE');
  const navigate = useNavigate();
  // Cascading copies from a primary academy to its children, so it is offered only in the Primary view to head office.
  const { user } = useAuth();
  const sections = SECTIONS
    .filter((s) => s.key !== 'CASCADE' || (can('SETTINGS') && allCenters && isPrimaryView(access)))
    // Only the platform admin (the bootstrap account) can dissolve itself.
    .filter((s) => s.key !== 'BOOTSTRAP_ADMIN' || !!user?.platformAdmin);
  const [params, setParams] = useSearchParams();
  const section: SectionKey = sections.find((s) => s.key === params.get('section'))?.key ?? 'BRANDING';
  const setSection = (key: SectionKey) => setParams(key === 'BRANDING' ? {} : { section: key }, { replace: true });
  const [v, setV] = useState({ centerLabel: org.centerLabel, currency: org.currency, dateFormat: org.dateFormat });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [brandingTab, setBrandingTab] = useState<'GENERAL' | 'COLOURS'>('GENERAL');
  useEffect(() => setV({ centerLabel: org.centerLabel, currency: org.currency, dateFormat: org.dateFormat }), [org]);

  const save = useMutation({
    mutationFn: () => api.put(`/organizations/${orgId}/branding`, { ...v, centerLabel: v.centerLabel.trim(), currency: v.currency.trim().toUpperCase() }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-access', orgId] }); setErrors({}); setMsg({ ok: true, text: 'Saved.' }); },
    onError: (e) => { setErrors(fieldErrors(e)); setMsg({ ok: false, text: errorMessage(e) }); },
  });

  return (
    <>
      <PageHeader title="Settings" subtitle="Configure how your academy works"
        actions={<HeaderButton icon={<StorefrontOutlinedIcon />} onClick={() => navigate('../profile', { relative: 'path' })}>Academy Profile</HeaderButton>} />
      <Grid container spacing={3}>
        {phone ? <PageTabs value={section} onChange={setSection} options={sections.map((s) => ({ value: s.key, label: s.label }))} />
          : <Grid size={{ xs: 12, md: 4, lg: 3 }}>
          <Panel sx={{ p: 1.5 }}>
            <Stack spacing={0.25} component="nav" aria-label="Settings sections">
              {sections.map((s) => {
                const on = s.key === section;
                return (
                  <ButtonBase key={s.key} onClick={() => setSection(s.key)} aria-current={on ? 'page' : undefined}
                    sx={{
                      justifyContent: 'flex-start', gap: 1.5, px: 2, py: 0.75, borderRadius: '6px', fontSize: 14, textAlign: 'left',
                      bgcolor: on ? 'primary.main' : 'transparent', color: on ? 'primary.contrastText' : BRAND.text,
                      '& svg': { fontSize: 20 }, '&:hover': { bgcolor: (t) => (on ? t.palette.primary.main : alpha(t.palette.primary.main, 0.06)) },
                    }}>
                    {s.icon}{s.label}
                  </ButtonBase>
                );
              })}
            </Stack>
          </Panel>
        </Grid>}
        <Grid size={{ xs: 12, md: 8, lg: 9 }}>
          <SectionCard title={sections.find((s) => s.key === section)!.label}
            // A long section scrolls inside its card, so the section list and page title stay put.
            bodySx={{ maxHeight: { md: 'max(320px, calc(100vh - 322px))' }, overflowY: { md: 'auto' } }}
            action={section === 'BRANDING' && (
              <Segmented value={brandingTab} onChange={setBrandingTab}
                options={[{ value: 'GENERAL', label: 'General' }, { value: 'COLOURS', label: 'Colours and font' }]} />
            )}>
              {section === 'ATTENDANCE' ? <AttendanceConfigForm manage={manage} />
                : section === 'UNIQUE_ID' ? <UniqueIdForm manage={manage} />
                : section === 'NOTIFICATIONS' ? <NotificationSettingsSection orgId={orgId} manage={manage} />
                : section === 'FEES' ? <FeeSettingsSection orgId={orgId} manage={manage} />
                : section === 'CATEGORIES' ? <CategorySettings />
                : section === 'CASCADE' ? <CascadeSettings />
                : section === 'COMPETITION' ? <CompetitionMasterSettings />
                : section === 'RATING' ? <RatingSettings />
                : section === 'MOBILE_APPS' ? <MobileAppsSettings />
                : section === 'SOCIAL' ? <SocialMediaSettings />
                : section === 'TERMS' ? <TermsSettings />
                : section === 'DASHBOARD' ? <DashboardSettings />
                : section === 'BOOTSTRAP_ADMIN' ? <BootstrapAdminSettings />
                : (
                <>
                <Box hidden={brandingTab !== 'COLOURS'}><AppearanceSettings /></Box>
                <Box hidden={brandingTab !== 'GENERAL'}>
                <Grid container spacing={2}>
                  {msg && <Grid size={12}><Alert severity={msg.ok ? 'success' : 'error'} onClose={() => setMsg(null)}>{msg.text}</Alert></Grid>}
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField select label="Currency" value={v.currency} disabled={!manage} onChange={(e) => setV({ ...v, currency: e.target.value })}>
                      {[...new Set([...CURRENCIES, org.currency])].map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField select label="Date format" value={v.dateFormat} disabled={!manage} onChange={(e) => setV({ ...v, dateFormat: e.target.value })}>
                      {['d/m/Y', 'm/d/Y', 'Y-m-d'].map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField label="Center Name Title" value={v.centerLabel} disabled={!manage} error={!!errors.centerLabel}
                      helperText={errors.centerLabel ?? 'e.g. "Class" — the label used for a center'}
                      onChange={(e) => setV({ ...v, centerLabel: e.target.value })} inputProps={{ maxLength: 30 }} />
                  </Grid>
                  {manage && <Grid size={12}><Button variant="contained" disabled={save.isPending} onClick={() => save.mutate()}>Save</Button></Grid>}
                </Grid>
                </Box>
                </>
              )}
          </SectionCard>
        </Grid>
      </Grid>
    </>
  );
}
