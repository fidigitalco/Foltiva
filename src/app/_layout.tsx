import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BootScreen } from '@/screens/BootScreen';
import { ToastHost } from '@/components/ToastHost';
import { useWalletStore } from '@/store/walletStore';
import { AppThemeProvider, useTheme } from '@/theme/ThemeProvider';

/** Keeps the tabs underneath when the app is opened straight onto a screen (e.g. a shared .pkpass). */
export const unstable_settings = { initialRouteName: '(tabs)' };

const RootNavigator = () => {
  const theme = useTheme();
  const status = useWalletStore((s) => s.status);
  const init = useWalletStore((s) => s.init);

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => undefined);
  }, [theme.colors.background]);

  const navTheme = useMemo(() => {
    const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.accent,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
      },
    };
  }, [theme]);

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {status === 'ready' ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add" options={{ presentation: 'modal' }} />
          <Stack.Screen name="card/[id]" />
          <Stack.Screen name="card/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen
            name="card/present"
            options={{
              presentation: 'fullScreenModal',
              animation: 'fade',
              contentStyle: { backgroundColor: '#FFFFFF' },
            }}
          />
          <Stack.Screen name="category/[id]" />
          <Stack.Screen name="categories/manage" />
          <Stack.Screen name="categories/form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings/privacy" />
          <Stack.Screen name="settings/about" />
          <Stack.Screen name="settings/feedback" />
          <Stack.Screen name="pro" options={{ presentation: 'modal' }} />
          <Stack.Screen name="receipt/scan" options={{ presentation: 'modal' }} />
          <Stack.Screen name="receipt/manual" options={{ presentation: 'modal' }} />
          <Stack.Screen name="receipt/[id]" />
          <Stack.Screen name="products" />
          <Stack.Screen name="shopping/[id]" />
        </Stack>
      ) : (
        <BootScreen />
      )}
      <ToastHost />
    </ThemeProvider>
  );
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <RootNavigator />
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
