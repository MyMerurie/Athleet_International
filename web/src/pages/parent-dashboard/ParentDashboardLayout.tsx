import { useState, type ReactElement } from 'react';
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  ButtonBase,
  Drawer,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Snackbar,
  Stack,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import HomeIcon from '@mui/icons-material/Home';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import FindInPageOutlinedIcon from '@mui/icons-material/FindInPageOutlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import athleetLogo from './assets/athleet-logo.png';

const DRAWER_WIDTH = 216;
const TOPBAR_HEIGHT = 70;

const COLORS = {
  primary: '#2B6CB0',
  slate: '#64748B',
  text: '#1E293B',
  border: '#E6EBF2',
  sidebarBg: '#F4F7FB',
  mainBg: '#FFFFFF',
  activeBg: '#FFFFFF',
};

function FigmaLogoutIcon() {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      sx={{ width: 20, height: 20, flexShrink: 0 }}
    >
      <path
        d="M15.5 7.2A6.5 6.5 0 1 0 15.5 16.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M11 12H20M20 12L17 9M20 12L17 15"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Box>
  );
}

interface ParentNavItem {
  label: string;
  path: string;
  icon: ReactElement;
}

const PARENT_NAV_ITEMS: ParentNavItem[] = [
  { label: 'Home', path: 'home', icon: <HomeIcon /> },
  { label: 'Payment', path: 'payment', icon: <AccountBalanceWalletOutlinedIcon /> },
  { label: 'Attendance', path: 'attendance', icon: <EventAvailableOutlinedIcon /> },
  { label: 'Assessments', path: 'assessments', icon: <FindInPageOutlinedIcon /> },
  { label: 'Events', path: 'events', icon: <EventNoteOutlinedIcon /> },
  { label: 'Posts', path: 'posts', icon: <ChatBubbleOutlineIcon /> },
  { label: 'Staff Rating', path: 'staff-rating', icon: <StarOutlineIcon /> },
];

const MOBILE_BOTTOM_NAV_ITEMS: ParentNavItem[] = [
  { label: 'Home', path: 'home', icon: <HomeIcon /> },
  { label: 'Payment', path: 'payment', icon: <AccountBalanceWalletOutlinedIcon /> },
  { label: 'Attendance', path: 'attendance', icon: <EventAvailableOutlinedIcon /> },
  { label: 'Profile', path: 'profile', icon: <PersonOutlineIcon /> },
];

const MOBILE_DRAWER_ITEMS: ParentNavItem[] = [
  { label: 'Assessments', path: 'assessments', icon: <FindInPageOutlinedIcon /> },
  { label: 'Events', path: 'events', icon: <EventNoteOutlinedIcon /> },
  { label: 'Posts', path: 'posts', icon: <ChatBubbleOutlineIcon /> },
  { label: 'Staff Rating', path: 'staff-rating', icon: <StarOutlineIcon /> },
];

const navItemSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.75,
  width: '100%',
  justifyContent: 'flex-start',
  px: 3,
  py: 1.4,
  borderRadius: 0,
  color: '#334155',
  fontSize: 14,
  fontWeight: 500,
  textDecoration: 'none',
  transition: 'background-color 0.15s ease, color 0.15s ease',
  '& svg': { fontSize: 20, color: COLORS.slate },
  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.65)', color: COLORS.text },
  '&.active': {
    bgcolor: COLORS.activeBg,
    color: COLORS.primary,
    fontWeight: 600,
    '& svg': { color: COLORS.primary },
  },
} as const;

function Sidebar({
  onNavigate,
  onLogout,
}: {
  onNavigate: () => void;
  onLogout: () => void;
}) {
  return (
    <Box
      sx={{
        bgcolor: COLORS.sidebarBg,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        px: 0,
        borderRight: `1px solid ${COLORS.border}`,
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 2.5, pb: 3.5 }}>
        <Box
          component="img"
          src={athleetLogo}
          alt="Athleet Junior Sports"
          sx={{ width: 64, height: 'auto', objectFit: 'contain', mixBlendMode: 'multiply' }}
        />
      </Box>

      <Stack component="nav" aria-label="Parent dashboard navigation" spacing={1.5} sx={{ flexGrow: 1, overflowY: 'auto' }}>
        {PARENT_NAV_ITEMS.map((item) => (
          <ButtonBase
            key={item.path}
            component={NavLink}
            to={item.path}
            onClick={onNavigate}
            sx={navItemSx}
          >
            {item.icon}
            <span>{item.label}</span>
          </ButtonBase>
        ))}
      </Stack>

      <Box sx={{ py: 2.5 }}>
        <ButtonBase onClick={onLogout} sx={{ ...navItemSx, color: COLORS.text, '& svg': { color: COLORS.text } }}>
          <FigmaLogoutIcon />
          <span>Logout</span>
        </ButtonBase>
      </Box>
    </Box>
  );
}

