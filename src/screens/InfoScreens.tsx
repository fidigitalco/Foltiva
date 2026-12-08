import Constants from 'expo-constants';
import { EyeOff, HardDrive, ScanLine, ShieldCheck, WalletCards, FileJson, type LucideIcon } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';

const Point = ({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) => {
  const { colors, radius } = useTheme();
  return (
    <View
      style={[styles.point, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}
    >
      <View style={[styles.pointIcon, { backgroundColor: colors.accentSoft }]}>
        <Icon size={20} color={colors.accent} />
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="callout" color="textSecondary">
          {body}
        </AppText>
      </View>
    </View>
  );
};

export const PrivacyScreen = () => {
  const t = useT();
  const insets = useSafeAreaInsets();
  const points: [LucideIcon, TranslationKey, TranslationKey][] = [
    [HardDrive, 'privacy.p1.title', 'privacy.p1.body'],
    [EyeOff, 'privacy.p2.title', 'privacy.p2.body'],
    [ScanLine, 'privacy.p3.title', 'privacy.p3.body'],
    [FileJson, 'privacy.p4.title', 'privacy.p4.body'],
  ];
  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader title={t('privacy.title')} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.hero}>
          <ShieldCheck size={44} color={useTheme().colors.accent} strokeWidth={1.6} />
        </View>
        {points.map(([icon, title, body]) => (
          <Point key={title} icon={icon} title={t(title)} body={t(body)} />
        ))}
      </ScrollView>
    </View>
  );
};

export const AboutScreen = () => {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader title={t('about.title')} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.hero}>
          <View style={[styles.logo, { backgroundColor: colors.accent, borderRadius: radius.xl }]}>
            <WalletCards size={40} color={colors.onAccent} strokeWidth={2} />
          </View>
          <AppText variant="title">Kardly</AppText>
          <AppText variant="callout" color="textSecondary">
            {t('app.tagline')}
          </AppText>
          <AppText variant="caption" color="textTertiary">
            {t('settings.version')} {Constants.expoConfig?.version ?? '1.0.0'}
          </AppText>
        </View>
        <AppText variant="body" color="textSecondary">
          {t('about.body')}
        </AppText>
        <AppText variant="callout" color="textTertiary">
          {t('about.demoNote')}
        </AppText>
        <AppText variant="callout" color="textTertiary">
          {t('about.builtWith')}
        </AppText>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 14, paddingTop: 8, maxWidth: 640, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  logo: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  point: { flexDirection: 'row', gap: 14, padding: 16, borderWidth: StyleSheet.hairlineWidth },
  pointIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
