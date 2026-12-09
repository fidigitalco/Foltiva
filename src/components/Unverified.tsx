import { StyleSheet, View } from 'react-native';

import { useT } from '@/hooks/useT';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

/** Marks a value read by OCR that the user hasn't confirmed yet. */
export const Unverified = ({ label }: { label?: string }) => {
  const { colors } = useTheme();
  const t = useT();
  return (
    <View style={[styles.chip, { borderColor: colors.warning }]} accessibilityLabel={t('receipt.unverified')}>
      <AppText variant="micro" color={colors.warning} style={styles.text}>
        {label ?? t('receipt.unverified')}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  chip: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  text: { fontSize: 9, lineHeight: 12, letterSpacing: 0.4 },
});
