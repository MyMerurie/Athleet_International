import { Box, Button, Card, Typography } from '@mui/material';
import ConstructionOutlinedIcon from '@mui/icons-material/ConstructionOutlined';
import { useNavigate } from 'react-router-dom';

/**
 * Placeholder page for Parent's Dashboard tabs that will be implemented by other team members.
 */
export function ParentPlaceholderPage({ title }: { title: string }) {
  const navigate = useNavigate();
  return (
    <Card
      sx={{
        bgcolor: '#FFFFFF',
        borderRadius: '12px',
        border: '1px solid #E6EBF2',
        p: 5,
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1.5,
      }}
    >
      <Box
        sx={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          bgcolor: '#EFF6FF',
          color: '#2B6CB0',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <ConstructionOutlinedIcon />
      </Box>
      <Typography variant="h6" fontWeight={700} color="#1E293B">
        {title}
      </Typography>
      <Typography variant="body2" color="#64748B" maxWidth={420}>
        This section of the Parent&apos;s Dashboard is reserved for upcoming implementation.
      </Typography>
      <Button variant="outlined" onClick={() => navigate('../home')} sx={{ mt: 1, borderRadius: 999 }}>
        Back to Home
      </Button>
    </Card>
  );
}
