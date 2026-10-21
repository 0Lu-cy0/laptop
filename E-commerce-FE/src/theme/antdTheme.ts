/**
 * antdTheme.ts — Cấu hình theme antd v5 cho MỘT <ConfigProvider> duy nhất,
 * SUY RA từ cùng `tokens.ts` với MUI theme (SPEC mục 3.5).
 *
 * Hiện trạng trước hợp nhất: không có ConfigProvider nào trong src/ —
 * toàn bộ 10 file antd chạy theme mặc định của antd. Việc bọc
 * <ConfigProvider theme={antdTheme}> vào cây provider trong App.tsx
 * thuộc worker W02; file này chỉ định nghĩa và export cấu hình.
 *
 * Mọi giá trị đều import từ `./tokens` — không ghi hex/giá trị mới tại đây
 * (SPEC mục 3.2, cổng nghiệm thu A1/A4 ở mục 5 của SPEC).
 *
 * Ngoại lệ có chủ đích (quyết định 10 của SPEC): `fontSize` antd giữ 14
 * (mặc định antd, cho giao diện dày dữ liệu Table/Form) thay vì 16 như
 * chữ nội dung chính qua MUI/CSS. Đây là hằng số DUY NHẤT trong bộ theme
 * không lấy từ tokens.ts — xem ANTD_FONT_SIZE bên dưới.
 */
import { theme as antdThemeApi } from 'antd';
import type { ThemeConfig } from 'antd';
import { tokens } from './tokens';

const { colors, typography: typoTokens, radius, transitions: transitionTokens } = tokens;

/**
 * Cỡ chữ gốc của antd — ngoại lệ có chủ đích đã ghi trong SPEC (mục 3.5,
 * quyết định 10): ép lên 16 sẽ làm Table/Form của 10 file antd phình và
 * vỡ bố cục đã căn. Chữ nội dung chính của trang vẫn 16px qua MUI/CSS.
 */
const ANTD_FONT_SIZE = 14;

/** Thời lượng motion của antd là chuỗi giây ('0.15s'), suy từ token ms. */
const toSeconds = (ms: number): string => `${ms / 1000}s`;

// ---------------------------------------------------------------------------
// Global token (alias/map token của antd v5) — bảng ánh xạ ở SPEC mục 3.5
// ---------------------------------------------------------------------------
export const antdToken: NonNullable<ThemeConfig['token']> = {
  // Primary — đủ 3 trạng thái tách rõ (main / hover / active)
  colorPrimary: colors.primary.main,
  colorPrimaryHover: colors.primary.hover,
  colorPrimaryActive: colors.primary.dark,
  colorPrimaryBg: colors.primary.bg,
  colorTextLightSolid: colors.primary.contrastText,

  // Trạng thái — khớp token success/warning/error/info của SPEC mục 3.3
  colorSuccess: colors.success.main,
  colorWarning: colors.warning.main,
  colorError: colors.error.main,
  colorInfo: colors.info.main,

  // Chữ
  colorText: colors.text.primary,
  colorTextSecondary: colors.text.secondary,
  colorTextTertiary: colors.text.tertiary,
  colorTextDisabled: colors.text.disabled,

  // Nền — = background.default / background.paper của MUI
  colorBgLayout: colors.background.default,
  colorBgContainer: colors.background.paper,
  colorBgElevated: colors.background.paper,

  // Viền — vòng đầu để CÙNG giá trị cho cả hai token (SPEC mục 3.5):
  // antd vốn dùng colorBorderSecondary cho viền nhạt hơn, nhưng để hai
  // token bằng nhau để giữ nhất quán thị giác với divider của MUI.
  colorBorder: colors.divider,
  colorBorderSecondary: colors.divider,

  // Nền phụ (header Table, khu vực tiết phụ) = surface.variant
  colorFillAlter: colors.surface.variant,

  // Link không được là màu riêng thứ tư — ăn đúng thang primary
  colorLink: colors.primary.main,
  colorLinkHover: colors.primary.hover,
  colorLinkActive: colors.primary.dark,

  // Font — cùng stack Inter với MUI/CSS; mono lấy từ token mono
  fontFamily: typoTokens.fontFamily,
  fontFamilyCode: typoTokens.fontFamilyMono,
  fontSize: ANTD_FONT_SIZE,

  // Radius — theo thang radius của tokens (SPEC mục 3.5)
  borderRadius: radius.md,
  borderRadiusLG: radius.lg,
  borderRadiusSM: radius.sm,
  borderRadiusXS: radius.xs,

  // Shadow — boxShadow = shadow.md, boxShadowSecondary = shadow.sm
  boxShadow: tokens.shadows.md,
  boxShadowSecondary: tokens.shadows.sm,
  boxShadowTertiary: tokens.shadows.lg,

  // Motion — suy từ 3 token transition (150/300/500ms)
  motionDurationFast: toSeconds(transitionTokens.duration.fast),
  motionDurationMid: toSeconds(transitionTokens.duration.normal),
  motionDurationSlow: toSeconds(transitionTokens.duration.slow),

  // Giữ diện mạo antd hiện tại (không chuyển sang wireframe v4)
  wireframe: false,
};

// ---------------------------------------------------------------------------
// Component token — CHỈ hai component SPEC mục 3.5 cho phép khai ở vòng
// hợp nhất đầu tiên; không khai thêm component token nào khác.
// ---------------------------------------------------------------------------
export const antdComponents: NonNullable<ThemeConfig['components']> = {
  Table: {
    headerBg: colors.surface.variant,
    headerColor: colors.text.primary,
  },
  Button: {
    // Diện mạo phẳng khớp MUI — antd không tự đổ bóng xanh cho nút
    primaryShadow: 'none',
    defaultShadow: 'none',
  },
};

/**
 * Cấu hình hoàn chỉnh truyền thẳng vào <ConfigProvider theme={antdTheme}>
 * (W02 wiring). `algorithm` để tường minh là defaultAlgorithm của antd
 * như SPEC mục 3.5 yêu cầu, dù đó cũng là mặc định khi không khai.
 */
export const antdTheme: ThemeConfig = {
  token: antdToken,
  components: antdComponents,
  algorithm: antdThemeApi.defaultAlgorithm,
};

export default antdTheme;
