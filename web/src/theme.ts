import { alpha, createTheme, getContrastRatio } from '@mui/material/styles';
import type { BrandTheme, FontFamily } from './api/types';

/** Design tokens from the Athleet admin mock-ups. */
export const BRAND = {
  primary: '#2A6CB3',
  navy: '#1E3A5F',
  orange: '#FF7A00',
  red: '#E74C3C',
  redDark: '#D43F2F',
  pink: '#FF4081',
  green: '#2ECC71',
  greenDark: '#1E7B4B',
  bg: '#F4F8FC',
  tableHead: '#F4F8FC',
  border: '#DEE5EC',
  text: '#1F2937',
  muted: '#6B7280',
  cardShadow: '0 2px 6px rgba(16, 24, 40, 0.08)',
} as const;

/** The designs' pale fill for each brand colour, and the deeper shade of the arcs drawn on it. */
export const TINT: Record<string, { fill: string; arc: string }> = {
  [BRAND.primary]: { fill: '#DCEAF7', arc: '#C4DBF1' },
  [BRAND.orange]: { fill: '#FFE4CC', arc: '#FFD4AF' },
  [BRAND.red]: { fill: '#FDE0DD', arc: '#FBCCC7' },
  [BRAND.pink]: { fill: '#FFDBE8', arc: '#FFC5D9' },
  [BRAND.green]: { fill: '#D0F5DF', arc: '#B6EECE' },
  [BRAND.greenDark]: { fill: '#D0F5DF', arc: '#B6EECE' },
};

/** The fonts an academy can choose. All but Arial and Georgia are loaded in index.html. */
export const FONTS: Record<FontFamily, { label: string; stack: string }> = {
  ROBOTO: { label: 'Roboto', stack: 'Roboto, "Helvetica Neue", Arial, sans-serif' },
  INTER: { label: 'Inter', stack: 'Inter, Roboto, Arial, sans-serif' },
  POPPINS: { label: 'Poppins', stack: 'Poppins, Roboto, Arial, sans-serif' },
  OPEN_SANS: { label: 'Open Sans', stack: '"Open Sans", Roboto, Arial, sans-serif' },
  ARIAL: { label: 'Arial', stack: 'Arial, "Helvetica Neue", sans-serif' },
  GEORGIA: { label: 'Georgia', stack: 'Georgia, "Times New Roman", serif' },
};

export type ColourKey = Exclude<keyof BrandTheme, 'fontFamily'>;

/** What each colour is when an academy has not chosen one. */
export const DEFAULT_COLOURS: Record<ColourKey, string> = {
  pageBackground: BRAND.bg, pageText: BRAND.text,
  headerBackground: BRAND.bg, headerText: '#111111',
  cardHeaderBackground: '#FFFFFF', cardHeaderText: '#111111',
  buttonBackground: BRAND.primary, buttonText: '#FFFFFF',
  tabUnderline: BRAND.orange,
  navHeaderBackground: '#FFFFFF', navHeaderText: BRAND.navy, navHeaderMenu: BRAND.navy, navBackground: '#FFFFFF',
  registrationBackground: '#FFFFFF', registrationText: BRAND.text, registrationHint: BRAND.muted,
};

/** The parts of the admin that an academy's colours reach beyond MUI's own palette. Absent means "as designed". */
export interface Surfaces {
  /** Text that sits directly on the page, outside cards. */
  pageText?: string;
  pageHeaderBg?: string;
  pageHeaderText?: string;
  cardHeaderBg?: string;
  cardHeaderText?: string;
  /** The short bar under titles and the selected-tab underline. */
  accentBar: string;
  topBarBg: string;
  topBarText: string;
  topBarIcon: string;
  sideBg: string;
  sideText: string;
}

declare module '@mui/material/styles' {
  interface Theme { surfaces: Surfaces }
  interface ThemeOptions { surfaces?: Surfaces }
}

const HEX = /^#[0-9a-f]{6}$/i;

