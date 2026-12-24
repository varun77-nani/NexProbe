import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);
const themeKey = 'nexprobe.theme';

function initialTheme() {
  try {
    return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [themeError, setThemeError] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    try {
      localStorage.setItem(themeKey, next);
      setThemeError('');
    } catch {
      setThemeError('Your theme preference could not be saved in this browser.');
    }
  }

  return <ThemeContext.Provider value={{ theme, toggleTheme, themeError }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider.');
  return context;
}
