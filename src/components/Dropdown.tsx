import { Check, ChevronDown } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
/** Below the trigger is preferred; only flip above when less than this fits underneath. */
const MIN_BELOW = 3 * ITEM_HEIGHT + 8;

/**
 * A select field whose menu drops down under the trigger like a list. Long lists scroll inside
 * the menu instead of jumping above the field; it only opens above when there's barely room below.
 */
export const Dropdown = <T extends string>({ value, options, onChange, accessibilityLabel }: DropdownProps<T>) => {
  const { colors, radius } = useTheme();
  const { height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const selected = options.find((o) => o.value === value);
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const fullHeight = options.length * ITEM_HEIGHT + 8;

  const open = () => {
    haptics.selection();
    trigger.current?.measureInWindow((x, y, width, height) => {
      const margin = 16;
      const top = y + height + GAP;
      const spaceBelow = screenH - insets.bottom - margin - top;
      const spaceAbove = y - GAP - insets.top - margin;
      if (spaceBelow >= Math.min(fullHeight, MIN_BELOW) || spaceBelow >= spaceAbove) {
        setMenu({ x, width, y: top, height: Math.min(fullHeight, spaceBelow) });
      } else {
        const h = Math.min(fullHeight, spaceAbove);
        setMenu({ x, width, y: y - GAP - h, height: h });
      }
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
                height: menu.height,
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.borderStrong,
                borderRadius: radius.lg,
                shadowColor: colors.shadow,
              },
            ]}
          >
            <ScrollView
              bounces={false}
              showsVerticalScrollIndicator={menu.height < fullHeight}
              contentOffset={{ x: 0, y: Math.max(0, (selectedIndex - 1) * ITEM_HEIGHT) }}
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
            </ScrollView>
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
