import Svg, { G, Rect } from 'react-native-svg';

interface KardlyLogoProps {
  size: number;
  /** Show the graphite app tile behind the mark (default). */
  tile?: boolean;
}

const BG = '#0E0F11';
const CARD = { x: 470, y: 432, width: 380, height: 160, rx: 54 } as const;

/**
 * The Kardly mark: a "K" built from cards — a white card on edge and two emerald cards
 * fanned from it. Same geometry as assets/brand (see scripts/generate-brand.py).
 * The gap between the stacked cards is drawn in the tile color, so the tile is required
 * for the cut-out to read; without it the cards simply overlap.
 */
export const KardlyLogo = ({ size, tile = true }: KardlyLogoProps) => (
  <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityRole="image" accessibilityLabel="Kardly">
    {tile ? <Rect width={1024} height={1024} rx={230} fill={BG} /> : null}
    <G transform="translate(-22 0)">
      <Rect x={268} y={232} width={160} height={560} rx={54} fill="#F4F5F6" />
      <Rect {...CARD} fill="#10B981" transform="rotate(42 520 512)" />
      {/* The stroke straddles the edge: it carves the gap outside, and the fill below restores the card. */}
      <Rect
        {...CARD}
        fill="#34D399"
        stroke={tile ? BG : 'transparent'}
        strokeWidth={tile ? 48 : 0}
        transform="rotate(-42 520 512)"
      />
      <Rect {...CARD} fill="#34D399" transform="rotate(-42 520 512)" />
      <Rect x={630} y={476} width={180} height={26} rx={13} fill={BG} opacity={0.16} transform="rotate(-42 520 512)" />
    </G>
  </Svg>
);
