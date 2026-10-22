import { theme as antdThemeApi } from 'antd';
import type { ThemeConfig } from 'antd';
import { tokens } from './tokens';

const { colors, typography: typoTokens, radius, transitions: transitionTokens } = tokens;

const ANTD_FONT_SIZE = 14;

const toSeconds = (ms: number): string => `${ms / 1000}s`;

export const antdToken: NonNullable<ThemeConfig['token']> = {
  colorPrimary: colors.primary.main,
  colorPrimaryHover: colors.primary.hover,
  colorPrimaryActive: colors.primary.dark,
  colorPrimaryBg: colors.primary.bg,
  colorTextLightSolid: colors.primary.contrastText,

  colorSuccess: colors.success.main,
  colorWarning: colors.warning.main,
  colorError: colors.error.main,
  colorInfo: colors.info.main,

  colorText: colors.text.primary,
  colorTextSecondary: colors.text.secondary,
  colorTextTertiary: colors.text.tertiary,
  colorTextDisabled: colors.text.disabled,

  colorBgLayout: colors.background.default,
  colorBgContainer: colors.background.paper,
  colorBgElevated: colors.background.paper,

  colorBorder: colors.divider,
  colorBorderSecondary: colors.divider,

  colorFillAlter: colors.surface.variant,

  colorLink: colors.primary.main,
  colorLinkHover: colors.primary.hover,
  colorLinkActive: colors.primary.dark,

  fontFamily: typoTokens.fontFamily,
  fontFamilyCode: typoTokens.fontFamilyMono,
  fontSize: ANTD_FONT_SIZE,

  borderRadius: radius.md,
  borderRadiusLG: radius.lg,
  borderRadiusSM: radius.sm,
  borderRadiusXS: radius.xs,

  boxShadow: tokens.shadows.md,
  boxShadowSecondary: tokens.shadows.sm,
  boxShadowTertiary: tokens.shadows.lg,

  motionDurationFast: toSeconds(transitionTokens.duration.fast),
  motionDurationMid: toSeconds(transitionTokens.duration.normal),
  motionDurationSlow: toSeconds(transitionTokens.duration.slow),

  wireframe: false,
};

export const antdComponents: NonNullable<ThemeConfig['components']> = {
  Table: {
    headerBg: colors.surface.variant,
    headerColor: colors.text.primary,
  },
  Button: {
    primaryShadow: 'none',
    defaultShadow: 'none',
  },
};

export const antdTheme: ThemeConfig = {
  token: antdToken,
  components: antdComponents,
  algorithm: antdThemeApi.defaultAlgorithm,
};

export default antdTheme;
