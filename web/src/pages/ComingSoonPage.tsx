import type { ReactElement } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import HandshakeOutlinedIcon from '@mui/icons-material/HandshakeOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { useParams } from 'react-router-dom';
import { PageHeader, Panel, TypeChip } from '../components/common';
import { useOrg } from '../org/OrgContext';
import { BRAND } from '../theme';

interface ModuleInfo {
  title: string;
  icon: ReactElement;
  subtitle: string;
  phase: string;
  features: string[];
}

/** What each not-yet-built module will contain, from the roadmap in next_steps.md. */
const MODULES: Record<string, ModuleInfo> = {
  request: {
    title: 'Request', icon: <HandshakeOutlinedIcon />, subtitle: 'Approve requests raised by your staff', phase: 'Phase 4',
    features: ['Delete requests', 'Expense approvals', 'Approve or reject with a reason'],
  },
  expense: {
    title: 'Expense', icon: <AccountBalanceWalletOutlinedIcon />, subtitle: 'Track staff expense claims', phase: 'Phase 4',
    features: ['Staff expense claims', 'Pending, approved and rejected totals', 'Filters by staff, class and date'],
  },
  messaging: {
    title: 'Messaging', icon: <ChatBubbleOutlineIcon />, subtitle: 'Send messages to students, parents and staff', phase: 'Phase 3',
    features: ['Inbox', 'New message to an academy, class, batch or person', 'Message templates', 'Email first, then SMS and push'],
  },
  posts: {
    title: 'Posts', icon: <ArticleOutlinedIcon />, subtitle: 'Share news and events with your academy', phase: 'Phase 3',
    features: ['Create, edit and delete posts', 'Photos and videos', 'Choose the audience', 'RSVP and attendees'],
  },
};

export function ComingSoonPage({ module: fixed }: { module?: string }) {
  const params = useParams();
  const module = fixed ?? params.module ?? '';
  const { centerLabel } = useOrg();
  const unit = centerLabel.toLowerCase();
  const fallbackTitle = module.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const info: ModuleInfo = MODULES[module] ?? {
    title: fallbackTitle, icon: <RocketLaunchOutlinedIcon />, subtitle: `${fallbackTitle} for your academy`, phase: 'A later phase', features: [],
  };
  // Feature text says "class"; use the academy's own label (Branding > Center Name Title).
  const features = info.features.map((f) => f.replace(/\bclass\b/g, unit));
  return (
    <>
      <PageHeader title={info.title} subtitle={info.subtitle} />
      <Panel>
        <Stack alignItems="center" sx={{ py: { xs: 6, md: 9 }, px: 3, textAlign: 'center' }}>
          <Box sx={{
            width: 80, height: 80, mb: 2.5, borderRadius: '50%', bgcolor: '#FFF1E2', color: BRAND.orange,
            display: 'grid', placeItems: 'center', '& svg': { fontSize: 38 },
          }}>
            {info.icon}
          </Box>
          <TypeChip label={`Coming in ${info.phase}`} tone="orange" />
          <Typography sx={{ fontSize: 24, fontWeight: 700, mt: 2 }}>{info.title} is coming soon</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 460 }}>
            This module is not available yet. Here is what it will include:
          </Typography>
          {features.length > 0 && (
            <Stack spacing={1.25} sx={{ mt: 3, textAlign: 'left' }}>
              {features.map((f) => (
                <Stack key={f} direction="row" spacing={1.25} alignItems="center">
                  <CheckCircleOutlineIcon sx={{ fontSize: 20, color: BRAND.primary }} />
                  <Typography>{f}</Typography>
                </Stack>
              ))}
            </Stack>
          )}
        </Stack>
      </Panel>
    </>
  );
}
