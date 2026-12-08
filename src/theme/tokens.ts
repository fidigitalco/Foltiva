import { Platform, type TextStyle } from 'react-native';

export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfacePressed: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentPressed: string;
  accentSoft: string;
  onAccent: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  overlay: string;
  tabBar: string;
  input: string;
  shadow: string;
}

const emerald = {
  400: '#34D399',
  500: '#10B981',
  600: '#059669',
  700: '#047857',
};

export const palettes: Record<ColorScheme, ThemeColors> = {
  dark: {
    background: '#0E0F11',
    surface: '#17181B',
    surfaceElevated: '#1E2024',
    surfacePressed: '#25272C',
    border: 'rgba(255,255,255,0.07)',
    borderStrong: 'rgba(255,255,255,0.14)',
    text: '#F4F5F6',
    textSecondary: '#A1A4AB',
    textTertiary: '#6B6F78',
    accent: emerald[400],
    accentPressed: emerald[500],
    accentSoft: 'rgba(52,211,153,0.12)',
    onAccent: '#04130D',
    danger: '#F87171',
    dangerSoft: 'rgba(248,113,113,0.12)',
    warning: '#FBBF24',
    overlay: 'rgba(0,0,0,0.6)',
    tabBar: 'rgba(20,21,24,0.96)',
    input: '#1A1C1F',
    shadow: '#000000',
  },
  light: {
    background: '#F5F5F3',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfacePressed: '#EDEDEA',
    border: 'rgba(15,17,20,0.08)',
    borderStrong: 'rgba(15,17,20,0.16)',
    text: '#111214',
    textSecondary: '#5C6068',
    textTertiary: '#8D9199',
    accent: emerald[600],
    accentPressed: emerald[700],
    accentSoft: 'rgba(5,150,105,0.10)',
    onAccent: '#FFFFFF',
    danger: '#DC2626',
    dangerSoft: 'rgba(220,38,38,0.08)',
    warning: '#D97706',
    overlay: 'rgba(0,0,0,0.4)',
    tabBar: 'rgba(255,255,255,0.97)',
    input: '#FFFFFF',
    shadow: '#1B1D21',
  },
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const;

const fontFamily = Platform.select({ ios: 'System', default: undefined });

const make = (size: number, weight: TextStyle['fontWeight'], lineHeight: number, letterSpacing = 0): TextStyle => ({
  fontFamily,
  fontSize: size,
  fontWeight: weight,
  lineHeight,
  letterSpacing,
});

export const typography = {
  display: make(34, '700', 40, -0.8),
  title: make(28, '700', 34, -0.6),
  heading: make(20, '600', 26, -0.3),
  subheading: make(17, '600', 22, -0.2),
  body: make(16, '400', 22, -0.1),
  bodyStrong: make(16, '600', 22, -0.1),
  callout: make(15, '500', 20, -0.1),
  caption: make(13, '500', 18, 0),
  micro: make(11, '600', 14, 0.6),
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 1.5,
  } satisfies TextStyle,
} as const;

export type Typography = typeof typography;

export interface Theme {
  scheme: ColorScheme;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: Typography;
}

export const buildTheme = (scheme: ColorScheme): Theme => ({
  scheme,
  colors: palettes[scheme],
  spacing,
  radius,
  typography,
});
