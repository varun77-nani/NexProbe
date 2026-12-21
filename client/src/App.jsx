import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { getHealth } from './services/api.js';
import { AuthProvider } from './context/AuthContext.jsx';
import Brand from './components/Brand.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AuthPage from './pages/AuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';

function Home() {
  const [health, setHealth] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    getHealth({ signal: controller.signal })
      .then((result) => setHealth({ status: result.data.database }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        const database = error.response?.data?.data?.database;
        setHealth({ status: database || 'unavailable' });
      });

    return () => controller.abort();
  }, []);

  const connectionLabel = {
    loading: 'Checking API connection...',
    connected: 'API and database connected',
    disconnected: 'API reachable; database unavailable',
    connecting: 'API reachable; database connecting',
    disconnecting: 'API reachable; database disconnecting',
    unavailable: 'API unavailable',
  }[health.status] || 'API connection status unknown';

  return (
    <main className="shell">
      <header className="page-header">
        <Brand />
        <nav className="page-actions" aria-label="Account"><Link className="button" to="/signin">Sign in</Link><Link className="button primary" to="/signup">Create account</Link></nav>
      </header>
      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">API TESTING & MANAGEMENT</p>
        <h1 id="page-title">Explore. Test. Validate.</h1>
        <p className="description">
          A focused workspace for understanding your APIs, from the first request to the final response.
        </p>
        <Link className="button primary" to="/dashboard">Get started <ArrowUpRight size={17} aria-hidden="true" /></Link>
        <div className="connection" role="status">
          <span className={`connection-dot ${health.status === 'connected' ? 'connected' : ''}`} aria-hidden="true" />
          <span>{connectionLabel}</span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </div>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/signin" element={<AuthPage key="signin" />} />
        <Route path="/signup" element={<AuthPage key="signup" register />} />
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" register />} />
        <Route element={<ProtectedRoute />}><Route path="/dashboard" element={<DashboardPage />} /></Route>
        <Route path="*" element={<main className="shell"><h1>Page not found</h1></main>} />
      </Routes>
    </AuthProvider>
  );
}
