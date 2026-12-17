import { CameraView, useCameraPermissions, type BarcodeScanningResult, type BarcodeType } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import { Camera, CheckCircle2, Flashlight, FlashlightOff, Hash, Keyboard, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { CategoryIcon } from '@/components/CategoryIcon';
import { FORMAT_BY_ID } from '@/constants/barcodeFormats';
import { OTHER_CATEGORY_ID } from '@/constants/categories';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { fromScannerType } from '@/services/barcodeService';
import { deleteTempFile } from '@/services/imageService';
import { analyzeCardImage, canReadCardDesign, numberOnlyFormParams } from '@/services/scanService';
import { toast } from '@/store/toastStore';
import { LEGACY_SHARE_PAGE_URLS, SHARE_PAGE_URL } from '@/constants/brand';
import { shareParamsFromScan } from '@/utils/shareLink';
import { haptics } from '@/services/hapticsService';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import { findCardWithCode } from '@/utils/duplicates';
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
  const { byId, label } = useCategories();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(true);
  const [torch, setTorch] = useState(false);
  const [mountError, setMountError] = useState(false);
  const [result, setResult] = useState<{ format: BarcodeFormat; value: string } | null>(null);
  /** Color and name read from one still photo of the card, taken right after the code is found. */
  const [design, setDesign] = useState<{ name: string | null; color: string | null; categoryId: string } | null>(null);
  const [reading, setReading] = useState(false);
  const lock = useRef(false);
  const camera = useRef<CameraView>(null);
  const scanId = useRef(0);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  /** Takes one photo, reads the card's color and name from it on device, then deletes the photo. */
  const readDesign = useCallback(async (id: number) => {
    if (!canReadCardDesign || !camera.current) return;
    setReading(true);
    let uri: string | null = null;
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.6, shutterSound: false, skipProcessing: false });
      uri = photo?.uri ?? null;
      if (!uri) return;
      const analysis = await analyzeCardImage(uri);
      if (mounted.current && id === scanId.current)
        setDesign({ name: analysis.name, color: analysis.color, categoryId: analysis.categoryId });
    } catch {
      // Reading the design is a bonus: the scanned code is kept either way.
    } finally {
      deleteTempFile(uri);
      if (mounted.current && id === scanId.current) setReading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const onScanned = useCallback(
    (scan: BarcodeScanningResult) => {
      if (lock.current || !scan.data) return;
      // A friend's card shown as a Foltiva share QR: open it filled in, ready to save.
      const shared = shareParamsFromScan(scan.data, [SHARE_PAGE_URL, ...LEGACY_SHARE_PAGE_URLS]);
      if (shared) {
        lock.current = true;
        haptics.success();
        router.push({ pathname: '/add/form', params: shared });
        setTimeout(() => {
          lock.current = false;
        }, 1500);
        return;
      }
      const mapped = fromScannerType(String(scan.type), scan.data);
      if (!mapped) return;
      lock.current = true;
      haptics.success();
      setResult(mapped);
      scanId.current += 1;
      void readDesign(scanId.current);
    },
    [readDesign, router],
  );

  const rescan = () => {
    scanId.current += 1;
    setResult(null);
    setDesign(null);
    setReading(false);
    lock.current = false;
  };

  const cards = useWalletStore((s) => s.cards);
  /** A card that already has the scanned code: shown right away instead of creating a duplicate. */
  const existingId = result ? findCardWithCode(cards, result.value) : null;
  const existing = existingId ? cards.find((c) => c.id === existingId) : undefined;

  const openExisting = () => {
    if (!existing) return;
    haptics.light();
    router.dismissTo('/');
    setTimeout(() => router.push({ pathname: '/card/[id]', params: { id: existing.id } }), 350);
  };

  const useCode = () => {
    if (!result) return;
    haptics.light();
    router.push({
      pathname: '/add/form',
      params: {
        mode: 'scan',
        code: result.value,
        format: result.format,
        ...(design?.name ? { name: design.name } : {}),
        ...(design?.color ? { color: design.color } : {}),
        ...(design && design.categoryId !== OTHER_CATEGORY_ID ? { categoryId: design.categoryId } : {}),
      },
    });
    // Allow a new scan if the user comes back.
    setTimeout(rescan, 400);
  };

  const manual = () => router.replace({ pathname: '/add/form', params: { mode: 'manual' } });

  /** For cards with no barcode: one photo, the printed number read on device, then the form to check it. */
  const [readingNumber, setReadingNumber] = useState(false);
  const readNumber = async () => {
    if (!camera.current || readingNumber) return;
    haptics.light();
    lock.current = true;
    setReadingNumber(true);
    let uri: string | null = null;
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.8, shutterSound: false });
      uri = photo?.uri ?? null;
      const analysis = uri ? await analyzeCardImage(uri) : null;
      if (!mounted.current) return;
      if (analysis?.code) {
        // There was a barcode after all: use it like a live scan.
        haptics.success();
        setResult(analysis.code);
        setDesign({ name: analysis.name, color: analysis.color, categoryId: analysis.categoryId });
        return;
      }
      if (analysis?.printedNumber) {
        haptics.success();
        router.push({ pathname: '/add/form', params: numberOnlyFormParams(analysis) });
        setTimeout(rescan, 400);
        return;
      }
      haptics.warning();
      toast.info(t('number.notFound'));
      lock.current = false;
    } catch {
      toast.error(t('error.generic'));
      lock.current = false;
    } finally {
      deleteTempFile(uri);
      if (mounted.current) setReadingNumber(false);
    }
  };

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
        ref={camera}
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
          {canReadCardDesign ? (
            <Button label={t('number.scanButton')} icon={Hash} onPress={readNumber} loading={readingNumber} size="md" />
          ) : null}
          <Button label={t('scan.manualInstead')} variant="secondary" icon={Keyboard} onPress={manual} size="md" />
          <AppText variant="caption" color="#FFFFFF" align="center" style={styles.hint}>
            {t('number.transportHint')}
          </AppText>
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
            <CheckCircle2 size={22} color={existing ? colors.warning : colors.accent} />
            <AppText variant="subheading" style={styles.flexText} numberOfLines={2}>
              {existing ? t('duplicate.exists', { name: existing.name }) : t('scan.success')}
            </AppText>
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
          {canReadCardDesign && !existing ? (
            <View style={styles.designRow}>
              {reading ? (
                <>
                  <ActivityIndicator size="small" color={colors.textSecondary} />
                  <AppText variant="caption" color="textSecondary">
                    {t('scan.readingDesign')}
                  </AppText>
                </>
              ) : design?.color || design?.name || (design && design.categoryId !== OTHER_CATEGORY_ID) ? (
                <>
                  {design.color ? (
                    <View
                      style={[styles.swatch, { backgroundColor: design.color, borderColor: colors.borderStrong }]}
                    />
                  ) : null}
                  <AppText variant="callout" numberOfLines={1} style={styles.flexText}>
                    {design.name ?? t('scan.designColorOnly')}
                  </AppText>
                  {design.categoryId !== OTHER_CATEGORY_ID && byId[design.categoryId] ? (
                    <View
                      style={[styles.catChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    >
                      <CategoryIcon name={byId[design.categoryId]!.icon} size={12} color={colors.textSecondary} />
                      <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                        {label(byId[design.categoryId])}
                      </AppText>
                    </View>
                  ) : null}
                </>
              ) : null}
            </View>
          ) : null}
          {existing ? (
            <Button label={t('duplicate.open')} onPress={openExisting} />
          ) : (
            <Button label={t('scan.useCode')} onPress={useCode} disabled={reading} />
          )}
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
  bottomBar: { position: 'absolute', left: 20, right: 20, bottom: 0, gap: 10 },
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
  designRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 24 },
  swatch: { width: 24, height: 24, borderRadius: 7, borderWidth: 1 },
  flexText: { flex: 1 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    maxWidth: '45%',
  },
  permission: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28, gap: 12 },
  permIcon: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  permActions: { alignSelf: 'stretch', gap: 10, marginTop: 16 },
});
