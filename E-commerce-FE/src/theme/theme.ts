import { createTheme } from '@mui/material/styles';
import type { Shadows } from '@mui/material/styles';
import { tokens } from './tokens';

const { colors, typography: typoTokens, radius, transitions: transitionTokens } = tokens;

const shadows: Shadows = [...createTheme().shadows] as Shadows;
shadows[1] = tokens.shadows.sm;
shadows[2] = tokens.shadows.md;
shadows[3] = tokens.shadows.md;
shadows[4] = tokens.shadows.lg;
shadows[5] = tokens.shadows.lg;
shadows[6] = tokens.shadows.lg;
shadows[7] = tokens.shadows.lg;
shadows[8] = tokens.shadows.lg;
shadows[9] = tokens.shadows.xl;
shadows[10] = tokens.shadows.xl;
shadows[11] = tokens.shadows.xl;
shadows[12] = tokens.shadows.xl;
shadows[13] = tokens.shadows.xl;
shadows[14] = tokens.shadows.xl;
shadows[15] = tokens.shadows.xl;
shadows[16] = tokens.shadows.xl;

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: colors.primary.main,
      dark: colors.primary.dark,
      light: colors.primary.light,
      contrastText: colors.primary.contrastText,
    },
    secondary: {
      main: colors.secondary.main,
      dark: colors.secondary.dark,
      light: colors.secondary.light,
      contrastText: colors.secondary.contrastText,
    },
    error: {
      main: colors.error.main,
      dark: colors.error.dark,
      light: colors.error.light,
      contrastText: colors.error.contrastText,
    },
    success: {
      main: colors.success.main,
      dark: colors.success.dark,
      light: colors.success.light,
      contrastText: colors.success.contrastText,
    },
    warning: {
      main: colors.warning.main,
      dark: colors.warning.dark,
      light: colors.warning.light,
      contrastText: colors.warning.contrastText,
    },
    info: {
      main: colors.info.main,
      dark: colors.info.dark,
      light: colors.info.light,
      contrastText: colors.info.contrastText,
    },
    background: {
      default: colors.background.default,
      paper: colors.background.paper,
    },
    text: {
      primary: colors.text.primary,
      secondary: colors.text.secondary,
      disabled: colors.text.disabled,
    },
    divider: colors.divider,
    common: {
      white: colors.common.white,
      black: colors.common.black,
    },
  },
  typography: {
    fontFamily: typoTokens.fontFamily,
    htmlFontSize: 16,
    fontSize: typoTokens.fontSize,
    fontWeightRegular: typoTokens.fontWeight.regular,
    fontWeightMedium: typoTokens.fontWeight.medium,
    fontWeightBold: typoTokens.fontWeight.bold,
    h1: {
      fontSize: '2.5rem', 
      fontWeight: typoTokens.fontWeight.bold,
      lineHeight: 1.2,
    },
    h2: {
      fontSize: '2rem', 
      fontWeight: typoTokens.fontWeight.bold,
      lineHeight: 1.25,
    },
    h3: {
      fontSize: '1.75rem', 
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: 1.3,
    },
    h4: {
      fontSize: '1.5rem', 
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: 1.35,
    },
    h5: {
      fontSize: '1.25rem', 
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: 1.4,
    },
    h6: {
      fontSize: '1.125rem', 
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: 1.4,
    },
    subtitle1: {
      fontSize: '1rem', 
      fontWeight: typoTokens.fontWeight.regular,
      lineHeight: typoTokens.lineHeight,
    },
    subtitle2: {
      fontSize: '0.875rem', 
      fontWeight: typoTokens.fontWeight.medium,
      lineHeight: typoTokens.lineHeight,
    },
    body1: {
      fontSize: '1rem', 
      fontWeight: typoTokens.fontWeight.regular,
      lineHeight: typoTokens.lineHeight,
    },
    body2: {
      fontSize: '0.875rem', 
      fontWeight: typoTokens.fontWeight.regular,
      lineHeight: typoTokens.lineHeight,
    },
    button: {
      fontSize: '0.875rem', 
      fontWeight: typoTokens.fontWeight.medium,
      lineHeight: typoTokens.lineHeight,
    },
    caption: {
      fontSize: '0.75rem', 
      fontWeight: typoTokens.fontWeight.regular,
      lineHeight: typoTokens.lineHeight,
    },
    overline: {
      fontSize: '0.75rem', 
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: typoTokens.lineHeight,
    },
  },
  shape: {
    borderRadius: radius.md,
  },
  spacing: tokens.spacingUnit,
  breakpoints: {
    values: { ...tokens.breakpoints },
  },
  shadows,
  transitions: {
    duration: {
      shortest: transitionTokens.duration.fast,
      shorter: transitionTokens.duration.normal,
    },
  },
});

export default theme;
