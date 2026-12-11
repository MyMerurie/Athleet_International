import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactElement } from 'react';
import {
  Alert, AppBar, Avatar, Badge, Box, Button, ButtonBase, Chip, Divider, Drawer, IconButton, InputAdornment, ListItemIcon,
  GlobalStyles, Menu, MenuItem, Popover, Stack, SvgIcon, TextField, Toolbar, Tooltip, Typography, useMediaQuery, useTheme,
  type Theme,
} from '@mui/material';
import { alpha, ThemeProvider } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import SearchIcon from '@mui/icons-material/Search';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import HandshakeOutlinedIcon from '@mui/icons-material/HandshakeOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import CurrencyRupeeOutlinedIcon from '@mui/icons-material/CurrencyRupeeOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import AssignmentTurnedInOutlinedIcon from '@mui/icons-material/AssignmentTurnedInOutlined';
import SportsOutlinedIcon from '@mui/icons-material/SportsOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import LaptopOutlinedIcon from '@mui/icons-material/LaptopOutlined';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import { WhatsNewDialog } from './WhatsNewDialog';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { useQuery } from '@tanstack/react-query';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { hasChoice, OrgProvider, useMyAccess, useOrganizations, useOrgIdParam } from '../org/OrgContext';
import type { AppModule, MyAccess } from '../api/types';
import { BRAND, buildTheme } from '../theme';
import { Loading } from '../App';
import { MyAttendanceDialog } from './MyAttendanceDialog';
import { EmptyState, Underline } from './common';

const DRAWER = 210;
/** Width of the sidebar once collapsed to its icons. */
const RAIL = 72;
const TOPBAR = 72;
/** Remembers on this computer whether the sidebar was pinned open. */
const PINNED_KEY = 'athleet.sidebar.pinned';
/** Short pauses, so a pointer only passing by does not open the sidebar and a small slip does not close it. */
const OPEN_AFTER = 80;
const CLOSE_AFTER = 150;

interface NavItem {
  module: AppModule;
  label: string;
  path: string;
  icon: ReactElement;
  /** Built modules need the role's permission; not-built ones always show and open the Coming soon page. */
  built: boolean;
  /** Greyed in the phone menu: App.tsx wraps this route in LaptopOnly. */
  laptopOnly?: boolean;
}

/** Side navigation in the design's order (Attendance sits after Student). */
function navItems(centerLabel: string): NavItem[] {
  return [
    { module: 'DASHBOARD', label: 'Dashboard', path: 'dashboard', icon: <HomeOutlinedIcon />, built: true },
    { module: 'STUDENT', label: 'Student', path: 'students', icon: <PeopleAltOutlinedIcon />, built: true },
    { module: 'ATTENDANCE', label: 'Attendance', path: 'attendance', icon: <EventAvailableOutlinedIcon />, built: true },
    { module: 'CENTER', label: centerLabel, path: 'classes', icon: <SchoolOutlinedIcon />, built: true },
    { module: 'ROLE', label: 'Roles', path: 'roles', icon: <PersonOutlineIcon />, built: true, laptopOnly: true },
    { module: 'STAFF', label: 'Staff', path: 'staff', icon: <GroupsOutlinedIcon />, built: true, laptopOnly: true },
    { module: 'REPORTS', label: 'Reports', path: 'reports', icon: <DescriptionOutlinedIcon />, built: true },
    { module: 'REQUEST', label: 'Request', path: 'request', icon: <HandshakeOutlinedIcon />, built: true },
    { module: 'EXPENSE', label: 'Expense', path: 'expense', icon: <AccountBalanceWalletOutlinedIcon />, built: true, laptopOnly: true },
    { module: 'MESSAGING', label: 'Messaging', path: 'messaging', icon: <ChatBubbleOutlineIcon />, built: true, laptopOnly: true },
    { module: 'POSTS', label: 'Posts', path: 'posts', icon: <ArticleOutlinedIcon />, built: true, laptopOnly: true },
    { module: 'ASSESSMENT', label: 'Assessment', path: 'assessment', icon: <AssignmentTurnedInOutlinedIcon />, built: true },
    { module: 'COACHING_DRILLS', label: 'Coaching Drills', path: 'coaching-drills', icon: <SportsOutlinedIcon />, built: true },
    { module: 'FEES', label: 'Fees', path: 'fees', icon: <CurrencyRupeeOutlinedIcon />, built: true, laptopOnly: true },
  ];
}

