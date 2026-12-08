import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import { buildTheme, type Theme } from './tokens';

const ThemeContext = createContext<Theme>(buildTheme('dark'));

export const AppThemeProvider = ({ children }: { children: ReactNode }) => {
  const preference = useSettingsStore((s) => s.theme);
  const system = useColorScheme();
  const scheme = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const theme = useMemo(() => buildTheme(scheme), [scheme]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): Theme => useContext(ThemeContext);
