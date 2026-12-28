import { createContext, useContext, useEffect, useState } from 'react';
import { initialTheme, resolveTheme } from '../utils/policy.js';

const ThemeContext = createContext(null);
const themeKey = 'nexprobe.theme';

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [themeError, setThemeError] = useState('');
  const [systemTheme, setSystemTheme] = useState(() => resolveTheme('system'));
  const resolvedTheme = theme === 'system' ? systemTheme : resolveTheme(theme);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => setSystemTheme(resolveTheme('system'));
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  function changeTheme(next) {
    if (!['light', 'dark', 'system'].includes(next)) return;
    setTheme(next);
    try {
      localStorage.setItem(themeKey, next);
      setThemeError('');
    } catch {
      setThemeError('Your theme preference could not be saved in this browser.');
    }
  }

  function toggleTheme() { changeTheme(resolvedTheme === 'dark' ? 'light' : 'dark'); }

  return <ThemeContext.Provider value={{ theme, resolvedTheme, changeTheme, toggleTheme, themeError }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider.');
  return context;
}
