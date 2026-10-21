/**
 * tokens.ts — NGUỒN SỰ THẬT DUY NHẤT cho mọi giá trị trình bày của frontend
 * testbed (màu, font, spacing, radius, shadow, transition).
 *
 * Nguồn pháp lý: SPEC hợp nhất giao diện testbed NCKH
 * (~/workspace/nckh/SPEC_Hop_nhat_giao_dien_testbed.md, mục 3.2–3.5;
 * cả 12 quyết định ở đầu SPEC làm theo phương án [đề xuất]).
 *
 * LUẬT SỬA TOKEN (SPEC mục 3.2 — áp dụng cho cả khối :root trong index.css):
 *   1. Sửa giá trị ở file này TRƯỚC.
 *   2. Cập nhật bản gương `:root` trong `src/index.css` trong CÙNG một commit
 *      (giữ nguyên tên biến CSS hiện tại). Hai phía lệch nhau là lỗi,
 *      không phải "đang chuyển đổi".
 *   3. `theme.ts` (MUI) và `antdTheme.ts` (antd) chỉ ĐƯỢC import giá trị từ
 *      file này — không tự ghi hex/giá trị mới.
 *   4. Component không dùng hex thô: chỉ dùng token semantic ở đây
 *      (qua MUI palette, antd token hoặc CSS variables gương).
 *
 * Quy ước tương phản (WCAG, SPEC mục 3.3): tỉ lệ ghi trong comment là của màu
 * đó với nền trắng (đồng thời là chữ trắng trên nền màu đó); ngưỡng AA cho
 * chữ thường là 4.5:1. Biến thể `light` của primary/secondary và các màu
 * trạng thái CHỈ làm nền/đổ khối/icon — chữ trạng thái luôn là `main`/`dark`.
 */

// ---------------------------------------------------------------------------
// Kiểu token
// ---------------------------------------------------------------------------

/** Bộ màu có đủ các bậc main/dark/light/bg + chữ tương phản đi kèm. */
export interface ColorScale {
  /** Màu chính — dùng làm chữ/nút (đều đạt AA ≥ 4.5:1 với chữ trắng). */
  main: string;
  /** Bậc đậm — chữ trên nền tint `bg`, trạng thái active/pressed. */
  dark: string;
  /** Bậc sáng — CHỈ nền/đổ khối/icon, cấm làm màu chữ trên nền trắng. */
  light: string;
  /** Nền tint rất nhạt đi kèm thang màu này. */
  bg: string;
  /** Màu chữ đặt trên nền `main`. */
  contrastText: string;
}

/** Thang primary có thêm bậc hover tách riêng (antd cần đủ 3 trạng thái). */
export interface PrimaryScale extends ColorScale {
  /** Trạng thái hover — blue-700, nằm giữa main và dark. */
  hover: string;
}

/** Thang secondary có thêm bậc lighter (pink-200 kế thừa từ index.css). */
export interface SecondaryScale extends ColorScale {
  lighter: string;
}

export interface AccentScale {
  main: string;
  contrastText: string;
}

export interface ColorTokens {
  primary: PrimaryScale;
  secondary: SecondaryScale;
  /** Tuỳ chọn theo quyết định 11 của SPEC: giá khuyến mãi / CTA phụ. */
  accent: AccentScale;
  success: ColorScale;
  warning: ColorScale;
  error: ColorScale;
  info: ColorScale;
  background: {
    /** Nền trang — MUI `background.default` / antd `colorBgLayout`. */
    default: string;
    /** Mặt thẻ/panel — MUI `background.paper` / antd `colorBgContainer`. */
    paper: string;
  };
  surface: {
    /** Nền phụ: header bảng, skeleton, khu vực tiết phụ (slate-100). */
    variant: string;
  };
  text: {
    primary: string;
    secondary: string;
    /** Chú thích phụ/chữ lớn — đây là text.secondary CŨ (#64748B) giáng cấp. */
    tertiary: string;
    /** CHỈ cho trạng thái disabled (WCAG miễn trừ) — cấm dùng cho nội dung. */
    disabled: string;
  };
  /** Viền/divider chung (slate-200). */
  divider: string;
  /** Viền đậm hơn một nấc (slate-300) khi viền là dấu hiệu nhận biết chính. */
  borderStrong: string;
  common: {
    white: string;
    black: string;
  };
}

export interface TypographyTokens {
  /** Stack font chính: Inter trước, Roboto fallback thứ 2 (SPEC mục 3.4). */
  fontFamily: string;
  /** Stack font mã nguồn — giữ nguyên từ index.css. */
  fontFamilyMono: string;
  fontWeight: {
    regular: number;
    /** Nhãn, nút. */
    medium: number;
    /** Tiêu đề thẻ. */
    semiBold: number;
    /** Tiêu đề trang, giá. */
    bold: number;
  };
  /** Cỡ chữ gốc cho nội dung (px). */
  fontSize: number;
  /** Line-height cho chữ nội dung. */
  lineHeight: number;
}

