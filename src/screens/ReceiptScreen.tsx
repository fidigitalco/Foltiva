import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, CheckCircle2, ChevronDown, Plus, ScanText, Trash2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CategoryPicker } from '@/components/CategoryPicker';
import { Chip } from '@/components/Chip';
import { EditSheet } from '@/components/EditSheet';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { Unverified } from '@/components/Unverified';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { localeTag } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { useReceiptStore } from '@/store/receiptStore';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { ReceiptField, ReceiptItem } from '@/types';
import { amountToInput, formatMoney, parseAmount } from '@/utils/balance';
import { confirm } from '@/utils/confirm';
import { formatDateTime, parseDateTimeInput, toDateTimeInput } from '@/utils/dates';
import { CURRENCIES, currencyOf, symbolOf } from '@/utils/currency';
import { ITEM_UNITS } from '@/utils/receipt';

type Editing =
  | { kind: 'merchant' | 'date'; value: string }
  | { kind: 'total'; value: string; currency: string }
  | { kind: 'category'; value: string }
  | { kind: 'card'; value: string | null }
  | {
      kind: 'item';
      item: ReceiptItem | null;
      name: string;
      quantity: string;
      unit: ReceiptItem['unit'];
      unitPrice: string;
      total: string;
    };

const EMPTY_ITEMS: ReceiptItem[] = [];
/** Long receipts show their first items; the rest open on request. */
const ITEMS_SHOWN = 5;

/** Money the receipt says was saved on discounted items, from the first reading. */
const savingsOf = (parsedJson: string | null): number | null => {
  try {
    const value = parsedJson ? (JSON.parse(parsedJson) as { savings?: unknown }).savings : null;
    return typeof value === 'number' && value > 0 ? value : null;
  } catch {
    return null;
  }
};

