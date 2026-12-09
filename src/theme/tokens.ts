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

/**
 * Foltiva palette. Dark is the primary, premium look: near-black green-greys with one emerald
 * accent used sparingly (active states, primary actions). Light mirrors it for system light mode.
 */
export const palettes: Record<ColorScheme, ThemeColors> = {
  dark: {
    background: '#101211',
    surface: '#1C211F',
    surfaceElevated: '#222825',
    surfacePressed: '#2A312E',
    border: '#292F2C',
    borderStrong: '#36403C',
    text: '#F5F6F5',
    textSecondary: '#858B89',
    textTertiary: '#5F6663',
    accent: '#31D6A0',
    accentPressed: '#25B987',
    accentSoft: 'rgba(49,214,160,0.12)',
    onAccent: '#06140F',
    danger: '#F07A72',
    dangerSoft: 'rgba(240,122,114,0.12)',
    warning: '#F2C14E',
    overlay: 'rgba(0,0,0,0.6)',
    tabBar: '#151816',
    input: '#1C211F',
    shadow: '#000000',
  },
  light: {
    background: '#F4F5F4',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfacePressed: '#ECEEED',
    border: '#E2E5E3',
    borderStrong: '#CDD2CF',
    text: '#101211',
    textSecondary: '#5E6563',
    textTertiary: '#8C9290',
    accent: '#0B8C64',
    accentPressed: '#08724F',
    accentSoft: 'rgba(11,140,100,0.10)',
    onAccent: '#FFFFFF',
    danger: '#D63B31',
    dangerSoft: 'rgba(214,59,49,0.08)',
    warning: '#B7791F',
    overlay: 'rgba(0,0,0,0.4)',
    tabBar: '#FFFFFF',
    input: '#FFFFFF',
    shadow: '#1B1D1C',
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
  /** Card faces: tiles and the hero card share these so every card reads as one family. */
  card: 18,
  cardHero: 24,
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
  display: make(32, '700', 38, -0.8),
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
