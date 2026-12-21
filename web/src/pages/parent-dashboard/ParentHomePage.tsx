import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid2 as Grid,
  IconButton,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import { useNavigate } from 'react-router-dom';
import celebrationImg from './assets/celebration.png';
import boyRunnerImg from './assets/boy-runner.png';
import meetingIcon from './assets/meeting.png';

const PALETTE = {
  red: '#E74C3C',
  redBg: '#FDE0DD',
  slate: '#64748B',
  white: '#FFFFFF',
  orange: '#F57C00',
  orangeSoft: '#FFE8D6',
  text: '#1E293B',
  border: '#E2E8F0',
  cardGray: '#F6F8FB',
  headerGray: '#F4F6FA',
  surface: '#F8FAFC',
} as const;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface ScheduleItem {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  subtitle: string;
}

/** Dummy schedule keyed by YYYY-MM-DD so the weekly calendar is interactive. */
const DUMMY_SCHEDULES: Record<string, ScheduleItem[]> = {
  '2026-12-07': [
    {
      id: 'mon-1',
      startTime: '17:00',
      endTime: '18:30',
      title: 'Evening Conditioning',
      subtitle: 'Default Centre : AJSDP',
    },
  ],
  '2026-12-09': [
    {
      id: 'wed-1',
      startTime: '00:00',
      endTime: '23:59',
      title: 'Batch Schedule',
      subtitle: 'Default Centre : AJSDP',
    },
  ],
  '2026-12-11': [
    {
      id: 'fri-1',
      startTime: '16:30',
      endTime: '18:00',
      title: 'Speed & Agility Drill',
      subtitle: 'Default Centre : AJSDP',
    },
  ],
};

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getWeekStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

function formatMonthYear(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date);
}

/**
 * Parent's Dashboard Home Page (frontend-only with dummy data).
 */
