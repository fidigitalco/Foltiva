import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, ImagePlus, Info, Keyboard, ScanLine, ScanText } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useT } from '@/hooks/useT';
import { haptics } from '@/services/hapticsService';
import {
  canReadReceipts,
  canScanDocuments,
  ReceiptUnreadableError,
  scanDocument,
  scanReceipt,
} from '@/services/receiptService';
import { DuplicateReceiptError, useReceiptStore } from '@/store/receiptStore';
import { useShoppingStore } from '@/store/shoppingStore';
import { toast } from '@/store/toastStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { Receipt } from '@/types';
import { compareWithReceipt } from '@/utils/shopping';

type Phase = 'idle' | 'reading' | 'unreadable';

/** Take or pick a receipt photo; it's read on device and opened for review. */
export const ReceiptScanScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const [phase, setPhase] = useState<Phase>('idle');
  // Opened from a shopping list: the receipt closes that trip and the comparison opens.
  const { listId } = useLocalSearchParams<{ listId?: string }>();

  const finishTrip = async (receipt: Receipt): Promise<boolean> => {
    const shopping = useShoppingStore.getState();
    const list = listId ? shopping.lists.find((l) => l.id === listId && l.status !== 'done') : undefined;
    if (!list) return false;
    const receipts = useReceiptStore.getState();
    if (!receipt.cardId && list.cardId) await receipts.updateReceipt(receipt.id, { cardId: list.cardId });
    const items = shopping.items[list.id] ?? [];
    const { missed } = compareWithReceipt(items, receipts.items[receipt.id] ?? [], () => null);
    // Not on the receipt and not ticked: still to buy, so it waits on the next list.
    await shopping.finish(
      list.id,
      receipt.id,
      missed.filter((i) => !i.checked).map((i) => i.id),
    );
    router.replace({ pathname: '/shopping/[id]', params: { id: list.id } });
    return true;
  };

  const run = async (source: 'scan' | 'camera' | 'library') => {
    let uri: string | null = null;
    try {
      if (source === 'scan') {
        uri = await scanDocument();
      } else if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          toast.error(t('scan.permission.denied'));
          return;
        }
        const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9, exif: false });
        uri = res.canceled ? null : (res.assets[0]?.uri ?? null);
      } else {
        const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, exif: false });
        uri = res.canceled ? null : (res.assets[0]?.uri ?? null);
      }
    } catch {
      toast.error(source === 'scan' ? t('error.generic') : t('photo.permission'));
      return;
    }
    if (!uri) return;
    setPhase('reading');
    try {
      const receipt = await scanReceipt(uri, useWalletStore.getState().cards);
      haptics.success();
      if (await finishTrip(receipt).catch(() => false)) return;
      router.replace({ pathname: '/receipt/[id]', params: { id: receipt.id } });
    } catch (e) {
      haptics.warning();
      if (e instanceof DuplicateReceiptError) {
        setPhase('idle');
        toast.info(t('receipt.duplicate'));
        if (await finishTrip(e.existing).catch(() => false)) return;
        router.replace({ pathname: '/receipt/[id]', params: { id: e.existing.id } });
      } else if (e instanceof ReceiptUnreadableError) {
        setPhase('unreadable');
      } else {
        setPhase('idle');
        toast.error(t('error.generic'));
      }
    }
  };

  const busy = phase === 'reading';

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader title={t('receipt.scan.title')} leading="close" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <Animated.View
          entering={FadeInDown}
          style={[
            styles.hero,
            { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderRadius: radius.xl },
          ]}
        >
          <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
            {busy ? <ActivityIndicator color={colors.accent} /> : <ScanText size={30} color={colors.accent} />}
          </View>
          <AppText variant="callout" color="textSecondary" align="center" style={styles.intro}>
            {busy ? t('receipt.scan.reading') : t('receipt.scan.intro')}
          </AppText>
        </Animated.View>

        {phase === 'unreadable' ? (
          <View style={[styles.result, { backgroundColor: colors.dangerSoft, borderRadius: radius.lg }]}>
            <AppText variant="bodyStrong">{t('receipt.scan.unreadable.title')}</AppText>
            <AppText variant="callout" color="textSecondary">
              {t('receipt.scan.unreadable.body')}
            </AppText>
          </View>
        ) : null}

        {!canReadReceipts ? (
          <View style={styles.note}>
            <Info size={14} color={colors.textTertiary} style={{ marginTop: 2 }} />
            <AppText variant="caption" color="textTertiary" style={styles.flex}>
              {t('receipt.scan.unsupported')}
            </AppText>
          </View>
        ) : (
          <View style={styles.note}>
            <Info size={14} color={colors.textTertiary} style={{ marginTop: 2 }} />
            <AppText variant="caption" color="textTertiary" style={styles.flex}>
              {t('receipt.scan.tips')}
            </AppText>
          </View>
        )}

        <View style={styles.actions}>
          {canScanDocuments ? (
            <Button
              label={t('receipt.scan.document')}
              icon={ScanLine}
              onPress={() => run('scan')}
              disabled={busy || !canReadReceipts}
            />
          ) : null}
          <Button
            label={t('receipt.scan.camera')}
            icon={Camera}
            variant={canScanDocuments ? 'secondary' : 'primary'}
            onPress={() => run('camera')}
            disabled={busy || !canReadReceipts}
          />
          <Button
            label={t('receipt.scan.library')}
            icon={ImagePlus}
            variant="secondary"
            onPress={() => run('library')}
            disabled={busy || !canReadReceipts}
          />
          <Button
            label={t('spend.manual')}
            icon={Keyboard}
            variant="ghost"
            onPress={() => router.replace('/receipt/manual')}
            disabled={busy}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16, paddingTop: 4 },
  hero: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 14,
  },
  icon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  intro: { maxWidth: 300 },
  result: { padding: 16, gap: 6 },
  note: { flexDirection: 'row', gap: 6, paddingHorizontal: 4 },
  actions: { gap: 10, marginTop: 4 },
});
