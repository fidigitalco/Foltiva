import { useLocalSearchParams, useRouter } from 'expo-router';
import { ReceiptText, Trash2 } from 'lucide-react-native';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SectionHeader } from '@/components/SectionHeader';
import { useT } from '@/hooks/useT';
import { localeTag } from '@/i18n';
import { useReceiptStore } from '@/store/receiptStore';
import { appCurrency, useSettingsStore } from '@/store/settingsStore';
import { useShoppingStore } from '@/store/shoppingStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { ReceiptItem, ShoppingItem } from '@/types';
import { formatMoney } from '@/utils/balance';
import { confirm } from '@/utils/confirm';
import { formatDay } from '@/utils/dates';
import { compareWithReceipt } from '@/utils/shopping';

const NO_ITEMS: ShoppingItem[] = [];
const NO_RECEIPT_ITEMS: ReceiptItem[] = [];
const round2 = (n: number) => Math.round(n * 100) / 100;

/** One finished trip: the plan next to the receipt — what was bought, missed and added on the way. */
export const ShoppingTripScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const locale = localeTag(useSettingsStore((s) => s.language));
  const currency = useSettingsStore(appCurrency);
  const money = (n: number) => formatMoney(n, currency, locale);

  const list = useShoppingStore((s) => s.lists.find((l) => l.id === id));
  const items = useShoppingStore((s) => s.items[id] ?? NO_ITEMS);
  const receipt = useReceiptStore((s) =>
    list?.receiptId ? s.receipts.find((r) => r.id === list.receiptId) : undefined,
  );
  const receiptItems = useReceiptStore((s) => (receipt ? (s.items[receipt.id] ?? NO_RECEIPT_ITEMS) : NO_RECEIPT_ITEMS));

  const comparison = useMemo(
    () =>
      receipt
        ? compareWithReceipt(items, receiptItems, (i) => items.find((x) => x.id === i.id)?.plannedPrice ?? null)
        : null,
    [receipt, items, receiptItems],
  );
  // Difference to the plan, only over items that had a planned price.
  const diff = useMemo(() => {
    if (!comparison) return null;
    const known = comparison.bought.filter((b) => b.planned !== null);
    if (known.length === 0) return null;
    return round2(known.reduce((s, b) => s + (b.paid - b.planned!) * Math.max(1, b.receiptItem.quantity), 0));
  }, [comparison]);
  const planned = round2(items.reduce((s, i) => s + (i.plannedPrice ?? 0) * Math.max(1, i.quantity), 0));

  if (!list) {
    return (
      <View style={[styles.flex, { paddingTop: insets.top, backgroundColor: colors.background }]}>
        <ScreenHeader />
        <EmptyState icon={ReceiptText} title={t('shopping.trip.missing')} />
      </View>
    );
  }

  const remove = async () => {
    const ok = await confirm({
      title: t('shopping.trip.delete'),
      message: t('shopping.trip.deleteBody'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await useShoppingStore.getState().removeList(list.id);
      router.back();
    } catch {
      toast.error(t('error.generic'));
    }
  };

  const surface = { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.xl };
  const storeName = list.merchant ?? receipt?.merchant ?? t('shopping.store.any');

  const row = (key: string, name: string, right: string | null, sub?: string | null, subColor?: string) => (
    <View key={key} style={[styles.row, { borderTopColor: colors.border }]}>
      <View style={styles.flex}>
        <AppText variant="callout" numberOfLines={2}>
          {name}
        </AppText>
        {sub ? (
          <AppText variant="caption" color={subColor ?? colors.textSecondary}>
            {sub}
          </AppText>
        ) : null}
      </View>
      {right ? <AppText variant="bodyStrong">{right}</AppText> : null}
    </View>
  );

  return (
    <View style={[styles.flex, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScreenHeader
        title={storeName}
        trailing={<IconButton icon={Trash2} onPress={remove} label={t('common.delete')} tone="danger" />}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <AppText variant="caption" color="textSecondary">
          {formatDay(list.completedAt ?? list.createdAt, locale)}
        </AppText>

        <View style={[styles.summary, surface]}>
          <View style={styles.summaryRow}>
            <View style={styles.flex}>
              <AppText variant="caption" color="textSecondary">
                {t('shopping.trip.planned')}
              </AppText>
              <AppText variant="heading">{planned > 0 ? money(planned) : '—'}</AppText>
            </View>
            <View style={styles.flex}>
              <AppText variant="caption" color="textSecondary">
                {t('shopping.trip.paid')}
              </AppText>
              <AppText variant="heading">{receipt?.total != null ? money(receipt.total) : '—'}</AppText>
            </View>
          </View>
          {diff !== null && Math.abs(diff) >= 0.01 ? (
            <AppText variant="bodyStrong" color={diff < 0 ? colors.accent : colors.danger}>
              {diff < 0
                ? t('shopping.trip.saved', { amount: money(-diff) })
                : t('shopping.trip.over', { amount: money(diff) })}
            </AppText>
          ) : null}
          {comparison && comparison.extraTotal > 0 ? (
            <AppText variant="callout" color="textSecondary">
              {t('shopping.trip.extraTotal', { amount: money(comparison.extraTotal) })}
            </AppText>
          ) : null}
          {!receipt ? (
            <AppText variant="callout" color="textSecondary">
              {t('shopping.trip.noReceipt')}
            </AppText>
          ) : receipt.status === 'needsReview' ? (
            <AppText variant="caption" color={colors.warning}>
              {t('shopping.trip.unconfirmed')}
            </AppText>
          ) : null}
          {receipt ? (
            <Button
              label={t('shopping.trip.openReceipt')}
              icon={ReceiptText}
              variant="secondary"
              onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: receipt.id } })}
            />
          ) : null}
        </View>

        {comparison ? (
          <>
            {comparison.bought.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title={t('shopping.trip.bought')} count={comparison.bought.length} />
                <View style={[styles.list, surface]}>
                  {comparison.bought.map((b) => {
                    const change = b.planned !== null ? round2(b.paid - b.planned) : null;
                    const sub =
                      change === null || Math.abs(change) < 0.01
                        ? b.receiptItem.name
                        : change < 0
                          ? t('shopping.trip.cheaper', { amount: money(-change) })
                          : t('shopping.trip.dearer', { amount: money(change) });
                    const subColor =
                      change === null || Math.abs(change) < 0.01
                        ? undefined
                        : change < 0
                          ? colors.accent
                          : colors.danger;
                    return row(b.item.id, b.item.name, money(b.paid), sub, subColor);
                  })}
                </View>
              </View>
            ) : null}
            {comparison.missed.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title={t('shopping.trip.missed')} count={comparison.missed.length} />
                <View style={[styles.list, surface]}>{comparison.missed.map((m) => row(m.id, m.name, null))}</View>
              </View>
            ) : null}
            {comparison.extra.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title={t('shopping.trip.extra')} count={comparison.extra.length} />
                <View style={[styles.list, surface]}>
                  {comparison.extra.map((e, i) => row(`${e.receiptId}-${i}`, e.name, money(e.total)))}
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.section}>
            <SectionHeader title={t('shopping.itemsCount', { n: items.length })} />
            <View style={[styles.list, surface]}>
              {items.map((i) =>
                row(
                  i.id,
                  i.name,
                  i.quantity > 1 ? `× ${i.quantity}` : null,
                  i.checked ? null : t('shopping.trip.missed'),
                ),
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 4 },
  summary: { marginTop: 12, padding: 16, borderWidth: 1, gap: 10 },
  summaryRow: { flexDirection: 'row', gap: 12 },
  section: { marginTop: 20, gap: 8 },
  list: { borderWidth: 1, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: -StyleSheet.hairlineWidth,
  },
});
