import { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid2 as Grid, TextField, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../api/client';
import type { AccessibleOrganization, Organization } from '../api/types';
import { clean, useForm } from '../components/common';

const EMPTY = { name: '', sport: '', country: '', state: '', city: '', address: '', phone: '', email: '' };

/**
 * Creates a primary organization (parent null; platform admins only) or an affiliated academy under a primary one.
 * Each new organization starts with the default roles; its Owner is added afterwards under Staff.
 */
export function OrganizationDialog({ open, parent, onClose, onCreated }: {
  open: boolean;
  parent: AccessibleOrganization | null;
  onClose: () => void;
  onCreated: (org: Organization) => void;
}) {
  const qc = useQueryClient();
  const f = useForm(EMPTY);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    f.setValues(EMPTY);
    f.setErrors({});
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, parent]);

  const create = useMutation({
    mutationFn: () => api.post<Organization>(parent ? `/organizations/${parent.id}/affiliates` : '/organizations', clean(f.values)),
    onSuccess: (org) => {
      qc.invalidateQueries({ queryKey: ['organizations'] });
      onCreated(org);
    },
    onError: (e) => { f.setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{parent ? `Add academy to ${parent.name}` : 'Add Organization'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {parent
            ? 'An affiliated academy is managed by the head office of its primary organization.'
            : 'A primary organization groups its affiliated academies. Add its Owner under Staff once it exists.'}
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 7 }}><TextField label="Name" required {...f.field('name')} inputProps={{ maxLength: 150 }} /></Grid>
          <Grid size={{ xs: 12, sm: 5 }}><TextField label="Sport" placeholder="e.g. Multi Sports" {...f.field('sport')} inputProps={{ maxLength: 60 }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Country" {...f.field('country')} inputProps={{ maxLength: 100 }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="State" {...f.field('state')} inputProps={{ maxLength: 100 }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="City" {...f.field('city')} inputProps={{ maxLength: 100 }} /></Grid>
          <Grid size={12}><TextField label="Address" multiline minRows={2} {...f.field('address')} inputProps={{ maxLength: 300 }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Contact Number" placeholder="+91 98500 00000" {...f.field('phone')} inputProps={{ maxLength: 21, inputMode: 'tel' }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Email Address" type="email" {...f.field('email')} inputProps={{ maxLength: 254 }} /></Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!f.values.name.trim() || create.isPending} onClick={() => create.mutate()}>Create</Button>
      </DialogActions>
    </Dialog>
  );
}
