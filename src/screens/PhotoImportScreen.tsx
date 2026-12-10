import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { ImagePlus, Info, Keyboard, ScanSearch } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ScreenHeader } from '@/components/ScreenHeader';
import { DEFAULT_CARD_COLOR } from '@/constants/colors';
import { useT } from '@/hooks/useT';
import { normalizeBarcodeValue } from '@/services/barcodeService';
import { haptics } from '@/services/hapticsService';
import { analyzeCardImage, imageScanSupportsLinear, numberOnlyFormParams } from '@/services/scanService';
import { toast } from '@/store/toastStore';
import { CardLimitError, DuplicateCardError, useWalletStore } from '@/store/walletStore';
import { findCardWithCode } from '@/utils/duplicates';
import { useTheme } from '@/theme/ThemeProvider';

type Phase = 'idle' | 'detecting' | 'saving' | 'notFound';

export const PhotoImportScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  const [aspect, setAspect] = useState(1.586);
  const [phase, setPhase] = useState<Phase>('idle');
  const addCard = useWalletStore((s) => s.addCard);

  /**
   * Reads the code (and, where possible, the card name) from the photo and saves the card right
   * away. The photo is only analysed: it is not kept as card artwork.
   */
  const pick = async () => {
    let asset: ImagePicker.ImagePickerAsset | undefined;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false });
      if (res.canceled) return;
      asset = res.assets[0];
    } catch {
      toast.error(t('photo.permission'));
      return;
    }
    if (!asset) return;
    setUri(asset.uri);
    if (asset.width && asset.height) setAspect(asset.width / asset.height);
    setPhase('detecting');

    const analysis = await analyzeCardImage(asset.uri).catch(() => null);
    // No barcode, but a printed number: let the user check it in the form and save it as a number-only card.
    if (analysis && !analysis.code && analysis.printedNumber) {
      haptics.light();
      setPhase('idle');
      router.replace({ pathname: '/add/form', params: numberOnlyFormParams(analysis) });
      return;
    }
    if (!analysis?.code) {
      haptics.warning();
      setPhase('notFound');
      return;
    }

    const { format, value } = analysis.code;
    const checked = normalizeBarcodeValue(format, value);
    const code = checked.ok ? checked.value : value;

    // Same code already saved: open that card instead of creating a duplicate.
    const cards = useWalletStore.getState().cards;
    const existingId = findCardWithCode(cards, code);
    if (existingId) {
      haptics.light();
      setPhase('idle');
      toast.info(t('duplicate.exists', { name: cards.find((c) => c.id === existingId)?.name ?? '' }));
      router.dismissTo('/');
      setTimeout(() => router.push({ pathname: '/card/[id]', params: { id: existingId } }), 350);
      return;
    }

    // No readable name: open the form with everything else filled in, so only the name is typed.
    if (!analysis.name) {
      haptics.light();
      setPhase('idle');
      router.replace({
        pathname: '/add/form',
        params: {
          mode: 'photo',
          code,
          format,
          categoryId: analysis.categoryId,
          ...(analysis.color ? { color: analysis.color } : {}),
        },
      });
      return;
    }

    setPhase('saving');
    try {
      const card = await addCard({
        name: analysis.name,
        barcodeValue: code,
        barcodeFormat: format,
        categoryId: analysis.categoryId,
        color: analysis.color ?? DEFAULT_CARD_COLOR,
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
      toast.success(t('photo.saved', { name: card.name }));
      router.dismissTo('/');
      setTimeout(() => router.push({ pathname: '/card/[id]', params: { id: card.id } }), 350);
    } catch (e) {
      haptics.error();
      setPhase('idle');
      if (e instanceof CardLimitError) {
        toast.error(t('pro.limitReached.title'));
        router.push('/pro');
      } else if (e instanceof DuplicateCardError) {
        toast.info(t('duplicate.exists', { name: e.existing.name }));
      } else {
        toast.error(t('error.generic'));
      }
    }
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader title={t('photo.title')} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {uri ? (
          <Animated.View
            entering={FadeIn}
            style={[styles.preview, { borderRadius: radius.xl, borderColor: colors.border }]}
          >
            <Image
              source={{ uri }}
              style={{ width: '100%', aspectRatio: Math.max(0.6, Math.min(aspect, 2.2)) }}
              resizeMode="cover"
            />
            {phase === 'detecting' || phase === 'saving' ? (
              <View style={[StyleSheet.absoluteFill, styles.detecting]}>
                <ActivityIndicator color="#FFFFFF" />
                <AppText variant="callout" color="#FFFFFF">
                  {phase === 'saving' ? t('photo.saving') : t('photo.detecting')}
                </AppText>
              </View>
            ) : null}
          </Animated.View>
        ) : (
          <Animated.View
            entering={FadeInDown}
            style={[
              styles.placeholder,
              { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderRadius: radius.xl },
            ]}
          >
            <View style={[styles.phIcon, { backgroundColor: colors.accentSoft }]}>
              <ScanSearch size={30} color={colors.accent} />
            </View>
            <AppText variant="callout" color="textSecondary" align="center" style={styles.intro}>
              {t('photo.intro')}
            </AppText>
          </Animated.View>
        )}

        {phase === 'notFound' ? (
          <Animated.View
            entering={FadeInDown}
            style={[
              styles.result,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: StyleSheet.hairlineWidth,
                borderRadius: radius.lg,
              },
            ]}
          >
            <AppText variant="bodyStrong">{t('photo.notFound.title')}</AppText>
            <AppText variant="callout" color="textSecondary">
              {t('photo.notFound.body')}
            </AppText>
          </Animated.View>
        ) : null}

        {!imageScanSupportsLinear ? (
          <View style={styles.note}>
            <Info size={14} color={colors.textTertiary} style={{ marginTop: 2 }} />
            <AppText variant="caption" color="textTertiary" style={styles.flex}>
              {t('photo.iosLimit')}
            </AppText>
          </View>
        ) : null}

        <View style={styles.actions}>
          {phase === 'notFound' ? (
            <Button
              label={t('photo.enterManually')}
              icon={Keyboard}
              onPress={() => router.push({ pathname: '/add/form', params: { mode: 'manual' } })}
            />
          ) : null}
          <Button
            label={uri ? t('photo.pickAnother') : t('photo.pick')}
            icon={ImagePlus}
            variant={uri ? 'ghost' : 'primary'}
            onPress={pick}
            disabled={phase === 'detecting' || phase === 'saving'}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16, paddingTop: 4 },
  preview: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  detecting: { backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', gap: 10 },
  placeholder: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 14,
  },
  phIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  intro: { maxWidth: 300 },
  result: { padding: 16, gap: 8 },
  note: { flexDirection: 'row', gap: 6, paddingHorizontal: 4 },
  actions: { gap: 10, marginTop: 4 },
});
