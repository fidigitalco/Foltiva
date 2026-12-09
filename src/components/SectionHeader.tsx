import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

interface SectionHeaderProps {
  title: string;
  /** Shown quietly after the title. */
  count?: number;
  trailing?: ReactNode;
}

export const SectionHeader = ({ title, count, trailing }: SectionHeaderProps) => (
  <View style={styles.row}>
    <View style={styles.title}>
      <AppText variant="subheading" accessibilityRole="header">
        {title}
      </AppText>
      {count !== undefined ? (
        <AppText variant="callout" color="textTertiary" style={styles.count}>
          {count}
        </AppText>
      ) : null}
    </View>
    {trailing}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  title: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexShrink: 1 },
  count: { fontVariant: ['tabular-nums'] },
});
