

export interface ColorScale {
  main: string;
  dark: string;
  light: string;
  bg: string;
  contrastText: string;
}

export interface PrimaryScale extends ColorScale {
  hover: string;
}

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
  accent: AccentScale;
  success: ColorScale;
  warning: ColorScale;
  error: ColorScale;
  info: ColorScale;
  background: {
    default: string;
    paper: string;
  };
  surface: {
    variant: string;
  };
  text: {
    primary: string;
    secondary: string;
    tertiary: string;
    disabled: string;
  };
  divider: string;
  borderStrong: string;
  common: {
    white: string;
    black: string;
  };
}

export interface TypographyTokens {
  fontFamily: string;
  fontFamilyMono: string;
  fontWeight: {
    regular: number;
    medium: number;
    semiBold: number;
    bold: number;
  };
  fontSize: number;
  lineHeight: number;
}

export interface RadiusTokens {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  full: number;
}

export interface ShadowTokens {
  sm: string;
  md: string;
  lg: string;
  xl: string;
}

export interface TransitionTokens {
  duration: {
    fast: number;
    normal: number;
    slow: number;
  };
  easing: string;
  css: {
    fast: string;
    normal: string;
    slow: string;
  };
}


export const colors: ColorTokens = {
  primary: {
    main: '#2563EB', 
    dark: '#1E40AF', 
    hover: '#1D4ED8', 
    light: '#60A5FA', 
    bg: '#EFF6FF', 
    contrastText: '#FFFFFF',
  },
  secondary: {
    main: '#BE185D',
    dark: '#9D174D', 
    light: '#EC4899', 
    lighter: '#F9A8D4', 
    bg: '#FDF2F8', 
    contrastText: '#FFFFFF',
  },
  accent: {
    main: '#C2410C', 
    contrastText: '#FFFFFF',
  },
  success: {
    dark: '#166534',
    main: '#15803D', 
    light: '#22C55E', 
    bg: '#F0FDF4',
    contrastText: '#FFFFFF',
  },
  warning: {
    dark: '#92400E', 
    main: '#B45309', 
    light: '#F59E0B', 
    bg: '#FFFBEB',
    contrastText: '#FFFFFF',
  },
  error: {
    dark: '#B91C1C',
    main: '#DC2626', 
    light: '#F87171', 
    bg: '#FEF2F2',
    contrastText: '#FFFFFF',
  },
  info: {
    dark: '#075985',
    main: '#0369A1', 
    light: '#38BDF8', 
    bg: '#F0F9FF',
    contrastText: '#FFFFFF',
  },
  background: {
    default: '#F8FAFC',
    paper: '#FFFFFF',
  },
  surface: {
    variant: '#F1F5F9',
  },
  text: {
    primary: '#1E293B', 
    secondary: '#475569', 
    tertiary: '#64748B', 
    disabled: '#94A3B8', 
  },
  divider: '#E2E8F0',
  borderStrong: '#CBD5E1',
  common: {
    white: '#FFFFFF',
    black: '#000000',
  },
};


export const typography: TypographyTokens = {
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


export const spacingUnit = 8;

export const spacingScale: readonly number[] = [
  0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96,
];


export const radius: RadiusTokens = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
};


export const shadows: ShadowTokens = {
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
  lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
  xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
};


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


export const gradients = {
  primary: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
} as const;


export const breakpoints = {
  xs: 0,
  sm: 600,
  md: 900,
  lg: 1200,
  xl: 1536,
} as const;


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