export function buildTheme(custom: BrandTheme = {}) {
  const colour = (key: ColourKey): string | undefined => {
    const value = custom[key];
    return value && HEX.test(value) ? value : undefined;
  };
  const button = colour('buttonBackground') ?? BRAND.primary;
  const buttonText = colour('buttonText');
  const background = colour('pageBackground') ?? BRAND.bg;
  const accent = colour('tabUnderline') ?? BRAND.orange;
  const sideBg = colour('navBackground') ?? '#FFFFFF';

  return createTheme({
    palette: {
      primary: { main: button, ...(buttonText && { contrastText: buttonText }) },
      secondary: { main: BRAND.orange, contrastText: '#fff' },
      error: { main: BRAND.red },
      success: { main: BRAND.green, contrastText: '#fff' },
      background: { default: background, paper: '#ffffff' },
      text: { primary: BRAND.text, secondary: BRAND.muted },
      divider: BRAND.border,
    },
    surfaces: {
      pageText: colour('pageText'),
      pageHeaderBg: colour('headerBackground'),
      pageHeaderText: colour('headerText'),
      cardHeaderBg: colour('cardHeaderBackground'),
      cardHeaderText: colour('cardHeaderText'),
      accentBar: accent,
      topBarBg: colour('navHeaderBackground') ?? '#FFFFFF',
      topBarText: colour('navHeaderText') ?? BRAND.navy,
      topBarIcon: colour('navHeaderMenu') ?? BRAND.navy,
      sideBg,
      // The side navigation has no text colour of its own: it takes whichever of dark or white can be read on it.
      sideText: getContrastRatio(sideBg, BRAND.text) >= 4.5 ? BRAND.text : '#FFFFFF',
    },
    typography: {
      fontFamily: (custom.fontFamily && FONTS[custom.fontFamily]?.stack) || FONTS.ROBOTO.stack,
      button: { textTransform: 'none', fontWeight: 500 },
      h4: { fontWeight: 700 },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 700 },
    },
    shape: { borderRadius: 8 },
    components: {
      MuiCssBaseline: { styleOverrides: { body: { backgroundColor: background } } },
      MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
      MuiFormControl: { defaultProps: { size: 'small', fullWidth: true } },
      // Plain buttons would otherwise keep the browser's own font instead of the academy's.
      MuiButtonBase: { styleOverrides: { root: { fontFamily: 'inherit' } } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { borderRadius: 6, paddingInline: 16 } },
      },
      MuiPaper: {
        styleOverrides: {
          rounded: { borderRadius: 8 },
          outlined: { borderColor: 'transparent', boxShadow: BRAND.cardShadow },
        },
      },
      MuiCard: { defaultProps: { variant: 'outlined' } },
      MuiTableCell: {
        styleOverrides: {
          root: { borderBottomColor: BRAND.border, paddingTop: 14, paddingBottom: 14 },
          head: { fontWeight: 500, color: BRAND.text, backgroundColor: BRAND.tableHead, borderBottom: 0, whiteSpace: 'nowrap' },
          sizeSmall: { paddingTop: 12, paddingBottom: 12 },
        },
      },
      MuiTableRow: {
        styleOverrides: { hover: { '&:hover': { backgroundColor: alpha(button, 0.03) } } },
      },
      MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
      MuiTabs: {
        styleOverrides: { indicator: { backgroundColor: accent, height: 3, borderRadius: 2 } },
      },
      MuiTab: {
        styleOverrides: { root: { textTransform: 'none', fontWeight: 500, '&.Mui-selected': { color: BRAND.text } } },
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 12 } } },
      MuiDialogTitle: {
        styleOverrides: {
          root: {
            fontWeight: 700,
            fontSize: 20,
            paddingBottom: 20,
            position: 'relative',
            '&::after': {
              content: '""', position: 'absolute', left: 24, bottom: 10, width: 36, height: 3,
              borderRadius: 2, backgroundColor: accent,
            },
          },
        },
      },
      MuiDialogActions: { styleOverrides: { root: { padding: '12px 24px 20px' } } },
      MuiMenu: { styleOverrides: { paper: { boxShadow: '0 6px 24px rgba(16,24,40,0.12)', borderRadius: 8 } } },
      MuiAlert: { styleOverrides: { root: { borderRadius: 8 } } },
    },
  });
}

/** The designed look: used before an academy is open, and by academies that have changed nothing. */
export const theme = buildTheme();
