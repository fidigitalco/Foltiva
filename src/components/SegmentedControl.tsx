import { StyleSheet, View } from 'react-native';

import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) => {
  const { colors, radius } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.wrap, { backgroundColor: colors.input, borderRadius: radius.md, borderColor: colors.border }]}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <PressableScale
            key={o.value}
            scaleTo={0.96}
            onPress={() => {
              if (!selected) haptics.selection();
              onChange(o.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            style={[
              styles.item,
              { borderRadius: radius.sm, backgroundColor: selected ? colors.surfaceElevated : 'transparent' },
              selected && { borderColor: colors.borderStrong, borderWidth: StyleSheet.hairlineWidth },
            ]}
          >
            <AppText variant="callout" color={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
              {o.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', padding: 3, borderWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center' },
});