export interface RadiusTokens {
  /** 4px = 0.25rem */
  xs: number;
  /** 6px = 0.375rem */
  sm: number;
  /** 8px = 0.5rem — bậc GỐC: MUI shape.borderRadius / antd borderRadius. */
  md: number;
  /** 12px = 0.75rem */
  lg: number;
  /** 16px = 1rem */
  xl: number;
  /** 9999px — bo tròn hoàn toàn (pill/avatar). */
  full: number;
}

export interface ShadowTokens {
  sm: string;
  md: string;
  lg: string;
  xl: string;
}

export interface TransitionTokens {
  /** Thời lượng (ms): fast 150 / normal 300 / slow 500. */
  duration: {
    fast: number;
    normal: number;
    slow: number;
  };
  easing: string;
  /** Chuỗi CSS đầy đủ — bản gương của --transition-* trong index.css. */
  css: {
    fast: string;
    normal: string;
    slow: string;
  };
}

// ---------------------------------------------------------------------------
// Màu (SPEC mục 3.3)
// ---------------------------------------------------------------------------

export const colors: ColorTokens = {
  primary: {
    main: '#2563EB', // 5.17:1 — kế thừa CSS vars, bác #1976D2 (4.60:1, sát ngưỡng)
    dark: '#1E40AF', // 8.72:1 — active/pressed, chữ-link trên nền tint
    hover: '#1D4ED8', // 6.70:1 — blue-700, mới suy ra để tách hover khỏi active
    light: '#60A5FA', // 2.54:1 — CHỈ nền/đổ khối, cấm làm màu chữ trên trắng
    bg: '#EFF6FF', // blue-50 — cặp với primary.dark làm chữ đạt 8.01:1
    contrastText: '#FFFFFF',
  },
  secondary: {
    // Thăng cấp từ --secondary-dark cũ (#BE185D, 6.04:1); main cũ #EC4899
    // chỉ đạt 3.53:1 nên giáng xuống light.
    main: '#BE185D',
    dark: '#9D174D', // pink-800, cùng thang với main
    light: '#EC4899', // main cũ — CHỈ nền/đổ khối
    lighter: '#F9A8D4', // pink-200, kế thừa nguyên giá trị cũ của --secondary-light
    bg: '#FDF2F8', // pink-50 — nền tint suy ra cùng thang (SPEC không chốt riêng)
    contrastText: '#FFFFFF',
  },
  accent: {
    main: '#C2410C', // 5.18:1 — từ Accent #EA580C của skill, đã đậm hoá một bậc
    contrastText: '#FFFFFF',
  },
  // Ba mức SAFE/WARN/BLOCK của trang giám sát Cascade sau này ăn đúng
  // success/warning/error ở đây (kèm icon + nhãn chữ) — không đẻ bộ màu thứ hai.
  success: {
    dark: '#166534',
    main: '#15803D', // 5.02:1
    light: '#22C55E', // CHỈ đổ khối/icon
    bg: '#F0FDF4',
    contrastText: '#FFFFFF',
  },
  warning: {
    dark: '#92400E', // 7.09:1 — chữ trên nền tint bg
    main: '#B45309', // 5.02:1
    light: '#F59E0B', // màu warning CŨ — CHỈ đổ khối/icon, cấm làm chữ
    bg: '#FFFBEB',
    contrastText: '#FFFFFF',
  },
  error: {
    dark: '#B91C1C',
    main: '#DC2626', // 4.83:1 — Destructive đồng thuận trong các palette skill
    light: '#F87171', // CHỈ đổ khối/icon
    bg: '#FEF2F2',
    contrastText: '#FFFFFF',
  },
  info: {
    dark: '#075985',
    main: '#0369A1', // 5.93:1 — khác họ xanh primary đủ rõ để không nhầm link
    light: '#38BDF8', // CHỈ đổ khối/icon
    bg: '#F0F9FF',
    contrastText: '#FFFFFF',
  },
  background: {
    // Hai giá trị cũ của index.css, GÁN LẠI VAI TRÒ theo quy ước MUI/antd
    // (SPEC quyết định 9): trước đây --background=#FFFFFF, --surface=#F8FAFC.
    default: '#F8FAFC',
    paper: '#FFFFFF',
  },
  surface: {
    variant: '#F1F5F9',
  },
  text: {
    primary: '#1E293B', // 14.63:1 trên trắng
    secondary: '#475569', // 7.58:1 — đổi từ #64748B cũ (4.55:1 trên nền trang)
    tertiary: '#64748B', // giá trị secondary cũ, giáng cấp cho chú thích/chữ lớn
    disabled: '#94A3B8', // 2.56:1 — chỉ trạng thái disabled
  },
  divider: '#E2E8F0',
  borderStrong: '#CBD5E1',
  common: {
    white: '#FFFFFF',
    black: '#000000',
  },
};

