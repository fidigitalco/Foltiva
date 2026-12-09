import {
  Check,
  Crown,
  History,
  Infinity as InfinityIcon,
  Palette,
  ShieldCheck,
  Shapes,
  SlidersHorizontal,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ScreenHeader } from '@/components/ScreenHeader';
import { countLimitedCards, FREE_CARD_LIMIT, PRO_FEATURES, TEST_PURCHASES, type ProFeature } from '@/entitlements';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { useEntitlementStore } from '@/store/entitlementStore';
import { toast } from '@/store/toastStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';

const FEATURE_ICONS: Record<ProFeature, LucideIcon> = {
  unlimitedCards: InfinityIcon,
  premiumDesigns: Palette,
  customLooks: SlidersHorizontal,
  colorsIcons: Shapes,
  balanceTracking: Wallet,
  balanceHistory: History,
};

const FREE_ITEMS: TranslationKey[] = [
  'pro.free.cards',
  'pro.free.design',
  'pro.free.search',
  'pro.free.categories',
  'pro.free.scan',
  'pro.free.offline',
];

export const ProScreen = () => {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const isPro = useEntitlementStore((s) => s.isPro);
  const source = useEntitlementStore((s) => s.source);
  const purchasesAvailable = useEntitlementStore((s) => s.purchasesAvailable);
  const product = useEntitlementStore((s) => s.product);
  const purchaseLifetime = useEntitlementStore((s) => s.purchaseLifetime);
  const restore = useEntitlementStore((s) => s.restore);
  const setDeveloperPro = useEntitlementStore((s) => s.setDeveloperPro);
  const used = useWalletStore((s) => countLimitedCards(s.cards));
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);

  const onBuy = async () => {
    setBusy('buy');
    const result = await purchaseLifetime();
    setBusy(null);
    if (result.status === 'purchased') {
      haptics.success();
      toast.success(t('pro.active'));
    } else if (result.status === 'unavailable') {
      toast.info(t('pro.purchasesUnavailable'));
    } else if (result.status === 'error') {
      haptics.error();
      toast.error(t('error.generic'));
    }
  };

  const onRestore = async () => {
    setBusy('restore');
    const snapshot = await restore();
    setBusy(null);
    if (snapshot.isPro) {
      haptics.success();
      toast.success(t('pro.restored'));
    } else {
      toast.info(purchasesAvailable ? t('pro.restoreNone') : t('pro.purchasesUnavailable'));
    }
  };

  const progress = Math.min(1, used / FREE_CARD_LIMIT);

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader leading="close" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.hero}>
          <View style={[styles.crown, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}>
            <Crown size={34} color={colors.accent} strokeWidth={1.8} />
          </View>
          <AppText variant="display" accessibilityRole="header">
            {t('pro.title')}
          </AppText>
          <AppText variant="callout" color="textSecondary" style={styles.center}>
            {isPro ? t('pro.activeBody') : t('pro.subtitle')}
          </AppText>
          {isPro ? (
            <View style={[styles.pill, { backgroundColor: colors.accent }]}>
              <AppText variant="caption" color={colors.onAccent}>
                {source === 'developer' ? t('pro.developerActive') : t('pro.active')}
              </AppText>
            </View>
          ) : null}
        </View>

        {!isPro ? (
          <View
            style={[
              styles.box,
              { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
            ]}
          >
            <AppText variant="caption" color="textSecondary">
              {t('pro.usage', { used, limit: FREE_CARD_LIMIT })}
            </AppText>
            <View style={[styles.track, { backgroundColor: colors.surfacePressed }]}>
              <View
                style={[
                  styles.fill,
                  { width: `${progress * 100}%`, backgroundColor: progress >= 1 ? colors.warning : colors.accent },
                ]}
              />
            </View>
          </View>
        ) : null}

        <View style={styles.list}>
          {PRO_FEATURES.map((f) => {
            const Icon = FEATURE_ICONS[f.id];
            return (
              <View key={f.id} style={styles.feature}>
                <View style={[styles.featureIcon, { backgroundColor: colors.accentSoft, borderRadius: radius.md }]}>
                  <Icon size={20} color={colors.accent} />
                </View>
                <View style={styles.flex}>
                  <View style={styles.featureHead}>
                    <AppText variant="bodyStrong">{t(`pro.feature.${f.id}` as TranslationKey)}</AppText>
                    {f.status === 'planned' ? (
                      <View style={[styles.soon, { borderColor: colors.borderStrong }]}>
                        <AppText variant="micro" color="textTertiary">
                          {t('pro.soon').toUpperCase()}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                  <AppText variant="caption" color="textSecondary">
                    {t(`pro.feature.${f.id}.body` as TranslationKey, { n: FREE_CARD_LIMIT })}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>

        <View
          style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}
        >
          <AppText variant="bodyStrong">{t('pro.freeTitle')}</AppText>
          {FREE_ITEMS.map((key) => (
            <View key={key} style={styles.freeRow}>
              <Check size={16} color={colors.accent} strokeWidth={2.6} />
              <AppText variant="callout" color="textSecondary" style={styles.flex}>
                {t(key, { n: FREE_CARD_LIMIT })}
              </AppText>
            </View>
          ))}
        </View>

        <View style={[styles.promise, { backgroundColor: colors.accentSoft, borderRadius: radius.lg }]}>
          <ShieldCheck size={20} color={colors.accent} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{t('pro.promise.title')}</AppText>
            <AppText variant="caption" color="textSecondary">
              {t('pro.promise.body', { n: FREE_CARD_LIMIT })}
            </AppText>
          </View>
        </View>

        {!isPro ? (
          <View style={styles.actions}>
            <Button
              label={
                !purchasesAvailable
                  ? t('pro.buySoon')
                  : product
                    ? `${t('pro.buy')} · ${product.displayPrice}`
                    : t('pro.buy')
              }
              icon={Crown}
              onPress={onBuy}
              loading={busy === 'buy'}
              disabled={!purchasesAvailable || busy !== null}
            />
            {!purchasesAvailable ? (
              <AppText variant="caption" color="textTertiary" style={styles.center}>
                {t('pro.purchasesUnavailable')}
              </AppText>
            ) : (
              <AppText variant="caption" color="textTertiary" style={styles.center}>
                {TEST_PURCHASES ? t('pro.testNote') : t('pro.oneTime')}
              </AppText>
            )}
          </View>
        ) : null}
        <Button
          label={t('pro.restore')}
          variant="ghost"
          size="md"
          onPress={onRestore}
          loading={busy === 'restore'}
          disabled={busy !== null}
        />

        {TEST_PURCHASES ? (
          <View style={[styles.dev, { borderColor: colors.borderStrong, borderRadius: radius.lg }]}>
            <AppText variant="caption" color="textSecondary" style={styles.flex}>
              {t('pro.dev.simulate')}
            </AppText>
            <Switch
              value={isPro && source === 'developer'}
              onValueChange={(v) => setDeveloperPro(v)}
              trackColor={{ true: colors.accent, false: colors.borderStrong }}
              thumbColor="#FFFFFF"
              accessibilityLabel={t('pro.dev.simulate')}
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  content: { paddingHorizontal: 20, gap: 20, maxWidth: 560, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 8, paddingTop: 4 },
  crown: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: 4,
  },
  pill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, marginTop: 4 },
  box: { padding: 16, gap: 10, borderWidth: StyleSheet.hairlineWidth },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  list: { gap: 16 },
  feature: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  featureIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  featureHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  soon: { borderWidth: 1, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 },
  freeRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  promise: { flexDirection: 'row', gap: 12, padding: 16, alignItems: 'flex-start' },
  actions: { gap: 8 },
  dev: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1, borderStyle: 'dashed' },
});
