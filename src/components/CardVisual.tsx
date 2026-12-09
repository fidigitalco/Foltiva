import { Star } from 'lucide-react-native';
import { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { localeTag } from '@/i18n';
import { useSettingsStore } from '@/store/settingsStore';
import type { Card, CardDesign, Category } from '@/types';
import { formatBalance } from '@/utils/balance';
import { isLightColor, readableOn, shade, withAlpha } from '@/utils/color';
import { initials } from '@/utils/text';
import { radius } from '@/theme/tokens';
import { AppText } from './AppText';
import { CardDesignLayer, designSurfaceColor } from './CardDesignLayer';
import { CategoryIcon } from './CategoryIcon';

type CardLike = Pick<Card, 'name' | 'color' | 'imageUri' | 'logoUri' | 'isFavorite'> & {
  isDemo?: boolean;
  design?: CardDesign;
  icon?: Card['icon'];
  balance?: Card['balance'];
  balanceUnit?: Card['balanceUnit'];
};

interface CardVisualProps {
  card: CardLike;
  category?: Category;
  categoryName: string;
  size?: 'tile' | 'hero' | 'row';
  demoLabel?: string;
}

/**
 * The card face. Uses the user's chosen color with a soft tonal sheen, an optional logo/photo,
 * and a monogram fallback — no third-party merchant logos are bundled.
 */
export const CardVisual = memo(({ card, category, categoryName, size = 'tile', demoLabel }: CardVisualProps) => {
  const design = card.design ?? 'classic';
  const surface = designSurfaceColor(design, card.color);
  const fg = readableOn(surface);
  const light = isLightColor(surface);
  const subtle = withAlpha(fg === '#FFFFFF' ? '#FFFFFF' : '#111214', 0.72);
  const hero = size === 'hero';
  const row = size === 'row';
  const showPhoto = !!card.imageUri && !row;
  const logo = card.logoUri ?? (row ? card.imageUri : null);
  const language = useSettingsStore((s) => s.language);
  const balance =
    card.balance !== null && card.balance !== undefined && !row
      ? formatBalance(card.balance, card.balanceUnit ?? null, localeTag(language))
      : null;
  const onFace = showPhoto ? '#FFFFFF' : fg;

  return (
    <View
      style={[
        styles.card,
        hero ? styles.hero : row ? styles.row : styles.tile,
        { backgroundColor: card.color, borderColor: light ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)' },
      ]}
    >
      {showPhoto ? (
        <>
          <Image source={{ uri: card.imageUri! }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]} />
        </>
      ) : design !== 'classic' ? (
        <CardDesignLayer design={design} color={card.color} />
      ) : (
        <CardDeco color={card.color} light={light} fg={fg} />
      )}

      <View style={styles.top}>
        {logo ? (
          <Image source={{ uri: logo }} style={[styles.logo, hero && styles.logoHero, row && styles.logoRow]} />
        ) : card.icon ? (
          <View
            style={[
              styles.monogram,
              hero && styles.logoHero,
              row && styles.logoRow,
              { backgroundColor: withAlpha(showPhoto ? '#000000' : fg, showPhoto ? 0.35 : 0.14) },
            ]}
          >
            <CategoryIcon name={card.icon} size={hero ? 26 : row ? 13 : 18} color={onFace} />
          </View>
        ) : (
          <View
            style={[
              styles.monogram,
              hero && styles.logoHero,
              row && styles.logoRow,
              { backgroundColor: withAlpha(showPhoto ? '#000000' : fg, showPhoto ? 0.35 : 0.14) },
            ]}
          >
            <AppText
              variant={hero ? 'subheading' : 'caption'}
              color={showPhoto ? '#FFFFFF' : fg}
              style={styles.monoText}
            >
              {initials(card.name)}
            </AppText>
          </View>
        )}
        <View style={styles.badges}>
          {card.isDemo && demoLabel && !row ? (
            <View
              style={[styles.demo, { backgroundColor: withAlpha(showPhoto ? '#000000' : fg, showPhoto ? 0.35 : 0.14) }]}
            >
              <AppText variant="micro" color={onFace} style={styles.demoText}>
                {demoLabel.toUpperCase()}
              </AppText>
            </View>
          ) : null}
          {card.isFavorite && !row ? (
            <View
              style={[
                styles.fav,
                hero && styles.favHero,
                { backgroundColor: withAlpha(showPhoto ? '#000000' : fg, showPhoto ? 0.35 : 0.14) },
              ]}
            >
              <Star size={hero ? 15 : 12} color={onFace} fill={onFace} />
            </View>
          ) : null}
        </View>
      </View>

      {row ? null : (
        <View style={styles.bottomRow}>
          <View style={[styles.bottom, styles.flex]}>
            <AppText
              variant={hero ? 'title' : 'subheading'}
              color={showPhoto ? '#FFFFFF' : fg}
              numberOfLines={1}
              style={showPhoto ? styles.shadowText : undefined}
            >
              {card.name || ' '}
            </AppText>
            <View style={styles.catRow}>
              {category ? (
                <CategoryIcon name={category.icon} size={hero ? 14 : 12} color={showPhoto ? '#FFFFFFCC' : subtle} />
              ) : null}
              <AppText
                variant="caption"
                color={showPhoto ? '#FFFFFFCC' : subtle}
                numberOfLines={1}
                style={styles.catText}
              >
                {categoryName}
              </AppText>
            </View>
          </View>
          {balance ? (
            <AppText
              variant={hero ? 'heading' : 'callout'}
              color={onFace}
              numberOfLines={1}
              style={[styles.balance, showPhoto ? styles.shadowText : undefined]}
            >
              {balance}
            </AppText>
          ) : null}
        </View>
      )}
    </View>
  );
});
CardVisual.displayName = 'CardVisual';

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'space-between' },
  tile: { aspectRatio: 1.586, borderRadius: radius.card, padding: 14 },
  hero: { aspectRatio: 1.586, borderRadius: radius.cardHero, padding: 22 },
  row: { width: 56, height: 38, borderRadius: 8, padding: 0, alignItems: 'center', justifyContent: 'center' },
  /* Decoration: two oversized rounded "cards" leaning in from the top-right, echoing the logo. */
  decoA: {
    position: 'absolute',
    width: '78%',
    height: '120%',
    borderRadius: 40,
    right: '-34%',
    top: '-58%',
    transform: [{ rotate: '-24deg' }],
  },
  decoB: {
    position: 'absolute',
    width: '78%',
    height: '120%',
    borderRadius: 40,
    right: '-48%',
    top: '-22%',
    borderWidth: 1.5,
    transform: [{ rotate: '-24deg' }],
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  monogram: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  monoText: { fontWeight: '700', letterSpacing: 0.5 },
  logo: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#FFFFFF' },
  logoHero: { width: 48, height: 48, borderRadius: 14 },
  logoRow: { width: 22, height: 22, borderRadius: 6 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  demo: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  demoText: { fontSize: 9, lineHeight: 11, letterSpacing: 0.8 },
  fav: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  favHero: { width: 32, height: 32, borderRadius: 16 },
  flex: { flex: 1 },
  bottom: { gap: 2 },
  bottomRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  balance: { fontWeight: '700', maxWidth: '50%', fontVariant: ['tabular-nums'] },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  catText: { fontSize: 12, letterSpacing: 0.1 },
  shadowText: { textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
});

/** Subtle geometric decoration for classic cards, tinted from the card's own color. */
const CardDeco = ({ color, light, fg }: { color: string; light: boolean; fg: string }) => (
  <>
    <View style={[styles.decoA, { backgroundColor: shade(color, light ? -0.05 : 0.09) }]} />
    <View style={[styles.decoB, { borderColor: withAlpha(fg, 0.1) }]} />
  </>
);