function MobileDrawerContent({
  onNavigate,
  onLogout,
}: {
  onNavigate: () => void;
  onLogout: () => void;
}) {
  return (
    <Box sx={{ bgcolor: COLORS.mainBg, height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Soft Pink Profile Header */}
      <Box
        sx={{
          background: 'linear-gradient(135deg, #FCE4EC 0%, #FDE2EA 100%)',
          px: 3,
          pt: 5,
          pb: 3,
        }}
      >
        <Avatar
          alt="Trishita Das"
          sx={{
            width: 68,
            height: 68,
            bgcolor: '#1E293B',
            color: '#FFFFFF',
            fontSize: 22,
            fontWeight: 700,
            mb: 1.75,
            border: '2px solid #FFFFFF',
          }}
        >
          TD
        </Avatar>
        <Typography sx={{ fontSize: 16, fontWeight: 700, color: COLORS.text }}>
          Trishita Das
        </Typography>
        <Typography sx={{ fontSize: 13, color: COLORS.slate, mt: 0.25 }}>
          trish_16@gmail.com
        </Typography>
      </Box>

      {/* Drawer Links */}
      <Stack component="nav" aria-label="Mobile navigation" spacing={0.5} sx={{ flexGrow: 1, py: 2 }}>
        {MOBILE_DRAWER_ITEMS.map((item) => (
          <ButtonBase
            key={item.path}
            component={NavLink}
            to={item.path}
            onClick={onNavigate}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              width: '100%',
              justifyContent: 'flex-start',
              px: 3,
              py: 1.5,
              color: COLORS.text,
              fontSize: 14.5,
              fontWeight: 500,
              textDecoration: 'none',
              '& svg': { fontSize: 21, color: '#F57C00' },
              '&.active': { bgcolor: '#FFF7ED', fontWeight: 600 },
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </ButtonBase>
        ))}
      </Stack>

      <Box sx={{ py: 2.5, borderTop: `1px solid ${COLORS.border}` }}>
        <ButtonBase
          onClick={onLogout}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            width: '100%',
            justifyContent: 'flex-start',
            px: 3,
            py: 1.25,
            color: COLORS.text,
            fontSize: 14.5,
            fontWeight: 500,
            '& svg': { fontSize: 21, color: '#F57C00' },
          }}
        >
          <FigmaLogoutIcon />
          <span>Log Out</span>
        </ButtonBase>
      </Box>
    </Box>
  );
}

/**
 * Shell layout for the Parent's Dashboard (frontend-only until backend role-based access is wired).
 */
