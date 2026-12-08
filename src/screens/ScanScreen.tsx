import { CameraView, useCameraPermissions, type BarcodeScanningResult, type BarcodeType } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import { Camera, CheckCircle2, Flashlight, FlashlightOff, Keyboard, X } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { FORMAT_BY_ID } from '@/constants/barcodeFormats';
import { useT } from '@/hooks/useT';
import { fromScannerType } from '@/services/barcodeService';
import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import type { BarcodeFormat } from '@/types';
import { formatCodeForDisplay } from '@/utils/text';

const SCAN_TYPES: BarcodeType[] = [
  'qr',
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'code128',
  'code39',
  'code93',
  'itf14',
  'codabar',
  'pdf417',
  'aztec',
  'datamatrix',
];

export const ScanScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, radius } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(true);
  const [torch, setTorch] = useState(false);
  const [mountError, setMountError] = useState(false);
  const [result, setResult] = useState<{ format: BarcodeFormat; value: string } | null>(null);
  const lock = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const onScanned = useCallback((scan: BarcodeScanningResult) => {
    if (lock.current || !scan.data) return;
    const mapped = fromScannerType(String(scan.type), scan.data);
    if (!mapped) return;
    lock.current = true;
    haptics.success();
    setResult(mapped);
  }, []);

  const rescan = () => {
    setResult(null);
    lock.current = false;
  };

  const useCode = () => {
    if (!result) return;
    haptics.light();
    router.push({ pathname: '/add/form', params: { mode: 'scan', code: result.value, format: result.format } });
    // Allow a new scan if the user comes back.
    setTimeout(rescan, 400);
  };

  const manual = () => router.replace({ pathname: '/add/form', params: { mode: 'manual' } });

  const frame = Math.min(width - 64, 320);

  // ── Permission states ──────────────────────────────────────────────
  if (!permission) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!permission.granted || mountError) {
    const denied = !permission.granted && !permission.canAskAgain;
    return (
      <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top > 30 ? 8 : insets.top }]}>
        <View style={styles.topBarPlain}>
          <IconButton icon={X} onPress={() => router.back()} label={t('common.close')} />
        </View>
        <Animated.View entering={FadeInDown} style={[styles.permission, { paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.permIcon, { backgroundColor: colors.accentSoft, borderRadius: radius.xl }]}>
            <Camera size={32} color={colors.accent} />
          </View>
          <AppText variant="heading" align="center">
            {mountError ? t('scan.unavailable') : t('scan.permission.title')}
          </AppText>
          <AppText variant="callout" color="textSecondary" align="center">
            {mountError ? '' : denied ? t('scan.permission.denied') : t('scan.permission.body')}
          </AppText>
          <View style={styles.permActions}>
            {mountError ? null : denied ? (
              <Button label={t('scan.permission.settings')} onPress={() => Linking.openSettings()} />
            ) : (
              <Button label={t('scan.permission.allow')} onPress={requestPermission} />
            )}
            <Button label={t('scan.manualInstead')} variant="secondary" icon={Keyboard} onPress={manual} />
          </View>
        </Animated.View>
      </View>
    );
  }

  // ── Camera ──────────────────────────────────────────────────────────
  return (
    <View style={styles.flex}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        active={focused}
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: SCAN_TYPES }}
        onBarcodeScanned={result ? undefined : onScanned}
        onMountError={() => setMountError(true)}
      />

      {/* Dimmed overlay with a clear scanning window */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={styles.dim} />
        <View style={{ flexDirection: 'row', height: frame * 0.72 }}>
          <View style={styles.dim} />
          <View style={{ width: frame }}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
              <View
                key={corner}
                style={[
                  styles.corner,
                  { borderColor: result ? colors.accent : '#FFFFFF' },
                  corner.includes('t') ? { top: 0, borderTopWidth: 4 } : { bottom: 0, borderBottomWidth: 4 },
                  corner.includes('l') ? { left: 0, borderLeftWidth: 4 } : { right: 0, borderRightWidth: 4 },
                ]}
              />
            ))}
          </View>
          <View style={styles.dim} />
        </View>
        <View style={[styles.dim, styles.hintArea]}>
          <AppText variant="callout" color="#FFFFFF" align="center" style={styles.hint}>
            {t('scan.hint')}
          </AppText>
        </View>
      </View>

      <View style={[styles.topBar, { paddingTop: insets.top > 30 ? 12 : insets.top + 8 }]}>
        <IconButton icon={X} onPress={() => router.back()} label={t('common.close')} tone="onColor" />
        <AppText variant="subheading" color="#FFFFFF">
          {t('scan.title')}
        </AppText>
        <IconButton
          icon={torch ? FlashlightOff : Flashlight}
          onPress={() => {
            haptics.selection();
            setTorch((v) => !v);
          }}
          label={t('scan.torch')}
          tone="onColor"
        />
      </View>

      {!result ? (
        <Animated.View entering={FadeIn.delay(300)} style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
          <Button label={t('scan.manualInstead')} variant="secondary" icon={Keyboard} onPress={manual} size="md" />
        </Animated.View>
      ) : (
        <Animated.View
          entering={SlideInDown.springify().damping(18)}
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + 20, borderColor: colors.border },
          ]}
        >
          <View style={styles.sheetHead}>
            <CheckCircle2 size={22} color={colors.accent} />
            <AppText variant="subheading">{t('scan.success')}</AppText>
          </View>
          <View
            style={[
              styles.codeBox,
              { backgroundColor: colors.input, borderColor: colors.border, borderRadius: radius.md },
            ]}
          >
            <AppText variant="micro" color="textTertiary">
              {FORMAT_BY_ID[result.format].label.toUpperCase()}
            </AppText>
            <AppText variant="mono" numberOfLines={3} selectable>
              {formatCodeForDisplay(result.value)}
            </AppText>
          </View>
          <Button label={t('scan.useCode')} onPress={useCode} />
          <Button label={t('scan.rescan')} variant="ghost" onPress={rescan} size="md" />
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  hintArea: { alignItems: 'center', paddingTop: 24, paddingHorizontal: 32 },
  hint: { opacity: 0.9 },
  corner: { position: 'absolute', width: 34, height: 34, borderRadius: 4 },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBarPlain: { paddingHorizontal: 16, height: 56, justifyContent: 'center' },
  bottomBar: { position: 'absolute', left: 20, right: 20, bottom: 0 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  codeBox: { padding: 14, gap: 4, borderWidth: StyleSheet.hairlineWidth },
  permission: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28, gap: 12 },
  permIcon: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  permActions: { alignSelf: 'stretch', gap: 10, marginTop: 16 },
});
