import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { useOrg } from '../org/OrgContext';
import { RELEASES, type Release } from '../releaseNotes';
import { TypeChip } from './common';

const TONE = { New: 'green', Improved: 'blue', Fixed: 'orange' } as const;

/**
 * Pops up after a release with everything a person has not yet acknowledged, however many releases that is. It stays
 * until they press "Got it". `showAll` opens the same notes on demand from the account menu.
 */
export function WhatsNewDialog({ showAll, onCloseAll }: { showAll: boolean; onCloseAll: () => void }) {
  const { user, markReleaseSeen } = useAuth();
  const { can, centerLabel, fmtDate } = useOrg();

  const forMe = (releases: Release[]) => releases
    .map((r) => ({ ...r, changes: r.changes.filter((c) => !c.module || can(c.module, c.level)) }))
    .filter((r) => r.changes.length);
  const seen = user?.lastSeenRelease;
  const unseen = forMe(seen ? RELEASES.filter((r) => r.id > seen) : RELEASES);
  const shown = showAll ? forMe(RELEASES) : unseen;
  const open = showAll || unseen.length > 0;
  // Releases pushed on the same day are listed under one date.
  const days = [...new Set(shown.map((r) => r.id.slice(0, 10)))]
    .map((day) => ({ day, changes: shown.filter((r) => r.id.startsWith(day)).flatMap((r) => r.changes) }));

  function close() {
    if (unseen.length) markReleaseSeen(RELEASES[0].id);
    onCloseAll();
  }

  // Unread notes ignore Escape and taps outside, so they are not marked as read by accident.
  return (
    <Dialog open={open} onClose={unseen.length ? undefined : close} maxWidth="sm" fullWidth scroll="paper">
      <DialogTitle>What's new</DialogTitle>
      <DialogContent>
        {!shown.length && <Typography color="text.secondary">Nothing new for your role yet.</Typography>}
        <Stack spacing={3}>
          {days.map((d) => (
            <Box key={d.day}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{fmtDate(d.day)}</Typography>
              <Stack spacing={1.5}>
                {d.changes.map((c) => (
                  <Stack key={c.text} direction="row" spacing={1.5} alignItems="flex-start">
                    <Box sx={{ width: 80, flexShrink: 0 }}><TypeChip small label={c.type} tone={TONE[c.type]} /></Box>
                    <Typography variant="body2">{c.text.split('{class}').join(centerLabel.toLowerCase())}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions><Button variant="contained" onClick={close}>Got it</Button></DialogActions>
    </Dialog>
  );
}
