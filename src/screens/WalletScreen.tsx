import { useRouter } from 'expo-router';
import { ArrowDownAZ, Clock3, Info, Plus, SearchX, Star, WalletCards, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { CardTile } from '@/components/CardTile';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { FeedbackPrompt } from '@/components/FeedbackPrompt';
import { BrandLockup } from '@/components/AppLogo';
import { PressableScale } from '@/components/PressableScale';
import { SearchBar } from '@/components/SearchBar';
import { SectionHeader } from '@/components/SectionHeader';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { plural, type TranslationKey } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { useSettingsStore } from '@/store/settingsStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { Card } from '@/types';
import { queryCards } from '@/utils/cardQuery';

const greetingKey = (): TranslationKey => {
  const h = new Date().getHours();
  if (h < 12) return 'greeting.morning';
  if (h < 18) return 'greeting.afternoon';
  return 'greeting.evening';
};

const H_PAD = 20;
const GAP = 12;
/** Content width cap so iPad layouts stay centred and readable. */
const MAX_W = 1100;

export const WalletScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, radius } = useTheme();
  const cards = useWalletStore((s) => s.cards);
  const sort = useSettingsStore((s) => s.sort);
  const setSort = useSettingsStore((s) => s.setSort);
  const { categories, byId, label } = useCategories();

  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const contentWidth = Math.min(width, MAX_W);
  const columns = contentWidth >= 1000 ? 4 : contentWidth >= 700 ? 3 : 2;
  const tileWidth = Math.floor((contentWidth - H_PAD * 2 - GAP * (columns - 1)) / columns);

  const filtering = search.trim().length > 0 || favoritesOnly || categoryId !== null;
  const results = useMemo(
    () => queryCards(cards, { search, favoritesOnly, categoryId, sort }, label, byId),
    [cards, search, favoritesOnly, categoryId, sort, label, byId],
  );
  const favorites = useMemo(
    () => cards.filter((c) => c.isFavorite).sort((a, b) => a.name.localeCompare(b.name)),
    [cards],
  );
  const recent = useMemo(() => [...cards].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6), [cards]);
  const usedCategories = useMemo(() => {
    const used = new Set(cards.map((c) => c.categoryId));
    return categories.filter((c) => used.has(c.id));
  }, [cards, categories]);
  const hasDemo = cards.some((c) => c.isDemo);

  const openAdd = () => {
    haptics.medium();
    router.push('/add');
  };

  const renderGrid = (list: Card[]) => (
    <View style={styles.grid}>
      {list.map((card, i) => (
        <Animated.View
          key={card.id}
          entering={FadeInDown.delay(Math.min(i, 8) * 35).duration(320)}
          layout={LinearTransition.springify().damping(20)}
          style={{ width: tileWidth }}
        >
          <CardTile card={card} />
        </Animated.View>
      ))}
    </View>
  );

  if (cards.length === 0) {
    return (
      <View style={[styles.flex, { paddingTop: insets.top, backgroundColor: colors.background }]}>
        <Header onAdd={openAdd} count={0} />
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={WalletCards}
            title={t('wallet.empty.title')}
            body={t('wallet.empty.body')}
            actionLabel={t('wallet.empty.cta')}
            onAction={openAdd}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.flex, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickyHeaderIndices={[1]}
      >
        <Header
          onAdd={openAdd}
          count={cards.filter((c) => !c.isDemo).length}
          demo={cards.filter((c) => c.isDemo).length}
        />

        <View
          style={[
            styles.sticky,
            { backgroundColor: colors.background, paddingHorizontal: H_PAD + Math.max(0, (width - MAX_W) / 2) },
          ]}
        >
          <SearchBar value={search} onChangeText={setSearch} placeholder={t('wallet.search')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filtersRow}
            contentContainerStyle={styles.filters}
            keyboardShouldPersistTaps="handled"
          >
            <Chip
              label={t('wallet.filter.favorites')}
              icon={Star}
              selected={favoritesOnly}
              onPress={() => setFavoritesOnly((v) => !v)}
            />
            {usedCategories.map((c) => (
              <Chip
                key={c.id}
                label={label(c)}
                selected={categoryId === c.id}
                onPress={() => setCategoryId((cur) => (cur === c.id ? null : c.id))}
              />
            ))}
          </ScrollView>
        </View>

        <View style={styles.body}>
          {!filtering ? <FeedbackPrompt /> : null}
          {hasDemo && !filtering ? (
            <Animated.View
              entering={FadeIn}
              style={[
                styles.demo,
                { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md },
              ]}
            >
              <Info size={16} color={colors.textSecondary} />
              <AppText variant="caption" color="textSecondary" style={styles.flex}>
                {t('wallet.demoBanner')}
              </AppText>
            </Animated.View>
          ) : null}

          {filtering ? (
            <View style={styles.section}>
              <SectionHeader
                title={`${results.length} · ${t('wallet.all')}`}
                trailing={
                  <PressableScale
                    onPress={() => {
                      setSearch('');
                      setFavoritesOnly(false);
                      setCategoryId(null);
                    }}
                    accessibilityLabel={t('wallet.clearFilters')}
                    style={styles.clearBtn}
                  >
                    <X size={14} color={colors.textSecondary} />
                    <AppText variant="caption" color="textSecondary">
                      {t('wallet.clearFilters')}
                    </AppText>
                  </PressableScale>
                }
              />
              {results.length > 0 ? (
                renderGrid(results)
              ) : (
                <EmptyState
                  icon={SearchX}
                  title={t('wallet.noResults.title')}
                  body={t('wallet.noResults.body')}
                  compact
                />
              )}
            </View>
          ) : (
            <>
              {favorites.length > 0 ? (
                <View style={styles.section}>
                  <SectionHeader title={t('wallet.favorites')} count={favorites.length} />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
                    {favorites.map((card) => (
                      <CardTile key={card.id} card={card} style={{ width: Math.min(280, width * 0.7) }} />
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {cards.length > 3 ? (
                <View style={styles.section}>
                  <SectionHeader title={t('wallet.recent')} />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
                    {recent.map((card) => (
                      <CardTile key={card.id} card={card} style={{ width: Math.min(200, width * 0.48) }} />
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              <View style={styles.section}>
                <SectionHeader
                  title={t('wallet.all')}
                  count={cards.length}
                  trailing={
                    <PressableScale
                      onPress={() => {
                        haptics.selection();
                        setSort(sort === 'recent' ? 'alphabetical' : 'recent');
                      }}
                      accessibilityLabel={sort === 'recent' ? t('wallet.sort.recent') : t('wallet.sort.alphabetical')}
                      accessibilityHint="Toggle sorting"
                      style={[styles.sortBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    >
                      {sort === 'recent' ? (
                        <Clock3 size={14} color={colors.textSecondary} />
                      ) : (
                        <ArrowDownAZ size={14} color={colors.textSecondary} />
                      )}
                      <AppText variant="caption" color="textSecondary">
                        {sort === 'recent' ? t('wallet.sort.recent') : t('wallet.sort.alphabetical')}
                      </AppText>
                    </PressableScale>
                  }
                />
                {renderGrid(results)}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const Header = ({ onAdd, count, demo = 0 }: { onAdd: () => void; count: number; demo?: number }) => {
  const t = useT();
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.brandRow}>
        <BrandLockup size={30} />
        <PressableScale
          onPress={onAdd}
          accessibilityLabel={t('wallet.addCard')}
          hitSlop={8}
          scaleTo={0.9}
          style={[styles.addBtn, { backgroundColor: colors.accent }]}
        >
          <Plus size={20} color={colors.onAccent} strokeWidth={2.6} />
        </PressableScale>
      </View>
      <AppText variant="display" style={styles.greeting} accessibilityRole="header">
        {t(greetingKey())}
      </AppText>
      <AppText variant="callout" color="textSecondary">
        {count > 0 || demo > 0
          ? [
              count > 0 ? plural(t, 'wallet.cardCount', count) : null,
              demo > 0 ? t('wallet.demoCount', { n: demo }) : null,
            ]
              .filter(Boolean)
              .join(' · ')
          : t('app.subtitle')}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    paddingHorizontal: H_PAD,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 4,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  addBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  greeting: { marginBottom: 2 },
  sticky: { paddingTop: 8, paddingBottom: 12 },
  filtersRow: { marginTop: 16 },
  filters: { gap: 8, paddingRight: 8 },
  body: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: H_PAD, gap: 28, paddingTop: 8 },
  demo: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: StyleSheet.hairlineWidth },
  section: { gap: 12 },
  carousel: { gap: GAP, paddingRight: H_PAD },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
  },
  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 },
  emptyWrap: { flex: 1, justifyContent: 'center', paddingBottom: 80 },
});
