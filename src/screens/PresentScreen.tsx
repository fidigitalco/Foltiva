import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RotateCw, Sun, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BarcodeView } from '@/components/BarcodeView';
import { FORMAT_BY_ID } from '@/constants/barcodeFormats';
import { useBrightnessBoost } from '@/hooks/useBrightnessBoost';
import { useCard } from '@/hooks/useCard';
import { useKeepScreenOn } from '@/hooks/useKeepScreenOn';
import { useT } from '@/hooks/useT';
import { haptics } from '@/services/hapticsService';
import { useSettingsStore } from '@/store/settingsStore';
import { useFeedbackStore } from '@/store/feedbackStore';
import { useWalletStore } from '@/store/walletStore';
import { formatCodeForDisplay } from '@/utils/text';

const H_PAD = 16;

/**
 * Checkout mode: pure white canvas, the code as large as possible, max brightness
 * and the screen kept awake. Everything is restored when the screen closes.
 *
 * Linear barcodes can be shown rotated 90° so they span the screen's height, giving
 * roughly twice the bar width for long codes or older laser scanners. Only the code is
 * rotated — the app's orientation stays portrait, so this works regardless of the
 * device's auto-rotate setting.
 */
export const PresentScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const card = useCard(id);
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const markUsed = useWalletStore((s) => s.markUsed);
  const rotatedPref = useSettingsStore((s) => s.presentRotated);
  const setRotated = useSettingsStore((s) => s.setPresentRotated);
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);

  useKeepScreenOn('foltiva-present');
  useBrightnessBoost(true);

  useEffect(() => {
    if (card) {
      markUsed(card.id);
      useFeedbackStore.getState().recordPresent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id]);

  const close = () => router.back();
  const hasCode = !!card?.barcodeValue && !!card.barcodeFormat;
  // A printed number with no barcode: shown large so the cashier can type it.
  const numberOnly = !!card?.barcodeValue && !card.barcodeFormat;
  const isLinear = hasCode && FORMAT_BY_ID[card.barcodeFormat!].kind === 'linear';
  const rotated = isLinear && rotatedPref;
  const available = Math.min(width, 700) - H_PAD * 2;

  const toggleRotation = () => {
    haptics.selection();
    setRotated(!rotatedPref);
  };

  const renderRotated = () => {
    if (!card || !area) return null;
    // A box sized height×width, centred in the area, then turned 90° clockwise.
    const boxW = area.h;
    const boxH = area.w;
    return (
      <Animated.View
        key="rotated"
        entering={FadeIn.duration(220)}
        style={[
          styles.rotatedBox,
          {
            width: boxW,
            height: boxH,
            left: (area.w - boxW) / 2,
            top: (area.h - boxH) / 2,
            transform: [{ rotate: '90deg' }],
          },
        ]}
      >
        <AppText variant="heading" color="#111214" align="center" numberOfLines={1}>
          {card.name}
        </AppText>
        <BarcodeView
          format={card.barcodeFormat!}
          value={card.barcodeValue!}
          width={Math.min(boxW - 24, 900)}
          large
          barHeight={Math.max(80, boxH * 0.42)}
        />
      </Animated.View>
    );
  };

  const renderUpright = () => {
    if (!card) {
      return (
        <AppText variant="callout" color="#6B7280">
          {t('card.notFound')}
        </AppText>
      );
    }
    return (
      <Animated.View key="upright" entering={ZoomIn.springify().damping(18)} style={styles.inner}>
        <AppText variant="title" color="#111214" align="center" numberOfLines={1}>
          {card.name}
        </AppText>
        {hasCode ? (
          <BarcodeView
            format={card.barcodeFormat!}
            value={card.barcodeValue!}
            width={available}
            large
            barHeight={Math.min(200, height * 0.25)}
            maxMatrixSize={Math.min(available, height * 0.5, 340)}
          />
        ) : numberOnly ? (
          <>
            <AppText
              variant="mono"
              color="#111214"
              align="center"
              selectable
              adjustsFontSizeToFit
              numberOfLines={2}
              style={[styles.number, { maxWidth: available }]}
            >
              {formatCodeForDisplay(card.barcodeValue!)}
            </AppText>
            <AppText variant="caption" color="#6B7280" align="center">
              {t('number.presentHint')}
            </AppText>
          </>
        ) : card.imageUri ? (
          <>
            <Image
              source={{ uri: card.imageUri }}
              style={{ width: available, height: Math.min(available / 1.586, height * 0.6), borderRadius: 18 }}
              resizeMode="contain"
            />
            <AppText variant="caption" color="#6B7280">
              {t('present.imageOnly')}
            </AppText>
          </>
        ) : (
          <AppText variant="callout" color="#6B7280">
            {t('card.noCode')}
          </AppText>
        )}
      </Animated.View>
    );
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="dark" />
      <View style={styles.top}>
        {isLinear ? (
          <Pressable
            onPress={toggleRotation}
            hitSlop={8}
            accessibilityRole="switch"
            accessibilityState={{ checked: rotated }}
            accessibilityLabel={t('present.rotate')}
            accessibilityHint={t('present.rotateHint')}
            style={[styles.pill, rotated && styles.pillActive]}
          >
            <RotateCw size={18} color={rotated ? '#FFFFFF' : '#111214'} strokeWidth={2.4} />
            <AppText variant="callout" color={rotated ? '#FFFFFF' : '#111214'}>
              {t('present.rotate')}
            </AppText>
          </Pressable>
        ) : (
          <View />
        )}
        <Pressable
          onPress={close}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={styles.close}
        >
          <X size={22} color="#111214" strokeWidth={2.4} />
        </Pressable>
      </View>

      <View
        style={[styles.center, rotated && styles.centerRotated]}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {rotated ? renderRotated() : renderUpright()}
      </View>

      <Animated.View entering={FadeIn.delay(400)} style={styles.footer}>
        <Sun size={14} color="#6B7280" />
        <AppText variant="caption" color="#6B7280">
          {t('present.hint')}
        </AppText>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#FFFFFF' },
  number: { fontSize: 40, lineHeight: 50, letterSpacing: 3, fontWeight: '700' },
  top: {
    height: 56,
    paddingHorizontal: H_PAD,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pill: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: '#F1F2F4',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pillActive: { backgroundColor: '#111214' },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F2F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: H_PAD },
  centerRotated: { paddingHorizontal: 0, overflow: 'hidden' },
  rotatedBox: { position: 'absolute', alignItems: 'center', justifyContent: 'center', gap: 16 },
  inner: { alignItems: 'center', gap: 24 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 12 },
});
