import type { ReactNode } from 'react';
import { Box, GlobalStyles, IconButton, Portal, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { BRAND } from '../theme';
import { Segmented } from './common';
import { useIsPhone } from './useIsPhone';

/**
 * Switches between the views of one page: pills on a laptop; on a phone a bar fixed to the bottom with an arrow either
 * side of the current view's name. Filters that only narrow a list stay as `Segmented` pills.
 */
export function PageTabs<T extends string | number>({ value, options, onChange }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void;
}) {
  const phone = useIsPhone();
  if (!phone) return <Segmented value={value} options={options} onChange={onChange} />;
  if (options.length < 2) return null;
  const at = Math.max(0, options.findIndex((o) => o.value === value));

  const arrow = (step: -1 | 1) => (
    <IconButton aria-label={step < 0 ? 'Previous section' : 'Next section'} disabled={!options[at + step]}
      onClick={() => { onChange(options[at + step].value); window.scrollTo(0, 0); }}
      sx={{ width: 48, height: 48, color: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.08) }}>
      {step < 0 ? <ChevronLeftIcon /> : <ChevronRightIcon />}
    </IconButton>
  );

  return (
    <Portal>
      {/* Room under the page so the bar never covers its last lines. */}
      <GlobalStyles styles={{ 'body main': { paddingBottom: 104 } }} />
      <Box component="nav" aria-label="Page sections" sx={{
        position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: (t) => t.zIndex.appBar, display: 'flex', alignItems: 'center',
        gap: 2, px: 2, pt: 1, pb: 'calc(8px + env(safe-area-inset-bottom))', bgcolor: '#fff', borderTop: `1px solid ${BRAND.border}`,
        '@media print': { display: 'none' },
      }}>
        {arrow(-1)}
        <Box aria-live="polite" sx={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
          <Box sx={{ fontWeight: 700, display: 'flex', justifyContent: 'center', color: BRAND.text }}>{options[at].label}</Box>
          <Typography variant="caption" color="text.secondary">{at + 1} of {options.length}</Typography>
        </Box>
        {arrow(1)}
      </Box>
    </Portal>
  );
}
