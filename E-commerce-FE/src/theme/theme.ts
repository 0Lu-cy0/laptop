/**
 * theme.ts — MUI theme của frontend testbed, SUY RA từ `tokens.ts`.
 *
 * File này thay cho theme đang khai báo nội tuyến trong `src/App.tsx`
 * (primary #1976d2 / secondary #dc004e / font Roboto — thực chất là mặc định
 * của MUI). Việc wiring vào App.tsx (ThemeProvider) thuộc worker W02;
 * file này chỉ định nghĩa và export theme.
 *
 * Mọi giá trị đều import từ `./tokens` — không ghi hex/giá trị mới tại đây
 * (SPEC mục 3.2, cổng nghiệm thu A1 ở mục 5 của SPEC).
 *
 * Ghi chú phạm vi (SPEC mục 3.3–3.5):
 * - `accent` và `text.tertiary` KHÔNG có slot tương ứng trong palette chuẩn
 *   của MUI 5 nên chỉ sống trong tokens.ts (component tự viết/CSS vars dùng);
 *   không khai module augmentation trong đợt hợp nhất này.
 * - `fontFamilyMono` cũng chỉ ở tokens.ts — MUI 5 không có slot mono chuẩn.
 * - SPEC không yêu cầu MUI component overrides nào (component token ở
 *   mục 3.5 là của antd — xem antdTheme.ts), nên theme này không có khoá
 *   `components:`; giữ ghi đè ở mức tối thiểu đúng như SPEC.
 */
import { createTheme } from '@mui/material/styles';
import type { Shadows } from '@mui/material/styles';
import { tokens } from './tokens';

const { colors, typography: typoTokens, radius, transitions: transitionTokens } = tokens;

// ---------------------------------------------------------------------------
// Shadows: neo 4 mốc của tokens vào thang 25 cấp của MUI (SPEC mục 3.5):
// shadows[1] = sm, shadows[2..3] = md, shadows[4..8] = lg, shadows[9..16] = xl.
// Các cấp còn lại (0, 17–24) GIỮ NGUYÊN mặc định của MUI — SPEC không ép
// MUI bỏ thang elevation của nó.
// ---------------------------------------------------------------------------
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
    // Thang chữ KHAI RÕ, rút gọn theo SPEC mục 3.4: giao diện shop/admin
    // thực tế dùng từ h4 trở xuống; h1–h3 vẫn định nghĩa nhưng hạ về cỡ
    // dùng được (mặc định MUI h1 = 6rem/96px là quá khổ cho bề mặt này).
    // Mọi cỡ nội dung ≥ 12px, line-height nội dung = 1.5.
    h1: {
      fontSize: '2.5rem', // 40px
      fontWeight: typoTokens.fontWeight.bold,
      lineHeight: 1.2,
    },
    h2: {
      fontSize: '2rem', // 32px
      fontWeight: typoTokens.fontWeight.bold,
      lineHeight: 1.25,
    },
    h3: {
      fontSize: '1.75rem', // 28px
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: 1.3,
    },
    h4: {
      fontSize: '1.5rem', // 24px
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: 1.35,
    },
    h5: {
      fontSize: '1.25rem', // 20px
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: 1.4,
    },
    h6: {
      fontSize: '1.125rem', // 18px
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: 1.4,
    },
    subtitle1: {
      fontSize: '1rem', // 16px
      fontWeight: typoTokens.fontWeight.regular,
      lineHeight: typoTokens.lineHeight,
    },
    subtitle2: {
      fontSize: '0.875rem', // 14px
      fontWeight: typoTokens.fontWeight.medium,
      lineHeight: typoTokens.lineHeight,
    },
    body1: {
      fontSize: '1rem', // 16px
      fontWeight: typoTokens.fontWeight.regular,
      lineHeight: typoTokens.lineHeight,
    },
    body2: {
      fontSize: '0.875rem', // 14px
      fontWeight: typoTokens.fontWeight.regular,
      lineHeight: typoTokens.lineHeight,
    },
    button: {
      fontSize: '0.875rem', // 14px — nhãn/nút dùng weight medium (SPEC 3.4)
      fontWeight: typoTokens.fontWeight.medium,
      lineHeight: typoTokens.lineHeight,
      // textTransform giữ mặc định của MUI: SPEC không yêu cầu đổi.
    },
    caption: {
      fontSize: '0.75rem', // 12px — cỡ nhỏ nhất được phép cho nội dung
      fontWeight: typoTokens.fontWeight.regular,
      lineHeight: typoTokens.lineHeight,
    },
    overline: {
      fontSize: '0.75rem', // 12px
      fontWeight: typoTokens.fontWeight.semiBold,
      lineHeight: typoTokens.lineHeight,
    },
  },
  shape: {
    // 8px — thay đổi có chủ đích so với mặc định 4 của MUI để khớp
    // --radius-md của lớp CSS vars (SPEC mục 3.5).
    borderRadius: radius.md,
  },
  spacing: tokens.spacingUnit,
  breakpoints: {
    // Giữ nguyên mặc định MUI (SPEC không đổi) — giá trị lấy từ tokens.ts.
    values: { ...tokens.breakpoints },
  },
  shadows,
  transitions: {
    duration: {
      // SPEC mục 3.5: shortest = fast (150ms), shorter = normal (300ms).
      // Các thời lượng còn lại giữ mặc định của MUI.
      shortest: transitionTokens.duration.fast,
      shorter: transitionTokens.duration.normal,
    },
  },
});

export default theme;
