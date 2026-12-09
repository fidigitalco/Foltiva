import { Stack } from 'expo-router';

import { useTheme } from '@/theme/ThemeProvider';

export default function AddLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="scan" options={{ contentStyle: { backgroundColor: '#000000' } }} />
      <Stack.Screen name="photo" />
      <Stack.Screen name="pass" />
      <Stack.Screen name="form" />
    </Stack>
  );
}
