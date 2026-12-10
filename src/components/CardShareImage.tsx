import { forwardRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BarcodeView } from '@/components/BarcodeView';
import { CardVisual } from '@/components/CardVisual';
import { APP_NAME } from '@/constants/brand';
import type { Card, Category } from '@/types';
import { formatCodeForDisplay } from '@/utils/text';

/** Logical size of the shared picture; captured at 3× (1080×1350, a 4:5 image that fits chats and stories). */
export const SHARE_IMAGE_WIDTH = 360;
export const SHARE_IMAGE_HEIGHT = 450;
const PAD = 24;

interface Props {
  card: Card;
  category?: Category;
  categoryName: string;
}

/**
 * The picture sent when a card is shared: the card face, its barcode (or printed number) on white and
 * the number underneath, so the person who receives it can show it at the till. Rendered off-screen.
 */
/** What a ref to the off-screen picture holds. */
export type ShareImageRef = ComponentRef<typeof View>;

export const CardShareImage = forwardRef<ShareImageRef, Props>(({ card, category, categoryName }, ref) => {
  const inner = SHARE_IMAGE_WIDTH - PAD * 2;
  const hasBarcode = !!card.barcodeValue && !!card.barcodeFormat;
  return (
    <View ref={ref} collapsable={false} style={styles.root}>
      <View style={{ width: inner }}>
        <CardVisual card={card} category={category} categoryName={categoryName} size="hero" />
      </View>
      <View style={styles.codeArea}>
        {hasBarcode ? (
          <BarcodeView
            format={card.barcodeFormat!}
            value={card.barcodeValue!}
            width={inner}
            barHeight={90}
            maxMatrixSize={150}
          />
        ) : card.barcodeValue ? (
          <AppText variant="mono" color="#111214" align="center" style={styles.number}>
            {formatCodeForDisplay(card.barcodeValue)}
          </AppText>
        ) : null}
      </View>
      <AppText variant="micro" color="#9AA09D" align="center">
        {APP_NAME.toUpperCase()}
      </AppText>
    </View>
  );
});
CardShareImage.displayName = 'CardShareImage';

const styles = StyleSheet.create({
  root: {
    width: SHARE_IMAGE_WIDTH,
    height: SHARE_IMAGE_HEIGHT,
    backgroundColor: '#FFFFFF',
    padding: PAD,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeArea: { flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  number: { fontSize: 26, lineHeight: 32, letterSpacing: 2, fontWeight: '700' },
});
