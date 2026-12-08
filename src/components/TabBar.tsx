import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { LayoutGrid, Settings2, WalletCards, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

const ICONS: Record<string, LucideIcon> = {
  index: WalletCards,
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
            <View style={[styles.pill, focused && { backgroundColor: colors.accentSoft }]}>
              <Icon size={22} color={tint} strokeWidth={focused ? 2.3 : 1.9} />
            </View>
            <AppText variant="micro" color={tint} style={styles.label}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { letterSpacing: 0.2, textTransform: 'none' },
});