// ---------------------------------------------------------------------------
// Typography (SPEC mục 3.4)
// ---------------------------------------------------------------------------

export const typography: TypographyTokens = {
  // Giữ nguyên phần đuôi system-fallback của index.css, chốt Inter lên đầu
  // và Roboto thứ hai. Điều kiện kèm theo (việc của W02): nạp Google Fonts
  // Inter 400;500;600;700 thật vào public/index.html — thiếu bước đó token
  // này chỉ là khai báo, chữ vẫn rơi về font hệ thống.
  fontFamily:
    '"Inter", "Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  fontFamilyMono:
    'source-code-pro, Menlo, Monaco, Consolas, "Courier New", monospace',
  fontWeight: {
    regular: 400,
    medium: 500,
    semiBold: 600,
    bold: 700,
  },
  fontSize: 16,
  lineHeight: 1.5,
};

// ---------------------------------------------------------------------------
// Spacing (SPEC mục 3.5) — đơn vị gốc 8px, khớp MUI theme.spacing(1)
// ---------------------------------------------------------------------------

/** Đơn vị spacing gốc (px). */
export const spacingUnit = 8;

/**
 * Thang spacing đầy đủ (px): bội số 4 cho nấc nhỏ (mật độ admin),
 * bội số 8 từ 16 trở lên. Phía CSS dùng các biến --sp-<px> rút gọn
 * (--sp-4, --sp-8, --sp-12, --sp-16, --sp-24, --sp-32, --sp-48, --sp-64);
 * phía MUI dùng spacing() như thông thường — một thang, hai mật độ sử dụng.
 */
export const spacingScale: readonly number[] = [
  0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96,
];

// ---------------------------------------------------------------------------
// Radius (SPEC mục 3.5) — gốc 8px, giữ nguyên thang của index.css (đơn vị px)
// ---------------------------------------------------------------------------

export const radius: RadiusTokens = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
};

// ---------------------------------------------------------------------------
// Shadow (SPEC mục 3.5) — giữ nguyên 4 giá trị của index.css làm chuẩn.
// MUI có 25 cấp elevation: theme.ts neo 4 mốc này (shadows[1]=sm,
// [2..3]=md, [4..8]=lg, [9..16]=xl), các cấp còn lại giữ mặc định MUI.
// ---------------------------------------------------------------------------

export const shadows: ShadowTokens = {
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
  lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
  xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
};

// ---------------------------------------------------------------------------
// Transition (SPEC mục 3.5) — giữ nguyên 3 token đang có trong index.css.
// Chuyển động phức tạp tiếp tục dùng framer-motion đã có trong dự án.
// ---------------------------------------------------------------------------

export const transitions: TransitionTokens = {
  duration: {
    fast: 150,
    normal: 300,
    slow: 500,
  },
  easing: 'ease-in-out',
  css: {
    fast: '150ms ease-in-out',
    normal: '300ms ease-in-out',
    slow: '500ms ease-in-out',
  },
};

// ---------------------------------------------------------------------------
// Gradient — giữ nguyên giá trị --primary-gradient hiện tại của index.css.
// SPEC mục 7 điểm 13 ghi đây là điểm mở của W2 (bảng token chưa có gradient):
// file này chốt theo phương án "định nghĩa thành token chính thức" để
// Footer và Login/Register (đang hard-code cùng gradient này độc lập nhau)
// cùng ăn một nguồn. LƯU Ý tương phản: chữ trắng trên đầu gradient #667eea
// chỉ đạt 3.66:1 — chỉ dùng cho chữ LỚN, không dùng cho chữ thường.
// ---------------------------------------------------------------------------

export const gradients = {
  primary: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
} as const;

// ---------------------------------------------------------------------------
// Breakpoints — SPEC không đổi breakpoints; giữ nguyên mặc định của MUI
// (ghi rõ tại đây để mọi phía tra cùng một chỗ, không phải giá trị mới).
// ---------------------------------------------------------------------------

export const breakpoints = {
  xs: 0,
  sm: 600,
  md: 900,
  lg: 1200,
  xl: 1536,
} as const;

// ---------------------------------------------------------------------------
// Gộp toàn bộ token — điểm truy cập duy nhất cho theme.ts / antdTheme.ts
// ---------------------------------------------------------------------------

export const tokens = {
  colors,
  typography,
  spacingUnit,
  spacingScale,
  radius,
  shadows,
  transitions,
  gradients,
  breakpoints,
} as const;

export type Tokens = typeof tokens;

export default tokens;
