import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

export const SectionHeader = ({ title, trailing }: { title: string; trailing?: ReactNode }) => (
  <View style={styles.row}>
    <AppText variant="subheading" accessibilityRole="header">
      {title}
    </AppText>
    {trailing}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
});
