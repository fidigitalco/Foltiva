import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { LayoutGrid, ReceiptText, Settings2, ShoppingCart, WalletCards, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

const ICONS: Record<string, LucideIcon> = {
  index: WalletCards,
  shopping: ShoppingCart,
  purchases: ReceiptText,
  categories: LayoutGrid,
  settings: Settings2,
};

export const TabBar = ({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) => {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { paddingBottom: Math.max(insets.bottom, 10), backgroundColor: colors.tabBar, borderTopColor: colors.border },
      ]}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const descriptor = descriptors[route.key];
        const label = descriptor?.options.title ?? route.name;
        const Icon = ICONS[route.name] ?? WalletCards;
        const tint = focused ? colors.accent : colors.textTertiary;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            haptics.selection();
            navigateToTab(route.key);
          }
        };
        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={styles.item}
          >
            <View style={[styles.indicator, { backgroundColor: focused ? colors.accent : 'transparent' }]} />
            <Icon size={23} color={tint} strokeWidth={focused ? 2.2 : 1.8} />
            <AppText variant="micro" color={focused ? colors.text : colors.textTertiary} style={styles.label}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, alignItems: 'center', gap: 4, paddingTop: 0, minHeight: 50 },
  /* A short emerald bar on the top edge marks the active tab. */
  indicator: { width: 24, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, marginBottom: 6 },
  label: { fontSize: 11, letterSpacing: 0.1, textTransform: 'none' },
});
