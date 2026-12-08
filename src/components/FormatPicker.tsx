import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BARCODE_FORMATS } from '@/constants/barcodeFormats';
import { useT } from '@/hooks/useT';
import type { BarcodeFormat } from '@/types';
import { Chip } from './Chip';

interface FormatPickerProps {
  value: BarcodeFormat;
  onChange: (format: BarcodeFormat) => void;
}

export const FormatPicker = ({ value, onChange }: FormatPickerProps) => {
  const t = useT();
  const selectedIsRare = !BARCODE_FORMATS.find((f) => f.id === value)?.common;
  const [showAll, setShowAll] = useState(selectedIsRare);
  const formats = showAll ? BARCODE_FORMATS : BARCODE_FORMATS.filter((f) => f.common);
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        keyboardShouldPersistTaps="handled"
      >
        {formats.map((f) => (
          <Chip key={f.id} label={f.label} selected={f.id === value} onPress={() => onChange(f.id)} />
        ))}
        {!showAll ? <Chip label={t('format.more')} onPress={() => setShowAll(true)} /> : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { gap: 8, paddingRight: 4 },
});
