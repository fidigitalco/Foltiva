import Svg, { G, Rect } from 'react-native-svg';

interface AppLogoProps {
  size: number;
  /** Show the graphite app tile behind the mark (default). */
  tile?: boolean;
}

const BG = '#0E0F11';
const GAP = 24;
const STEM = { x: 300, y: 232, width: 160, height: 560, rx: 54 } as const;
const TOP = { x: 380, y: 232, width: 420, height: 160, rx: 54 } as const;
const MID = { x: 380, y: 480, width: 310, height: 150, rx: 54 } as const;

/**
 * The app mark: an "F" built from cards — a white card on edge (stem) and two emerald cards
 * laid across it. Same geometry as assets/brand (see scripts/generate-brand.py).
 * The gap around the arms is drawn in the tile color, so it only shows with the tile.
 */
export const AppLogo = ({ size, tile = true }: AppLogoProps) => (
  <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityRole="image" accessibilityLabel="Foltiva">
    {tile ? <Rect width={1024} height={1024} rx={230} fill={BG} /> : null}
    <G transform="translate(-38 0)">
      <Rect {...STEM} fill="#F4F5F6" />
      {/* The stroke straddles each arm's edge: it carves the gap, and the fill on top restores the card. */}
      {tile ? (
        <>
          <Rect {...MID} fill={BG} stroke={BG} strokeWidth={GAP * 2} />
          <Rect {...TOP} fill={BG} stroke={BG} strokeWidth={GAP * 2} />
        </>
      ) : null}
      <Rect {...MID} fill="#10B981" />
      <Rect {...TOP} fill="#34D399" />
      <Rect x={600} y={298} width={150} height={26} rx={13} fill={BG} opacity={0.16} />
    </G>
  </Svg>
);
