import { useLocalSearchParams, useRouter } from 'expo-router';
import { Package, TrendingDown, TrendingUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SearchBar } from '@/components/SearchBar';
import { Unverified } from '@/components/Unverified';
import { useT } from '@/hooks/useT';
import { localeTag } from '@/i18n';
import { useReceiptStore } from '@/store/receiptStore';
import { appCurrency, useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatMoney } from '@/utils/balance';
import { formatDateTime } from '@/utils/dates';
import { fold } from '@/utils/receipt';
import { priceHistory, summarizeProducts } from '@/utils/spending';

/** Every product bought: spend, how often, price over time and price per store. */
export const ProductsScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const locale = localeTag(useSettingsStore((s) => s.language));
  const receipts = useReceiptStore((s) => s.receipts);
  const itemsByReceipt = useReceiptStore((s) => s.items);
  const [search, setSearch] = useState('');
  // `?product=<key>` opens one product straight away (links from insights).
  const { product } = useLocalSearchParams<{ product?: string }>();
  const [open, setOpen] = useState<string | null>(product ?? null);
  const currency = useSettingsStore(appCurrency);
  const money = (n: number) => formatMoney(n, currency, locale);

  const items = useMemo(() => Object.values(itemsByReceipt).flat(), [itemsByReceipt]);
  const byId = useMemo(() => new Map(receipts.map((r) => [r.id, r])), [receipts]);
  const products = useMemo(() => summarizeProducts(items, byId), [items, byId]);
  const shown = useMemo(() => {
    const q = fold(search.trim());
    return q ? products.filter((p) => fold(p.name).includes(q)) : products;
  }, [products, search]);

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader title={t('products.title')} />
      <View style={styles.search}>
        <SearchBar value={search} onChangeText={setSearch} placeholder={t('products.search')} />
      </View>
      <FlatList
        data={shown}
        keyExtractor={(p) => p.key}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<EmptyState icon={Package} title={t('products.empty')} compact />}
        renderItem={({ item: p }) => {
          const expanded = open === p.key;
          const history = expanded ? priceHistory(p.key, items, byId) : [];
          const up = p.change && p.change.to > p.change.from;
          return (
            <Pressable
              onPress={() => setOpen(expanded ? null : p.key)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
              ]}
            >
              <View style={styles.row}>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={2}>
                    {p.name}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {t('products.spent', { spent: money(p.spent), n: p.times })}
                  </AppText>
                </View>
                <View style={styles.right}>
                  {p.last ? <AppText variant="bodyStrong">{money(p.last.unitPrice)}</AppText> : null}
                  {p.change ? (
                    <View style={styles.inline}>
                      {up ? (
                        <TrendingUp size={13} color={colors.warning} />
                      ) : (
                        <TrendingDown size={13} color={colors.accent} />
                      )}
                      <AppText variant="caption" color={up ? colors.warning : colors.accent}>
                        {money(p.change.from)} → {money(p.change.to)}
                      </AppText>
                    </View>
                  ) : null}
                </View>
              </View>
              {expanded ? (
                <View style={[styles.detail, { borderColor: colors.border }]}>
                  {p.byStore.length > 1 ? (
                    <View style={styles.block}>
                      <AppText variant="micro" color="textTertiary">
                        {t('products.byStore')}
                      </AppText>
                      {p.byStore.map((s, i) => (
                        <View key={s.merchant} style={styles.line}>
                          <AppText variant="callout" style={styles.flex} color={i === 0 ? 'accent' : 'text'}>
                            {s.merchant}
                            {i === 0 ? ` · ${t('products.cheapest')}` : ''}
                          </AppText>
                          <AppText variant="callout">{money(s.unitPrice)}</AppText>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  <View style={styles.block}>
                    <AppText variant="micro" color="textTertiary">
                      {t('products.history')}
                    </AppText>
                    {[...history].reverse().map((h) => (
                      <Pressable
                        key={`${h.receiptId}-${h.unitPrice}`}
                        onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: h.receiptId } })}
                        style={styles.line}
                        accessibilityRole="link"
                      >
                        <AppText variant="caption" color="textSecondary" style={styles.flex}>
                          {formatDateTime(h.at, locale)} · {h.merchant ?? '—'}
                        </AppText>
                        {!h.confirmed ? <Unverified label="?" /> : null}
                        <AppText variant="callout">{money(h.unitPrice)}</AppText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: { paddingHorizontal: 20, paddingBottom: 12 },
  list: { paddingHorizontal: 20, gap: 10 },
  card: { borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  right: { alignItems: 'flex-end', gap: 2 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detail: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 12 },
  block: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
