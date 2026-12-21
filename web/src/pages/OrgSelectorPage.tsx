import { useEffect, useState } from 'react';
import {
  Alert, AppBar, Avatar, Box, Button, ButtonBase, Container, Dialog, DialogContent, DialogTitle, Stack, Toolbar, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import LogoutIcon from '@mui/icons-material/Logout';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import AddIcon from '@mui/icons-material/Add';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import { useNavigate } from 'react-router-dom';
import type { AccessibleOrganization, Organization } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Loading } from '../App';
import { Logo } from '../components/Logo';
import { EmptyState, HeaderButton, PageHeader, Panel, SearchBox, TypeChip } from '../components/common';
import { OrganizationDialog } from './OrganizationDialog';
import { isGroup, useOrganizations } from '../org/OrgContext';
import { BRAND } from '../theme';

/** A list this long gets a search box. */
const SEARCH_FROM = 7;

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
}

function OrgRow({ org, onClick, tags, action }: {
  org: AccessibleOrganization; onClick: () => void; tags?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', '& + &': { borderTop: `1px solid ${BRAND.border}` } }}>
      <ButtonBase onClick={onClick} sx={{
        flexGrow: 1, minWidth: 0, px: 2, py: 1.5, gap: 1.5, textAlign: 'left', justifyContent: 'flex-start',
        '&:hover, &.Mui-focusVisible': { bgcolor: (t) => alpha(t.palette.primary.main, 0.05) },
      }}>
        <Box sx={{
          width: 44, height: 44, borderRadius: 2, flexShrink: 0, display: 'grid', placeItems: 'center', fontWeight: 700,
          bgcolor: (t) => alpha(t.palette.primary.main, 0.1), color: 'primary.main',
        }}>
          {initials(org.name)}
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={{ xs: 0.5, sm: 1 }}
          sx={{ flexGrow: 1, minWidth: 0 }}>
          <Box sx={{ flexGrow: 1, minWidth: 0, maxWidth: '100%' }}>
            <Typography fontWeight={500} color="primary.main" noWrap title={org.name}>{org.name}</Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
              {[org.city, org.country].filter(Boolean).join(', ') || 'Location not set'}
            </Typography>
          </Box>
          {tags && <Stack direction="row" spacing={1}>{tags}</Stack>}
        </Stack>
        <ChevronRightIcon sx={{ color: BRAND.muted }} />
      </ButtonBase>
      {action && <Box sx={{ pr: 2, flexShrink: 0 }}>{action}</Box>}
    </Box>
  );
}

/** The pale heading over each part of a group's list. */
function ListHeading({ children }: { children: React.ReactNode }) {
  return (
    <Typography component="h2" sx={{ px: 2, py: 1, fontSize: 14, fontWeight: 500, bgcolor: BRAND.tableHead }}>{children}</Typography>
  );
}

function ModeOption({ icon, title, text, onClick }: { icon: React.ReactNode; title: string; text: string; onClick: () => void }) {
  return (
    <ButtonBase onClick={onClick} sx={{
      width: '100%', p: 2, borderRadius: 2, border: `1px solid ${BRAND.border}`, justifyContent: 'flex-start', textAlign: 'left', gap: 2,
      '&:hover': { borderColor: BRAND.primary, bgcolor: alpha(BRAND.primary, 0.04) },
    }}>
      <Box sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: alpha(BRAND.primary, 0.1), color: BRAND.primary, display: 'grid', placeItems: 'center' }}>
        {icon}
      </Box>
      <Box>
        <Typography fontWeight={700}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">{text}</Typography>
      </Box>
    </ButtonBase>
  );
}

/**
 * Pick an academy; a primary organization with affiliates opens its affiliate list. Only asked when there is something
 * to pick: someone with a single academy goes straight to it, and someone with a single group starts on its list.
 */