export function isPrimaryView(access: MyAccess) {
  return !access.organization.parentId && sessionStorage.getItem('athleet.view') === 'primary';
}

const sideText = (t: Theme) => t.surfaces.sideText;

const navItemSx = {
  display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', justifyContent: 'flex-start',
  // The same height with and without the label, so an item stays under the pointer as the sidebar opens.
  px: 2, py: 1.1, minHeight: 39, borderRadius: '6px', color: sideText, fontSize: 14, textDecoration: 'none', whiteSpace: 'nowrap',
  '& svg': { fontSize: 20, color: sideText },
  '&:hover': { bgcolor: (t: Theme) => alpha(t.surfaces.sideText, 0.08) },
  '&.active': {
    bgcolor: 'primary.main', color: 'primary.contrastText',
    boxShadow: (t: Theme) => `0 4px 10px ${alpha(t.palette.primary.main, 0.3)}`,
    '& svg': { color: 'primary.contrastText' },
  },
};

const railItemSx = { ...navItemSx, justifyContent: 'center', px: 0 };

/** Still opens (to say why), but reads as unavailable. The open page keeps its highlight. */
const laptopOnlySx = {
  ...navItemSx,
  '&:not(.active), &:not(.active) svg': { color: BRAND.muted },
  '&:not(.active)': { opacity: 0.55 },
};

/** A panel with its side column: the usual symbol for opening and closing a sidebar. */
function SidebarIcon() {
  return (
    <SvgIcon>
      <rect x="3" y="4" width="18" height="16" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M9.5 4v16" stroke="currentColor" strokeWidth="1.7" />
    </SvgIcon>
  );
}

