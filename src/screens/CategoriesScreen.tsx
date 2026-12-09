import { useRouter } from 'expo-router';
import { Settings2 } from 'lucide-react-native';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { CategoryIcon } from '@/components/CategoryIcon';
import { IconButton } from '@/components/IconButton';
import { PressableScale } from '@/components/PressableScale';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { plural } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import { withAlpha } from '@/utils/color';

export const CategoriesScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, radius } = useTheme();
  const cards = useWalletStore((s) => s.cards);
  const { categories, label } = useCategories();

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    cards.forEach((c) => {
      map[c.categoryId] = (map[c.categoryId] ?? 0) + 1;
    });
    return map;
  }, [cards]);

  const columns = width >= 700 ? 3 : 2;
  const tile = (Math.min(width, 1000) - 40 - 12 * (columns - 1)) / columns;

  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: 40, paddingHorizontal: 20, gap: 20 }}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <AppText variant="display" accessibilityRole="header">
              {t('categories.title')}
            </AppText>
            <AppText variant="callout" color="textSecondary">
              {t('categories.subtitle')}
            </AppText>
          </View>
          <IconButton
            icon={Settings2}
            onPress={() => router.push('/categories/manage')}
            label={t('categories.manage')}
          />
        </View>

        <View style={styles.grid}>
          {categories.map((c, i) => {
            const count = counts[c.id] ?? 0;
            return (
              <Animated.View
                key={c.id}
                entering={FadeInDown.delay(Math.min(i, 10) * 30).duration(300)}
                style={{ width: tile }}
              >
                <PressableScale
                  onPress={() => {
                    haptics.light();
                    router.push({ pathname: '/category/[id]', params: { id: c.id } });
                  }}
                  accessibilityLabel={`${label(c)}, ${plural(t, 'categories.count', count)}`}
                  style={[
                    styles.tile,
                    { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.xl },
                  ]}
                >
                  <View style={[styles.icon, { backgroundColor: withAlpha(c.color, 0.16), borderRadius: radius.md }]}>
                    <CategoryIcon name={c.icon} size={22} color={c.color} />
                  </View>
                  <View style={styles.tileText}>
                    <AppText variant="bodyStrong" numberOfLines={1}>
                      {label(c)}
                    </AppText>
                    <AppText variant="caption" color={count ? 'textSecondary' : 'textTertiary'}>
                      {plural(t, 'categories.count', count)}
                    </AppText>
                  </View>
                </PressableScale>
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    padding: 16,
    gap: 18,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 128,
    justifyContent: 'space-between',
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tileText: { gap: 2 },
});
