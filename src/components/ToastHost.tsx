import { AlertCircle, CheckCircle2, Info } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToastStore } from '@/store/toastStore';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

export const ToastHost = () => {
  const current = useToastStore((s) => s.current);
  const hide = useToastStore((s) => s.hide);
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();

  useEffect(() => {
    if (!current) return undefined;
    const timer = setTimeout(() => hide(current.id), current.action ? 4500 : 2600);
    return () => clearTimeout(timer);
  }, [current, hide]);

  if (!current) return null;
  const Icon = current.tone === 'error' ? AlertCircle : current.tone === 'info' ? Info : CheckCircle2;
  const tint =
    current.tone === 'error' ? colors.danger : current.tone === 'info' ? colors.textSecondary : colors.accent;

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8 }]}>
      <Animated.View
        key={current.id}
        entering={FadeInUp.springify().damping(18)}
        exiting={FadeOutUp.duration(180)}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[
          styles.toast,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.borderStrong,
            borderRadius: radius.lg,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <View style={styles.row}>
          <Pressable style={styles.message} onPress={() => hide(current.id)} accessibilityLabel={current.message}>
            <Icon size={20} color={tint} />
            <AppText variant="callout" style={styles.text} numberOfLines={2}>
              {current.message}
            </AppText>
          </Pressable>
          {current.action ? (
            <Pressable
              hitSlop={10}
              accessibilityRole="button"
              onPress={() => {
                current.action?.onPress();
                hide(current.id);
              }}
            >
              <AppText variant="bodyStrong" color="accent">
                {current.action.label}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  toast: {
    marginHorizontal: 16,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14 },
  message: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { flex: 1 },
});
