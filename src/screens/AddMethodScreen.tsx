import { useRouter } from 'expo-router';
import {
  ChevronRight,
  Crown,
  ImagePlus,
  Keyboard,
  ScanLine,
  ShieldCheck,
  Ticket,
  type LucideIcon,
} from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { canAddCard, countLimitedCards, FREE_CARD_LIMIT, remainingSlots } from '@/entitlements/plans';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { useEntitlementStore } from '@/store/entitlementStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';

interface Method {
  id: 'scan' | 'photo' | 'pass' | 'manual';
  icon: LucideIcon;
  title: TranslationKey;
  body: TranslationKey;
  primary?: boolean;
}

const METHODS: Method[] = [
  { id: 'scan', icon: ScanLine, title: 'add.scan.title', body: 'add.scan.body', primary: true },
  { id: 'photo', icon: ImagePlus, title: 'add.photo.title', body: 'add.photo.body' },
  { id: 'pass', icon: Ticket, title: 'add.pass.title', body: 'add.pass.body' },
  { id: 'manual', icon: Keyboard, title: 'add.manual.title', body: 'add.manual.body' },
];

export const AddMethodScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const isPro = useEntitlementStore((s) => s.isPro);
  const used = useWalletStore((s) => countLimitedCards(s.cards));
  const allowed = canAddCard(used, isPro);
  const left = remainingSlots(used, isPro);

  const go = (id: Method['id']) => {
    haptics.light();
    if (!allowed) {
      router.push('/pro');
      return;
    }
    if (id === 'scan') router.push('/add/scan');
    else if (id === 'photo') router.push('/add/photo');
    else if (id === 'pass') router.push('/add/pass');
    else router.push({ pathname: '/add/form', params: { mode: id } });
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader leading="close" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.titleBlock}>
          <AppText variant="title" accessibilityRole="header">
            {t('add.title')}
          </AppText>
          <AppText variant="callout" color="textSecondary">
            {t('add.subtitle')}
          </AppText>
        </View>

        {!allowed ? (
          <View
            style={[
              styles.limit,
              { backgroundColor: colors.surface, borderColor: colors.warning, borderRadius: radius.lg },
            ]}
            accessibilityRole="alert"
          >
            <View style={styles.limitHead}>
              <Crown size={18} color={colors.warning} />
              <AppText variant="bodyStrong">{t('pro.limitReached.title')}</AppText>
            </View>
            <AppText variant="caption" color="textSecondary">
              {t('pro.limitReached.body', { n: used, limit: FREE_CARD_LIMIT })}
            </AppText>
            <Button label={t('pro.seePro')} size="md" onPress={() => router.push('/pro')} />
          </View>
        ) : left !== null && left <= 5 ? (
          <AppText variant="caption" color="textSecondary">
            {t('pro.nearLimit', { left, limit: FREE_CARD_LIMIT })}
          </AppText>
        ) : null}

        <View style={[styles.list, !allowed && styles.dimmed]}>
          {METHODS.map((m, i) => {
            const Icon = m.icon;
            return (
              <Animated.View key={m.id} entering={FadeInDown.delay(i * 50).duration(300)}>
                <PressableScale
                  onPress={() => go(m.id)}
                  accessibilityLabel={`${t(m.title)}. ${t(m.body)}`}
                  style={[
                    styles.method,
                    {
                      backgroundColor: m.primary ? colors.accentSoft : colors.surface,
                      borderColor: m.primary ? colors.accent : colors.border,
                      borderRadius: radius.xl,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.icon,
                      { backgroundColor: m.primary ? colors.accent : colors.surfaceElevated, borderRadius: radius.md },
                    ]}
                  >
                    <Icon size={24} color={m.primary ? colors.onAccent : colors.accent} strokeWidth={2} />
                  </View>
                  <View style={styles.text}>
                    <AppText variant="bodyStrong">{t(m.title)}</AppText>
                    <AppText variant="caption" color="textSecondary">
                      {t(m.body)}
                    </AppText>
                  </View>
                  <ChevronRight size={20} color={colors.textTertiary} />
                </PressableScale>
              </Animated.View>
            );
          })}
        </View>

        <View style={styles.privacy}>
          <ShieldCheck size={16} color={colors.textTertiary} />
          <AppText variant="caption" color="textTertiary">
            {t('add.privacy')}
          </AppText>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 24 },
  titleBlock: { gap: 4, marginTop: 4 },
  list: { gap: 12 },
  method: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  limit: { padding: 16, gap: 10, borderWidth: 1 },
  limitHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dimmed: { opacity: 0.45 },
  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
