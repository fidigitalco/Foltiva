import { useRouter } from 'expo-router';
import { ThumbsDown, ThumbsUp, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { shouldShowFeedbackPrompt } from '@/feedback/rules';
import { useT } from '@/hooks/useT';
import { haptics } from '@/services/hapticsService';
import { requestStoreReview } from '@/services/feedbackService';
import { useFeedbackStore } from '@/store/feedbackStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

/**
 * A one-tap question shown once, after Foltiva has been useful a few times.
 * 👍 → native store rating sheet. 👎 → feedback form, so problems reach us instead of a 1-star review.
 */
export const FeedbackPrompt = () => {
  const t = useT();
  const router = useRouter();
  const { colors, radius } = useTheme();
  const state = useFeedbackStore();
  // Evaluated once per mount; the wallet remounts often enough for a days-based rule.
  const [now] = useState(() => Date.now());
  if (!shouldShowFeedbackPrompt(state, now)) return null;

  const yes = async () => {
    haptics.success();
    state.answer();
    const shown = await requestStoreReview();
    toast.success(shown ? t('feedback.prompt.thanks') : t('feedback.thanks'));
  };
  const no = () => {
    haptics.light();
    state.answer();
    router.push({ pathname: '/settings/feedback', params: { kind: 'problem' } });
  };

  return (
    <Animated.View
      entering={FadeIn}
      exiting={FadeOut}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}
    >
      <View style={styles.head}>
        <AppText variant="bodyStrong" style={styles.flex}>
          {t('feedback.prompt.title')}
        </AppText>
        <PressableScale onPress={state.dismiss} accessibilityLabel={t('common.close')} hitSlop={10}>
          <X size={18} color={colors.textTertiary} />
        </PressableScale>
      </View>
      <View style={styles.actions}>
        <PressableScale
          onPress={yes}
          accessibilityLabel={t('feedback.prompt.yes')}
          style={[styles.btn, { backgroundColor: colors.accentSoft, borderRadius: radius.md }]}
        >
          <ThumbsUp size={18} color={colors.accent} />
          <AppText variant="bodyStrong" color="accent">
            {t('feedback.prompt.yes')}
          </AppText>
        </PressableScale>
        <PressableScale
          onPress={no}
          accessibilityLabel={t('feedback.prompt.no')}
          style={[styles.btn, { backgroundColor: colors.surfacePressed, borderRadius: radius.md }]}
        >
          <ThumbsDown size={18} color={colors.textSecondary} />
          <AppText variant="bodyStrong" color="textSecondary">
            {t('feedback.prompt.no')}
          </AppText>
        </PressableScale>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: 14, gap: 12, borderWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44 },
});
