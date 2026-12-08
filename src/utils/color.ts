const clamp = (n: number, min = 0, max = 255) => Math.min(max, Math.max(min, n));

export const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
  let h = hex.replace('#', '').trim();
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  const n = Number.parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return { r: 0, g: 0, b: 0 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};

const toHex = (n: number) => clamp(Math.round(n)).toString(16).padStart(2, '0');

export const rgbToHex = (r: number, g: number, b: number) => `#${toHex(r)}${toHex(g)}${toHex(b)}`;

/** WCAG relative luminance. */
export const luminance = (hex: string): number => {
  const { r, g, b } = hexToRgb(hex);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

export const isLightColor = (hex: string): boolean => luminance(hex) > 0.45;

/** Foreground color for text rendered on top of `background`. */
export const readableOn = (background: string): string => (isLightColor(background) ? '#111214' : '#FFFFFF');

export const shade = (hex: string, amount: number): string => {
  const { r, g, b } = hexToRgb(hex);
  const f = (c: number) => (amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);
  return rgbToHex(f(r), f(g), f(b));
};

export const withAlpha = (hex: string, alpha: number): string => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
};

export const isHexColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
