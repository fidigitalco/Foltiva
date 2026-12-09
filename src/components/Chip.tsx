import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: LucideIcon;
  leading?: ReactNode;
  count?: number;
}

export const Chip = ({ label, selected, onPress, icon: Icon, leading, count }: ChipProps) => {
  const { colors, radius } = useTheme();
  const fg = selected ? colors.accent : colors.textSecondary;
  return (
    <PressableScale
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      style={[
        styles.chip,
        {
          borderRadius: radius.pill,
          backgroundColor: selected ? colors.accentSoft : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        {Icon ? <Icon size={14} color={fg} fill={selected ? fg : 'transparent'} /> : null}
        {leading}
        <AppText variant="callout" color={selected ? colors.accent : colors.text}>
          {label}
        </AppText>
        {count !== undefined ? (
          <AppText variant="caption" color={selected ? colors.accent : colors.textTertiary}>
            {count}
          </AppText>
        ) : null}
      </View>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, minHeight: 36, justifyContent: 'center', borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
