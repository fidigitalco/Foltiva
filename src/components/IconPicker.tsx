import { Ban, Lock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryIconName } from '@/types';
import { withAlpha } from '@/utils/color';
import { CategoryIcon } from './CategoryIcon';
import { PressableScale } from './PressableScale';

interface IconPickerProps<T extends CategoryIconName | null> {
  icons: readonly CategoryIconName[];
  value: T;
  onChange: (icon: T) => void;
  /** Accent for the selected cell. */
  color: string;
  /** Adds a leading "none" cell (value null). */
  allowNone?: boolean;
  noneLabel?: string;
  isLocked?: (icon: CategoryIconName) => boolean;
  onLocked?: () => void;
}

/** Wrapping grid of icons; Pro icons show a small lock and call `onLocked` when tapped. */
export const IconPicker = <T extends CategoryIconName | null>({
  icons,
  value,
  onChange,
  color,
  allowNone,
  noneLabel = 'None',
  isLocked,
  onLocked,
}: IconPickerProps<T>) => {
  const { colors, radius } = useTheme();

  const cell = (selected: boolean) => [
    styles.cell,
    {
      borderRadius: radius.md,
      backgroundColor: selected ? withAlpha(color, 0.18) : colors.surface,
      borderColor: selected ? color : colors.border,
    },
  ];

  return (
    <View style={styles.grid}>
      {allowNone ? (
        <PressableScale
          scaleTo={0.9}
          onPress={() => {
            haptics.selection();
            onChange(null as T);
          }}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === null }}
          accessibilityLabel={noneLabel}
          style={cell(value === null)}
        >
          <Ban size={20} color={value === null ? color : colors.textTertiary} />
        </PressableScale>
      ) : null}
      {icons.map((name) => {
        const selected = name === value;
        const locked = !selected && !!isLocked?.(name);
        return (
          <PressableScale
            key={name}
            scaleTo={0.9}
            onPress={() => {
              if (locked) {
                haptics.light();
                onLocked?.();
                return;
              }
              haptics.selection();
              onChange(name as T);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: locked }}
            accessibilityLabel={locked ? `${name}, Pro` : name}
            style={cell(selected)}
          >
            <CategoryIcon
              name={name}
              size={22}
              color={selected ? color : locked ? colors.textTertiary : colors.textSecondary}
            />
            {locked ? (
              <View style={[styles.lock, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                <Lock size={9} color={colors.textSecondary} strokeWidth={2.8} />
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  lock: {
    position: 'absolute',
    right: 3,
    top: 3,
    width: 15,
    height: 15,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
