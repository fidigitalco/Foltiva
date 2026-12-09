/** Curated card backgrounds: deep, rich tones that keep white text legible. */
export const CARD_COLORS = [
  '#10B981', // emerald
  '#0F766E', // teal
  '#2563EB', // blue
  '#4F46E5', // indigo
  '#7C3AED', // violet
  '#DB2777', // pink
  '#DC2626', // red
  '#EA580C', // orange
  '#CA8A04', // amber
  '#65A30D', // lime
  '#334155', // slate
  '#1F2937', // graphite
  '#78350F', // espresso
  '#F5F5F4', // pearl
] as const;

/** Pro: extra card backgrounds. */
export const PRO_CARD_COLORS = [
  '#0EA5E9', // sky
  '#06B6D4', // cyan
  '#14B8A6', // aqua
  '#1E3A8A', // navy
  '#312E81', // midnight
  '#9333EA', // purple
  '#C026D3', // fuchsia
  '#BE123C', // crimson
  '#7F1D1D', // burgundy
  '#F97316', // tangerine
  '#B45309', // bronze
  '#A3A3A3', // silver
  '#3F6212', // olive
  '#14532D', // forest
  '#0C0A09', // onyx
  '#FDE68A', // champagne
] as const;

export const ALL_CARD_COLORS: readonly string[] = [...CARD_COLORS, ...PRO_CARD_COLORS];

export const DEFAULT_CARD_COLOR = CARD_COLORS[0];