export function OrgSelectorPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { data, isLoading } = useOrganizations();
  const [selected, setSelected] = useState<AccessibleOrganization | null>(null);
  const [search, setSearch] = useState('');
  const [modeFor, setModeFor] = useState<AccessibleOrganization | null>(null);
  // A platform admin adds organizations and academies from here; `parent` null means a new primary organization.
  const [creating, setCreating] = useState<{ parent: AccessibleOrganization | null } | null>(null);
  const [created, setCreated] = useState<Organization | null>(null);
  const isAdmin = !!user?.platformAdmin;

  const only = data?.length === 1 ? data[0]! : null;
  // A platform admin always sees the list, because that is where organizations and academies are added.
  const skipTo = only && !isGroup(only) && !isAdmin ? only.id : null;
  // Re-read from the fetched list so a newly added academy shows up while its group is open.
  const group = (selected && data?.find((o) => o.id === selected.id)) || selected || (only && isGroup(only) ? only : null);
  const all = (group ? group.affiliates : data) ?? [];
  const q = search.trim().toLowerCase();
  const shown = all.filter((o) => !q || o.name.toLowerCase().includes(q) || !!o.city?.toLowerCase().includes(q));

  const open = (orgId: string, view: 'primary' | 'academy' = 'academy', replace = false) => {
    sessionStorage.setItem('athleet.view', view);
    navigate(`/org/${orgId}/dashboard`, { replace });
  };
  const show = (next: AccessibleOrganization | null) => { setSelected(next); setSearch(''); };

  useEffect(() => {
    if (skipTo) open(skipTo, 'academy', true);
  }, [skipTo]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading || skipTo) return <Loading />;

  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="static" elevation={0} color="inherit" sx={{ bgcolor: '#fff' }}>
        <Toolbar sx={{ minHeight: '72px !important', px: { xs: 2, md: 3 }, gap: 1.5 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexGrow: 1 }}>
            <Logo size={28} withWordmark={false} />
            <Typography aria-hidden sx={{ fontWeight: 800, letterSpacing: 1.5, color: BRAND.navy }}>ATHLEET</Typography>
          </Stack>
          <Avatar title={name} sx={{ width: 36, height: 36, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 15, fontWeight: 700 }}>
            {(user?.firstName?.[0] ?? '?').toUpperCase()}
          </Avatar>
          <Button startIcon={<LogoutIcon />} onClick={() => logout().then(() => navigate('/login'))} sx={{ color: BRAND.navy }}>
            Logout
          </Button>
        </Toolbar>
      </AppBar>
      <Container maxWidth="sm" sx={{ py: { xs: 3, md: 5 } }}>
        {selected && (
          <Button startIcon={<ArrowBackIcon />} onClick={() => show(null)} sx={{ mb: 2 }}>All academies</Button>
        )}
        <PageHeader title={group ? group.name : 'Select Academy'} subtitle={data?.length ? 'Choose the academy you want to manage' : undefined}
          actions={isAdmin && (
            <HeaderButton icon={<AddIcon />} onClick={() => setCreating({ parent: group })}>
              {group ? 'Add Academy' : 'Add Organization'}
            </HeaderButton>
          )} />
        {created && (
          <Alert severity="success" onClose={() => setCreated(null)} sx={{ mb: 2 }}>
            {created.name} was created. Open it and add its Owner under Staff.
          </Alert>
        )}
        <Panel>
          {!data?.length ? (
            <EmptyState text={isAdmin
              ? 'No organization exists yet. Use Add Organization to create the first one.'
              : 'You do not have access to any academy yet.'} />
          ) : (
            <>
              {group && (
                <>
                  <ListHeading>Primary organization</ListHeading>
                  <OrgRow org={group} onClick={() => setModeFor(group)} tags={<TypeChip small label="Primary" tone="blue" />} />
                  <ListHeading>Affiliated academies ({all.length})</ListHeading>
                </>
              )}
              {all.length >= SEARCH_FROM && (
                <Box sx={{ p: 2, display: 'flex', justifyContent: 'flex-end', borderBottom: `1px solid ${BRAND.border}` }}>
                  <SearchBox value={search} onChange={setSearch} />
                </Box>
              )}
              {!shown.length ? <EmptyState text="No academy matches your search." /> : shown.map((o) => (
                <OrgRow key={o.id} org={o}
                  onClick={() => (!group && isGroup(o) ? show(o) : open(o.id))}
                  action={isAdmin && !group && o.primary ? (
                    <Button size="small" startIcon={<AddIcon />} onClick={() => setCreating({ parent: o })}>Add academy</Button>
                  ) : undefined}
                  tags={!group && isGroup(o) ? (
                    <>
                      <TypeChip small label="Primary" tone="blue" />
                      <TypeChip small label={`${o.affiliates!.length} affiliate${o.affiliates!.length === 1 ? '' : 's'}`} tone="green" />
                    </>
                  ) : undefined} />
              ))}
            </>
          )}
        </Panel>
      </Container>

      <OrganizationDialog open={!!creating} parent={creating?.parent ?? null} onClose={() => setCreating(null)}
        onCreated={(org) => { setCreating(null); setCreated(org); }} />

      <Dialog open={!!modeFor} onClose={() => setModeFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{modeFor?.name}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            A primary organization can also run as a self-contained academy.
          </Typography>
          <Stack spacing={1.5}>
            <ModeOption icon={<ApartmentOutlinedIcon />} title="Primary Organization" text="See every affiliated academy together"
              onClick={() => modeFor && open(modeFor.id, 'primary')} />
            <ModeOption icon={<AdminPanelSettingsOutlinedIcon />} title="Academy Admin" text="Manage this academy on its own"
              onClick={() => modeFor && open(modeFor.id, 'academy')} />
          </Stack>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
