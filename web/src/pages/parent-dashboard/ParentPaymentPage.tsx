import { useState } from 'react';
import {
  Box,
  Button,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';

type PaymentTab = 'dues' | 'history';

export function ParentPaymentPage() {
  const [activeTab, setActiveTab] = useState<PaymentTab>('dues');

  return (
    <Box sx={{ maxWidth: 1120, mx: 'auto', py: 1 }}>
      {/* ================= DESKTOP VIEW (md and up) ================= */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          minHeight: 'calc(100vh - 120px)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            mb: 2.5,
            borderRadius: 2.5,
            bgcolor: '#F4F7FB',
            border: '1px solid #E2E8F0',
          }}
        >
          <Typography variant="h6" fontWeight={700} color="#0F172A" mb={2}>
            Payments
          </Typography>

          <Box
            sx={{
              display: 'inline-flex',
              bgcolor: '#FFFFFF',
              borderRadius: 1.5,
              p: 0.5,
              border: '1px solid #E2E8F0',
            }}
          >
            <Button
              disableElevation
              onClick={() => setActiveTab('dues')}
              sx={{
                px: 3,
                py: 1,
                borderRadius: 1.25,
                textTransform: 'none',
                fontWeight: 600,
                fontSize: 13.5,
                bgcolor: activeTab === 'dues' ? '#1E5FA8' : 'transparent',
                color: activeTab === 'dues' ? '#FFFFFF' : '#475569',
                '&:hover': {
                  bgcolor: activeTab === 'dues' ? '#195292' : '#F8FAFC',
                },
              }}
            >
              Payment Dues
            </Button>
            <Button
              disableElevation
              onClick={() => setActiveTab('history')}
              sx={{
                px: 3,
                py: 1,
                borderRadius: 1.25,
                textTransform: 'none',
                fontWeight: 600,
                fontSize: 13.5,
                bgcolor: activeTab === 'history' ? '#1E5FA8' : 'transparent',
                color: activeTab === 'history' ? '#FFFFFF' : '#475569',
                '&:hover': {
                  bgcolor: activeTab === 'history' ? '#195292' : '#F8FAFC',
                },
              }}
            >
              Transaction History
            </Button>
          </Box>
        </Paper>

        {activeTab === 'dues' ? (
          <Stack spacing={2.5}>
            <Paper
              elevation={0}
              sx={{
                position: 'relative',
                overflow: 'hidden',
                borderRadius: 2.5,
                border: '1px solid #F9A8D4',
                background: 'linear-gradient(90deg, #FFFFFF 0%, #FFF5F9 55%, #FFE4EF 100%)',
                px: 3,
                py: 2.75,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                minHeight: 156,
              }}
            >
              <Box sx={{ zIndex: 1 }}>
                <Typography variant="h6" fontWeight={700} color="#0F172A">
                  One Time Payment Fee
                </Typography>
                <Typography variant="body2" fontWeight={500} color="#EC4899" mt={0.25}>
                  Test Fee Plan
                </Typography>

                <Stack direction="row" spacing={1.5} alignItems="center" mt={2.5}>
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: 2,
                      bgcolor: '#FF2D78',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <EventAvailableOutlinedIcon fontSize="small" />
                  </Box>
                  <Box>
                    <Typography variant="caption" color="#64748B" display="block" lineHeight={1.2}>
                      Due Date
                    </Typography>
                    <Typography variant="body2" fontWeight={700} color="#EC4899" mt={0.25}>
                      Oct 2026, Mon
                    </Typography>
                  </Box>
                </Stack>
              </Box>

              <Box
                component="img"
                src="/images/payment-hero.png"
                alt="Payment illustration"
                sx={{
                  height: 148,
                  objectFit: 'contain',
                  zIndex: 1,
                  mr: 1,
                }}
              />
            </Paper>

            <Paper
              elevation={0}
              sx={{
                borderRadius: 2.5,
                border: '1px solid #F59E8B',
                bgcolor: '#FFF7F5',
                px: 3,
                py: 2.25,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 2,
              }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: '50%',
                    bgcolor: '#FDE8E4',
                    color: '#E04F33',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <DescriptionOutlinedIcon fontSize="small" />
                </Box>
                <Box>
                  <Typography variant="caption" color="#64748B" display="block" lineHeight={1.2}>
                    Amount Due
                  </Typography>
                  <Typography variant="h6" fontWeight={700} color="#E04F33" mt={0.25}>
                    INR 1.50
                  </Typography>
                </Box>
              </Stack>

              <Button
                variant="contained"
                disableElevation
                sx={{
                  bgcolor: '#E04F33',
                  color: '#FFFFFF',
                  borderRadius: 999,
                  px: 4.5,
                  py: 1.1,
                  textTransform: 'none',
                  fontWeight: 600,
                  fontSize: 14,
                  '&:hover': {
                    bgcolor: '#C94127',
                  },
                }}
              >
                Pay Now
              </Button>
            </Paper>
          </Stack>
        ) : (
          <Paper
            elevation={0}
            sx={{
              p: 4,
              borderRadius: 2.5,
              border: '1px solid #E2E8F0',
              bgcolor: '#FFFFFF',
              textAlign: 'center',
            }}
          >
            <Typography variant="body1" fontWeight={600} color="#334155">
              No transactions yet
            </Typography>
            <Typography variant="body2" color="#64748B" mt={0.5}>
              Completed payments will appear here.
            </Typography>
          </Paper>
        )}

        {/* Bottom Desktop Watermark */}
        <Box
          component="img"
          src="/images/payment-desktop-bg.png"
          alt=""
          aria-hidden="true"
          sx={{
            position: 'absolute',
            bottom: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: '85%',
            maxWidth: 780,
            opacity: 0.06,
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 0,
          }}
        />
      </Box>

      {/* ================= MOBILE & TABLET VIEW (below md) ================= */}
      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          flexDirection: 'column',
          minHeight: 'calc(100vh - 150px)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Full-width Segmented Tabs */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            bgcolor: '#FFFFFF',
            borderRadius: 1.75,
            p: 0.4,
            border: '1px solid #E2E8F0',
            mb: 2,
          }}
        >
          <Button
            disableElevation
            onClick={() => setActiveTab('dues')}
            sx={{
              py: 1,
              borderRadius: 1.5,
              textTransform: 'none',
              fontWeight: 600,
              fontSize: 13.5,
              bgcolor: activeTab === 'dues' ? '#2563A8' : 'transparent',
              color: activeTab === 'dues' ? '#FFFFFF' : '#64748B',
              '&:hover': {
                bgcolor: activeTab === 'dues' ? '#1E5593' : '#F8FAFC',
              },
            }}
          >
            Payment Dues
          </Button>
          <Button
            disableElevation
            onClick={() => setActiveTab('history')}
            sx={{
              py: 1,
              borderRadius: 1.5,
              textTransform: 'none',
              fontWeight: 600,
              fontSize: 13.5,
              bgcolor: activeTab === 'history' ? '#2563A8' : 'transparent',
              color: activeTab === 'history' ? '#FFFFFF' : '#64748B',
              '&:hover': {
                bgcolor: activeTab === 'history' ? '#1E5593' : '#F8FAFC',
              },
            }}
          >
            Transaction History
          </Button>
        </Box>

        {activeTab === 'dues' ? (
          <Stack spacing={2} sx={{ position: 'relative', zIndex: 1 }}>
            {/* White Fee Plan Card */}
            <Paper
              elevation={0}
              sx={{
                borderRadius: 2.5,
                border: '1px solid #E2E8F0',
                bgcolor: '#FFFFFF',
                p: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle1" fontWeight={700} color="#0F172A" lineHeight={1.3}>
                  One Time Payment Fee
                </Typography>
                <Typography variant="body2" fontWeight={500} color="#F97316" mt={0.25}>
                  Test fee plan
                </Typography>

                <Divider sx={{ my: 1.5, borderColor: '#F1F5F9' }} />

                <Stack direction="row" spacing={1.25} alignItems="center">
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: 1.75,
                      bgcolor: '#FFF1E6',
                      color: '#F97316',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <EventAvailableOutlinedIcon fontSize="small" />
                  </Box>
                  <Box>
                    <Typography variant="caption" color="#64748B" display="block" lineHeight={1.2}>
                      Due Date
                    </Typography>
                    <Typography variant="body2" fontWeight={700} color="#0F172A" mt={0.2}>
                      Oct 2026, Mon
                    </Typography>
                  </Box>
                </Stack>
              </Box>

              <Box
                component="img"
                src="/images/payment-money-bag.png"
                alt="Fee illustration"
                sx={{
                  width: 92,
                  height: 92,
                  objectFit: 'contain',
                  flexShrink: 0,
                }}
              />
            </Paper>

            {/* Amount Due Card */}
            <Paper
              elevation={0}
              sx={{
                borderRadius: 2.5,
                border: '1px solid #F59E8B',
                bgcolor: '#FFF7F5',
                px: 2,
                py: 1.75,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
              }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    bgcolor: '#FDE8E4',
                    color: '#E04F33',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <DescriptionOutlinedIcon fontSize="small" />
                </Box>
                <Box>
                  <Typography variant="caption" color="#64748B" display="block" lineHeight={1.2}>
                    Amount Due
                  </Typography>
                  <Typography variant="subtitle1" fontWeight={700} color="#E04F33" mt={0.2}>
                    INR 1.50
                  </Typography>
                </Box>
              </Stack>

              <Button
                variant="contained"
                disableElevation
                sx={{
                  bgcolor: '#E04F33',
                  color: '#FFFFFF',
                  borderRadius: 999,
                  px: 3,
                  py: 0.9,
                  textTransform: 'none',
                  fontWeight: 600,
                  fontSize: 13.5,
                  flexShrink: 0,
                  '&:hover': {
                    bgcolor: '#C94127',
                  },
                }}
              >
                Pay Now
              </Button>
            </Paper>
          </Stack>
        ) : (
          <Paper
            elevation={0}
            sx={{
              p: 3.5,
              borderRadius: 2.5,
              border: '1px solid #E2E8F0',
              bgcolor: '#FFFFFF',
              textAlign: 'center',
              position: 'relative',
              zIndex: 1,
            }}
          >
            <Typography variant="body1" fontWeight={600} color="#334155">
              No transactions yet
            </Typography>
            <Typography variant="body2" color="#64748B" mt={0.5}>
              Completed payments will appear here.
            </Typography>
          </Paper>
        )}

        {/* Bottom Soccer Player Watermark */}
        <Box
          component="img"
          src="/images/payment-mobile-bg.png"
          alt=""
          aria-hidden="true"
          sx={{
            position: 'absolute',
            bottom: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: '100%',
            maxWidth: 420,
            opacity: 0.08,
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 0,
          }}
        />
      </Box>
    </Box>
  );
}
