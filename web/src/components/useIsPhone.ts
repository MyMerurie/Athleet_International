import { useMediaQuery, useTheme } from '@mui/material';

/** Narrower than a laptop. The same width at which the sidebar turns into a menu button. */
export function useIsPhone() {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down('md'), { noSsr: true });
}