function Sidebar({ items, collapsed, pinned, phone, onToggle, onNavigate, onLogout }: {
  items: NavItem[]; collapsed: boolean; pinned: boolean; phone: boolean;
  /** Absent where the sidebar cannot be collapsed (phones). */ onToggle?: () => void;
  onNavigate: () => void; onLogout: () => void;
}) {
  const itemSx = collapsed ? railItemSx : navItemSx;
  const toggleLabel = pinned ? 'Close sidebar' : 'Keep sidebar open';
  return (
    <Box sx={{ bgcolor: (t) => t.surfaces.sideBg, height: '100%', display: 'flex', flexDirection: 'column', px: 1.5 }}>
      {/* The name and the sidebar button share one line, level with the top bar; the rail keeps only the button. */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', height: TOPBAR, flexShrink: 0 }}>
        {!collapsed && (
          <Typography component="span" sx={{ pl: 2, fontSize: 18, fontWeight: 800, letterSpacing: 2, color: sideText }}>ATHLEET</Typography>
        )}
        {onToggle && (
          // One button for both states, so keyboard focus stays on it after toggling.
          <Tooltip title={collapsed ? '' : toggleLabel} placement="right">
            <IconButton onClick={onToggle} aria-label={toggleLabel} aria-pressed={pinned} sx={{ borderRadius: '8px', color: sideText }}>
              <SidebarIcon />
            </IconButton>
          </Tooltip>
        )}
      </Box>
      <Stack component="nav" aria-label="Main" spacing={0.75}
        sx={{ flexGrow: 1, overflowY: 'auto', overflowX: 'hidden', pt: 1, pb: 2, ...(collapsed && { scrollbarWidth: 'none' }) }}>
        {/* A pointer expands the sidebar, so the rail's tooltips are only for the keyboard. */}
        {items.map((i) => (
          <Tooltip key={i.path} title={collapsed ? i.label : ''} placement="right" disableHoverListener>
            <ButtonBase component={NavLink} to={i.path} onClick={onNavigate}
              sx={{ ...(phone && i.laptopOnly ? laptopOnlySx : itemSx), flexShrink: 0 }}>
              {i.icon}
              {!collapsed && <span>{i.label}</span>}
              {phone && i.laptopOnly && <LaptopOutlinedIcon titleAccess="Laptop only" sx={{ ml: 'auto' }} />}
            </ButtonBase>
          </Tooltip>
        ))}
      </Stack>
      <Box sx={{ py: 2.5 }}>
        <Tooltip title={collapsed ? 'Logout' : ''} placement="right" disableHoverListener>
          <ButtonBase onClick={onLogout} sx={{ ...itemSx, '&.active': undefined }}>
            <LogoutIcon />
            {!collapsed && <span>Logout</span>}
          </ButtonBase>
        </Tooltip>
      </Box>
    </Box>
  );
}

function TopIcon({ title, onClick, children, badge }: { title: string; onClick: (e: MouseEvent<HTMLElement>) => void; children: ReactElement; badge?: number }) {
  return (
    <Tooltip title={title}>
      <IconButton aria-label={title} onClick={onClick} sx={{ color: (t) => t.surfaces.topBarIcon, '& svg': { fontSize: 26 } }}>
        <Badge badgeContent={badge || null} color="error">{children}</Badge>
      </IconButton>
    </Tooltip>
  );
}

/** The app's own chrome is left off printed pages. */
const NOT_PRINTED = { '@media print': { display: 'none' } } as const;

function Layout({ access }: { access: MyAccess }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true });
  const [mobileOpen, setMobileOpen] = useState(false);
  // On a computer the sidebar rests as a rail of icons and opens over the page while the pointer is on it, unless
  // pinned open. Phones keep the full menu behind the menu button.
  const [pinned, setPinned] = useState(() => localStorage.getItem(PINNED_KEY) === 'true');
  const [hovered, setHovered] = useState(false);
  const hoverTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);
  const hover = (over: boolean) => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setHovered(over), over ? OPEN_AFTER : CLOSE_AFTER);
  };
  const peek = desktop && !pinned && hovered;
  const rail = desktop && !pinned && !hovered;
  /** Room the page leaves for the sidebar: it does not change while the sidebar only opens over the page. */
  const pageOffset = desktop && !pinned ? RAIL : DRAWER;
  const paperWidth = rail ? RAIL : DRAWER;
  const slide = theme.transitions.create(['width', 'margin', 'box-shadow'], { duration: theme.transitions.duration.shorter });
  const toggleSidebar = () => {
    // Closing takes effect at once, although the pointer is still on the button.
    if (pinned) {
      window.clearTimeout(hoverTimer.current);
      setHovered(false);
    }
    localStorage.setItem(PINNED_KEY, String(!pinned));
    setPinned(!pinned);
  };
  const [menuEl, setMenuEl] = useState<HTMLElement | null>(null);
  const [searchEl, setSearchEl] = useState<HTMLElement | null>(null);
  const [bellEl, setBellEl] = useState<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [myAttendance, setMyAttendance] = useState(false);
  const [releaseNotes, setReleaseNotes] = useState(false);
  const org = access.organization;
  const primary = isPrimaryView(access);
  const rank = { NONE: 0, VIEW: 1, MANAGE: 2 } as const;
  const allowed = (m: AppModule) => rank[access.permissions[m] ?? 'NONE'] >= 1;
  const permitted = navItems(org.centerLabel || 'Center').filter((i) => !i.built || allowed(i.module));
  // A phone lists what it can open first and the greyed sections after them, each group in its usual order.
  const items = desktop ? permitted : [...permitted].sort((a, b) => Number(!!a.laptopOnly) - Number(!!b.laptopOnly));
  const doLogout = () => logout().then(() => navigate('/login'));
  const academies = useOrganizations().data;
  const unreadQuery = useQuery({
    queryKey: ['messaging-unread', org.id],
    queryFn: () => api.get<{ unreadCount: number }>(`/orgs/${org.id}/messaging/unread-count`),
    enabled: allowed('MESSAGING'),
  });

  // The only global search the backend offers is the student list search.
  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    setSearchEl(null);
    navigate(q ? `students?search=${encodeURIComponent(q)}` : 'students');
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="fixed" elevation={0} color="inherit"
        sx={{ bgcolor: theme.surfaces.topBarBg, width: { md: `calc(100% - ${pageOffset}px)` }, ml: { md: `${pageOffset}px` }, transition: slide, ...NOT_PRINTED }}>
        <Toolbar sx={{ minHeight: `${TOPBAR}px !important`, px: { xs: 2, md: 3 } }}>
          {!desktop && (
            <IconButton edge="start" onClick={() => setMobileOpen(true)} aria-label="Open menu" sx={{ mr: 1, color: theme.surfaces.topBarIcon }}>
              <MenuIcon />
            </IconButton>
          )}
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography noWrap title={org.name} sx={{ fontSize: 20, fontWeight: 700, color: theme.surfaces.topBarText }}>{org.name}</Typography>
            {primary && <Chip size="small" label="Primary view" variant="outlined" sx={{ color: theme.surfaces.topBarText, borderColor: theme.surfaces.topBarText }} />}
          </Stack>
          <Stack direction="row" spacing={{ xs: 0, sm: 1.5 }} alignItems="center">
            {allowed('STUDENT') && <TopIcon title="Search students" onClick={(e) => setSearchEl(e.currentTarget)}><SearchIcon /></TopIcon>}
            {desktop && allowed('SETTINGS') && <TopIcon title="Settings" onClick={() => navigate('settings')}><SettingsOutlinedIcon /></TopIcon>}
            <TopIcon title="Notifications" badge={unreadQuery.data?.unreadCount} onClick={(e) => setBellEl(e.currentTarget)}>
              <NotificationsNoneOutlinedIcon />
            </TopIcon>
            <IconButton onClick={(e) => setMenuEl(e.currentTarget)} aria-label="Account menu" sx={{ p: 0.5 }}>
              <Avatar sx={{ width: 40, height: 40, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 16, fontWeight: 700 }}>
                {(user?.firstName?.[0] ?? '?').toUpperCase()}
              </Avatar>
            </IconButton>
          </Stack>
        </Toolbar>
      </AppBar>

      <Popover open={!!searchEl} anchorEl={searchEl} onClose={() => setSearchEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 1, p: 2, width: 340, borderRadius: 2 } } }}>
        <form onSubmit={submitSearch}>
          <TextField autoFocus placeholder="Search students by name or ID" value={query} onChange={(e) => setQuery(e.target.value)}
            inputProps={{ maxLength: 100, 'aria-label': 'Search students' }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
        </form>
      </Popover>

      <Popover open={!!bellEl} anchorEl={bellEl} onClose={() => setBellEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 1, width: 320, borderRadius: 2 } } }}>
        <Box sx={{ px: 2.5, pt: 2 }}>
          <Typography fontWeight={700}>Notifications</Typography>
          <Underline width={28} sx={{ mt: 0.5 }} />
        </Box>
        {allowed('MESSAGING') ? (
          <Box sx={{ p: 2.5 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              {unreadQuery.data?.unreadCount
                ? `You have ${unreadQuery.data.unreadCount} unread message(s).`
                : 'No unread notifications.'}
            </Typography>
            <Button variant="contained" size="small" fullWidth onClick={() => { setBellEl(null); navigate('messaging'); }}>
              Open Messaging Inbox
            </Button>
          </Box>
        ) : (
          <EmptyState text="No notifications available." icon={<NotificationsNoneOutlinedIcon />} />
        )}
      </Popover>

      <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 1, minWidth: 240 } } }}>
        <Box sx={{ px: 2, py: 1.5 }}>
          <Typography fontWeight={700} noWrap>{user?.firstName} {user?.lastName ?? ''}</Typography>
          {user?.email && <Typography variant="body2" color="text.secondary" noWrap>{user.email}</Typography>}
        </Box>
        <Divider />
        <MenuItem onClick={() => { setMenuEl(null); navigate('profile'); }}>
          <ListItemIcon><StorefrontOutlinedIcon fontSize="small" /></ListItemIcon>Academy Profile
        </MenuItem>
        <MenuItem onClick={() => { setMenuEl(null); setMyAttendance(true); }}>
          <ListItemIcon><AccessTimeIcon fontSize="small" /></ListItemIcon>My attendance
        </MenuItem>
        <MenuItem onClick={() => { setMenuEl(null); setReleaseNotes(true); }}>
          <ListItemIcon><CampaignOutlinedIcon fontSize="small" /></ListItemIcon>What's new
        </MenuItem>
        {/* A platform admin always gets the list: it is where organizations and academies are added. */}
        {academies && (hasChoice(academies) || user?.platformAdmin) && (
          <MenuItem onClick={() => { setMenuEl(null); navigate('/organizations'); }}>
            <ListItemIcon><SwapHorizIcon fontSize="small" /></ListItemIcon>
            Switch academy
            {access.affiliateCount > 0 && <Chip size="small" label={access.affiliateCount} sx={{ ml: 'auto', height: 20 }} />}
          </MenuItem>
        )}
        <Divider />
        <MenuItem onClick={() => { setMenuEl(null); doLogout(); }} sx={{ color: 'error.main' }}>
          <ListItemIcon><LogoutIcon fontSize="small" color="error" /></ListItemIcon>Logout
        </MenuItem>
      </Menu>

      <MyAttendanceDialog open={myAttendance} onClose={() => setMyAttendance(false)} />
      <WhatsNewDialog showAll={releaseNotes} onCloseAll={() => setReleaseNotes(false)} />

      {/* Blurs the page behind the sidebar while it is open over it. */}
      <Box aria-hidden data-testid="sidebar-backdrop" sx={{
        position: 'fixed', inset: 0, zIndex: theme.zIndex.drawer - 1, pointerEvents: 'none',
        bgcolor: alpha(BRAND.navy, 0.18), backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        opacity: peek ? 1 : 0, visibility: peek ? 'visible' : 'hidden',
        transition: theme.transitions.create(['opacity', 'visibility'], { duration: theme.transitions.duration.shorter }),
        ...NOT_PRINTED,
      }} />

      <Box component="aside" sx={{ width: { md: pageOffset }, flexShrink: { md: 0 }, transition: slide, ...NOT_PRINTED }}>
        <Drawer
          variant={desktop ? 'permanent' : 'temporary'}
          open={desktop || mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            '& .MuiDrawer-paper': {
              width: paperWidth, border: 0, overflowX: 'hidden',
              ...(desktop && { transition: slide, boxShadow: peek ? '8px 0 28px rgba(15,23,42,0.18)' : 'none' }),
            },
          }}
        >
          <Box sx={{ height: '100%' }}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') hover(true); }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') hover(false); }}>
            <Sidebar items={items} collapsed={rail} pinned={pinned} phone={!desktop} onToggle={desktop ? toggleSidebar : undefined}
              onNavigate={() => setMobileOpen(false)} onLogout={doLogout} />
          </Box>
        </Drawer>
      </Box>
      <Box component="main" sx={{
        flexGrow: 1, minWidth: 0, px: { xs: 2, md: 3, lg: 4 }, pb: 4, pt: { xs: 3, md: 4 }, mt: `${TOPBAR}px`,
        color: theme.surfaces.pageText,
        '@media print': { p: 0, mt: 0 },
      }}>
        <Outlet />
      </Box>
    </Box>
  );
}

