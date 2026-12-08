import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Sun, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BarcodeView } from '@/components/BarcodeView';
import { useBrightnessBoost } from '@/hooks/useBrightnessBoost';
import { useCard } from '@/hooks/useCard';
import { useKeepScreenOn } from '@/hooks/useKeepScreenOn';
import { useT } from '@/hooks/useT';
import { useWalletStore } from '@/store/walletStore';

/**
 * Checkout mode: pure white canvas, the code as large as possible, max brightness
 * and the screen kept awake. Everything is restored when the screen closes.
 */
export const PresentScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const card = useCard(id);
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const markUsed = useWalletStore((s) => s.markUsed);

  useKeepScreenOn('kardly-present');
  useBrightnessBoost(true);

  useEffect(() => {
    if (card) markUsed(card.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id]);

  const close = () => router.back();
  const hasCode = !!card?.barcodeValue && !!card.barcodeFormat;
  const available = Math.min(width, 700) - 32;

  return (
    <View style={[styles.flex, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="dark" />
      <View style={styles.top}>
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

      <View style={styles.center}>
        {card ? (
          <Animated.View entering={ZoomIn.springify().damping(18)} style={styles.inner}>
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
        ) : (
          <AppText variant="callout" color="#6B7280">
            {t('card.notFound')}
          </AppText>
        )}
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
  top: { height: 56, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'flex-end' },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F2F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  inner: { alignItems: 'center', gap: 24 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 12 },
});
