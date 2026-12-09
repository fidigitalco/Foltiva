import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus, WalletCards } from 'lucide-react-native';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { CardTile } from '@/components/CardTile';
import { CategoryIcon } from '@/components/CategoryIcon';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { canAddCard, countLimitedCards } from '@/entitlements/plans';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { plural } from '@/i18n';
import { useEntitlementStore } from '@/store/entitlementStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { SortMode } from '@/types';
import { sortCards } from '@/utils/cardQuery';
import { withAlpha } from '@/utils/color';

export const CategoryCardsScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { radius } = useTheme();
  const { byId, label } = useCategories();
  const all = useWalletStore((s) => s.cards);
  const sort = useSettingsStore((s) => s.sort);
  const setSort = useSettingsStore((s) => s.setSort);
  const category = byId[id];
  const cards = useMemo(
    () =>
      sortCards(
        all.filter((c) => c.categoryId === id),
        sort,
      ),
    [all, id, sort],
  );

  const columns = width >= 700 ? 3 : 2;
  const tile = (Math.min(width, 1000) - 40 - 12 * (columns - 1)) / columns;

  const add = () => {
    const { cards } = useWalletStore.getState();
    if (!canAddCard(countLimitedCards(cards), useEntitlementStore.getState().isPro)) router.push('/pro');
    else router.push({ pathname: '/add/form', params: { mode: 'manual', categoryId: id } });
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader trailing={<IconButton icon={Plus} onPress={add} label={t('wallet.addCard')} tone="accent" />} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.head}>
          {category ? (
            <View style={[styles.icon, { backgroundColor: withAlpha(category.color, 0.16), borderRadius: radius.lg }]}>
              <CategoryIcon name={category.icon} size={26} color={category.color} />
            </View>
          ) : null}
          <View style={styles.flex}>
            <AppText variant="title" accessibilityRole="header" numberOfLines={2}>
              {label(category)}
            </AppText>
            <AppText variant="callout" color="textSecondary">
              {plural(t, 'categories.count', cards.length)}
            </AppText>
          </View>
        </View>

        {cards.length > 1 ? (
          <SegmentedControl<SortMode>
            value={sort}
            onChange={setSort}
            options={[
              { value: 'recent', label: t('wallet.sort.recent') },
              { value: 'alphabetical', label: t('wallet.sort.alphabetical') },
            ]}
          />
        ) : null}

        {cards.length === 0 ? (
          <EmptyState
            icon={WalletCards}
            title={t('categories.empty')}
            body={t('categories.emptyBody')}
            actionLabel={t('wallet.addCard')}
            onAction={add}
            compact
          />
        ) : (
          <View style={styles.grid}>
            {cards.map((card, i) => (
              <Animated.View key={card.id} entering={FadeInDown.delay(Math.min(i, 8) * 35)} style={{ width: tile }}>
                <CardTile card={card} />
              </Animated.View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  icon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
