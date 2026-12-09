import { useRouter } from 'expo-router';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Keyboard,
  Package,
  ScanText,
  Store,
  TrendingDown,
  TrendingUp,
  Gauge,
  BadgePercent,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { CategoryIcon } from '@/components/CategoryIcon';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { PressableScale } from '@/components/PressableScale';
import { SectionHeader } from '@/components/SectionHeader';
import { Unverified } from '@/components/Unverified';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { localeTag } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { DEFAULT_CURRENCY } from '@/services/receiptService';
import { useReceiptStore } from '@/store/receiptStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { Receipt } from '@/types';
import { formatMoney } from '@/utils/balance';
import { dayKey, formatDay, formatMonth } from '@/utils/dates';
import { buildInsights, type Insight } from '@/utils/insights';
import { inMonth, monthOf, shiftMonth, summarizeMonth, type MonthKey } from '@/utils/spending';

const MAX_W = 1100;

/** The smart shopping history: what was spent, where, on what, and what's worth knowing. */
export const PurchasesScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, radius } = useTheme();
  const locale = localeTag(useSettingsStore((s) => s.language));
  const { byId, label } = useCategories();
  const receipts = useReceiptStore((s) => s.receipts);
  const itemsByReceipt = useReceiptStore((s) => s.items);
  const cardUses = useReceiptStore((s) => s.cardUses);
  const cards = useWalletStore((s) => s.cards);
  const [now] = useState(() => Date.now());
  const [month, setMonth] = useState<MonthKey>(() => monthOf(now));

  const money = (n: number) => formatMoney(n, DEFAULT_CURRENCY, locale);
  const items = useMemo(() => Object.values(itemsByReceipt).flat(), [itemsByReceipt]);
  const summary = useMemo(() => summarizeMonth(receipts, month, t('receipt.unknownMerchant')), [receipts, month, t]);
  const insights = useMemo(
    () => buildInsights({ receipts, items, cardUses, cards, now }),
    [receipts, items, cardUses, cards, now],
  );
  const monthReceipts = useMemo(() => receipts.filter((r) => inMonth(r.purchasedAt, month)), [receipts, month]);
  const days = useMemo(() => {
    const map = new Map<number, Receipt[]>();
    for (const r of monthReceipts) {
      const k = dayKey(r.purchasedAt);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0]);
  }, [monthReceipts]);
  const toReview = receipts.filter((r) => r.status === 'needsReview').length;
  // Long lists stay short: only the latest day is open, and the top few stores / categories show.
  const [openDays, setOpenDays] = useState<Record<number, boolean>>({});
  const [allStores, setAllStores] = useState(false);
  const [allCategories, setAllCategories] = useState(false);
  const TOP = 3;
  const current = monthOf(now);
  const isCurrentMonth = month.year === current.year && month.month === current.month;
  const pad = 20 + Math.max(0, (width - MAX_W) / 2);

  const scan = () => {
    haptics.medium();
    router.push('/receipt/scan');
  };

  const header = (
    <View style={[styles.header, { paddingHorizontal: pad }]}>
      <View style={styles.flex}>
        <AppText variant="display" accessibilityRole="header">
          {t('purchases.title')}
        </AppText>
        <AppText variant="callout" color="textSecondary">
          {t('purchases.subtitle')}
        </AppText>
      </View>
      <View style={styles.headerActions}>
        <IconButton icon={Keyboard} onPress={() => router.push('/receipt/manual')} label={t('spend.manual')} />
        <PressableScale
          onPress={scan}
          accessibilityLabel={t('receipt.scan.title')}
          hitSlop={8}
          scaleTo={0.9}
          style={[styles.scanBtn, { backgroundColor: colors.accent }]}
        >
          <ScanText size={20} color={colors.onAccent} strokeWidth={2.4} />
        </PressableScale>
      </View>
    </View>
  );

  if (receipts.length === 0) {
    return (
      <View style={[styles.flex, { paddingTop: insets.top, backgroundColor: colors.background }]}>
        {header}
        <View style={styles.empty}>
          <EmptyState
            icon={ScanText}
            title={t('purchases.empty.title')}
            body={t('purchases.empty.body')}
            actionLabel={t('receipt.scan.title')}
            onAction={scan}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.flex, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {header}
        <View style={[styles.body, { paddingHorizontal: pad }]}>
          {toReview > 0 ? (
            <Pressable
              onPress={() => {
                const first = receipts.find((r) => r.status === 'needsReview');
                if (first) router.push({ pathname: '/receipt/[id]', params: { id: first.id } });
              }}
              accessibilityRole="button"
              style={[styles.reviewBar, { borderColor: colors.warning, borderRadius: radius.md }]}
            >
              <AppText variant="callout" style={styles.flex}>
                {t('purchases.toReview', { n: toReview })}
              </AppText>
              <ChevronRight size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}

          {/* Month and total */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.xl },
            ]}
          >
            <View style={styles.monthRow}>
              <IconButton
                icon={ChevronLeft}
                onPress={() => setMonth((m) => shiftMonth(m, -1))}
                label={t('purchases.prevMonth')}
                size={34}
                tone="plain"
              />
              <AppText variant="bodyStrong" style={styles.monthLabel}>
                {formatMonth(month.year, month.month, locale)}
              </AppText>
              <IconButton
                icon={ChevronRight}
                onPress={() => setMonth((m) => shiftMonth(m, 1))}
                label={t('purchases.nextMonth')}
                size={34}
                tone="plain"
                disabled={isCurrentMonth}
              />
            </View>
            <View style={styles.totalRow}>
              <AppText variant="display" style={styles.total}>
                {money(summary.total)}
              </AppText>
              {summary.estimate ? <Unverified label={t('purchases.estimate')} /> : null}
            </View>
            <AppText variant="caption" color="textSecondary">
              {t('purchases.totalSpent')} · {t('purchases.receiptCount', { n: summary.count })}
            </AppText>
          </View>

          {/* Insights */}
          {insights.length > 0 && isCurrentMonth ? (
            <View style={styles.section}>
              <SectionHeader title={t('insights.title')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
                {insights.slice(0, 8).map((insight, i) => (
                  <InsightCard
                    key={i}
                    insight={insight}
                    money={money}
                    categoryName={(id) => label(byId[id])}
                    cardName={(id) => cards.find((c) => c.id === id)?.name ?? ''}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* By store */}
          {summary.byMerchant.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t('purchases.byStore')} />
              <View
                style={[
                  styles.card,
                  styles.listCard,
                  { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
                ]}
              >
                {summary.byMerchant.slice(0, allStores ? undefined : TOP).map((b) => (
                  <BarRow
                    key={b.key}
                    icon={Store}
                    label={b.label}
                    value={money(b.total)}
                    share={b.total / (summary.byMerchant[0]?.total || 1)}
                    color={colors.accent}
                    estimate={b.estimate}
                    sub={t('purchases.visits', { n: b.count })}
                  />
                ))}
                {summary.byMerchant.length > TOP ? (
                  <MoreToggle
                    open={allStores}
                    count={summary.byMerchant.length}
                    onPress={() => setAllStores((v) => !v)}
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          {/* By category */}
          {summary.byCategory.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t('purchases.byCategory')} />
              <View
                style={[
                  styles.card,
                  styles.listCard,
                  { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
                ]}
              >
                {summary.byCategory.slice(0, allCategories ? undefined : TOP).map((b) => {
                  const category = byId[b.key];
                  return (
                    <BarRow
                      key={b.key}
                      leading={category ? <CategoryIcon name={category.icon} size={15} color={category.color} /> : null}
                      label={label(category)}
                      value={money(b.total)}
                      share={b.total / (summary.byCategory[0]?.total || 1)}
                      color={category?.color ?? colors.accent}
                      estimate={b.estimate}
                    />
                  );
                })}
                {summary.byCategory.length > TOP ? (
                  <MoreToggle
                    open={allCategories}
                    count={summary.byCategory.length}
                    onPress={() => setAllCategories((v) => !v)}
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          {items.length > 0 ? (
            <Pressable
              onPress={() => router.push('/products')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.productsLink,
                {
                  backgroundColor: pressed ? colors.surfacePressed : colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <View style={[styles.linkIcon, { backgroundColor: colors.accentSoft }]}>
                <Package size={18} color={colors.accent} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{t('products.title')}</AppText>
                <AppText variant="caption" color="textSecondary">
                  {t('products.subtitle')}
                </AppText>
              </View>
              <ChevronRight size={18} color={colors.textTertiary} />
            </Pressable>
          ) : null}

          {/* Receipts by day */}
          <View style={styles.section}>
            <SectionHeader title={t('purchases.receipts')} count={monthReceipts.length} />
            {days.length === 0 ? (
              <AppText variant="callout" color="textSecondary">
                {t('purchases.noneThisMonth')}
              </AppText>
            ) : (
              days.map(([day, list], index) => {
                const open = openDays[day] ?? index === 0;
                const dayTotal = list.reduce((sum, r) => sum + (r.total ?? 0), 0);
                return (
                  <View key={day} style={styles.day}>
                    <Pressable
                      onPress={() => setOpenDays((o) => ({ ...o, [day]: !open }))}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      style={({ pressed }) => [
                        styles.dayHeader,
                        { backgroundColor: open ? 'transparent' : colors.surface, borderRadius: radius.md },
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      {open ? (
                        <ChevronDown size={16} color={colors.textTertiary} />
                      ) : (
                        <ChevronRight size={16} color={colors.textTertiary} />
                      )}
                      <AppText variant="caption" color="textSecondary" style={styles.flex} numberOfLines={1}>
                        {formatDay(day, locale)}
                      </AppText>
                      <AppText variant="caption" color="textTertiary">
                        {t('purchases.receiptCount', { n: list.length })} · {money(dayTotal)}
                      </AppText>
                    </Pressable>
                    {open ? (
                      <View
                        style={[
                          styles.card,
                          styles.listCard,
                          { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
                        ]}
                      >
                        {list.map((r) => {
                          const category = byId[r.categoryId];
                          return (
                            <Pressable
                              key={r.id}
                              onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: r.id } })}
                              accessibilityRole="button"
                              style={({ pressed }) => [
                                styles.receiptRow,
                                { borderColor: colors.border },
                                pressed && { backgroundColor: colors.surfacePressed },
                              ]}
                            >
                              <View
                                style={[styles.catDot, { backgroundColor: `${category?.color ?? colors.accent}26` }]}
                              >
                                {category ? (
                                  <CategoryIcon name={category.icon} size={15} color={category.color} />
                                ) : null}
                              </View>
                              <View style={styles.flex}>
                                <AppText variant="body" numberOfLines={1}>
                                  {r.merchant ?? t('receipt.unknownMerchant')}
                                </AppText>
                                <View style={styles.inline}>
                                  {r.cardId ? <CreditCard size={12} color={colors.textTertiary} /> : null}
                                  <AppText variant="caption" color="textSecondary">
                                    {label(category)}
                                  </AppText>
                                  {r.status === 'needsReview' ? <Unverified /> : null}
                                </View>
                              </View>
                              <AppText variant="bodyStrong">{r.total !== null ? money(r.total) : '—'}</AppText>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const MoreToggle = ({ open, count, onPress }: { open: boolean; count: number; onPress: () => void }) => {
  const t = useT();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]}
    >
      <AppText variant="caption" color="accent">
        {open ? t('purchases.showLess') : `${t('common.seeAll')} (${count})`}
      </AppText>
      {open ? (
        <ChevronDown size={14} color={colors.accent} style={styles.flip} />
      ) : (
        <ChevronDown size={14} color={colors.accent} />
      )}
    </Pressable>
  );
};

const BarRow = ({
  icon: Icon,
  leading,
  label,
  sub,
  value,
  share,
  color,
  estimate,
}: {
  icon?: LucideIcon;
  leading?: React.ReactNode;
  label: string;
  sub?: string;
  value: string;
  share: number;
  color: string;
  estimate?: boolean;
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.bar}>
      <View style={styles.barTop}>
        {Icon ? <Icon size={15} color={colors.textSecondary} /> : leading}
        <AppText variant="body" numberOfLines={1} style={styles.flex}>
          {label}
        </AppText>
        {sub ? (
          <AppText variant="caption" color="textTertiary">
            {sub}
          </AppText>
        ) : null}
        <AppText variant="bodyStrong" style={estimate ? styles.dotted : undefined}>
          {value}
        </AppText>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceElevated }]}>
        <View style={[styles.fill, { width: `${Math.max(4, Math.min(100, share * 100))}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
};

const InsightCard = ({
  insight,
  money,
  categoryName,
  cardName,
}: {
  insight: Insight;
  money: (n: number) => string;
  categoryName: (id: string) => string;
  cardName: (id: string) => string;
}) => {
  const t = useT();
  const { colors, radius } = useTheme();
  const { width } = useWindowDimensions();
  let Icon: LucideIcon = Gauge;
  let tone = colors.accent;
  let title = '';
  let body = '';
  switch (insight.kind) {
    case 'missedCard':
      Icon = CreditCard;
      tone = colors.warning;
      title = t('insight.missedCard.title', { card: cardName(insight.cardId) || insight.merchant });
      body = t('insight.missedCard.body', { n: insight.times });
      break;
    case 'priceUp':
    case 'priceDown':
      Icon = insight.kind === 'priceUp' ? TrendingUp : TrendingDown;
      tone = insight.kind === 'priceUp' ? colors.warning : colors.accent;
      title = insight.product;
      body = t(insight.kind === 'priceUp' ? 'insight.priceUp' : 'insight.priceDown', {
        from: money(insight.from),
        to: money(insight.to),
        store: insight.merchant ?? '',
      });
      break;
    case 'cheaperAt':
      Icon = BadgePercent;
      title = insight.product;
      body = t('insight.cheaperAt', {
        store: insight.merchant,
        price: money(insight.price),
        other: insight.other,
        otherPrice: money(insight.otherPrice),
      });
      break;
    case 'categoryTrend':
      Icon = insight.percent > 0 ? TrendingUp : TrendingDown;
      tone = insight.percent > 0 ? colors.warning : colors.accent;
      title = categoryName(insight.categoryId);
      body = t(insight.percent > 0 ? 'insight.trendUp' : 'insight.trendDown', {
        percent: Math.abs(insight.percent),
        total: money(insight.total),
      });
      break;
    case 'pace':
      Icon = Gauge;
      title = t('insight.pace.title');
      body = t('insight.pace.body', { projected: money(insight.projected), soFar: money(insight.soFar) });
      break;
    case 'topMerchant':
      Icon = Store;
      title = insight.merchant;
      body = t('insight.topMerchant', {
        total: money(insight.total),
        n: insight.visits,
        average: money(insight.average),
      });
      break;
    case 'topProduct':
      Icon = Package;
      title = insight.product;
      body = t('insight.topProduct', { spent: money(insight.spent), n: insight.times });
      break;
  }
  return (
    <View
      style={[
        styles.insight,
        {
          width: Math.min(280, width * 0.72),
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
        },
      ]}
    >
      <View style={[styles.insightIcon, { backgroundColor: `${tone}22` }]}>
        <Icon size={17} color={tone} />
      </View>
      <AppText variant="bodyStrong" numberOfLines={2}>
        {title}
      </AppText>
      <AppText variant="caption" color="textSecondary" numberOfLines={4}>
        {body}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 10 },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 12 },
  flip: { transform: [{ rotate: '180deg' }] },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 16, paddingBottom: 12, gap: 12 },
  headerActions: { flexDirection: 'row', gap: 10, paddingTop: 6 },
  scanBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, justifyContent: 'center', paddingBottom: 80 },
  body: { gap: 24, paddingTop: 4 },
  reviewBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderWidth: 1, borderStyle: 'dashed' },
  card: { borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 6 },
  listCard: { paddingVertical: 6, paddingHorizontal: 0, gap: 0 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -6 },
  monthLabel: { textTransform: 'capitalize' },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  total: { fontVariant: ['tabular-nums'] },
  section: { gap: 12 },
  carousel: { gap: 12, paddingRight: 20 },
  insight: { borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 6 },
  insightIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  bar: { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  barTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  dotted: { textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
  productsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  linkIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  day: { gap: 6 },
  dayLabel: { textTransform: 'capitalize', paddingHorizontal: 4 },
  receiptRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  catDot: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
