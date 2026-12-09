import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Rect } from 'react-native-svg';

import { AppText } from './AppText';

interface AppLogoProps {
  size: number;
  /** Show the light app tile behind the mark (default). */
  tile?: boolean;
}

const TILE = '#F4F5F6';
const FRONT = 'rotate(7 555 395)';

/**
 * The app mark: a wallet with two bank-style cards tucked into it (a dark card behind, an
 * emerald card with a chip in front). Same geometry as assets/brand (see scripts/generate-brand.py).
 */
export const AppLogo = ({ size, tile = true }: AppLogoProps) => (
  <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityRole="image" accessibilityLabel="Foltiva">
    {tile ? <Rect width={1024} height={1024} rx={230} fill={TILE} /> : null}
    <G>
      <Rect x={255} y={215} width={450} height={290} rx={46} fill="#0E0F11" transform="rotate(-9 480 360)" />
      <Rect x={320} y={250} width={470} height={290} rx={46} fill="#34D399" transform={FRONT} />
      <Rect x={390} y={300} width={100} height={76} rx={16} fill="#F6D77A" transform={FRONT} />
      <Rect x={390} y={334} width={100} height={8} rx={4} fill="#B8892B" opacity={0.55} transform={FRONT} />
      <Rect x={436} y={300} width={8} height={76} rx={4} fill="#B8892B" opacity={0.55} transform={FRONT} />
      <Rect x={190} y={430} width={644} height={385} rx={92} fill="#10B981" />
      <Rect x={232} y={472} width={560} height={8} rx={4} fill="#FFFFFF" opacity={0.32} />
      <Rect x={600} y={540} width={280} height={172} rx={78} fill="#0B8A60" />
      <Circle cx={790} cy={626} r={30} fill="#F4F5F6" />
    </G>
  </Svg>
);

/** App icon plus the "Foltiva" wordmark, as used in the wallet header. */
export const BrandLockup = ({ size = 30 }: { size?: number }) => (
  <View style={styles.lockup} accessibilityRole="header" accessibilityLabel="Foltiva">
    <AppLogo size={size} />
    <AppText variant="heading" style={styles.wordmark}>
      Foltiva
    </AppText>
  </View>
);

const styles = StyleSheet.create({
  lockup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmark: { fontWeight: '700', letterSpacing: -0.6 },
});
