import { createContext, useContext, useEffect, useState } from 'react';
import { initialTheme, resolveTheme } from '../utils/policy.js';

const ThemeContext = createContext(null);
const themeKey = 'nexprobe.theme';

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [themeError, setThemeError] = useState('');
  const resolvedTheme = resolveTheme(theme);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const next = resolveTheme(theme);
      document.documentElement.classList.toggle('dark', next === 'dark');
      document.documentElement.dataset.theme = next;
    };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [theme]);

  function toggleTheme() {
    const next = resolveTheme(theme) === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(themeKey, next);
      setThemeError('');
    } catch {
      setThemeError('Your theme preference could not be saved in this browser.');
    }
  }

  return <ThemeContext.Provider value={{ theme, resolvedTheme, toggleTheme, themeError }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider.');
  return context;
}
