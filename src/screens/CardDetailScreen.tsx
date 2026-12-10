import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Copy, Maximize2, Pencil, QrCode, ScanLine, Share2, Star, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BalancePanel } from '@/components/BalancePanel';
import { BarcodeView } from '@/components/BarcodeView';
import { Button } from '@/components/Button';
import { CardShareImage, type ShareImageRef } from '@/components/CardShareImage';
import { CardVisual } from '@/components/CardVisual';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { FORMAT_BY_ID } from '@/constants/barcodeFormats';
import { useCard } from '@/hooks/useCard';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { localeTag } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { cardShareLink, shareCard } from '@/services/shareCardService';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { purgeCardImages, useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import { confirm } from '@/utils/confirm';
import { formatCodeForDisplay } from '@/utils/text';

export const CardDetailScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const card = useCard(id);
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, radius } = useTheme();
  const language = useSettingsStore((s) => s.language);
  const { byId, label } = useCategories();
  const toggleFavorite = useWalletStore((s) => s.toggleFavorite);
  const deleteCard = useWalletStore((s) => s.deleteCard);
  const restoreCard = useWalletStore((s) => s.restoreCard);
  const shareRef = useRef<ShareImageRef>(null);
  const [sharing, setSharing] = useState(false);
  const [showShareQr, setShowShareQr] = useState(false);

  if (!card) {
    return (
      <View style={[styles.flex, { paddingTop: insets.top }]}>
        <ScreenHeader />
        <EmptyState icon={ScanLine} title={t('card.notFound')} compact />
      </View>
    );
  }

  const category = byId[card.categoryId];
  const contentWidth = Math.min(width, 560) - 40;
  const hasCode = !!card.barcodeValue && !!card.barcodeFormat;
  const numberOnly = !!card.barcodeValue && !card.barcodeFormat;
  const canPresent = hasCode || numberOnly || !!card.imageUri;

  const present = () => {
    haptics.medium();
    router.push({ pathname: '/card/present', params: { id: card.id } });
  };

  const onFavorite = async () => {
    haptics.light();
    try {
      const next = await toggleFavorite(card.id);
      toast.success(next ? t('card.addedFavorite') : t('card.removedFavorite'));
    } catch {
      toast.error(t('error.generic'));
    }
  };

  const onDelete = async () => {
    haptics.warning();
    const ok = await confirm({
      title: t('card.delete.title'),
      message: t('card.delete.body', { name: card.name }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      const removed = await deleteCard(card.id);
      router.back();
      if (!removed) return;
      toast.success(t('card.deleted'), {
        label: t('common.undo'),
        onPress: () => {
          restoreCard(removed).catch(() => toast.error(t('error.generic')));
        },
      });
      setTimeout(() => purgeCardImages(removed), 6000);
    } catch {
      toast.error(t('error.generic'));
    }
  };

  const copy = async () => {
    if (!card.barcodeValue) return;
    await Clipboard.setStringAsync(card.barcodeValue);
    haptics.success();
    toast.success(`${t('card.copyCode')} ✓`);
  };

  const onShare = async () => {
    if (sharing) return;
    haptics.light();
    setSharing(true);
    try {
      const message = t('card.shareText', {
        name: card.name,
        number: formatCodeForDisplay(card.barcodeValue ?? ''),
        link: cardShareLink(card, category) ?? '',
      });
      await shareCard(shareRef, card, message);
    } catch {
      toast.error(t('card.shareFailed'));
    } finally {
      setSharing(false);
    }
  };

  const fmtDate = (ts: number) =>
    new Date(ts).toLocaleDateString(localeTag(language), { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader
        trailing={
          <>
            {card.barcodeValue ? <IconButton icon={Share2} onPress={onShare} label={t('card.share')} /> : null}
            <IconButton
              icon={Star}
              onPress={onFavorite}
              label={card.isFavorite ? t('card.unfavorite') : t('card.favorite')}
              tone={card.isFavorite ? 'accent' : 'default'}
              filled={card.isFavorite}
            />
            <IconButton
              icon={Pencil}
              onPress={() => router.push({ pathname: '/card/edit', params: { id: card.id } })}
              label={t('common.edit')}
            />
          </>
        }
      />
      {card.barcodeValue ? (
        <View
          style={styles.offscreen}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <CardShareImage ref={shareRef} card={card} category={category} categoryName={label(category)} />
        </View>
      ) : null}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Animated.View entering={FadeInDown.duration(300)}>
          <PressableScale
            onPress={canPresent ? present : undefined}
            disabled={!canPresent}
            scaleTo={0.985}
            accessibilityLabel={card.name}
          >
            <CardVisual
              card={card}
              category={category}
              categoryName={label(category)}
              size="hero"
              demoLabel={t('common.demo')}
            />
          </PressableScale>
        </Animated.View>

        {card.description ? (
          <AppText variant="callout" color="textSecondary" align="center">
            {card.description}
          </AppText>
        ) : null}

        {hasCode ? (
          <Animated.View entering={FadeInDown.delay(80).duration(300)} style={styles.codeBlock}>
            <PressableScale onPress={present} scaleTo={0.98} accessibilityHint={t('card.showCode')}>
              <BarcodeView format={card.barcodeFormat!} value={card.barcodeValue!} width={contentWidth} />
            </PressableScale>
            <Button label={t('card.showCode')} icon={Maximize2} onPress={present} />
          </Animated.View>
        ) : numberOnly ? (
          <Animated.View entering={FadeInDown.delay(80).duration(300)} style={styles.codeBlock}>
            <PressableScale
              onPress={present}
              scaleTo={0.98}
              accessibilityHint={t('card.showCode')}
              style={[styles.numberBox, { backgroundColor: '#FFFFFF', borderRadius: radius.lg, width: contentWidth }]}
            >
              <AppText
                variant="mono"
                color="#111214"
                align="center"
                numberOfLines={1}
                adjustsFontSizeToFit
                style={styles.numberText}
              >
                {formatCodeForDisplay(card.barcodeValue!)}
              </AppText>
              <AppText variant="caption" color="#6B7280" align="center">
                {t('number.only')}
              </AppText>
            </PressableScale>
            <Button label={t('card.showCode')} icon={Maximize2} onPress={present} />
          </Animated.View>
        ) : (
          <View
            style={[
              styles.noCode,
              { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
            ]}
          >
            <AppText variant="bodyStrong">{t('card.noCode')}</AppText>
            <AppText variant="callout" color="textSecondary">
              {t('card.noCodeBody')}
            </AppText>
            <View style={styles.noCodeActions}>
              <Button
                label={t('card.addCode')}
                size="md"
                onPress={() => router.push({ pathname: '/card/edit', params: { id: card.id } })}
                style={styles.flex}
              />
              {card.imageUri ? (
                <Button
                  label={t('card.showCode')}
                  size="md"
                  variant="secondary"
                  icon={Maximize2}
                  onPress={present}
                  style={styles.flex}
                />
              ) : null}
            </View>
          </View>
        )}

        <BalancePanel card={card} />

        {card.barcodeValue ? (
          <ListGroup title={t('share.inPerson.title')}>
            <ListRow
              icon={QrCode}
              title={showShareQr ? t('share.inPerson.hide') : t('share.inPerson.show')}
              subtitle={t('share.inPerson.hint')}
              onPress={() => {
                haptics.selection();
                setShowShareQr((v) => !v);
              }}
              chevron={false}
            />
          </ListGroup>
        ) : null}
        {showShareQr && card.barcodeValue ? (
          <Animated.View entering={FadeInDown.duration(250)} style={styles.codeBlock}>
            <BarcodeView
              format="qr"
              value={cardShareLink(card, category) ?? ''}
              width={contentWidth}
              maxMatrixSize={Math.min(contentWidth, 280)}
              showValue={false}
            />
          </Animated.View>
        ) : null}

        <ListGroup title={t('card.details')}>
          <ListRow title={t('form.category')} value={label(category)} chevron={false} />
          {hasCode ? (
            <ListRow title={t('card.codeType')} value={FORMAT_BY_ID[card.barcodeFormat!].label} chevron={false} />
          ) : null}
          {hasCode || numberOnly ? (
            <ListRow
              title={t('card.number')}
              subtitle={formatCodeForDisplay(card.barcodeValue!)}
              onPress={copy}
              trailing={<Copy size={17} color={colors.accent} />}
            />
          ) : null}
          <ListRow title={t('card.added')} value={fmtDate(card.createdAt)} chevron={false} />
          {card.updatedAt - card.createdAt > 60_000 ? (
            <ListRow title={t('card.updated')} value={fmtDate(card.updatedAt)} chevron={false} />
          ) : null}
        </ListGroup>

        {card.notes ? (
          <ListGroup title={t('form.notes')}>
            <View style={styles.notes}>
              <AppText variant="body" selectable>
                {card.notes}
              </AppText>
            </View>
          </ListGroup>
        ) : null}

        <ListGroup>
          <ListRow icon={Trash2} title={t('common.delete')} destructive onPress={onDelete} chevron={false} />
        </ListGroup>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  offscreen: { position: 'absolute', left: -10000, top: 0 },
  numberBox: { paddingVertical: 22, paddingHorizontal: 16, gap: 6, alignItems: 'center' },
  numberText: { fontSize: 22, lineHeight: 28, letterSpacing: 1, fontWeight: '700' },
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 20, paddingTop: 4, maxWidth: 600, width: '100%', alignSelf: 'center' },
  codeBlock: { gap: 14 },
  noCode: { padding: 16, gap: 6, borderWidth: StyleSheet.hairlineWidth },
  noCodeActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  notes: { padding: 16 },
});
