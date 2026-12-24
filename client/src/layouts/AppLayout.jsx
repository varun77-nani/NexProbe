import { useEffect, useRef, useState } from 'react';
import { ChevronDown, FolderOpen, History, LayoutDashboard, LogOut, Menu, Moon, Radio, Sun, X } from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { initials } from '../utils/dashboard.js';

const navigation = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/workspace', label: 'API workspace', icon: Radio },
  { to: '/collections', label: 'Collections', icon: FolderOpen },
  { to: '/history', label: 'Request history', icon: History },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const menu = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const title = navigation.find((item) => item.to === location.pathname)?.label || 'Workspace';

  useEffect(() => {
    setMobileOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function close(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && menu.current?.contains(event.target)) return;
      setUserOpen(false);
      if (event.type === 'keydown') setMobileOpen(false);
    }
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  function signOut() {
    logout();
    navigate('/signin', { replace: true });
  }

  return (
    <div className="app-layout">
      {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Workspace navigation">
        <div className="sidebar-brand"><NavLink to="/dashboard" className="brand"><span className="brand-mark"><Radio size={22} aria-hidden="true" /></span><span>NexProbe</span></NavLink><button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={20} /></button></div>
        <p className="sidebar-caption">WORKSPACE</p>
        <nav aria-label="Main">
          {navigation.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}><Icon size={19} aria-hidden="true" /><span>{label}</span></NavLink>)}
        </nav>
        <div className="sidebar-footer"><span className="connection-dot connected" /><span>Explore. Test. Validate.</span></div>
      </aside>
      <div className="app-main">
        <header className="app-header">
          <div className="header-title"><button className="icon-button mobile-toggle" aria-label="Open navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><Menu size={22} /></button><span>{title}</span></div>
          <div className="header-actions">
            <button className="icon-button" aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} onClick={toggleTheme}>{theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}</button>
            <div className="account-menu" ref={menu}>
              <button className="account-trigger" aria-expanded={userOpen} aria-label="Account menu" onClick={() => setUserOpen(!userOpen)}><span className="avatar">{initials(user.name)}</span><span className="account-name">{user.name}</span><ChevronDown size={15} aria-hidden="true" /></button>
              {userOpen && <div className="account-dropdown"><strong>{user.name}</strong><span>{user.email}</span><button onClick={signOut}><LogOut size={16} aria-hidden="true" />Sign out</button></div>}
            </div>
          </div>
        </header>
        <main className="app-content" id="main-content"><Outlet /></main>
      </div>
    </div>
  );
}
