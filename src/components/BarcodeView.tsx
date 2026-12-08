import { AlertTriangle } from 'lucide-react-native';
import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { FORMAT_BY_ID } from '@/constants/barcodeFormats';
import { useT } from '@/hooks/useT';
import { renderBarcodeSvg, type RenderedBarcode } from '@/services/barcodeService';
import type { BarcodeFormat } from '@/types';
import { formatCodeForDisplay } from '@/utils/text';
import { AppText } from './AppText';

interface BarcodeViewProps {
  format: BarcodeFormat;
  value: string;
  /** Total width available for the white plate. */
  width: number;
  /** Max height for linear barcodes (bars only). */
  barHeight?: number;
  /** Max edge for 2D codes. */
  maxMatrixSize?: number;
  showValue?: boolean;
  large?: boolean;
}

const MODULE_UNITS = 3; // renderBarcodeSvg uses scale 3

/**
 * Renders a real, scannable barcode: black modules on a pure white plate with a proper quiet zone.
 * Never decorative — if the value can't be encoded, it says so instead of drawing fake bars.
 */
export const BarcodeView = memo(
  ({ format, value, width, barHeight, maxMatrixSize, showValue = true, large = false }: BarcodeViewProps) => {
    const t = useT();
    const rendered = useMemo<RenderedBarcode | null>(() => {
      try {
        return renderBarcodeSvg(format, value);
      } catch {
        return null;
      }
    }, [format, value]);

    if (!rendered) {
      return (
        <View style={[styles.plate, styles.error, { width }]}>
          <AlertTriangle size={22} color="#B45309" />
          <AppText variant="caption" color="#4B5563" align="center">
            {t('barcode.error.encode')}
          </AppText>
        </View>
      );
    }

    const modules = rendered.width / MODULE_UNITS;
    const isLinear = rendered.kind === 'linear';

    if (isLinear) {
      // ≥10 modules of quiet zone on each side, as the symbology specs require.
      const quiet = Math.max(14, Math.ceil((10 * width) / (modules + 20)));
      const codeWidth = width - quiet * 2;
      const h = Math.min(barHeight ?? (large ? 170 : 96), Math.max(56, codeWidth * (large ? 0.45 : 0.32)));
      const xml = rendered.svg.replace('<svg ', '<svg preserveAspectRatio="none" ');
      return (
        <View
          style={[styles.plate, { width, paddingHorizontal: quiet, paddingVertical: large ? 22 : 14 }]}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${FORMAT_BY_ID[format].label}: ${value}`}
        >
          <SvgXml xml={xml} width={codeWidth} height={h} />
          {showValue ? (
            <AppText
              variant="mono"
              color="#111214"
              align="center"
              selectable
              style={[styles.value, large && styles.valueLarge]}
              numberOfLines={2}
            >
              {formatCodeForDisplay(value)}
            </AppText>
          ) : null}
        </View>
      );
    }

    const isSquare = Math.abs(rendered.width - rendered.height) < 2;
    const edge = Math.min(width, maxMatrixSize ?? (large ? 300 : 200));
    const quiet = Math.max(12, Math.ceil((4 * edge) / (modules + 8)));
    const codeWidth = edge - quiet * 2;
    const codeHeight = isSquare ? codeWidth : codeWidth * (rendered.height / rendered.width);
    return (
      <View
        style={[styles.plate, { padding: quiet, alignSelf: 'center' }]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${FORMAT_BY_ID[format].label}: ${value}`}
      >
        <SvgXml xml={rendered.svg} width={codeWidth} height={codeHeight} />
        {showValue && value.length <= 48 ? (
          <AppText
            variant="caption"
            color="#4B5563"
            align="center"
            style={{ marginTop: 10, maxWidth: codeWidth }}
            numberOfLines={2}
          >
            {value}
          </AppText>
        ) : null}
      </View>
    );
  },
);
BarcodeView.displayName = 'BarcodeView';

const styles = StyleSheet.create({
  plate: { backgroundColor: '#FFFFFF', borderRadius: 16, alignItems: 'center' },
  error: { padding: 24, gap: 8, minHeight: 120, justifyContent: 'center' },
  value: { marginTop: 10, color: '#111214' },
  valueLarge: { fontSize: 18, lineHeight: 24, marginTop: 14 },
});
