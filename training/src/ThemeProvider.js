import { createContext, useContext, useEffect } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

import { darkTheme, lightTheme, resolveTheme } from './theme';

const ThemeContext = createContext(lightTheme);

export function ThemeProvider({ mode, children }) {
  const theme = resolveTheme(mode, useColorScheme());

  useEffect(() => {
    if (Platform.OS === 'web') {
      document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light';
      document.body.style.backgroundColor = theme.colors.background;
    }
  }, [theme]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

// Build both stylesheets once, so a change of theme keeps form and navigation state.
export function themedStyles(create) {
  const light = StyleSheet.create(create(lightTheme.colors));
  const dark = StyleSheet.create(create(darkTheme.colors));
  return function useStyles() {
    return useTheme().dark ? dark : light;
  };
}
