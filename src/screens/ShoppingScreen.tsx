import { useRouter } from 'expo-router';
import {
  ChevronRight,
  Circle,
  CircleCheck,
  CreditCard,
  Minus,
  Pause,
  Plus,
  ScanText,
  ShoppingCart,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { PressableScale } from '@/components/PressableScale';
import { SectionHeader } from '@/components/SectionHeader';
import { useShoppingPrices } from '@/hooks/useShoppingPrices';
import { useT } from '@/hooks/useT';
import { localeTag } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { canReadReceipts } from '@/services/receiptService';
import { useReceiptStore } from '@/store/receiptStore';
import { appCurrency, useSettingsStore } from '@/store/settingsStore';
import { selectCurrent, useShoppingStore } from '@/store/shoppingStore';
import { toast } from '@/store/toastStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { ShoppingItem } from '@/types';
import { formatMoney } from '@/utils/balance';
import { formatDay } from '@/utils/dates';
import { suggestProducts } from '@/utils/shopping';

const MAX_W = 760;
const EMPTY: ShoppingItem[] = [];

/** Shopping mode: plan the trip with last prices, take the store's card along, tick off, compare. */
export const ShoppingScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, radius, typography } = useTheme();
  const locale = localeTag(useSettingsStore((s) => s.language));
  const currency = useSettingsStore(appCurrency);
  const money = (n: number) => formatMoney(n, currency, locale);
  const pad = 20 + Math.max(0, (width - MAX_W) / 2);

  const store = useShoppingStore;
  const loaded = useShoppingStore((s) => s.loaded);
  const lists = useShoppingStore((s) => s.lists);
  const current = useShoppingStore(selectCurrent);
  const listItems = useShoppingStore((s) => (current ? (s.items[current.id] ?? EMPTY) : EMPTY));
  const allItems = useShoppingStore((s) => s.items);
  const cards = useWalletStore((s) => s.cards);
  const receipts = useReceiptStore((s) => s.receipts);
  const { prices, estimate, history } = useShoppingPrices(current, listItems);
  const [text, setText] = useState('');
  const shopping = current?.status === 'shopping';

  useEffect(() => {
    if (loaded && !current)
      store
        .getState()
        .ensureCurrent()
        .catch(() => toast.error(t('error.generic')));
  }, [loaded, current, store, t]);

  const card = current?.cardId ? cards.find((c) => c.id === current.cardId) : undefined;
  // Store choices: the user's own cards with a code, most recently used first.
  const storeCards = useMemo(
    () =>
      cards
        .filter((c) => !c.isDemo && (c.barcodeValue || c.imageUri))
        .sort((a, b) => (b.lastUsedAt ?? b.createdAt) - (a.lastUsedAt ?? a.createdAt))
        .slice(0, 12),
    [cards],
  );
  const suggestions = useMemo(() => suggestProducts(text, history.products, 4), [text, history.products]);
  const ordered = useMemo(
    () =>
      shopping
        ? [...listItems].sort((a, b) => Number(a.checked) - Number(b.checked) || a.position - b.position)
        : listItems,
    [listItems, shopping],
  );
  const done = listItems.filter((i) => i.checked).length;
  const past = lists.filter((l) => l.status === 'done').slice(0, 10);

  const run = (p: Promise<unknown>) => p.catch(() => toast.error(t('error.generic')));

  const add = (name: string, productKey: string | null) => {
    if (!current || !name.trim()) return;
    haptics.light();
    run(store.getState().addItem(current.id, { name, productKey }));
    setText('');
  };

  const pickStore = (cardId: string | null) => {
    if (!current) return;
    haptics.selection();
    const c = cardId ? cards.find((x) => x.id === cardId) : undefined;
    run(store.getState().setStore(current.id, { cardId: c?.id ?? null, merchant: c?.name ?? null }));
  };

  const start = () => {
    if (!current) return;
    haptics.medium();
    const planned: Record<string, number | null> = {};
    for (const i of listItems) planned[i.id] = prices[i.id]?.unitPrice ?? null;
    run(store.getState().start(current.id, planned));
  };

  const finishWithoutReceipt = () => {
    if (!current) return;
    haptics.success();
    const carry = listItems.filter((i) => !i.checked).map((i) => i.id);
    const id = current.id;
    run(
      store
        .getState()
        .finish(id, null, carry)
        .then(() => {
          toast.success(carry.length ? t('shopping.carried') : t('shopping.finished'));
          router.push({ pathname: '/shopping/[id]', params: { id } });
        }),
    );
  };

  const scanAndFinish = () => {
    if (!current) return;
    haptics.medium();
    router.push({ pathname: '/receipt/scan', params: { listId: current.id } });
  };

  const showCard = () => {
    if (!card) return;
    haptics.medium();
    router.push({ pathname: '/card/present', params: { id: card.id } });
  };

  const surface = { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.xl };

  return (
    <View style={[styles.flex, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: pad }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.flex}>
            <View style={styles.titleRow}>
              <AppText variant="display" accessibilityRole="header" style={styles.flexShrink}>
                {t('shopping.title')}
              </AppText>
              <View
                style={[
                  styles.badge,
                  { backgroundColor: shopping ? colors.accentSoft : colors.surfaceElevated, borderRadius: radius.pill },
                ]}
              >
                <AppText variant="micro" color={shopping ? colors.accent : colors.textSecondary}>
                  {t(shopping ? 'shopping.status.shopping' : 'shopping.status.planning').toUpperCase()}
                </AppText>
              </View>
            </View>
            <AppText variant="callout" color="textSecondary">
              {t('shopping.subtitle')}
            </AppText>
          </View>
        </View>

        {/* Store and its card */}
        {card ? (
          <View style={[styles.cardPanel, surface]}>
            <View style={[styles.swatch, { backgroundColor: card.color, borderRadius: radius.md }]}>
              <CreditCard size={20} color="#FFFFFF" />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong" numberOfLines={1}>
                {t('shopping.card.title', { name: card.name })}
              </AppText>
              <AppText variant="caption" color="textSecondary">
                {t('shopping.card.ready')}
              </AppText>
            </View>
            <Button label={t('shopping.card.show')} onPress={showCard} />
          </View>
        ) : null}
        {!shopping ? (
          <View style={styles.section}>
            <AppText variant="caption" color="textSecondary" style={styles.label}>
              {t('shopping.store.pick')}
            </AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label={t('shopping.store.any')} selected={!current?.cardId} onPress={() => pickStore(null)} />
              {storeCards.map((c) => (
                <Chip
                  key={c.id}
                  label={c.name}
                  selected={current?.cardId === c.id}
                  onPress={() => pickStore(c.id)}
                  leading={<View style={[styles.dot, { backgroundColor: c.color }]} />}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Add an item */}
        <View style={styles.section}>
          <View
            style={[
              styles.addRow,
              { backgroundColor: colors.input, borderColor: colors.border, borderRadius: radius.lg },
            ]}
          >
            <TextInput
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => add(text, suggestions[0]?.name === text ? suggestions[0].key : null)}
              placeholder={t('shopping.add.placeholder')}
              placeholderTextColor={colors.textTertiary}
              style={[typography.body, styles.input, { color: colors.text }]}
              returnKeyType="done"
              submitBehavior="submit"
              autoCorrect={false}
              accessibilityLabel={t('shopping.add.placeholder')}
            />
            <IconButton
              icon={Plus}
              onPress={() => add(text, null)}
              label={t('shopping.add.button')}
              tone="accent"
              filled
              size={36}
              disabled={!text.trim()}
            />
          </View>
          {suggestions.length > 0 ? (
            <View style={[styles.suggestions, surface, { borderRadius: radius.lg }]}>
              {suggestions.map((p) => (
                <Pressable
                  key={p.key}
                  onPress={() => add(p.name, p.key)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: colors.surfacePressed }]}
                >
                  <AppText variant="callout" numberOfLines={1} style={styles.flex}>
                    {p.name}
                  </AppText>
                  {p.last ? (
                    <AppText variant="caption" color="textSecondary">
                      {money(p.last.unitPrice)}
                    </AppText>
                  ) : null}
                  <Plus size={16} color={colors.accent} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        {/* The list */}
        {listItems.length === 0 ? (
          <EmptyState icon={ShoppingCart} title={t('shopping.empty.title')} body={t('shopping.empty.body')} compact />
        ) : (
          <View style={[styles.list, surface]}>
            {ordered.map((item, index) => {
              const price = prices[item.id] ?? null;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.row,
                    index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      haptics.selection();
                      run(store.getState().toggleItem(item.id));
                    }}
                    hitSlop={8}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.checked }}
                    accessibilityLabel={item.name}
                    style={styles.rowMain}
                  >
                    {item.checked ? (
                      <CircleCheck size={24} color={colors.accent} strokeWidth={2.2} />
                    ) : (
                      <Circle size={24} color={colors.textTertiary} />
                    )}
                    <View style={styles.flex}>
                      <AppText
                        variant="bodyStrong"
                        color={item.checked ? colors.textTertiary : colors.text}
                        style={item.checked ? styles.struck : undefined}
                        numberOfLines={2}
                      >
                        {item.name}
                      </AppText>
                      {price ? (
                        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                          {price.atStore || !price.merchant
                            ? t('shopping.price.last', { price: money(price.unitPrice) })
                            : t('shopping.price.lastAt', { price: money(price.unitPrice), store: price.merchant })}
                        </AppText>
                      ) : null}
                      {price?.cheaper && !item.checked ? (
                        <AppText variant="caption" color={colors.accent} numberOfLines={2}>
                          {t('shopping.price.cheaper', {
                            price: money(price.cheaper.unitPrice),
                            store: price.cheaper.merchant,
                          })}
                        </AppText>
                      ) : null}
                    </View>
                  </Pressable>
                  <View style={styles.qty}>
                    <IconButton
                      icon={Minus}
                      onPress={() => run(store.getState().setQuantity(item.id, item.quantity - 1))}
                      label={t('shopping.qty.less')}
                      size={28}
                      tone="plain"
                      disabled={item.quantity <= 1}
                    />
                    <AppText variant="callout" style={styles.qtyText}>
                      {item.quantity}
                    </AppText>
                    <IconButton
                      icon={Plus}
                      onPress={() => run(store.getState().setQuantity(item.id, item.quantity + 1))}
                      label={t('shopping.qty.more')}
                      size={28}
                      tone="plain"
                    />
                  </View>
                  {!shopping ? (
                    <IconButton
                      icon={X}
                      onPress={() => run(store.getState().removeItem(item.id))}
                      label={t('shopping.remove')}
                      size={28}
                      tone="plain"
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        )}

        {/* Estimate and actions */}
        {listItems.length > 0 ? (
          <View style={[styles.totalCard, surface]}>
            <View style={styles.totalRow}>
              <View style={styles.flex}>
                <AppText variant="caption" color="textSecondary">
                  {t('shopping.total')}
                </AppText>
                <AppText variant="title">{estimate.unknown === listItems.length ? '—' : money(estimate.total)}</AppText>
              </View>
              {shopping ? (
                <AppText variant="bodyStrong" color={colors.accent}>
                  {t('shopping.progress', { done, total: listItems.length })}
                </AppText>
              ) : null}
            </View>
            {estimate.unknown > 0 ? (
              <AppText variant="caption" color="textTertiary">
                {t('shopping.total.unknown', { n: estimate.unknown })}
              </AppText>
            ) : null}
            {shopping ? (
              <View style={styles.actions}>
                {canReadReceipts ? (
                  <Button label={t('shopping.finishScan')} icon={ScanText} onPress={scanAndFinish} size="lg" />
                ) : null}
                <View style={styles.actionRow}>
                  <Button
                    label={t('shopping.finishNoReceipt')}
                    variant="secondary"
                    onPress={finishWithoutReceipt}
                    style={styles.flex}
                  />
                  <IconButton
                    icon={Pause}
                    onPress={() => current && run(store.getState().pause(current.id))}
                    label={t('shopping.pause')}
                    size={44}
                  />
                </View>
              </View>
            ) : (
              <Button label={t('shopping.start')} icon={ShoppingCart} onPress={start} size="lg" />
            )}
          </View>
        ) : null}

        {/* Past trips */}
        {past.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title={t('shopping.history')} />
            <View style={[styles.list, surface]}>
              {past.map((l, index) => {
                const n = (allItems[l.id] ?? []).length;
                const receipt = l.receiptId ? receipts.find((r) => r.id === l.receiptId) : undefined;
                const storeName = l.merchant ?? receipt?.merchant ?? t('shopping.store.any');
                return (
                  <PressableScale
                    key={l.id}
                    onPress={() => router.push({ pathname: '/shopping/[id]', params: { id: l.id } })}
                    accessibilityRole="button"
                    scaleTo={0.98}
                    style={[
                      styles.historyRow,
                      index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
                    ]}
                  >
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {storeName}
                      </AppText>
                      <AppText variant="caption" color="textSecondary">
                        {formatDay(l.completedAt ?? l.createdAt, locale)} · {t('shopping.itemsCount', { n })}
                      </AppText>
                    </View>
                    {receipt?.total != null ? <AppText variant="bodyStrong">{money(receipt.total)}</AppText> : null}
                    <ChevronRight size={16} color={colors.textTertiary} />
                  </PressableScale>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 12, paddingBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { paddingHorizontal: 10, paddingVertical: 4 },
  section: { marginTop: 16, gap: 8 },
  label: { marginLeft: 2 },
  chips: { gap: 8, paddingRight: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  cardPanel: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1 },
  swatch: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingLeft: 14, paddingRight: 6, gap: 8 },
  input: { flex: 1, paddingVertical: 12 },
  suggestions: { borderWidth: 1, overflow: 'hidden' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  list: { marginTop: 16, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6, paddingVertical: 10, gap: 4 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  struck: { textDecorationLine: 'line-through' },
  qty: { flexDirection: 'row', alignItems: 'center' },
  qtyText: { minWidth: 20, textAlign: 'center', fontVariant: ['tabular-nums'] },
  totalCard: { marginTop: 16, padding: 16, borderWidth: 1, gap: 10 },
  totalRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  actions: { gap: 10 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
});