/** Everything inside an academy wears its branding colours and font. */
function AcademyLook({ access, children }: { access: MyAccess; children: ReactElement }) {
  const chosen = access.settings.theme;
  const look = useMemo(() => buildTheme(chosen), [chosen]);
  return (
    <ThemeProvider theme={look}>
      <GlobalStyles styles={{ body: { backgroundColor: look.palette.background.default, fontFamily: look.typography.fontFamily } }} />
      {children}
    </ThemeProvider>
  );
}

export function Shell() {
  const orgId = useOrgIdParam();
  const { data, isLoading, isError } = useMyAccess(orgId);
  const { logout } = useAuth();
  const navigate = useNavigate();
  if (isLoading) return <Loading />;
  if (isError || !data) {
    return (
      <Box sx={{ p: 4 }}>
        <Alert severity="error" action={<Button href="/organizations">Choose academy</Button>}>
          This academy was not found or you do not have access to it.
        </Alert>
        {/* Someone with one academy is sent straight back to it, so signing out has to be possible from here. */}
        <Button sx={{ mt: 2 }} startIcon={<LogoutIcon />} onClick={() => logout().then(() => navigate('/login'))}>Logout</Button>
      </Box>
    );
  }
  return (
    <OrgProvider access={data}>
      <AcademyLook access={data}>
        <Layout access={data} />
      </AcademyLook>
    </OrgProvider>
  );
}
