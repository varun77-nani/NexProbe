import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';

export default function ThemeToggle({ className = 'theme-toggle' }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const label = resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode';
  return <button type="button" className={className} onClick={toggleTheme} title={label} aria-label={label}>{resolvedTheme === 'dark' ? <Sun className="icon" /> : <Moon className="icon" />}</button>;
}
