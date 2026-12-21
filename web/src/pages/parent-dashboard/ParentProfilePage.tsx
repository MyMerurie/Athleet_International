import { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  ButtonBase,
  Card,
  Chip,
  Divider,
  Grid2 as Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import FemaleIcon from '@mui/icons-material/Female';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import PanToolOutlinedIcon from '@mui/icons-material/PanToolOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import { useNavigate } from 'react-router-dom';

const PALETTE = {
  primaryBlue: '#2A6CB3',
  primaryHover: '#235996',
  orange: '#F57C00',
  orangeHover: '#E06E00',
  pinkBorder: '#F48FB1',
  pinkPillBg: '#FCE4EC',
  pinkText: '#EC407A',
  orangeIcon: '#F59E0B',
  slate: '#64748B',
  text: '#0F172A',
  border: '#E2E8F0',
  surface: '#F8FAFC',
  white: '#FFFFFF',
  greenText: '#16A34A',
  greenBg: '#DCFCE7',
  redText: '#DC2626',
  redBg: '#FEE2E2',
  amberText: '#D97706',
  amberBg: '#FEF3C7',
} as const;

type ProfileTabId = 'dues' | 'transactions-1' | 'transactions-2' | 'attendance';

interface ProfileTabDef {
  id: ProfileTabId;
  label: string;
}

const PROFILE_TABS: ProfileTabDef[] = [
  { id: 'dues', label: 'Payment Dues' },
  { id: 'transactions-1', label: 'Transaction History' },
  { id: 'transactions-2', label: 'Transaction History' },
  { id: 'attendance', label: 'Attendance' },
];

interface AttendanceEntry {
  id: string;
  date: string;
  day: string;
  session: string;
  batch: string;
  checkIn: string;
  coach: string;
  status: 'Present' | 'Absent' | 'Excused';
  note: string;
}

const DUMMY_ATTENDANCE_LOG: AttendanceEntry[] = [
  {
    id: 'att-1',
    date: '19 Dec 2026',
    day: 'Sat',
    session: 'Weekend Match Practice',
    batch: 'AJSDP – U17 Conditioning',
    checkIn: '07:05 AM',
    coach: 'Coach Arjun Nair',
    status: 'Present',
    note: 'Full session completed',
  },
  {
    id: 'att-2',
    date: '17 Dec 2026',
    day: 'Thu',
    session: 'Speed & Agility Drill',
    batch: 'AJSDP – U17 Conditioning',
    checkIn: '04:58 PM',
    coach: 'Coach Arjun Nair',
    status: 'Present',
    note: 'On time',
  },
  {
    id: 'att-3',
    date: '15 Dec 2026',
    day: 'Tue',
    session: 'Evening Conditioning',
    batch: 'AJSDP – U17 Conditioning',
    checkIn: '05:12 PM',
    coach: 'Coach Meera Rao',
    status: 'Present',
    note: 'Warm-up + sprint drills',
  },
  {
    id: 'att-4',
    date: '12 Dec 2026',
    day: 'Sat',
    session: 'Weekend Match Practice',
    batch: 'AJSDP – U17 Conditioning',
    checkIn: '—',
    coach: 'Coach Arjun Nair',
    status: 'Excused',
    note: 'School examination',
  },
  {
    id: 'att-5',
    date: '10 Dec 2026',
    day: 'Thu',
    session: 'Speed & Agility Drill',
    batch: 'AJSDP – U17 Conditioning',
    checkIn: '—',
    coach: 'Coach Arjun Nair',
    status: 'Absent',
    note: 'Planned family leave',
  },
  {
    id: 'att-6',
    date: '08 Dec 2026',
    day: 'Tue',
    session: 'Evening Conditioning',
    batch: 'AJSDP – U17 Conditioning',
    checkIn: '—',
    coach: 'Coach Meera Rao',
    status: 'Absent',
    note: 'Planned family leave',
  },
  {
    id: 'att-7',
    date: '05 Dec 2026',
    day: 'Sat',
    session: 'Weekend Match Practice',
    batch: 'AJSDP – U17 Conditioning',
    checkIn: '07:00 AM',
    coach: 'Coach Arjun Nair',
    status: 'Present',
    note: 'On time',
  },
  {
    id: 'att-8',
    date: '03 Dec 2026',
    day: 'Thu',
    session: 'Speed & Agility Drill',
    batch: 'AJSDP – U17 Conditioning',
    checkIn: '05:02 PM',
    coach: 'Coach Arjun Nair',
    status: 'Present',
    note: 'On time',
  },
];

const DUMMY_TRANSACTIONS = [
  { id: 'TXN-2026-1104', date: '05 Dec 2026', item: 'Monthly Academy Fee (Dec)', amount: '₹3,500', mode: 'UPI', status: 'Paid' },
  { id: 'TXN-2026-0982', date: '04 Nov 2026', item: 'Monthly Academy Fee (Nov)', amount: '₹3,500', mode: 'Card', status: 'Paid' },
  { id: 'TXN-2026-0811', date: '18 Oct 2026', item: 'Training Kit & Jersey', amount: '₹1,800', mode: 'UPI', status: 'Paid' },
];

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function InfoRow({ icon, label, value }: InfoRowProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '24px 110px 1fr', sm: '28px 130px 1fr' },
        alignItems: 'center',
        py: 1.35,
        gap: 1,
      }}
    >
      <Box sx={{ color: PALETTE.orangeIcon, display: 'flex', alignItems: 'center' }}>{icon}</Box>
      <Typography sx={{ fontSize: 13.5, color: PALETTE.slate, fontWeight: 500 }}>{label}</Typography>
      <Typography sx={{ fontSize: 13.5, color: PALETTE.text, fontWeight: 600, wordBreak: 'break-word' }}>{value}</Typography>
    </Box>
  );
}

