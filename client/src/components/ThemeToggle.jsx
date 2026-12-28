import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';

export default function ThemeToggle({ className = 'theme-toggle', showSystem = false }) {
  const { theme, resolvedTheme, changeTheme, toggleTheme } = useTheme();
  const label = resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode';
  return <div className="theme-controls"><button type="button" className={className} onClick={toggleTheme} title={label} aria-label={label}>{resolvedTheme === 'dark' ? <Sun className="icon" /> : <Moon className="icon" />}</button>{showSystem && <select className="theme-select" aria-label="Color theme" value={theme} onChange={(event) => changeTheme(event.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select>}</div>;
}