export function ParentHomePage() {
  const navigate = useNavigate();
  // Default to Dec 9, 2026 (Wed) matching the design reference
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date(2026, 11, 9));
  const [weekStart, setWeekStart] = useState<Date>(() => getWeekStart(new Date(2026, 11, 9)));
  const [idCardOpen, setIdCardOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  const selectedKey = toDateKey(selectedDate);
  const daySchedules = DUMMY_SCHEDULES[selectedKey] ?? [];
  const headerMonthLabel = formatMonthYear(selectedDate);

  const shiftWeek = (deltaDays: number) => {
    const nextStart = addDays(weekStart, deltaDays);
    setWeekStart(nextStart);
    setSelectedDate((prev) => addDays(prev, deltaDays));
  };

  return (
    <Stack spacing={2.5}>
      {/* Outstanding Amount Alert Banner */}
      <Box
        sx={{
          bgcolor: PALETTE.redBg,
          border: `1px solid rgba(231, 76, 60, 0.35)`,
          borderRadius: '12px',
          px: { xs: 1.75, sm: 2.5 },
          py: { xs: 1.25, sm: 1.75 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: { xs: 'nowrap', sm: 'wrap' },
          gap: { xs: 1.5, sm: 2 },
        }}
      >
        <Stack direction="row" alignItems="center" spacing={{ xs: 1.5, sm: 2 }} sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: { xs: 40, sm: 44 },
              height: { xs: 40, sm: 44 },
              borderRadius: '50%',
              bgcolor: 'rgba(231, 76, 60, 0.12)',
              color: PALETTE.red,
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <ReceiptLongOutlinedIcon fontSize="small" />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 12, color: PALETTE.slate, fontWeight: 500 }}>
              Outstanding Amount
            </Typography>
            <Typography sx={{ fontSize: { xs: 17, sm: 20 }, fontWeight: 700, color: PALETTE.red, lineHeight: 1.25 }}>
              INR 1.50
            </Typography>
          </Box>
        </Stack>

        <Button
          variant="contained"
          onClick={() => setToast('Pay Now clicked (dummy frontend action).')}
          sx={{
            bgcolor: PALETTE.red,
            color: PALETTE.white,
            borderRadius: 999,
            px: { xs: 2.5, sm: 3.5 },
            py: { xs: 0.75, sm: 1 },
            fontWeight: 600,
            fontSize: 13,
            flexShrink: 0,
            '&:hover': { bgcolor: '#D63D2E' },
          }}
        >
          Pay Now
        </Button>
      </Box>

      {/* Welcome Banner Card */}
      <Card
        sx={{
          background: 'linear-gradient(180deg, #FFFFFF 0%, #F7F9FC 100%)',
          borderRadius: '12px',
          border: `1px solid ${PALETTE.border}`,
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)',
          position: 'relative',
          overflow: 'hidden',
          minHeight: { xs: 190, md: 185 },
          px: { xs: 2.5, sm: 3.5 },
          py: { xs: 2.5, sm: 3 },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 2,
            position: 'relative',
            zIndex: 2,
          }}
        >
          <Box>
            <Typography sx={{ fontSize: 13, color: PALETTE.slate, fontWeight: 500 }}>
              Welcome!
            </Typography>
            <Typography
              sx={{
                fontSize: { xs: 22, sm: 26 },
                fontWeight: 700,
                color: PALETTE.orange,
                lineHeight: 1.25,
                mt: 0.25,
              }}
            >
              Trishita Das
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: PALETTE.slate, mt: 0.5 }}>
              1 Month, 13 days with us!
            </Typography>

            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setToast('Register For Another Program (dummy frontend action).')}
              sx={{
                mt: 2.25,
                bgcolor: PALETTE.orange,
                color: PALETTE.white,
                borderRadius: 999,
                px: { xs: 2, md: 2.5 },
                py: { xs: 0.75, md: 0.9 },
                fontSize: { xs: 12, md: 13 },
                fontWeight: 600,
                '&:hover': { bgcolor: '#E06E00' },
              }}
            >
              Register For Another Program
            </Button>
          </Box>

          <Button
            variant="outlined"
            onClick={() => setIdCardOpen(true)}
            sx={{
              borderColor: PALETTE.slate,
              color: PALETTE.text,
              borderRadius: 999,
              px: { xs: 1.75, md: 2.5 },
              py: { xs: 0.45, md: 0.7 },
              fontSize: { xs: 11.5, md: 13 },
              fontWeight: 500,
              flexShrink: 0,
              bgcolor: 'rgba(255, 255, 255, 0.9)',
              '&:hover': { borderColor: PALETTE.text, bgcolor: PALETTE.surface },
            }}
          >
            Digital ID Card
          </Button>
        </Box>

        {/* Mobile: Curved Green Swoosh + Running Boy */}
        <Box
          sx={{
            display: { xs: 'block', md: 'none' },
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 142,
            height: 112,
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 1,
          }}
        >
          <Box
            component="svg"
            viewBox="0 0 160 115"
            aria-hidden="true"
            sx={{ position: 'absolute', right: 0, bottom: 0, width: '100%', height: '100%' }}
          >
            <path
              d="M160 0 C125 65, 70 95, 0 115 L160 115 Z"
              fill="#9CCC65"
            />
            <path
              d="M160 16 C126 70, 78 98, 18 115"
              stroke="#FFFFFF"
              strokeWidth="4"
              fill="none"
            />
            <path
              d="M160 28 C128 75, 85 100, 32 115 L160 115 Z"
              fill="#8BC34A"
              opacity="0.7"
            />
          </Box>
          <Box
            component="img"
            src={boyRunnerImg}
            alt="Athlete running"
            sx={{
              position: 'absolute',
              right: 2,
              bottom: -2,
              width: 112,
              height: 'auto',
              objectFit: 'contain',
            }}
          />
        </Box>

        {/* Desktop: Celebration Illustration anchored bottom-right */}
        <Box
          component="img"
          src={celebrationImg}
          alt="Athletes celebrating with trophy"
          sx={{
            display: { xs: 'none', md: 'block' },
            position: 'absolute',
            right: 24,
            bottom: 0,
            width: 290,
            height: 'auto',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 1,
          }}
        />
      </Card>

      {/* Bottom Two-Column Section: This Week + Latest Posts */}
      <Grid container spacing={2.5}>
        {/* This Week Calendar Card */}
        <Grid size={{ xs: 12, lg: 6 }}>
          {/* Mobile Section Header */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
            <Typography sx={{ fontSize: 16, fontWeight: 700, color: PALETTE.text }}>
              This week
            </Typography>
            <ButtonBase
              onClick={() => navigate('../attendance')}
              sx={{
                color: PALETTE.orange,
                fontSize: 13,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.25,
              }}
            >
              <span>View All</span>
              <ChevronRightIcon sx={{ fontSize: 16 }} />
            </ButtonBase>
          </Box>

          <Card
            sx={{
              bgcolor: { xs: PALETTE.white, md: PALETTE.cardGray },
              borderRadius: '12px',
              border: { xs: '1px solid rgba(245, 124, 0, 0.45)', md: `1px solid ${PALETTE.border}` },
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
              p: { xs: 1.75, md: 2.5 },
              height: { md: '100%' },
            }}
          >
            {/* Desktop Section Header */}
            <Box sx={{ display: { xs: 'none', md: 'flex' }, justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography sx={{ fontSize: 17, fontWeight: 700, color: PALETTE.text }}>
                This Week
              </Typography>
              <ButtonBase
                onClick={() => navigate('../attendance')}
                sx={{
                  color: PALETTE.orange,
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.25,
                }}
              >
                <span>View All</span>
                <ChevronRightIcon sx={{ fontSize: 16 }} />
              </ButtonBase>
            </Box>

            <Box
              sx={{
                border: { xs: 'none', md: '1px solid #EEF2F7' },
                borderRadius: '10px',
                p: { xs: 0, md: 1.75 },
                bgcolor: PALETTE.white,
              }}
            >
              {/* Month/Year Header Bar */}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  bgcolor: { xs: 'transparent', md: PALETTE.headerGray },
                  borderRadius: '6px',
                  px: { xs: 0.5, md: 1 },
                  py: 0.75,
                  mb: { xs: 1.5, md: 2 },
                }}
              >
                <IconButton
                  size="small"
                  aria-label="Previous week"
                  onClick={() => shiftWeek(-7)}
                  sx={{ color: PALETTE.text }}
                >
                  <ChevronLeftIcon fontSize="small" />
                </IconButton>

                <Typography sx={{ fontSize: 14, fontWeight: 700, color: PALETTE.text }}>
                  {headerMonthLabel}
                </Typography>

                <IconButton
                  size="small"
                  aria-label="Next week"
                  onClick={() => shiftWeek(7)}
                  sx={{ color: PALETTE.text }}
                >
                  <ChevronRightIcon fontSize="small" />
                </IconButton>
              </Box>

              {/* 7-Day Strip */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: 0.5,
                  mb: 2,
                }}
              >
                {weekDays.map((day) => {
                  const key = toDateKey(day);
                  const isSelected = key === selectedKey;
                  const hasSchedule = (DUMMY_SCHEDULES[key]?.length ?? 0) > 0;
                  return (
                    <ButtonBase
                      key={key}
                      onClick={() => setSelectedDate(day)}
                      sx={{
                        flexDirection: 'column',
                        py: 1,
                        px: 0.5,
                        borderRadius: '8px',
                        bgcolor: isSelected ? PALETTE.orange : 'transparent',
                        color: isSelected ? PALETTE.white : PALETTE.text,
                        transition: 'background-color 0.15s ease',
                        '&:hover': {
                          bgcolor: isSelected ? PALETTE.orange : PALETTE.surface,
                        },
                      }}
                    >
                      <Typography
                        sx={{
                          fontSize: 11.5,
                          fontWeight: 500,
                          color: isSelected ? 'rgba(255,255,255,0.9)' : PALETTE.slate,
                        }}
                      >
                        {DAY_NAMES[day.getDay()]}
                      </Typography>
                      <Typography sx={{ fontSize: 14, fontWeight: 700, mt: 0.25 }}>
                        {day.getDate()}
                      </Typography>
                      <Stack direction="row" spacing={0.35} sx={{ mt: 0.5, height: 5, alignItems: 'center' }}>
                        {hasSchedule && (
                          <>
                            <Box
                              sx={{
                                width: 3.5,
                                height: 3.5,
                                borderRadius: '50%',
                                bgcolor: isSelected ? PALETTE.white : PALETTE.orange,
                              }}
                            />
                            <Box
                              sx={{
                                width: 3.5,
                                height: 3.5,
                                borderRadius: '50%',
                                bgcolor: isSelected ? PALETTE.white : PALETTE.orange,
                              }}
                            />
                            <Box
                              sx={{
                                width: 3.5,
                                height: 3.5,
                                borderRadius: '50%',
                                bgcolor: isSelected ? PALETTE.white : PALETTE.orange,
                              }}
                            />
                          </>
                        )}
                      </Stack>
                    </ButtonBase>
                  );
                })}
              </Box>

              {/* Selected Day Schedule Items */}
              <Stack spacing={1.25}>
                {daySchedules.length === 0 ? (
                  <Box
                    sx={{
                      py: 2.5,
                      textAlign: 'center',
                      bgcolor: PALETTE.surface,
                      borderRadius: '8px',
                    }}
                  >
                    <Typography sx={{ fontSize: 13, color: PALETTE.slate }}>
                      No sessions scheduled for {selectedDate.toDateString()}.
                    </Typography>
                  </Box>
                ) : (
                  daySchedules.map((item) => (
                    <Box
                      key={item.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1.5,
                        p: 1.25,
                        borderRadius: '10px',
                        border: `1px solid ${PALETTE.border}`,
                        bgcolor: PALETTE.white,
                      }}
                    >
                      <Stack direction="row" alignItems="center" spacing={1.75} sx={{ minWidth: 0 }}>
                        <Box
                          sx={{
                            bgcolor: PALETTE.orangeSoft,
                            borderRadius: '8px',
                            px: 1.25,
                            py: 0.75,
                            textAlign: 'center',
                            minWidth: 64,
                            flexShrink: 0,
                          }}
                        >
                          <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: PALETTE.text, lineHeight: 1.2 }}>
                            {item.startTime}
                          </Typography>
                          <Typography sx={{ fontSize: 10, color: PALETTE.slate, lineHeight: 1.1 }}>
                            -
                          </Typography>
                          <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: PALETTE.text, lineHeight: 1.2 }}>
                            {item.endTime}
                          </Typography>
                        </Box>

                        <Divider orientation="vertical" flexItem sx={{ borderColor: PALETTE.border }} />

                        <Box sx={{ minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: 14, fontWeight: 700, color: PALETTE.text }}>
                            {item.title}
                          </Typography>
                          <Typography noWrap sx={{ fontSize: 12, color: PALETTE.slate, mt: 0.25 }}>
                            {item.subtitle}
                          </Typography>
                        </Box>
                      </Stack>

                      <Box
                        component="img"
                        src={meetingIcon}
                        alt="Batch schedule"
                        sx={{
                          width: 40,
                          height: 40,
                          borderRadius: '50%',
                          objectFit: 'cover',
                          flexShrink: 0,
                        }}
                      />
                    </Box>
                  ))
                )}
              </Stack>
            </Box>
          </Card>
        </Grid>

        {/* Latest Posts Card */}
        <Grid size={{ xs: 12, lg: 6 }}>
          {/* Mobile Section Header */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
            <Typography sx={{ fontSize: 16, fontWeight: 700, color: PALETTE.text }}>
              Latest Posts
            </Typography>
            <ButtonBase
              onClick={() => navigate('../posts')}
              sx={{
                color: PALETTE.orange,
                fontSize: 13,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.25,
              }}
            >
              <span>View All</span>
              <ChevronRightIcon sx={{ fontSize: 16 }} />
            </ButtonBase>
          </Box>

          <Card
            sx={{
              bgcolor: { xs: PALETTE.white, md: PALETTE.cardGray },
              borderRadius: '12px',
              border: `1px solid ${PALETTE.border}`,
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
              p: { xs: 1.75, md: 2.5 },
              height: { md: '100%' },
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Desktop Section Header */}
            <Box sx={{ display: { xs: 'none', md: 'flex' }, justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography sx={{ fontSize: 17, fontWeight: 700, color: PALETTE.text }}>
                Latest Posts
              </Typography>
              <ButtonBase
                onClick={() => navigate('../posts')}
                sx={{
                  color: PALETTE.orange,
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.25,
                }}
              >
                <span>View All</span>
                <ChevronRightIcon sx={{ fontSize: 16 }} />
              </ButtonBase>
            </Box>

            <Box
              sx={{
                flexGrow: 1,
                minHeight: { xs: 165, md: 230 },
                bgcolor: PALETTE.white,
                border: { xs: 'none', md: '1px solid #EEF2F7' },
                borderRadius: '10px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1.5,
                p: 3,
              }}
            >
              <Box
                sx={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  bgcolor: '#F1F5F9',
                  color: '#2B6CB0',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <ArticleOutlinedIcon />
              </Box>
              <Typography sx={{ fontSize: 14, fontWeight: 500, color: PALETTE.text }}>
                No Recent Posts
              </Typography>
            </Box>
          </Card>
        </Grid>
      </Grid>

      {/* Dummy Digital ID Card Dialog */}
      <Dialog open={idCardOpen} onClose={() => setIdCardOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BadgeOutlinedIcon sx={{ color: PALETTE.orange }} />
          <span>Digital ID Card</span>
        </DialogTitle>
        <DialogContent>
          <Box
            sx={{
              border: `1px solid ${PALETTE.border}`,
              borderRadius: '12px',
              p: 2.5,
              bgcolor: PALETTE.surface,
              mt: 1,
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
              <Typography fontWeight={700} color={PALETTE.text}>
                Athlete Junior Sports
              </Typography>
              <Chip label="Active" size="small" color="success" />
            </Stack>
            <Divider sx={{ mb: 1.5 }} />
            <Stack spacing={0.75}>
              <Typography variant="body2" color={PALETTE.slate}>
                Athlete Name: <strong style={{ color: PALETTE.text }}>Trishita Das</strong>
              </Typography>
              <Typography variant="body2" color={PALETTE.slate}>
                Member ID: <strong style={{ color: PALETTE.text }}>AJSDP-2026-0142</strong>
              </Typography>
              <Typography variant="body2" color={PALETTE.slate}>
                Centre: <strong style={{ color: PALETTE.text }}>Default Centre : AJSDP</strong>
              </Typography>
              <Typography variant="body2" color={PALETTE.slate}>
                Tenure: <strong style={{ color: PALETTE.text }}>1 Month, 13 days</strong>
              </Typography>
            </Stack>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIdCardOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Stack>
  );
}
