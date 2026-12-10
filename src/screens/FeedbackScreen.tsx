import Constants from 'expo-constants';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Heart, Lightbulb, Mail, Star, Bug } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import {
  buildFeedbackEmail,
  FEATURE_TOPICS,
  FEEDBACK_EMAIL,
  type FeatureTopic,
  type FeedbackKind,
} from '@/feedback/rules';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { canRequestStoreReview, requestStoreReview, sendFeedback } from '@/services/feedbackService';
import { haptics } from '@/services/hapticsService';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme/ThemeProvider';

const isKind = (v: unknown): v is FeedbackKind => v === 'idea' || v === 'problem' || v === 'praise';

export const FeedbackScreen = () => {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const params = useLocalSearchParams<{ kind?: string }>();
  const language = useSettingsStore((s) => s.language);
  const [kind, setKind] = useState<FeedbackKind>(isKind(params.kind) ? params.kind : 'idea');
  const [topics, setTopics] = useState<FeatureTopic[]>([]);
  const [message, setMessage] = useState('');
  const [includeDevice, setIncludeDevice] = useState(true);
  const [sending, setSending] = useState(false);
  const [canRate, setCanRate] = useState(false);

  useEffect(() => {
    canRequestStoreReview().then(setCanRate);
  }, []);

  const toggle = (topic: FeatureTopic) => {
    haptics.selection();
    setTopics((cur) => (cur.includes(topic) ? cur.filter((x) => x !== topic) : [...cur, topic]));
  };

  const ready = message.trim().length > 0 || (kind === 'idea' && topics.length > 0);

  const send = async () => {
    if (!ready) return;
    setSending(true);
    const topicLabels = Object.fromEntries(
      FEATURE_TOPICS.map((x) => [x, t(`feedback.topic.${x}` as TranslationKey)]),
    ) as Record<FeatureTopic, string>;
    const { subject, body } = buildFeedbackEmail(
      {
        kind,
        topics: kind === 'idea' ? topics : [],
        message,
        device: includeDevice
          ? {
              appVersion: Constants.expoConfig?.version ?? '1.0.0',
              os: `${Platform.OS} ${String(Platform.Version)}`,
              language,
            }
          : null,
      },
      {
        subject: t('feedback.emailSubject'),
        kind: t(`feedback.kind.${kind}` as TranslationKey),
        topicsTitle: t('feedback.topicsTitle'),
        topics: topicLabels,
      },
    );
    try {
      const result = await sendFeedback(subject, body);
      haptics.success();
      if (result === 'opened') {
        toast.success(t('feedback.thanks'));
        router.back();
      } else {
        toast.info(t('feedback.copied', { email: FEEDBACK_EMAIL }));
      }
    } catch {
      haptics.error();
      toast.error(t('error.generic'));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader title={t('feedback.title')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.hero, { backgroundColor: colors.accentSoft, borderRadius: radius.xl }]}>
            <Heart size={26} color={colors.accent} />
            <AppText variant="subheading" style={styles.center}>
              {t('feedback.heroTitle')}
            </AppText>
            <AppText variant="callout" color="textSecondary" style={styles.center}>
              {t('feedback.heroBody')}
            </AppText>
          </View>

          <SegmentedControl<FeedbackKind>
            accessibilityLabel={t('feedback.title')}
            value={kind}
            onChange={setKind}
            options={[
              { value: 'idea', label: t('feedback.kind.idea') },
              { value: 'problem', label: t('feedback.kind.problem') },
              { value: 'praise', label: t('feedback.kind.praise') },
            ]}
          />

          {kind === 'idea' ? (
            <View style={styles.section}>
              <AppText variant="caption" color="textSecondary">
                {t('feedback.topicsQuestion')}
              </AppText>
              <View style={styles.chips}>
                {FEATURE_TOPICS.map((x) => (
                  <Chip
                    key={x}
                    label={t(`feedback.topic.${x}` as TranslationKey)}
                    selected={topics.includes(x)}
                    onPress={() => toggle(x)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <TextField
            label={kind === 'problem' ? t('feedback.message.problem') : t('feedback.message.label')}
            value={message}
            onChangeText={setMessage}
            placeholder={
              kind === 'problem'
                ? t('feedback.placeholder.problem')
                : kind === 'praise'
                  ? t('feedback.placeholder.praise')
                  : t('feedback.placeholder.idea')
            }
            multiline
            maxLength={2000}
          />

          <View
            style={[
              styles.row,
              { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
            ]}
          >
            <View style={styles.flex}>
              <AppText variant="body">{t('feedback.includeDevice')}</AppText>
              <AppText variant="caption" color="textTertiary">
                {t('feedback.includeDeviceBody')}
              </AppText>
            </View>
            <Switch
              value={includeDevice}
              onValueChange={setIncludeDevice}
              trackColor={{ true: colors.accent, false: colors.borderStrong }}
              thumbColor="#FFFFFF"
              accessibilityLabel={t('feedback.includeDevice')}
            />
          </View>

          <Button
            label={t('feedback.send')}
            icon={kind === 'problem' ? Bug : kind === 'praise' ? Heart : Lightbulb}
            onPress={send}
            loading={sending}
            disabled={!ready}
          />
          <View style={styles.note}>
            <Mail size={14} color={colors.textTertiary} />
            <AppText variant="caption" color="textTertiary" style={styles.flex}>
              {t('feedback.howItWorks', { email: FEEDBACK_EMAIL })}
            </AppText>
          </View>

          {canRate && kind === 'praise' ? (
            <Button label={t('feedback.rate')} icon={Star} variant="secondary" onPress={() => requestStoreReview()} />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  content: { paddingHorizontal: 20, gap: 18, paddingTop: 8, maxWidth: 560, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 6, padding: 20 },
  section: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: StyleSheet.hairlineWidth },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
});
