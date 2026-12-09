import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileUp, Info, Keyboard, Ticket } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ScreenHeader } from '@/components/ScreenHeader';
import { DEFAULT_CARD_COLOR } from '@/constants/colors';
import { useT } from '@/hooks/useT';
import { normalizeBarcodeValue } from '@/services/barcodeService';
import { haptics } from '@/services/hapticsService';
import { importPassFromUri, pickPassFile, type PassImport } from '@/services/passImportService';
import { toast } from '@/store/toastStore';
import { CardLimitError, DuplicateCardError, useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import { findCardWithCode } from '@/utils/duplicates';

type Phase = 'idle' | 'reading' | 'failed';

/**
 * Adds a card from an Apple Wallet pass (.pkpass): opened from the share sheet (`?uri=`) or
 * chosen from Files. Code, name and color come straight from the pass; the file is not kept.
 */
export const PassImportScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const params = useLocalSearchParams<{ uri?: string }>();
  const addCard = useWalletStore((s) => s.addCard);
  const [phase, setPhase] = useState<Phase>('idle');
  const [failure, setFailure] = useState<string | null>(null);
  const handledUri = useRef<string | null>(null);

  const openCard = useCallback(
    (id: string) => {
      router.dismissTo('/');
      setTimeout(() => router.push({ pathname: '/card/[id]', params: { id } }), 350);
    },
    [router],
  );

  const save = useCallback(
    async (result: PassImport) => {
      if (!result.ok) {
        haptics.warning();
        setPhase('failed');
        setFailure(result.error === 'noCode' ? t('pass.noCode') : t('pass.invalid'));
        return;
      }
      const { pass, categoryId } = result;
      const checked = normalizeBarcodeValue(pass.code.format, pass.code.value);
      const code = checked.ok ? checked.value : pass.code.value;

      const cards = useWalletStore.getState().cards;
      const existingId = findCardWithCode(cards, code);
      if (existingId) {
        const existing = cards.find((c) => c.id === existingId);
        haptics.light();
        toast.info(t('duplicate.exists', { name: existing?.name ?? '' }));
        openCard(existingId);
        return;
      }

      if (!pass.name) {
        router.replace({
          pathname: '/add/form',
          params: {
            mode: 'photo',
            code,
            format: pass.code.format,
            categoryId,
            ...(pass.color ? { color: pass.color } : {}),
          },
        });
        return;
      }

      try {
        const card = await addCard({
          name: pass.name,
          barcodeValue: code,
          barcodeFormat: pass.code.format,
          categoryId,
          color: pass.color ?? DEFAULT_CARD_COLOR,
          design: 'classic',
          icon: null,
          balance: null,
          balanceUnit: null,
          imageUri: null,
          logoUri: null,
          description: null,
          notes: null,
          isFavorite: false,
        });
        haptics.success();
        toast.success(t('pass.saved', { name: card.name }));
        openCard(card.id);
      } catch (e) {
        haptics.error();
        setPhase('idle');
        if (e instanceof CardLimitError) {
          toast.error(t('pro.limitReached.title'));
          router.push('/pro');
        } else if (e instanceof DuplicateCardError) {
          toast.info(t('duplicate.exists', { name: e.existing.name }));
          openCard(e.existing.id);
        } else {
          toast.error(t('error.generic'));
        }
      }
    },
    [addCard, openCard, router, t],
  );

  // A file shared to the app ("Open in Foltiva") arrives as ?uri=.
  useEffect(() => {
    const uri = params.uri;
    if (!uri || handledUri.current === uri) return;
    handledUri.current = uri;
    setPhase('reading');
    importPassFromUri(uri).then(save, () => save({ ok: false, error: 'io' }));
  }, [params.uri, save]);

  const choose = async () => {
    setFailure(null);
    try {
      const result = await pickPassFile();
      if (!result) return;
      setPhase('reading');
      await save(result);
    } catch {
      await save({ ok: false, error: 'io' });
    }
  };

  const busy = phase === 'reading';

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader title={t('pass.title')} leading={router.canGoBack() ? 'back' : 'close'} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <Animated.View
          entering={FadeInDown}
          style={[
            styles.placeholder,
            { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderRadius: radius.xl },
          ]}
        >
          <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
            {busy ? <ActivityIndicator color={colors.accent} /> : <Ticket size={30} color={colors.accent} />}
          </View>
          <AppText variant="callout" color="textSecondary" align="center" style={styles.intro}>
            {busy ? t('pass.reading') : t('pass.intro')}
          </AppText>
        </Animated.View>

        {phase === 'failed' && failure ? (
          <Animated.View
            entering={FadeInDown}
            style={[styles.result, { backgroundColor: colors.dangerSoft, borderRadius: radius.lg }]}
          >
            <AppText variant="callout">{failure}</AppText>
          </Animated.View>
        ) : null}

        <View style={styles.note}>
          <Info size={14} color={colors.textTertiary} style={{ marginTop: 2 }} />
          <AppText variant="caption" color="textTertiary" style={styles.flex}>
            {t('pass.hint')}
          </AppText>
        </View>

        <View style={styles.actions}>
          <Button label={t('pass.choose')} icon={FileUp} onPress={choose} disabled={busy} />
          {phase === 'failed' ? (
            <Button
              label={t('photo.enterManually')}
              icon={Keyboard}
              variant="ghost"
              onPress={() => router.replace({ pathname: '/add/form', params: { mode: 'manual' } })}
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16, paddingTop: 4 },
  placeholder: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 14,
  },
  icon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  intro: { maxWidth: 300 },
  result: { padding: 16 },
  note: { flexDirection: 'row', gap: 6, paddingHorizontal: 4 },
  actions: { gap: 10, marginTop: 4 },
});
