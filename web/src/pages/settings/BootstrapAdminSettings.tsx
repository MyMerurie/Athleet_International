import { useState } from 'react';
import {
  Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid2 as Grid, List, ListItem, ListItemText,
  Stack, TextField, Typography,
} from '@mui/material';
import PersonAddAltOutlinedIcon from '@mui/icons-material/PersonAddAltOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage, fieldErrors } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Loading } from '../../App';
import { clean, useForm } from '../../components/common';

interface DissolveStatus {
  canDissolve: boolean;
  blockers: string[];
}

interface PlatformAdmin {
  id: string;
  firstName: string;
  lastName?: string;
  email: string;
  invitePending: boolean;
  you: boolean;
}

const EMPTY = { firstName: '', lastName: '', email: '' };

function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const f = useForm(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const reset = () => { f.setValues(EMPTY); f.setErrors({}); setError(null); };
  const close = () => { reset(); onClose(); };

  const invite = useMutation({
    mutationFn: () => api.post('/platform-admin/admins', clean(f.values)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['platform-admin'] });
      close();
    },
    onError: (e) => { f.setErrors(fieldErrors(e)); setError(errorMessage(e)); },
  });

  return (
    <Dialog open={open} onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>Invite platform admin</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          A platform admin can open every organization and create new ones. A new person gets an email to set a password;
          someone who already has an account is promoted and gets the access the next time they sign in.
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="First name" required {...f.field('firstName')} inputProps={{ maxLength: 60 }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Last name" {...f.field('lastName')} inputProps={{ maxLength: 60 }} /></Grid>
          <Grid size={12}><TextField label="Email" type="email" required {...f.field('email')} inputProps={{ maxLength: 254 }} /></Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Cancel</Button>
        <Button variant="contained" disabled={!f.values.firstName.trim() || !f.values.email.trim() || invite.isPending}
          onClick={() => invite.mutate()}>
          Invite
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * Platform admins: who they are, inviting another, and dissolving the bootstrap account once real Owners and a second
 * platform admin exist. Shown only to a platform admin. The server re-checks every rule.
 */
export function BootstrapAdminSettings() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [inviting, setInviting] = useState(false);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const admins = useQuery({ queryKey: ['platform-admin', 'admins'], queryFn: () => api.get<PlatformAdmin[]>('/platform-admin/admins') });
  const status = useQuery({
    queryKey: ['platform-admin', 'dissolve-status'],
    queryFn: () => api.get<DissolveStatus>('/platform-admin/dissolve-status'),
  });

  const dissolve = useMutation({
    mutationFn: () => api.post('/platform-admin/dissolve', { password }),
    // The account can no longer sign in, so end the session here.
    onSuccess: () => logout().then(() => navigate('/login')),
    onError: (e) => setError(errorMessage(e)),
  });

  const close = () => { setOpen(false); setPassword(''); setError(null); };

  if (status.isLoading || admins.isLoading) return <Loading />;
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography sx={{ fontSize: 17, fontWeight: 700 }}>Platform admins</Typography>
        <Button variant="outlined" startIcon={<PersonAddAltOutlinedIcon />} onClick={() => setInviting(true)}>Invite platform admin</Button>
      </Stack>
      {admins.isError && <Alert severity="error">{errorMessage(admins.error)}</Alert>}
      <List disablePadding>
        {admins.data?.map((a) => (
          <ListItem key={a.id} disableGutters divider
            secondaryAction={<Stack direction="row" spacing={1}>
              {a.you && <Chip size="small" label="You" />}
              {a.invitePending && <Chip size="small" color="warning" label="Invite pending" />}
            </Stack>}>
            <ListItemText primary={[a.firstName, a.lastName].filter(Boolean).join(' ')} secondary={a.email} />
          </ListItem>
        ))}
      </List>

      <Divider />
      <Typography sx={{ fontSize: 17, fontWeight: 700 }}>Dissolve this account</Typography>
      <Typography>
        The bootstrap account exists only to set up organizations, roles and their Owners. Once every primary organization
        has another Owner and another platform admin exists, dissolve it so no one keeps unused standing access.
      </Typography>
      <Alert severity="warning">Dissolving cannot be undone: this account can no longer sign in and loses all access.</Alert>
      {status.isError && <Alert severity="error">{errorMessage(status.error)}</Alert>}
      {status.data && !status.data.canDissolve && (
        <Alert severity="info">
          Before you can dissolve this account:
          <List dense disablePadding>
            {status.data.blockers.map((b) => <ListItem key={b} disableGutters><ListItemText primary={b} /></ListItem>)}
          </List>
        </Alert>
      )}
      <div>
        <Button variant="contained" color="error" disabled={!status.data?.canDissolve} onClick={() => setOpen(true)}>
          Dissolve this account
        </Button>
      </div>

      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
      <Dialog open={open} onClose={close} maxWidth="xs" fullWidth>
        <DialogTitle>Dissolve this account?</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Typography variant="body2" sx={{ mb: 2 }}>Enter this account's password to confirm. You will be signed out.</Typography>
          <TextField label="Password" type="password" autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)} inputProps={{ maxLength: 200 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Cancel</Button>
          <Button variant="contained" color="error" disabled={!password || dissolve.isPending} onClick={() => dissolve.mutate()}>
            Dissolve
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
