import { useState, useEffect } from 'react';
import { LayoutDashboard, SquareTerminal, FolderClosed, History, LogOut, PanelLeftClose, Sun, Moon, Settings, SlidersHorizontal, Shield } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Brand from '../components/Brand.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('nexprobe.theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('nexprobe.theme', theme);
    } catch {
      // storage unavailable
    }
  }, [theme]);

  useEffect(() => {
    if (!sidebarMobileOpen) return;
    function close(event) { if (event.key === 'Escape') setSidebarMobileOpen(false); }
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [sidebarMobileOpen]);

  function toggleTheme() {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }

  function toggleSidebar() {
    setSidebarOpen(!sidebarOpen);
  }

  function toggleMobileSidebar() {
    setSidebarMobileOpen(!sidebarMobileOpen);
  }

  function closeMobileSidebar() {
    setSidebarMobileOpen(false);
  }

  function handleSignOut() {
    logout();
    navigate('/signin', { replace: true });
  }

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard' },
    { label: 'Workspace', icon: SquareTerminal, to: '/workspace' },
    { label: 'Collections', icon: FolderClosed, to: '/collections' },
    { label: 'History', icon: History, to: '/history' },
    { label: 'Environments', icon: SlidersHorizontal, to: '/environments' },
    { label: 'Settings', icon: Settings, to: '/settings' },
    ...(user?.role === 'admin' ? [{ label: 'Admin', icon: Shield, to: '/admin' }] : []),
  ];

  const isActive = (to) => location.pathname === to || location.pathname.startsWith(to + '/');

  return (
    <div className="app-layout">
      {sidebarMobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={closeMobileSidebar} />}
      <aside className={`app-sidebar ${sidebarMobileOpen ? 'open' : ''} ${!sidebarOpen ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <Brand compact={!sidebarOpen} />
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`sidebar-item ${isActive(item.to) ? 'active' : ''}`}
              aria-current={isActive(item.to) ? 'page' : undefined}
              onClick={closeMobileSidebar}
            >
              <item.icon className="icon" />
              <span className="sidebar-label">{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            className="sidebar-item"
            onClick={handleSignOut}
            title="Sign out"
          >
            <LogOut className="icon" />
            <span className="sidebar-label">Sign out</span>
          </button>
          <button
            className="sidebar-item"
            onClick={toggleSidebar}
            title={sidebarOpen ? 'Collapse' : 'Expand'}
          >
            <PanelLeftClose className="icon" />
            <span className="sidebar-label">{sidebarOpen ? 'Collapse' : 'Expand'}</span>
          </button>
        </div>
      </aside>

      {sidebarMobileOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={closeMobileSidebar}
        />
      )}

      <div className="app-main">
        <header className="app-top-bar">
          <div className="top-bar-left">
            <button
              className="toggle-sidebar-btn"
              onClick={toggleMobileSidebar}
              title="Toggle navigation"
              aria-label="Toggle navigation"
              aria-expanded={sidebarMobileOpen}
            >
              <SquareTerminal className="icon" />
            </button>
          </div>

          <div className="top-bar-right">
            <button
              className="theme-toggle"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="icon" /> : <Moon className="icon" />}
            </button>

            <div className="user-menu">
              <span className="user-avatar" aria-hidden="true">
                {user?.name?.trim()?.slice(0, 1)?.toUpperCase() || 'U'}
              </span>
              <span className="user-menu-btn">{user?.name}</span>
            </div>
          </div>
        </header>

        <main className="app-content">
          {children}
        </main>
      </div>
    </div>
  );
}
