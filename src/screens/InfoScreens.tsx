import Constants from 'expo-constants';
import {
  Camera,
  CloudOff,
  EyeOff,
  FileJson,
  HandCoins,
  Images,
  MessageSquareHeart,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserX,
  type LucideIcon,
} from 'lucide-react-native';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { AppLogo } from '@/components/AppLogo';
import { ScreenHeader } from '@/components/ScreenHeader';
import { APP_FULL_NAME } from '@/constants/brand';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';

type PointDef = [LucideIcon, TranslationKey];

const Point = ({
  icon: Icon,
  title,
  body,
  last,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  last?: boolean;
}) => {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.point, !last && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
    >
      <View style={[styles.pointIcon, { backgroundColor: colors.accentSoft }]}>
        <Icon size={19} color={colors.accent} />
      </View>
      <View style={styles.pointText}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="callout" color="textSecondary">
          {body}
        </AppText>
      </View>
    </View>
  );
};

const Group = ({ title, points }: { title: string; points: PointDef[] }) => {
  const t = useT();
  const { colors, radius } = useTheme();
  return (
    <View style={styles.group}>
      <AppText variant="micro" color="textTertiary" style={styles.groupTitle} accessibilityRole="header">
        {title.toUpperCase()}
      </AppText>
      <View
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}
      >
        {points.map(([icon, key], i) => (
          <Point
            key={key}
            icon={icon}
            title={t(`${key}.title` as TranslationKey)}
            body={t(`${key}.body` as TranslationKey)}
            last={i === points.length - 1}
          />
        ))}
      </View>
    </View>
  );
};

/**
 * Plain-language privacy summary. Every statement here must match actual app behavior —
 * see docs/APP_STORE_PRIVACY.md for the audit it is based on.
 */
export const PrivacyScreen = () => {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();

  const promises: PointDef[] = [
    [UserX, 'privacy.noAccount' as TranslationKey],
    [Smartphone, 'privacy.onDevice' as TranslationKey],
    [EyeOff, 'privacy.noTracking' as TranslationKey],
    [HandCoins, 'privacy.noSelling' as TranslationKey],
    [CloudOff, 'privacy.noCloud' as TranslationKey],
  ];
  const permissions: PointDef[] = [
    [Camera, 'privacy.camera' as TranslationKey],
    [Images, 'privacy.photos' as TranslationKey],
  ];
  const backups: PointDef[] = [
    [FileJson, 'privacy.exportFile' as TranslationKey],
    [ShieldCheck, 'privacy.deviceBackup' as TranslationKey],
  ];
  const control: PointDef[] = [
    [Trash2, 'privacy.control' as TranslationKey],
    [MessageSquareHeart, 'privacy.feedback' as TranslationKey],
    ...(Platform.OS === 'ios' ? [] : ([[ScanLine, 'privacy.android' as TranslationKey]] as PointDef[])),
  ];

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader title={t('privacy.title')} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={[styles.hero, { backgroundColor: colors.accentSoft, borderRadius: radius.xl }]}>
          <View style={[styles.heroIcon, { backgroundColor: colors.accent }]}>
            <ShieldCheck size={30} color={colors.onAccent} strokeWidth={2} />
          </View>
          <AppText variant="title" style={styles.center} accessibilityRole="header">
            {t('privacy.heroTitle')}
          </AppText>
          <AppText variant="callout" color="textSecondary" style={styles.center}>
            {t('privacy.heroBody')}
          </AppText>
        </View>

        <Group title={t('privacy.promises')} points={promises} />
        <Group title={t('privacy.permissions')} points={permissions} />
        <Group title={t('privacy.backups')} points={backups} />
        <Group title={t('privacy.yourControl')} points={control} />

        <AppText variant="caption" color="textTertiary" style={styles.center}>
          {t('privacy.updated')}
        </AppText>
      </ScrollView>
    </View>
  );
};

export const AboutScreen = () => {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader title={t('about.title')} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.aboutHero}>
          <View style={styles.logo}>
            <AppLogo size={96} tile />
          </View>
          <AppText variant="title">{APP_FULL_NAME}</AppText>
          <AppText variant="micro" color="accent" style={styles.tagline}>
            {t('app.tagline')}
          </AppText>
          <AppText variant="callout" color="textSecondary">
            {t('app.subtitle')}
          </AppText>
          <AppText variant="caption" color="textTertiary">
            {t('settings.version')} {Constants.expoConfig?.version ?? '1.0.0'}
          </AppText>
        </View>
        <AppText variant="body" color="textSecondary">
          {t('about.body')}
        </AppText>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 22, paddingTop: 8, maxWidth: 640, width: '100%', alignSelf: 'center' },
  center: { textAlign: 'center' },
  hero: { alignItems: 'center', gap: 8, paddingVertical: 22, paddingHorizontal: 20 },
  heroIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  aboutHero: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  tagline: { letterSpacing: 1.2, textAlign: 'center' },
  logo: { marginBottom: 8 },
  group: { gap: 8 },
  groupTitle: { marginLeft: 16 },
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  point: { flexDirection: 'row', gap: 14, padding: 16 },
  pointText: { flex: 1, gap: 2 },
  pointIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
