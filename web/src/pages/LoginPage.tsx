import { useState, type FormEvent } from 'react';
import { Alert, Button, Link, Stack, TextField } from '@mui/material';
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../api/client';

/** Only same-app paths are allowed as a post-login redirect (no open redirects). */
function safeReturnPath(p: unknown): string {
  return typeof p === 'string' && /^\/(?![\\/])/.test(p) ? p : '/organizations';
}

export function LoginPage() {
  const { user, ready, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (ready && user) return <Navigate to="/organizations" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    // Checked here rather than by disabling the button: browsers can autofill without telling the page.
    if (!identifier.trim() || !password) {
      setError('Enter your email or mobile and your password.');
      return;
    }
    setBusy(true);
    try {
      await login(identifier.trim(), password);
      navigate(safeReturnPath((location.state as { from?: string } | null)?.from), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Sign in to your academy">
      <form onSubmit={submit} noValidate>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Email / Mobile"
            required
            autoFocus
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            inputProps={{ maxLength: 254 }}
          />
          <TextField
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            inputProps={{ maxLength: 72 }}
          />
          <Button type="submit" variant="contained" size="large" disabled={busy}>
            Sign in
          </Button>
          <Link component={RouterLink} to="/forgot" alignSelf="flex-end">Forgot password?</Link>
        </Stack>
      </form>
    </AuthLayout>
  );
}
