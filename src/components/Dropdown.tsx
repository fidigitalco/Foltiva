import { Check, ChevronDown } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  /** Optional secondary text shown under the label. */
  description?: string;
}

interface DropdownProps<T extends string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  accessibilityLabel: string;
}

const ITEM_HEIGHT = 52;
const GAP = 6;

/** A select field whose menu opens anchored to the trigger (below, or above when space is short). */
export const Dropdown = <T extends string>({ value, options, onChange, accessibilityLabel }: DropdownProps<T>) => {
  const { colors, radius } = useTheme();
  const { height: screenH } = useWindowDimensions();
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; width: number; above: boolean } | null>(null);
  const selected = options.find((o) => o.value === value);
  const menuHeight = options.length * ITEM_HEIGHT + 8;

  const open = () => {
    haptics.selection();
    trigger.current?.measureInWindow((x, y, width, height) => {
      const above = y + height + GAP + menuHeight > screenH - 24;
      setMenu({ x, width, above, y: above ? y - GAP - menuHeight : y + height + GAP });
    });
  };

  const close = () => setMenu(null);

  const choose = (next: T) => {
    if (next !== value) {
      haptics.selection();
      onChange(next);
    }
    close();
  };

  return (
    <>
      <Pressable
        ref={trigger}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${accessibilityLabel}: ${selected?.label ?? ''}`}
        accessibilityState={{ expanded: !!menu }}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: pressed ? colors.surfacePressed : colors.input,
            borderColor: menu ? colors.accent : colors.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <AppText variant="body" style={styles.flex} numberOfLines={1}>
          {selected?.label ?? ''}
        </AppText>
        <View style={menu ? styles.chevronOpen : undefined}>
          <ChevronDown size={18} color={colors.textSecondary} />
        </View>
      </Pressable>

      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close menu" />
        {menu ? (
          <View
            accessibilityRole="menu"
            style={[
              styles.menu,
              {
                top: menu.y,
                left: menu.x,
                width: menu.width,
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.borderStrong,
                borderRadius: radius.lg,
                shadowColor: colors.shadow,
              },
            ]}
          >
            {options.map((o) => {
              const isSelected = o.value === value;
              return (
                <Pressable
                  key={o.value}
                  onPress={() => choose(o.value)}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={o.label}
                  style={({ pressed }) => [
                    styles.item,
                    { borderRadius: radius.md },
                    (pressed || isSelected) && {
                      backgroundColor: isSelected ? colors.accentSoft : colors.surfacePressed,
                    },
                  ]}
                >
                  <View style={styles.flex}>
                    <AppText variant="body" color={isSelected ? 'accent' : 'text'} numberOfLines={1}>
                      {o.label}
                    </AppText>
                    {o.description ? (
                      <AppText variant="caption" color="textTertiary" numberOfLines={1}>
                        {o.description}
                      </AppText>
                    ) : null}
                  </View>
                  {isSelected ? <Check size={18} color={colors.accent} strokeWidth={2.6} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  trigger: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  menu: {
    position: 'absolute',
    padding: 4,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.28,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  item: {
    height: ITEM_HEIGHT - 4,
    marginVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
});
