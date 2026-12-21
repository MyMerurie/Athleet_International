import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid2 as Grid,
  IconButton,
  Menu,
  MenuItem,
  Snackbar,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import attendanceWatermark from './assets/attendance-watermark.png';

type AttendanceStatus = 'PRESENT' | 'ABSENT';
type CalendarRange = '2 Weeks' | 'Full Month';

interface AttendanceRecord {
  status: AttendanceStatus;
  note?: string;
}

const PALETTE = {
  primaryBlue: '#2A6CB3',
  orange: '#FF7A00',
  orangeHover: '#E66E00',
  green: '#2ECC71',
  greenText: '#16A34A',
  greenSoft: '#DCFCE7',
  red: '#E74C3C',
  redSoft: '#FDE0DD',
  slate: '#64748B',
  text: '#050708',
  border: '#CBD5E1',
  cardGray: '#F4F8FC',
  white: '#FFFFFF',
} as const;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const INITIAL_RECORDS: Record<string, AttendanceRecord> = {
  '2026-12-07': { status: 'ABSENT', note: 'Planned family leave' },
  '2026-12-08': { status: 'ABSENT', note: 'Planned family leave' },
  '2026-12-09': { status: 'ABSENT', note: 'Planned family leave' },
  '2026-12-10': { status: 'ABSENT', note: 'Planned family leave' },
  '2026-12-11': { status: 'ABSENT', note: 'Planned family leave' },
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function formatMonthTitle(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function buildMonthWeeks(year: number, monthIndex: number): Array<Array<number | null>> {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<number | null> = Array.from({ length: firstDay }, () => null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(d);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  const weeks: Array<Array<number | null>> = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

interface DayVisualState {
  status?: AttendanceStatus;
  hasLeftSame: boolean;
  hasRightSame: boolean;
  isPill: boolean;
}

function getDayVisualState(
  week: Array<number | null>,
  colIdx: number,
  year: number,
  monthIndex: number,
  records: Record<string, AttendanceRecord>,
): DayVisualState {
  const day = week[colIdx];
  if (!day) {
    return { hasLeftSame: false, hasRightSame: false, isPill: false };
  }
  const status = records[toIsoDate(year, monthIndex, day)]?.status;
  if (!status) {
    return { hasLeftSame: false, hasRightSame: false, isPill: false };
  }
  const leftDay = colIdx > 0 ? week[colIdx - 1] : null;
  const rightDay = colIdx < 6 ? week[colIdx + 1] : null;
  const hasLeftSame = Boolean(leftDay && records[toIsoDate(year, monthIndex, leftDay)]?.status === status);
  const hasRightSame = Boolean(rightDay && records[toIsoDate(year, monthIndex, rightDay)]?.status === status);
  const isPill = !hasLeftSame || !hasRightSame;
  return { status, hasLeftSame, hasRightSame, isPill };
}

function AttendanceDonut({ percent, compact = false }: { percent: number; compact?: boolean }) {
  const size = compact ? 136 : 216;
  const strokeWidth = compact ? 22 : 34;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={`${clamped}% Attendance`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={clamped === 0 ? PALETTE.primaryBlue : '#DCE6F2'}
          strokeWidth={strokeWidth}
        />
        {clamped > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={PALETTE.primaryBlue}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="butt"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <Box
        sx={{
          position: 'absolute',
          inset: strokeWidth,
          borderRadius: '50%',
          bgcolor: PALETTE.white,
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.16)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        <Typography sx={{ fontSize: compact ? 16 : 20, fontWeight: 700, color: PALETTE.primaryBlue, lineHeight: 1.15 }}>
          {clamped}%
        </Typography>
        <Typography sx={{ fontSize: compact ? 11 : 12, color: PALETTE.slate, mt: 0.25 }}>Attendance</Typography>
      </Box>
    </Box>
  );
}

function CalendarWatermark() {
  return (
    <Box
      aria-hidden="true"
      sx={{
        mt: 2,
        display: { xs: 'none', md: 'flex' },
        justifyContent: 'center',
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      <Box
        component="img"
        src={attendanceWatermark}
        alt=""
        sx={{
          width: '100%',
          maxWidth: 820,
          height: 'auto',
          objectFit: 'contain',
          opacity: 0.35,
          userSelect: 'none',
        }}
      />
    </Box>
  );
}

/**
 * Attendance tab for the Parent Dashboard.
 */
export function ParentAttendancePage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(11); // December 2026 (0-indexed)
  const [rangeMode, setRangeMode] = useState<CalendarRange>('2 Weeks');
  const [rangeAnchor, setRangeAnchor] = useState<HTMLElement | null>(null);
  const [records, setRecords] = useState<Record<string, AttendanceRecord>>(INITIAL_RECORDS);

  const [markOpen, setMarkOpen] = useState(false);
  const [markDate, setMarkDate] = useState('2026-12-21');
  const [markStatus, setMarkStatus] = useState<AttendanceStatus>('PRESENT');
  const [markNote, setMarkNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const allWeeks = useMemo(() => buildMonthWeeks(viewYear, viewMonth), [viewYear, viewMonth]);
  const visibleWeeks = useMemo(
    () => (rangeMode === '2 Weeks' ? allWeeks.slice(0, 5) : allWeeks),
    [allWeeks, rangeMode],
  );

  const monthPrefix = `${viewYear}-${pad2(viewMonth + 1)}-`;
  const monthStats = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const [dateKey, rec] of Object.entries(records)) {
      if (!dateKey.startsWith(monthPrefix)) continue;
      if (rec.status === 'PRESENT') present += 1;
      else absent += 1;
    }
    const total = present + absent;
    const percent = total > 0 ? Math.round((present / total) * 100) : 0;
    return { present, absent, total, percent };
  }, [records, monthPrefix]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const openMarkForDate = (isoDate: string) => {
    const existing = records[isoDate];
    setMarkDate(isoDate);
    setMarkStatus(existing?.status ?? 'PRESENT');
    setMarkNote(existing?.note ?? '');
    setMarkOpen(true);
  };

  const handleSaveMark = () => {
    if (!markDate) return;
    setRecords((prev) => ({
      ...prev,
      [markDate]: {
        status: markStatus,
        note: markNote.trim() || undefined,
      },
    }));
    setMarkOpen(false);
    setToast(`Marked ${markStatus === 'PRESENT' ? 'Present' : 'Absent'} for ${markDate}.`);
  };

  return (
    <Box sx={{ position: 'relative', zIndex: 1 }}>
      <Grid container spacing={3} alignItems="flex-start" sx={{ position: 'relative', zIndex: 1 }}>
        {/* Left Card: Calendar */}
        <Grid size={{ xs: 12, lg: 5.7 }}>
          <Card
            sx={{
              bgcolor: PALETTE.white,
              borderRadius: '16px',
              border: '1px solid #F1F5F9',
              boxShadow: '0 8px 30px rgba(15, 23, 42, 0.06)',
              p: { xs: 2.25, sm: 2.75 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Box>
              {/* Calendar Header */}
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                spacing={1}
                sx={{ pb: 2, mb: 2, borderBottom: '1px solid #F1F5F9' }}
              >
                <Stack direction="row" alignItems="center" spacing={1}>
                  <IconButton
                    size="small"
                    aria-label="Previous month"
                    onClick={() => shiftMonth(-1)}
                    sx={{ color: PALETTE.text }}
                  >
                    <ChevronLeftIcon fontSize="small" />
                  </IconButton>
                  <Typography
                    sx={{
                      color: { xs: PALETTE.text, md: PALETTE.orange },
                      fontWeight: 600,
                      fontSize: { xs: 15, sm: 18, md: 20 },
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {formatMonthTitle(viewYear, viewMonth)}
                  </Typography>
                </Stack>

                <Stack direction="row" alignItems="center" spacing={1}>
                  <ButtonBase
                    onClick={(e) => setRangeAnchor(e.currentTarget)}
                    sx={{
                      border: `1px solid ${PALETTE.orange}`,
                      borderRadius: '42px',
                      minWidth: { xs: 84, md: 98 },
                      height: { xs: 34, md: 44 },
                      px: { xs: 1.5, md: 2 },
                      fontSize: { xs: 12.5, md: 13.5 },
                      fontWeight: 500,
                      color: PALETTE.text,
                      bgcolor: { xs: PALETTE.white, md: PALETTE.cardGray },
                      '&:hover': { bgcolor: '#FFF7ED' },
                    }}
                  >
                    {rangeMode}
                  </ButtonBase>
                  <IconButton
                    size="small"
                    aria-label="Next month"
                    onClick={() => shiftMonth(1)}
                    sx={{ color: PALETTE.text }}
                  >
                    <ChevronRightIcon fontSize="small" />
                  </IconButton>
                </Stack>
              </Stack>

              {/* Weekday Headers */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  mb: 1.5,
                }}
              >
                {WEEKDAYS.map((dayName) => (
                  <Typography
                    key={dayName}
                    align="center"
                    sx={{ fontSize: 13, fontWeight: 500, color: PALETTE.slate }}
                  >
                    {dayName}
                  </Typography>
                ))}
              </Box>

              {/* Calendar Grid */}
              <Stack spacing={0.75}>
                {visibleWeeks.map((week, rowIdx) => (
                  <Box
                    key={`week-${rowIdx}`}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(7, 1fr)',
                      alignItems: 'center',
                    }}
                  >
                    {week.map((day, colIdx) => {
                      if (!day) {
                        return <Box key={`empty-${rowIdx}-${colIdx}`} sx={{ height: 34 }} />;
                      }

                      const isoDate = toIsoDate(viewYear, viewMonth, day);
                      const state = getDayVisualState(week, colIdx, viewYear, viewMonth, records);
                      const isPresent = state.status === 'PRESENT';
                      const solidColor = isPresent ? PALETTE.green : PALETTE.red;
                      const softColor = isPresent ? PALETTE.greenSoft : PALETTE.redSoft;
                      const note = records[isoDate]?.note;

                      const bandBg = state.status
                        ? state.hasLeftSame && state.hasRightSame
                          ? softColor
                          : state.hasRightSame
                            ? `linear-gradient(90deg, transparent 50%, ${softColor} 50%)`
                            : state.hasLeftSame
                              ? `linear-gradient(90deg, ${softColor} 50%, transparent 50%)`
                              : 'transparent'
                        : 'transparent';

                      const pillRadius =
                        state.hasLeftSame && !state.hasRightSame
                          ? '0 999px 999px 0'
                          : !state.hasLeftSame && state.hasRightSame
                            ? '999px 0 0 999px'
                            : '999px';

                      const cellButton = (
                        <Box
                          sx={{
                            position: 'relative',
                            height: 28,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: bandBg,
                          }}
                        >
                          <ButtonBase
                            onClick={() => openMarkForDate(isoDate)}
                            aria-label={`Attendance for ${isoDate}`}
                            sx={{
                              width: !isMobile && state.isPill ? '100%' : 28,
                              height: 28,
                              px: !isMobile && state.isPill ? 1.5 : 0.75,
                              borderRadius: isMobile ? '50%' : pillRadius,
                              fontSize: 12.5,
                              fontWeight: state.status ? 600 : 500,
                              color: state.isPill
                                ? PALETTE.white
                                : isMobile && state.status
                                  ? solidColor
                                  : PALETTE.slate,
                              bgcolor: state.isPill ? solidColor : 'transparent',
                              transition: 'transform 0.12s ease, background-color 0.12s ease',
                              '&:hover': {
                                bgcolor: state.isPill ? solidColor : '#F1F5F9',
                                transform: 'scale(1.04)',
                              },
                            }}
                          >
                            {day}
                          </ButtonBase>
                        </Box>
                      );

                      return note ? (
                        <Tooltip key={isoDate} title={note} arrow>
                          {cellButton}
                        </Tooltip>
                      ) : (
                        <Box key={isoDate}>{cellButton}</Box>
                      );
                    })}
                  </Box>
                ))}
              </Stack>
            </Box>

            {/* Calendar Footer */}
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              flexWrap="wrap"
              gap={1.5}
              sx={{ mt: 1.75, pt: 1.5, borderTop: '1px solid #F1F5F9' }}
            >
              <Stack direction="row" alignItems="center" spacing={{ xs: 2, md: 4 }}>
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: PALETTE.green }} />
                  <Typography sx={{ fontSize: { xs: 12, md: 13 }, fontWeight: 500, color: PALETTE.text }}>
                    Present
                  </Typography>
                </Stack>
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: PALETTE.red }} />
                  <Typography sx={{ fontSize: { xs: 12, md: 13 }, fontWeight: 500, color: PALETTE.text }}>
                    Absent
                  </Typography>
                </Stack>
              </Stack>

              <Button
                variant="contained"
                onClick={() => openMarkForDate(toIsoDate(viewYear, viewMonth, 21))}
                sx={{
                  bgcolor: PALETTE.orange,
                  '&:hover': { bgcolor: PALETTE.orangeHover },
                  color: PALETTE.white,
                  borderRadius: '999px',
                  px: { xs: 2, md: 2.75 },
                  py: { xs: 0.75, md: 0.9 },
                  fontSize: { xs: 12, md: 13 },
                  fontWeight: 600,
                  textTransform: 'none',
                  boxShadow: 'none',
                }}
              >
                Mark Attendance
              </Button>
            </Stack>
          </Card>
        </Grid>

        {/* Right Card: Attendance This Month */}
        <Grid size={{ xs: 12, lg: 6.3 }}>
          <Typography
            sx={{
              display: { xs: 'block', md: 'none' },
              fontSize: 16,
              fontWeight: 700,
              color: PALETTE.text,
              mb: 1.5,
              px: 0.5,
            }}
          >
            Attendance This Month
          </Typography>

          <Card
            sx={{
              bgcolor: { xs: PALETTE.white, md: '#F4F8FC' },
              borderRadius: { xs: '14px', md: '8px' },
              border: { xs: '1px solid #F1F5F9', md: '1px solid #CBD5E1' },
              boxShadow: { xs: '0 4px 20px rgba(15, 23, 42, 0.06)', md: '0 8px 30px rgba(15, 23, 42, 0.05)' },
              p: { xs: 2, md: 2.5 },
              minHeight: { lg: 410 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Box>
              {/* Title Pill (Desktop only) */}
              <Box
                sx={{
                  display: { xs: 'none', md: 'block' },
                  bgcolor: PALETTE.white,
                  borderRadius: '24px',
                  px: 3,
                  py: 1.5,
                  mb: 2.5,
                }}
              >
                <Typography
                  sx={{
                    color: PALETTE.primaryBlue,
                    fontWeight: 600,
                    fontSize: { xs: 17, sm: 18 },
                  }}
                >
                  Attendance This Month
                </Typography>
              </Box>

              {/* Donut + Stats */}
              <Stack
                direction="row"
                alignItems="center"
                spacing={{ xs: 2, sm: 3.5 }}
                sx={{ px: { xs: 0.5, sm: 1.5 }, py: { xs: 0.5, md: 2 } }}
              >
                <AttendanceDonut percent={monthStats.percent} compact={isMobile} />

                <Divider
                  orientation="vertical"
                  flexItem
                  sx={{ borderColor: '#E2E8F0', my: { xs: 1, md: 2 } }}
                />

                <Stack spacing={2} sx={{ flex: 1, width: '100%' }}>
                  <Stack direction="row" alignItems="center" spacing={2}>
                    <Box
                      sx={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        bgcolor: PALETTE.greenSoft,
                        color: PALETTE.greenText,
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <CheckIcon sx={{ fontSize: 18 }} />
                    </Box>
                    <Box>
                      <Typography sx={{ fontSize: 18, fontWeight: 700, color: PALETTE.text, lineHeight: 1.2 }}>
                        {monthStats.present}
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: PALETTE.slate }}>
                        Present Days
                      </Typography>
                    </Box>
                  </Stack>

                  <Divider sx={{ borderColor: '#E2E8F0' }} />

                  <Stack direction="row" alignItems="center" spacing={2}>
                    <Box
                      sx={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        bgcolor: '#FEE2E2',
                        color: PALETTE.red,
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <CloseIcon sx={{ fontSize: 18 }} />
                    </Box>
                    <Box>
                      <Typography sx={{ fontSize: 18, fontWeight: 700, color: PALETTE.text, lineHeight: 1.2 }}>
                        {monthStats.absent}
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: PALETTE.slate }}>
                        Absent Days
                      </Typography>
                    </Box>
                  </Stack>
                </Stack>
              </Stack>
            </Box>

            {/* Bottom Summary Banner */}
            <Box
              sx={{
                bgcolor: { xs: '#F1F5F9', md: PALETTE.slate },
                color: { xs: PALETTE.text, md: PALETTE.white },
                borderRadius: '37px',
                minHeight: { xs: 44, md: 54 },
                display: 'flex',
                alignItems: 'center',
                px: 2.5,
                py: { xs: 1, md: 1.25 },
                mt: { xs: 2, md: 3 },
              }}
            >
              <Typography sx={{ fontSize: { xs: 12.5, md: 13 }, fontWeight: 500 }}>
                {monthStats.present} out of {monthStats.total} days attended this month
              </Typography>
            </Box>
          </Card>
        </Grid>
      </Grid>

      <CalendarWatermark />

      {/* Range Selector Menu */}
      <Menu
        anchorEl={rangeAnchor}
        open={Boolean(rangeAnchor)}
        onClose={() => setRangeAnchor(null)}
      >
        {(['2 Weeks', 'Full Month'] as const).map((option) => (
          <MenuItem
            key={option}
            selected={rangeMode === option}
            onClick={() => {
              setRangeMode(option);
              setRangeAnchor(null);
            }}
          >
            {option}
          </MenuItem>
        ))}
      </Menu>

      {/* Mark Attendance Dialog */}
      <Dialog open={markOpen} onClose={() => setMarkOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 600 }}>Mark Attendance</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              label="Date"
              type="date"
              value={markDate}
              onChange={(e) => setMarkDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              fullWidth
            />
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
                Status
              </Typography>
              <ToggleButtonGroup
                exclusive
                fullWidth
                value={markStatus}
                onChange={(_, val: AttendanceStatus | null) => {
                  if (val) setMarkStatus(val);
                }}
              >
                <ToggleButton value="PRESENT" color="success">
                  Present
                </ToggleButton>
                <ToggleButton value="ABSENT" color="error">
                  Absent
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>
            <TextField
              label="Note (optional)"
              placeholder="e.g. Attended evening session"
              value={markNote}
              onChange={(e) => setMarkNote(e.target.value)}
              fullWidth
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setMarkOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveMark}
            sx={{
              bgcolor: PALETTE.orange,
              '&:hover': { bgcolor: PALETTE.orangeHover },
              borderRadius: '999px',
              px: 2.5,
              textTransform: 'none',
            }}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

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