function StatusChip({ status }: { status: AttendanceEntry['status'] }) {
  const styles =
    status === 'Present'
      ? { bgcolor: PALETTE.greenBg, color: PALETTE.greenText }
      : status === 'Absent'
        ? { bgcolor: PALETTE.redBg, color: PALETTE.redText }
        : { bgcolor: PALETTE.amberBg, color: PALETTE.amberText };

  return (
    <Chip
      label={status}
      size="small"
      sx={{
        ...styles,
        fontWeight: 600,
        fontSize: 12,
        borderRadius: '6px',
        height: 24,
      }}
    />
  );
}

/**
 * Parent Dashboard Profile page with 4 tabs including the Attendance tab (dummy data).
 */
export function ParentProfilePage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ProfileTabId>('attendance');

  const presentCount = DUMMY_ATTENDANCE_LOG.filter((r) => r.status === 'Present').length;
  const absentCount = DUMMY_ATTENDANCE_LOG.filter((r) => r.status === 'Absent').length;
  const excusedCount = DUMMY_ATTENDANCE_LOG.filter((r) => r.status === 'Excused').length;
  const attendancePct = Math.round((presentCount / DUMMY_ATTENDANCE_LOG.length) * 100);

  return (
    <Stack spacing={2.5}>
      {/* Athlete Profile Banner */}
      <Card
        elevation={0}
        sx={{
          border: { xs: `1px solid ${PALETTE.border}`, sm: `1px solid ${PALETTE.pinkBorder}` },
          borderRadius: '14px',
          bgcolor: PALETTE.white,
          px: { xs: 2, sm: 3.5 },
          py: { xs: 2, sm: 3 },
          boxShadow: { xs: '0 2px 12px rgba(15, 23, 42, 0.06)', sm: 'none' },
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Subtle decorative pink waves on the right */}
        <Box
          aria-hidden="true"
          sx={{
            position: 'absolute',
            right: -60,
            top: -20,
            width: 380,
            height: 220,
            borderRadius: '50%',
            bgcolor: 'rgba(252, 228, 236, 0.45)',
            pointerEvents: 'none',
          }}
        />
        <Box
          aria-hidden="true"
          sx={{
            position: 'absolute',
            right: 80,
            bottom: -90,
            width: 320,
            height: 200,
            borderRadius: '50%',
            bgcolor: 'rgba(252, 228, 236, 0.35)',
            pointerEvents: 'none',
          }}
        />

        <Stack
          direction="row"
          alignItems="center"
          spacing={{ xs: 2, sm: 3 }}
          sx={{ position: 'relative', zIndex: 1 }}
        >
          <Avatar
            alt="Trishita Das"
            sx={{
              width: { xs: 72, sm: 96 },
              height: { xs: 72, sm: 96 },
              bgcolor: '#1E293B',
              color: PALETTE.white,
              fontSize: { xs: 22, sm: 30 },
              fontWeight: 700,
              border: '3px solid #FCE4EC',
              boxShadow: '0 4px 14px rgba(15, 23, 42, 0.12)',
              flexShrink: 0,
            }}
          >
            TD
          </Avatar>

          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: { xs: 19, sm: 25 }, fontWeight: 700, color: PALETTE.text }}>
              Trishita Das
            </Typography>
            <Stack direction="row" alignItems="center" spacing={{ xs: 1, sm: 1.75 }} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
              <Chip
                icon={<FemaleIcon sx={{ fontSize: 15, color: `${PALETTE.pinkText} !important` }} />}
                label="Female"
                size="small"
                sx={{
                  bgcolor: PALETTE.pinkPillBg,
                  color: PALETTE.pinkText,
                  fontWeight: 600,
                  fontSize: 12,
                  borderRadius: '999px',
                  px: 0.5,
                  height: 28,
                }}
              />
              <Divider orientation="vertical" flexItem sx={{ height: 16, alignSelf: 'center' }} />
              <Typography sx={{ fontSize: { xs: 12.5, sm: 13.5 }, fontWeight: 600, color: PALETTE.text }}>
                16 Years 6 Months
              </Typography>
            </Stack>
          </Box>
        </Stack>
      </Card>

      {/* Mobile Pill Tabs (xs) */}
      <Box
        role="tablist"
        aria-label="Parent profile mobile tabs"
        sx={{
          display: { xs: 'flex', sm: 'none' },
          gap: 1.25,
          overflowX: 'auto',
          pb: 0.5,
          '&::-webkit-scrollbar': { display: 'none' },
          scrollbarWidth: 'none',
        }}
      >
        {PROFILE_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <ButtonBase
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              sx={{
                px: 2.25,
                py: 0.9,
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                flexShrink: 0,
                bgcolor: isActive ? PALETTE.orange : PALETTE.white,
                color: isActive ? PALETTE.white : PALETTE.text,
                border: `1px solid ${isActive ? PALETTE.orange : PALETTE.border}`,
                transition: 'background-color 0.15s ease, color 0.15s ease',
              }}
            >
              {tab.label}
            </ButtonBase>
          );
        })}
      </Box>

      {/* Desktop 4-Tab Segmented Bar (sm+) */}
      <Box sx={{ display: { xs: 'none', sm: 'block' }, overflowX: 'auto' }}>
        <Box
          role="tablist"
          aria-label="Parent profile tabs"
          sx={{
            display: 'inline-flex',
            border: `1px solid ${PALETTE.border}`,
            borderRadius: '10px',
            overflow: 'hidden',
            bgcolor: PALETTE.white,
          }}
        >
          {PROFILE_TABS.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            return (
              <ButtonBase
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                sx={{
                  px: 3.5,
                  py: 1.35,
                  minWidth: 165,
                  fontSize: 13.5,
                  fontWeight: isActive ? 600 : 500,
                  bgcolor: isActive ? PALETTE.primaryBlue : PALETTE.white,
                  color: isActive ? PALETTE.white : '#475569',
                  borderLeft: idx > 0 ? `1px solid ${PALETTE.border}` : 'none',
                  transition: 'background-color 0.15s ease, color 0.15s ease',
                  whiteSpace: 'nowrap',
                  '&:hover': {
                    bgcolor: isActive ? PALETTE.primaryHover : PALETTE.surface,
                  },
                }}
              >
                {tab.label}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>

      {/* Tab 1: Payment Dues / Student Profile Info */}
      {activeTab === 'dues' && (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${PALETTE.border}`,
                borderRadius: '12px',
                px: 2.5,
                py: 1.25,
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
              }}
            >
              <InfoRow icon={<MailOutlineIcon fontSize="small" />} label="Email" value="trish_16@gmail.com" />
              <Divider />
              <InfoRow icon={<PhoneOutlinedIcon fontSize="small" />} label="Phone" value="+91 911234569" />
              <Divider />
              <InfoRow icon={<LocationOnOutlinedIcon fontSize="small" />} label="Address" value="Bengaluru, Karnataka" />
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${PALETTE.border}`,
                borderRadius: '12px',
                px: 2.5,
                py: 1.25,
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
              }}
            >
              <InfoRow icon={<SchoolOutlinedIcon fontSize="small" />} label="School" value="TIGPS" />
              <Divider />
              <InfoRow icon={<PanToolOutlinedIcon fontSize="small" />} label="Dominant Side" value="Right" />
              <Divider />
              <InfoRow icon={<BadgeOutlinedIcon fontSize="small" />} label="UIN" value="NA" />
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              elevation={0}
              sx={{
                border: `1px solid ${PALETTE.border}`,
                borderRadius: '12px',
                px: 2.5,
                py: 1.25,
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
              }}
            >
              <InfoRow icon={<WaterDropOutlinedIcon fontSize="small" />} label="Blood Group" value="AB+" />
              <Divider />
              <InfoRow icon={<MedicalServicesOutlinedIcon fontSize="small" />} label="Medical Condition" value="Fit" />
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Tab 2 & 3: Transaction History (Dummy Data) */}
      {(activeTab === 'transactions-1' || activeTab === 'transactions-2') && (
        <Card
          elevation={0}
          sx={{
            border: `1px solid ${PALETTE.border}`,
            borderRadius: '12px',
            overflow: 'hidden',
          }}
        >
          <Box sx={{ px: 2.5, py: 2, borderBottom: `1px solid ${PALETTE.border}` }}>
            <Typography sx={{ fontSize: 15, fontWeight: 700, color: PALETTE.text }}>
              Transaction History
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: PALETTE.slate }}>
              Recent fee payments and receipts for Trishita Das (dummy data)
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: PALETTE.surface }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Transaction ID</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Date</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Description</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Mode</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Amount</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {DUMMY_TRANSACTIONS.map((txn) => (
                  <TableRow key={txn.id} hover>
                    <TableCell sx={{ fontWeight: 600, color: PALETTE.text }}>{txn.id}</TableCell>
                    <TableCell>{txn.date}</TableCell>
                    <TableCell>{txn.item}</TableCell>
                    <TableCell>{txn.mode}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{txn.amount}</TableCell>
                    <TableCell>
                      <Chip
                        label={txn.status}
                        size="small"
                        sx={{ bgcolor: PALETTE.greenBg, color: PALETTE.greenText, fontWeight: 600, height: 22 }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* Tab 4: Attendance Tab (Dummy Data) */}
      {activeTab === 'attendance' && (
        <Stack spacing={2.5}>
          {/* Summary KPI Strip */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 6, sm: 3 }}>
              <Card
                elevation={0}
                sx={{
                  border: `1px solid ${PALETTE.border}`,
                  borderRadius: '12px',
                  p: 2,
                  bgcolor: PALETTE.white,
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Typography sx={{ fontSize: 12.5, color: PALETTE.slate, fontWeight: 500 }}>
                    Attendance Rate
                  </Typography>
                  <EventAvailableOutlinedIcon sx={{ fontSize: 18, color: PALETTE.primaryBlue }} />
                </Stack>
                <Typography sx={{ fontSize: 24, fontWeight: 700, color: PALETTE.primaryBlue, mt: 0.75 }}>
                  {attendancePct}%
                </Typography>
                <Typography sx={{ fontSize: 11.5, color: PALETTE.slate }}>December 2026</Typography>
              </Card>
            </Grid>

            <Grid size={{ xs: 6, sm: 3 }}>
              <Card
                elevation={0}
                sx={{
                  border: `1px solid ${PALETTE.border}`,
                  borderRadius: '12px',
                  p: 2,
                  bgcolor: PALETTE.white,
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Typography sx={{ fontSize: 12.5, color: PALETTE.slate, fontWeight: 500 }}>
                    Present
                  </Typography>
                  <CheckCircleOutlineIcon sx={{ fontSize: 18, color: PALETTE.greenText }} />
                </Stack>
                <Typography sx={{ fontSize: 24, fontWeight: 700, color: PALETTE.greenText, mt: 0.75 }}>
                  {presentCount}
                </Typography>
                <Typography sx={{ fontSize: 11.5, color: PALETTE.slate }}>Sessions attended</Typography>
              </Card>
            </Grid>

            <Grid size={{ xs: 6, sm: 3 }}>
              <Card
                elevation={0}
                sx={{
                  border: `1px solid ${PALETTE.border}`,
                  borderRadius: '12px',
                  p: 2,
                  bgcolor: PALETTE.white,
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Typography sx={{ fontSize: 12.5, color: PALETTE.slate, fontWeight: 500 }}>
                    Absent
                  </Typography>
                  <CancelOutlinedIcon sx={{ fontSize: 18, color: PALETTE.redText }} />
                </Stack>
                <Typography sx={{ fontSize: 24, fontWeight: 700, color: PALETTE.redText, mt: 0.75 }}>
                  {absentCount}
                </Typography>
                <Typography sx={{ fontSize: 11.5, color: PALETTE.slate }}>Missed sessions</Typography>
              </Card>
            </Grid>

            <Grid size={{ xs: 6, sm: 3 }}>
              <Card
                elevation={0}
                sx={{
                  border: `1px solid ${PALETTE.border}`,
                  borderRadius: '12px',
                  p: 2,
                  bgcolor: PALETTE.white,
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Typography sx={{ fontSize: 12.5, color: PALETTE.slate, fontWeight: 500 }}>
                    Excused
                  </Typography>
                  <AccessTimeIcon sx={{ fontSize: 18, color: PALETTE.amberText }} />
                </Stack>
                <Typography sx={{ fontSize: 24, fontWeight: 700, color: PALETTE.amberText, mt: 0.75 }}>
                  {excusedCount}
                </Typography>
                <Typography sx={{ fontSize: 11.5, color: PALETTE.slate }}>Approved leave</Typography>
              </Card>
            </Grid>
          </Grid>

          {/* Session Attendance Log */}
          <Card
            elevation={0}
            sx={{
              border: `1px solid ${PALETTE.border}`,
              borderRadius: '12px',
              overflow: 'hidden',
              bgcolor: PALETTE.white,
            }}
          >
            <Box
              sx={{
                px: 2.5,
                py: 2,
                borderBottom: `1px solid ${PALETTE.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1.5,
              }}
            >
              <Box>
                <Typography sx={{ fontSize: 15.5, fontWeight: 700, color: PALETTE.text }}>
                  Session Attendance History
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: PALETTE.slate }}>
                  Batch: AJSDP – U17 Conditioning · December 2026
                </Typography>
              </Box>

              <Button
                variant="outlined"
                size="small"
                startIcon={<CalendarMonthOutlinedIcon />}
                onClick={() => navigate('/parent-dashboard/attendance')}
                sx={{
                  borderColor: PALETTE.primaryBlue,
                  color: PALETTE.primaryBlue,
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  '&:hover': { bgcolor: '#EFF6FF', borderColor: PALETTE.primaryHover },
                }}
              >
                Open Full Calendar
              </Button>
            </Box>

            {/* Mobile Card List (xs) */}
            <Stack spacing={1.5} sx={{ display: { xs: 'flex', sm: 'none' }, p: 2 }}>
              {DUMMY_ATTENDANCE_LOG.map((entry) => (
                <Box
                  key={entry.id}
                  sx={{
                    border: `1px solid ${PALETTE.border}`,
                    borderRadius: '10px',
                    p: 1.75,
                    bgcolor: PALETTE.surface,
                  }}
                >
                  <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                    <Box>
                      <Typography sx={{ fontSize: 14, fontWeight: 700, color: PALETTE.text }}>
                        {entry.session}
                      </Typography>
                      <Typography sx={{ fontSize: 12, color: PALETTE.slate }}>
                        {entry.date} ({entry.day}) · {entry.checkIn}
                      </Typography>
                    </Box>
                    <StatusChip status={entry.status} />
                  </Stack>
                  <Divider sx={{ my: 1.1 }} />
                  <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                    <Typography sx={{ fontSize: 12, color: PALETTE.slate }}>{entry.coach}</Typography>
                    <Typography sx={{ fontSize: 12, color: PALETTE.text, fontWeight: 500 }}>
                      {entry.note}
                    </Typography>
                  </Stack>
                </Box>
              ))}
            </Stack>

            {/* Desktop Table (sm+) */}
            <TableContainer sx={{ display: { xs: 'none', sm: 'block' } }}>
              <Table size="small">
                <TableHead sx={{ bgcolor: PALETTE.surface }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Session</TableCell>
                    <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Check-In</TableCell>
                    <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Coach</TableCell>
                    <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600, color: PALETTE.slate }}>Remarks</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {DUMMY_ATTENDANCE_LOG.map((entry) => (
                    <TableRow key={entry.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Typography sx={{ fontSize: 13, fontWeight: 600, color: PALETTE.text }}>
                          {entry.date}
                        </Typography>
                        <Typography sx={{ fontSize: 11.5, color: PALETTE.slate }}>{entry.day}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: 13, fontWeight: 600, color: PALETTE.text }}>
                          {entry.session}
                        </Typography>
                        <Typography sx={{ fontSize: 11.5, color: PALETTE.slate }}>{entry.batch}</Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: 13, color: PALETTE.text, whiteSpace: 'nowrap' }}>
                        {entry.checkIn}
                      </TableCell>
                      <TableCell sx={{ fontSize: 13, color: PALETTE.slate, whiteSpace: 'nowrap' }}>
                        {entry.coach}
                      </TableCell>
                      <TableCell>
                        <StatusChip status={entry.status} />
                      </TableCell>
                      <TableCell sx={{ fontSize: 12.5, color: PALETTE.slate }}>{entry.note}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Stack>
      )}
    </Stack>
  );
}
