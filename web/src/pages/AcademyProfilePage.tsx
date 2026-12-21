import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid2 as Grid, Stack, TextField, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import type { Organization } from '../api/types';
import { useOrg } from '../org/OrgContext';
import { KeyValueList, PageHeader, Panel, Underline, clean, useForm } from '../components/common';
import { Logo } from '../components/Logo';
import { BRAND } from '../theme';

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

function toForm(o: Organization) {
  return {
    name: o.name, sport: o.sport ?? '', address: o.address ?? '', city: o.city ?? '', state: o.state ?? '',
    country: o.country ?? '', email: o.email ?? '', phone: o.phone ?? '',
  };
}

/** Edits the fields PUT /organizations/{id} accepts. The API replaces every field, so the whole form is always sent. */
function EditProfileDialog({ open, org, onClose }: { open: boolean; org: Organization; onClose: () => void }) {
  const qc = useQueryClient();
  const f = useForm(toForm(org));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    f.setValues(toForm(org));
    f.setErrors({});
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, org]);

  const save = useMutation({
    mutationFn: () => api.put<Organization>(`/organizations/${org.id}`, clean(f.values)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-access', org.id] });
      qc.invalidateQueries({ queryKey: ['organizations'] });
      onClose();
    },
    onError: (e) => { f.setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Edit Academy Profile</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography sx={{ fontWeight: 700, fontSize: 15 }}>Academy details</Typography>
        <Underline width={28} sx={{ mt: 0.5, mb: 2 }} />
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 12, sm: 7 }}><TextField label="Academy Name" required {...f.field('name')} inputProps={{ maxLength: 150 }} /></Grid>
          <Grid size={{ xs: 12, sm: 5 }}><TextField label="Sport" placeholder="e.g. Multi Sports" {...f.field('sport')} inputProps={{ maxLength: 60 }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Country" {...f.field('country')} inputProps={{ maxLength: 100 }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="State" {...f.field('state')} inputProps={{ maxLength: 100 }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="City" {...f.field('city')} inputProps={{ maxLength: 100 }} /></Grid>
        </Grid>
        <Typography sx={{ fontWeight: 700, fontSize: 15 }}>Contact</Typography>
        <Underline width={28} sx={{ mt: 0.5, mb: 2 }} />
        <Grid container spacing={2}>
          <Grid size={12}><TextField label="Address" multiline minRows={2} {...f.field('address')} inputProps={{ maxLength: 300 }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Contact Number" placeholder="+91 98500 00000" {...f.field('phone')} inputProps={{ maxLength: 21, inputMode: 'tel' }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Email Address" type="email" {...f.field('email')} inputProps={{ maxLength: 254 }} /></Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!f.values.name.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

function CardTitle({ children }: { children: string }) {
  return (
    <Box sx={{ mb: 1 }}>
      <Typography sx={{ fontSize: 16, fontWeight: 700, color: '#111' }}>{children}</Typography>
      <Underline width={42} sx={{ mt: 1 }} />
    </Box>
  );
}

export function AcademyProfilePage() {
  const { access, can } = useOrg();
  const org = access.organization;
  const manage = can('SETTINGS', 'MANAGE');
  const [editing, setEditing] = useState(false);

  return (
    <>
      <PageHeader title="Academy Profile" subtitle="Manage your academy information & contact details" />
      <Grid container spacing={3} alignItems="flex-start">
        <Grid size={{ xs: 12, md: 6 }}>
          <Panel sx={{ p: 2.5 }}>
            <Stack direction="row" spacing={2.5} alignItems="flex-start">
              <Box sx={{
                width: 96, height: 96, flexShrink: 0, borderRadius: 1, border: `1px solid ${BRAND.border}`,
                display: 'grid', placeItems: 'center', bgcolor: '#fff',
              }}>
                <Logo size={56} />
              </Box>
              <Box sx={{ flexGrow: 1, minWidth: 0, pt: 1 }}>
                <Typography sx={{ fontSize: 24, fontWeight: 700, textTransform: 'uppercase', color: '#111', wordBreak: 'break-word' }}>
                  {org.name}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                  {org.sport && (
                    <Box component="span" sx={{ px: 4, py: 1, borderRadius: 999, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 14 }}>
                      {org.sport}
                    </Box>
                  )}
                  <Box component="span" sx={{ px: 2, py: 1, borderRadius: 999, bgcolor: alpha(BRAND.primary, 0.08), color: BRAND.primary, fontSize: 14 }}>
                    {org.parentId ? 'Affiliate academy' : 'Primary academy'}
                  </Box>
                </Stack>
              </Box>
              {manage && (
                <Button variant="outlined" size="small" onClick={() => setEditing(true)}
                  sx={{ borderRadius: 999, borderColor: BRAND.border, color: BRAND.muted, whiteSpace: 'nowrap', '&:hover': { borderColor: BRAND.primary } }}>
                  Edit Profile
                </Button>
              )}
            </Stack>
            <Box sx={{ px: 1, mt: 5 }}>
              <CardTitle>Academy Details</CardTitle>
              <KeyValueList rows={[
                { label: 'Academy Name', value: org.name },
                { label: 'Sport', value: org.sport },
                { label: 'Status', value: titleCase(org.status) },
                { label: 'Country', value: org.country },
                { label: 'State', value: org.state },
                { label: 'City', value: org.city },
              ]} />
            </Box>
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Panel sx={{ p: 3.5 }}>
            <CardTitle>Contacts & links</CardTitle>
            <KeyValueList rows={[
              { label: 'Address', value: org.address },
              { label: 'Contact Number', value: org.phone },
              { label: 'Email Address', value: org.email },
            ]} />
          </Panel>
        </Grid>
      </Grid>
      {manage && <EditProfileDialog open={editing} org={org} onClose={() => setEditing(false)} />}
    </>
  );
}