function Row({
  title,
  value,
  flagged,
  onPress,
  leading,
}: {
  title: string;
  value: string;
  flagged?: boolean;
  onPress: () => void;
  leading?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${value}`}
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border },
        pressed && { backgroundColor: colors.surfacePressed },
      ]}
    >
      <AppText variant="callout" color="textSecondary" style={styles.rowTitle}>
        {title}
      </AppText>
      <View style={styles.rowValue}>
        {leading}
        <AppText variant="bodyStrong" numberOfLines={1} style={[styles.flexShrink, flagged ? styles.dotted : null]}>
          {value}
        </AppText>
        {flagged ? <Unverified /> : null}
      </View>
    </Pressable>
  );
}

/**
 * One purchase: the receipt photo, what was read from it and the user's corrections.
 * Until the user taps Confirm, values read automatically are marked as unverified.
 */
export const ReceiptScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const locale = localeTag(useSettingsStore((s) => s.language));
  const { byId, label } = useCategories();
  const cards = useWalletStore((s) => s.cards);
  const receipt = useReceiptStore((s) => s.receipts.find((r) => r.id === id));
  const items = useReceiptStore((s) => (id ? s.items[id] : undefined)) ?? EMPTY_ITEMS;
  const store = useReceiptStore.getState;
  const [editing, setEditing] = useState<Editing | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [allItems, setAllItems] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const itemsSum = useMemo(() => Math.round(items.reduce((s, i) => s + i.total, 0) * 100) / 100, [items]);

  if (!receipt) {
    return (
      <View style={[styles.flex, { paddingTop: insets.top }]}>
        <ScreenHeader />
        <EmptyState icon={ScanText} title={t('receipt.notFound')} />
      </View>
    );
  }

  const savings = savingsOf(receipt.parsedJson);
  const review = receipt.status === 'needsReview';
  const fromOcr = receipt.source === 'receipt';
  /** A value is unverified when OCR read it, the receipt isn't confirmed and the user didn't touch it. */
  const unverified = (field: ReceiptField) => review && fromOcr && !receipt.editedFields.includes(field);
  const money = (n: number) => formatMoney(n, receipt.currency, locale);
  const card = receipt.cardId ? cards.find((c) => c.id === receipt.cardId) : undefined;
  const category = byId[receipt.categoryId];
  const mismatch = receipt.total !== null && items.length > 0 && Math.abs(itemsSum - receipt.total) > 0.011;

  const save = async () => {
    if (!editing) return;
    try {
      if (editing.kind === 'merchant')
        await store().updateReceipt(receipt.id, { merchant: editing.value.trim() || null });
      if (editing.kind === 'total') {
        const total = parseAmount(editing.value);
        if (total === null) return;
        await store().updateReceipt(receipt.id, { total, currency: editing.currency });
      }
      if (editing.kind === 'date') {
        const at = parseDateTimeInput(editing.value);
        if (at === null) return;
        await store().updateReceipt(receipt.id, { purchasedAt: at });
      }
      if (editing.kind === 'category') await store().updateReceipt(receipt.id, { categoryId: editing.value });
      if (editing.kind === 'card') {
        const linked = editing.value ? cards.find((c) => c.id === editing.value) : undefined;
        await store().updateReceipt(receipt.id, {
          cardId: editing.value,
          ...(linked ? { categoryId: linked.categoryId } : {}),
        });
      }
      if (editing.kind === 'item') {
        const total = parseAmount(editing.total);
        const quantity = parseAmount(editing.quantity) ?? 1;
        const unitPrice = editing.unitPrice.trim() ? parseAmount(editing.unitPrice) : null;
        if (!editing.name.trim() || total === null) return;
        if (editing.item) {
          await store().updateItem(receipt.id, editing.item.id, {
            name: editing.name.trim(),
            quantity,
            unit: editing.unit,
            unitPrice,
            total,
          });
        } else {
          await store().addItem(receipt.id, { name: editing.name, quantity, unit: editing.unit, unitPrice, total });
        }
      }
      haptics.light();
      setEditing(null);
    } catch {
      toast.error(t('error.generic'));
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: t('receipt.delete.title'),
      message: t('receipt.delete.body'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    await store().remove(receipt.id);
    haptics.success();
    router.back();
  };

  const confirmReceipt = async () => {
    await store().confirm(receipt.id);
    haptics.success();
    toast.success(t('receipt.confirmed'));
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader
        title={receipt.merchant ?? t('receipt.title')}
        trailing={<IconButton icon={Trash2} onPress={remove} label={t('common.delete')} tone="danger" />}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {review ? (
          <View
            style={[
              styles.banner,
              { backgroundColor: colors.surface, borderColor: colors.warning, borderRadius: radius.lg },
            ]}
          >
            <AlertTriangle size={18} color={colors.warning} />
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{t('receipt.review.title')}</AppText>
              <AppText variant="caption" color="textSecondary">
                {fromOcr ? t('receipt.review.body') : t('receipt.review.manual')}
              </AppText>
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.banner,
              { backgroundColor: colors.accentSoft, borderColor: 'transparent', borderRadius: radius.lg },
            ]}
          >
            <CheckCircle2 size={18} color={colors.accent} />
            <AppText variant="callout" style={styles.flex}>
              {t('receipt.confirmedNote')}
            </AppText>
          </View>
        )}

        {receipt.imageUri ? (
          <Pressable
            onPress={() => setPhotoOpen(true)}
            accessibilityRole="imagebutton"
            accessibilityLabel={t('receipt.photo')}
            style={[styles.photo, { borderColor: colors.border, borderRadius: radius.lg }]}
          >
            <Image source={{ uri: receipt.imageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <View style={styles.photoLabel}>
              <AppText variant="caption" color="#FFFFFF">
                {t('receipt.photo')}
              </AppText>
            </View>
          </Pressable>
        ) : null}

        <View
          style={[
            styles.group,
            { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
          ]}
        >
          <Row
            title={t('receipt.merchant')}
            value={receipt.merchant ?? t('receipt.unknownMerchant')}
            flagged={unverified('merchant')}
            onPress={() => setEditing({ kind: 'merchant', value: receipt.merchant ?? '' })}
          />
          <Row
            title={t('receipt.date')}
            value={formatDateTime(receipt.purchasedAt, locale)}
            flagged={unverified('purchasedAt')}
            onPress={() => setEditing({ kind: 'date', value: toDateTimeInput(receipt.purchasedAt) })}
          />
          <Row
            title={t('receipt.category')}
            value={label(category)}
            flagged={unverified('categoryId')}
            leading={category ? <CategoryIcon name={category.icon} size={14} color={category.color} /> : null}
            onPress={() => setEditing({ kind: 'category', value: receipt.categoryId })}
          />
          <Row
            title={t('receipt.card')}
            value={card ? card.name : t('receipt.noCard')}
            flagged={unverified('cardId')}
            onPress={() => setEditing({ kind: 'card', value: receipt.cardId })}
          />
          <Row
            title={t('receipt.total')}
            value={receipt.total !== null ? money(receipt.total) : '—'}
            flagged={unverified('total')}
            onPress={() =>
              setEditing({
                kind: 'total',
                value: amountToInput(receipt.total),
                currency: currencyOf(receipt.currency).code,
              })
            }
          />
        </View>
        <AppText variant="caption" color="textTertiary" style={styles.addedAt}>
          {t(fromOcr ? 'receipt.scannedAt' : 'receipt.addedAt', { date: formatDateTime(receipt.createdAt, locale) })}
        </AppText>

        {items.length > 0 || fromOcr ? (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <AppText variant="subheading">
                {t('receipt.items')} · {items.length}
              </AppText>
              {fromOcr && items.some((i) => i.rawText) ? (
                <Pressable onPress={() => setShowRaw((v) => !v)} hitSlop={8} accessibilityRole="button">
                  <AppText variant="caption" color="accent">
                    {showRaw ? t('receipt.hideOriginal') : t('receipt.showOriginal')}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
            {savings ? (
              <AppText variant="caption" color="accent">
                {t('receipt.savings', { amount: money(savings) })}
              </AppText>
            ) : null}
            {mismatch ? (
              <View style={styles.mismatch}>
                <AlertTriangle size={14} color={colors.warning} />
                <AppText variant="caption" color={colors.warning} style={styles.flex}>
                  {t('receipt.mismatch', { sum: money(itemsSum), total: money(receipt.total!) })}
                </AppText>
              </View>
            ) : null}
            <View
              style={[
                styles.group,
                { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
              ]}
            >
              {items.slice(0, allItems ? undefined : ITEMS_SHOWN).map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    setEditing({
                      kind: 'item',
                      item,
                      name: item.name,
                      quantity: amountToInput(item.quantity),
                      unit: item.unit,
                      unitPrice: amountToInput(item.unitPrice),
                      total: amountToInput(item.total),
                    })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.item,
                    { borderColor: colors.border },
                    pressed && { backgroundColor: colors.surfacePressed },
                  ]}
                >
                  <View style={styles.flex}>
                    <View style={styles.itemName}>
                      <AppText
                        variant="body"
                        numberOfLines={2}
                        style={[styles.flexShrink, review && !item.edited && fromOcr ? styles.dotted : null]}
                      >
                        {item.name}
                      </AppText>
                      {review && !item.edited && fromOcr ? <Unverified label="?" /> : null}
                    </View>
                    {item.quantity !== 1 || item.unitPrice !== null ? (
                      <AppText variant="caption" color="textSecondary">
                        {item.quantity}
                        {item.unit ? ` ${t(`unit.${item.unit}`)}` : ''}
                        {item.unitPrice !== null ? ` × ${money(item.unitPrice)}` : ''}
                      </AppText>
                    ) : null}
                    {showRaw && item.rawText ? (
                      <AppText variant="caption" color="textTertiary" style={styles.raw}>
                        {item.rawText}
                      </AppText>
                    ) : null}
                  </View>
                  <AppText variant="bodyStrong" color={item.total < 0 ? 'accent' : 'text'}>
                    {money(item.total)}
                  </AppText>
                </Pressable>
              ))}
              {items.length > ITEMS_SHOWN ? (
                <Pressable
                  onPress={() => setAllItems((v) => !v)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.moreItems,
                    { borderColor: colors.border },
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <AppText variant="caption" color="accent">
                    {allItems ? t('purchases.showLess') : `${t('common.seeAll')} (${items.length})`}
                  </AppText>
                  <ChevronDown size={14} color={colors.accent} style={allItems ? styles.flip : null} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() =>
                  setEditing({
                    kind: 'item',
                    item: null,
                    name: '',
                    quantity: '1',
                    unit: 'pcs',
                    unitPrice: '',
                    total: '',
                  })
                }
                accessibilityRole="button"
                style={[styles.item, styles.addItem]}
              >
                <Plus size={16} color={colors.accent} />
                <AppText variant="callout" color="accent">
                  {t('receipt.addItem')}
                </AppText>
              </Pressable>
            </View>
          </View>
        ) : null}

        {review ? <Button label={t('receipt.confirm')} icon={CheckCircle2} onPress={confirmReceipt} /> : null}
      </ScrollView>

      <EditSheet
        visible={editing !== null}
        title={
          editing?.kind === 'item'
            ? editing.item
              ? t('receipt.editItem')
              : t('receipt.addItem')
            : editing
              ? t(
                  (
                    {
                      merchant: 'receipt.merchant',
                      total: 'receipt.total',
                      date: 'receipt.date',
                      category: 'receipt.category',
                      card: 'receipt.card',
                    } as const
                  )[editing.kind],
                )
              : ''
        }
        onClose={() => setEditing(null)}
        onSave={save}
        footer={
          editing?.kind === 'item' && editing.item ? (
            <Button
              label={t('receipt.removeItem')}
              variant="danger"
              size="md"
              onPress={async () => {
                await store().removeItem(receipt.id, editing.item!.id);
                setEditing(null);
              }}
            />
          ) : null
        }
      >
        {editing?.kind === 'merchant' ? (
          <TextField
            label={t('receipt.merchant')}
            value={editing.value}
            onChangeText={(value) => setEditing({ ...editing, value })}
            autoFocus
            maxLength={60}
          />
        ) : null}
        {editing?.kind === 'total' ? (
          <>
            <TextField
              label={`${t('receipt.total')} (${symbolOf(editing.currency)})`}
              value={editing.value}
              onChangeText={(value) => setEditing({ ...editing, value })}
              keyboardType="decimal-pad"
              autoFocus
              error={editing.value.trim() && parseAmount(editing.value) === null ? t('form.balanceInvalid') : null}
            />
            <View style={styles.unitBlock}>
              <AppText variant="caption" color="textSecondary">
                {t('receipt.currency')}
              </AppText>
              <View style={styles.chips}>
                {CURRENCIES.slice(0, 12).map((c) => (
                  <Chip
                    key={c.code}
                    label={`${c.symbol} ${c.code}`}
                    selected={editing.currency === c.code}
                    onPress={() => setEditing({ ...editing, currency: c.code })}
                  />
                ))}
              </View>
            </View>
          </>
        ) : null}
        {editing?.kind === 'date' ? (
          <TextField
            label={t('receipt.date')}
            hint={t('receipt.dateHint')}
            value={editing.value}
            onChangeText={(value) => setEditing({ ...editing, value })}
            keyboardType="numbers-and-punctuation"
            autoFocus
            error={editing.value.trim() && parseDateTimeInput(editing.value) === null ? t('receipt.dateInvalid') : null}
          />
        ) : null}
        {editing?.kind === 'category' ? (
          <CategoryPicker value={editing.value} onChange={(value) => setEditing({ ...editing, value })} />
        ) : null}
        {editing?.kind === 'card' ? (
          <View style={styles.chips}>
            <Chip
              label={t('receipt.noCard')}
              selected={editing.value === null}
              onPress={() => setEditing({ ...editing, value: null })}
            />
            {cards
              .filter((c) => !c.isDemo)
              .map((c) => (
                <Chip
                  key={c.id}
                  label={c.name}
                  selected={editing.value === c.id}
                  onPress={() => setEditing({ ...editing, value: c.id })}
                />
              ))}
          </View>
        ) : null}
        {editing?.kind === 'item' ? (
          <>
            {editing.item?.rawText ? (
              <View style={[styles.rawBox, { backgroundColor: colors.input, borderRadius: radius.md }]}>
                <AppText variant="micro" color="textTertiary">
                  {t('receipt.readAs')}
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  {editing.item.rawText}
                </AppText>
              </View>
            ) : null}
            <TextField
              label={t('receipt.itemName')}
              value={editing.name}
              onChangeText={(name) => setEditing({ ...editing, name })}
              maxLength={80}
            />
            <View style={styles.twoCols}>
              <View style={styles.flex}>
                <TextField
                  label={t('receipt.quantity')}
                  value={editing.quantity}
                  onChangeText={(quantity) => {
                    const q = parseAmount(quantity);
                    const p = parseAmount(editing.unitPrice);
                    setEditing({
                      ...editing,
                      quantity,
                      total: q !== null && p !== null ? amountToInput(Math.round(q * p * 100) / 100) : editing.total,
                    });
                  }}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.flex}>
                <TextField
                  label={t('receipt.unitPrice')}
                  value={editing.unitPrice}
                  onChangeText={(unitPrice) => {
                    const q = parseAmount(editing.quantity) ?? 1;
                    const p = parseAmount(unitPrice);
                    setEditing({
                      ...editing,
                      unitPrice,
                      total: p !== null ? amountToInput(Math.round(q * p * 100) / 100) : editing.total,
                    });
                  }}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <View style={styles.unitBlock}>
              <AppText variant="caption" color="textSecondary">
                {t('receipt.unit')}
              </AppText>
              <View style={styles.chips}>
                {ITEM_UNITS.map((u) => (
                  <Chip
                    key={u}
                    label={t(`unit.${u}`)}
                    selected={editing.unit === u}
                    onPress={() => setEditing({ ...editing, unit: editing.unit === u ? null : u })}
                  />
                ))}
              </View>
            </View>
            <TextField
              label={t('receipt.itemTotal')}
              value={editing.total}
              onChangeText={(total) => setEditing({ ...editing, total })}
              keyboardType="numbers-and-punctuation"
              error={editing.total.trim() && parseAmount(editing.total) === null ? t('form.balanceInvalid') : null}
            />
          </>
        ) : null}
      </EditSheet>

      <Modal visible={photoOpen} animationType="fade" onRequestClose={() => setPhotoOpen(false)}>
        <View style={[styles.viewer, { paddingTop: insets.top }]}>
          <View style={styles.viewerBar}>
            <IconButton icon={X} onPress={() => setPhotoOpen(false)} label={t('common.close')} tone="onColor" />
          </View>
          <ScrollView maximumZoomScale={5} minimumZoomScale={1} centerContent contentContainerStyle={styles.flexGrow}>
            {receipt.imageUri ? (
              <Image source={{ uri: receipt.imageUri }} style={styles.viewerImage} resizeMode="contain" />
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1 },
  flexShrink: { flexShrink: 1 },
  content: { paddingHorizontal: 20, gap: 16, paddingTop: 4 },
  banner: { flexDirection: 'row', gap: 10, padding: 14, borderWidth: 1, alignItems: 'flex-start' },
  photo: { height: 150, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  photoLabel: {
    position: 'absolute',
    left: 10,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 6,
    paddingHorizontal: 6,
  },
  group: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 50,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowTitle: { width: 96 },
  rowValue: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  dotted: { textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mismatch: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  unitBlock: { gap: 8 },
  moreItems: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flip: { transform: [{ rotate: '180deg' }] },
  addedAt: { marginTop: -8, paddingHorizontal: 4 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemName: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addItem: { borderBottomWidth: 0, gap: 8 },
  raw: { fontFamily: 'Menlo', marginTop: 2 },
  rawBox: { padding: 10, gap: 4 },
  twoCols: { flexDirection: 'row', gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  viewer: { flex: 1, backgroundColor: '#000' },
  viewerBar: { flexDirection: 'row', justifyContent: 'flex-end', padding: 12 },
  viewerImage: { width: '100%', height: '100%' },
});