export function ParentDashboardLayout() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const handleDummyAction = (label: string) => {
    setToast(`${label} is a frontend placeholder (backend integration pending).`);
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: COLORS.mainBg }}>
      <Drawer
        variant={isDesktop ? 'permanent' : 'temporary'}
        open={isDesktop || mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{
          width: isDesktop ? DRAWER_WIDTH : 265,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: isDesktop ? DRAWER_WIDTH : 265,
            boxSizing: 'border-box',
            borderRight: 'none',
          },
        }}
      >
        {isDesktop ? (
          <Sidebar
            onNavigate={() => setMobileOpen(false)}
            onLogout={() => handleDummyAction('Logout')}
          />
        ) : (
          <MobileDrawerContent
            onNavigate={() => setMobileOpen(false)}
            onLogout={() => {
              setMobileOpen(false);
              handleDummyAction('Log Out');
            }}
          />
        )}
      </Drawer>

      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar
          position="sticky"
          elevation={0}
          sx={{
            bgcolor: { xs: '#FFFFFF', md: COLORS.sidebarBg },
            color: COLORS.text,
            height: { xs: 62, md: TOPBAR_HEIGHT },
            borderBottom: `1px solid ${COLORS.border}`,
            boxShadow: { xs: '0 1px 4px rgba(15, 23, 42, 0.05)', md: 'none' },
            justifyContent: 'center',
          }}
        >
          <Toolbar sx={{ px: { xs: 1.5, md: 3 }, justifyContent: 'space-between', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              {!isDesktop && (
                <IconButton
                  aria-label="Open navigation menu"
                  onClick={() => setMobileOpen(true)}
                  sx={{ color: COLORS.text }}
                >
                  <MenuIcon />
                </IconButton>
              )}
              <Typography
                variant="h6"
                noWrap
                sx={{ fontWeight: 700, fontSize: { xs: 15.5, sm: 18 }, color: COLORS.text }}
              >
                Athlete Junior Sports
              </Typography>
            </Box>

            <Stack direction="row" alignItems="center" spacing={{ xs: 0.5, md: 1 }}>
              {isDesktop && (
                <>
                  {searchOpen ? (
                    <TextField
                      size="small"
                      placeholder="Search..."
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && searchText.trim()) {
                          handleDummyAction(`Search "${searchText.trim()}"`);
                        }
                      }}
                      sx={{ width: 220 }}
                      slotProps={{
                        input: {
                          startAdornment: (
                            <InputAdornment position="start">
                              <SearchIcon fontSize="small" sx={{ color: COLORS.slate }} />
                            </InputAdornment>
                          ),
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                size="small"
                                aria-label="Close search"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchText('');
                                }}
                              >
                                <CloseIcon fontSize="small" />
                              </IconButton>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                  ) : (
                    <Tooltip title="Search">
                      <IconButton
                        aria-label="Search"
                        onClick={() => setSearchOpen(true)}
                        sx={{ color: COLORS.text }}
                      >
                        <SearchIcon />
                      </IconButton>
                    </Tooltip>
                  )}

                  <Tooltip title="Settings">
                    <IconButton
                      aria-label="Settings"
                      onClick={() => handleDummyAction('Settings')}
                      sx={{ color: COLORS.text }}
                    >
                      <SettingsOutlinedIcon />
                    </IconButton>
                  </Tooltip>
                </>
              )}

              <Tooltip title="Notifications">
                <IconButton
                  aria-label="Notifications"
                  onClick={() => handleDummyAction('Notifications')}
                  sx={{ color: COLORS.text }}
                >
                  <Badge variant="dot" color="error" invisible>
                    <NotificationsNoneOutlinedIcon />
                  </Badge>
                </IconButton>
              </Tooltip>

              <Tooltip title="Parent Profile">
                <IconButton
                  aria-label="Parent Profile"
                  onClick={(e) => setProfileAnchor(e.currentTarget)}
                  sx={{ p: 0.5 }}
                >
                  <Avatar
                    alt="Parent Avatar"
                    sx={{
                      width: 34,
                      height: 34,
                      bgcolor: '#1E293B',
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    TD
                  </Avatar>
                </IconButton>
              </Tooltip>
            </Stack>
          </Toolbar>
        </AppBar>

        <Menu
          anchorEl={profileAnchor}
          open={Boolean(profileAnchor)}
          onClose={() => setProfileAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
          <MenuItem disabled sx={{ opacity: '1 !important' }}>
            <Box>
              <Typography variant="body2" fontWeight={600}>
                Trishita Das (Parent)
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Athlete Junior Sports
              </Typography>
            </Box>
          </MenuItem>
          <MenuItem
            onClick={() => {
              setProfileAnchor(null);
              navigate('/parent-dashboard/profile');
            }}
          >
            View Profile
          </MenuItem>
          <MenuItem
            onClick={() => {
              setProfileAnchor(null);
              handleDummyAction('Logout');
            }}
          >
            Logout
          </MenuItem>
        </Menu>

        <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 3 }, pb: { xs: 10, md: 3 }, maxWidth: 1320, width: '100%', mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>

      {/* Mobile Bottom Navigation Bar */}
      {!isDesktop && (
        <Box
          component="nav"
          aria-label="Mobile bottom navigation"
          sx={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            height: 64,
            bgcolor: '#FFFFFF',
            borderTop: `1px solid ${COLORS.border}`,
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            zIndex: (t) => t.zIndex.appBar,
          }}
        >
          {MOBILE_BOTTOM_NAV_ITEMS.map((item) => (
            <ButtonBase
              key={item.path}
              component={NavLink}
              to={item.path}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.4,
                color: COLORS.slate,
                fontSize: 11.5,
                fontWeight: 500,
                textDecoration: 'none',
                '& svg': { fontSize: 22 },
                '&.active': {
                  color: COLORS.primary,
                  fontWeight: 600,
                },
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </ButtonBase>
          ))}
        </Box>
      )}

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  );
}
