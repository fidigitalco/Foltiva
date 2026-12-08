import { useRouter } from 'expo-router';
import {
  ChevronRight,
  ImagePlus,
  Keyboard,
  Palette,
  ScanLine,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';

interface Method {
  id: 'scan' | 'photo' | 'manual' | 'custom';
  icon: LucideIcon;
  title: TranslationKey;
  body: TranslationKey;
  primary?: boolean;
}

const METHODS: Method[] = [
  { id: 'scan', icon: ScanLine, title: 'add.scan.title', body: 'add.scan.body', primary: true },
  { id: 'photo', icon: ImagePlus, title: 'add.photo.title', body: 'add.photo.body' },
  { id: 'manual', icon: Keyboard, title: 'add.manual.title', body: 'add.manual.body' },
  { id: 'custom', icon: Palette, title: 'add.custom.title', body: 'add.custom.body' },
];

export const AddMethodScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();

  const go = (id: Method['id']) => {
    haptics.light();
    if (id === 'scan') router.push('/add/scan');
    else if (id === 'photo') router.push('/add/photo');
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

        <View style={styles.list}>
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
  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
