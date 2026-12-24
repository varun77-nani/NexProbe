import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { ArrowRight, Send, Code, Shield, Zap, Eye, Upload, Share2 } from 'lucide-react';
import { getHealth } from './services/api.js';
import { AuthProvider } from './context/AuthContext.jsx';
import Brand from './components/Brand.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppShell from './layouts/AppShell.jsx';
import AuthPage from './pages/AuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import WorkspacePage from './pages/WorkspacePage.jsx';
import CollectionsPage from './pages/CollectionsPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';

function Landing() {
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
    loading: 'Checking connection...',
    connected: 'API and database connected',
    disconnected: 'Database unavailable',
    connecting: 'Database connecting',
    unavailable: 'API unavailable',
  }[health.status] || 'Status unknown';

  const isConnected = health.status === 'connected';

  return (
    <main className="landing-shell">
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '40px' }}>
        <Brand />
        <nav style={{ display: 'flex', gap: '8px' }}>
          <Link className="btn" to="/signin">Sign in</Link>
          <Link className="btn primary" to="/signup">Create account</Link>
        </nav>
      </header>

      <section className="landing-hero">
        <div>
          <h1>Explore. Test. Validate.</h1>
          <p className="description">
            A focused workspace for understanding your APIs. Build requests, inspect responses, and manage collections with confidence.
          </p>
          <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
            <Link className="btn primary" to="/signup">Get started <ArrowRight className="icon" /></Link>
            <Link className="btn" to="/signin">Sign in</Link>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--muted)' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: isConnected ? 'var(--success)' : '#ccc' }} />
            {connectionLabel}
          </div>
        </div>

        <div className="landing-example">
          <div className="landing-example-pane">
            <div className="landing-example-label">Request</div>
            <div className="landing-example-method">POST</div>
            <div className="landing-example-url">api.example.com/users</div>
            <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>
              Headers<br />
              Content-Type: application/json
            </div>
            <div className="landing-example-json">{`{
  "name": "Alice",
  "email": "alice@example.com"
}`}</div>
          </div>
          <div className="landing-example-pane">
            <div className="landing-example-label">Response</div>
            <div className="landing-example-status">201 Created</div>
            <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>
              Time: 142ms | Size: 256B
            </div>
            <div className="landing-example-json">{`{
  "id": "usr_123",
  "name": "Alice",
  "email": "alice@example.com",
  "createdAt": "2026-01-15T..."
}`}</div>
          </div>
        </div>
      </section>

      <section>
        <div className="landing-features">
          <div className="feature-card">
            <div className="feature-icon"><Send className="icon lg" /></div>
            <h3 className="feature-title">Send Requests</h3>
            <p className="feature-description">Build precise HTTP requests with full control over methods, headers, parameters, and body content.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Eye className="icon lg" /></div>
            <h3 className="feature-title">Inspect Responses</h3>
            <p className="feature-description">View responses in multiple formats—pretty JSON, raw text, headers—with search and copy tools.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Shield className="icon lg" /></div>
            <h3 className="feature-title">Secure & Private</h3>
            <p className="feature-description">Your requests run on your own server. No data leaves your infrastructure or storage.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Upload className="icon lg" /></div>
            <h3 className="feature-title">Upload Files</h3>
            <p className="feature-description">Test multipart requests with file uploads using intuitive form controls.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Share2 className="icon lg" /></div>
            <h3 className="feature-title">Save & Organize</h3>
            <p className="feature-description">Create collections and folders to organize requests by project or domain.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon"><Zap className="icon lg" /></div>
            <h3 className="feature-title">Track History</h3>
            <p className="feature-description">Every request is logged. Search and reopen past requests with a single click.</p>
          </div>
        </div>
      </section>

      <section>
        <div className="landing-steps">
          <div className="step">
            <div className="step-number">1</div>
            <h3>Build a Request</h3>
            <p>Select the HTTP method, enter the URL, add headers and parameters, then write your request body.</p>
          </div>
          <div className="step">
            <div className="step-number">2</div>
            <h3>Send It</h3>
            <p>Click Send to execute the request through NexProbe's secure backend. Monitor progress in real time.</p>
          </div>
          <div className="step">
            <div className="step-number">3</div>
            <h3>Understand the Response</h3>
            <p>Inspect status, headers, and body in organized tabs. Search content, pretty-print JSON, or download raw response.</p>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <div>© 2026 NexProbe. API testing reimagined.</div>
        <div style={{ display: 'flex', gap: '24px' }}>
          <a href="#" style={{ color: 'var(--muted)', textDecoration: 'none' }}>GitHub</a>
          <a href="#" style={{ color: 'var(--muted)', textDecoration: 'none' }}>Docs</a>
          <a href="#" style={{ color: 'var(--muted)', textDecoration: 'none' }}>Issues</a>
        </div>
      </footer>
    </main>
  );
}

function AppPage() {
  return (
    <Routes>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/workspace" element={<WorkspacePage />} />
      <Route path="/collections" element={<CollectionsPage />} />
      <Route path="/history" element={<HistoryPage />} />
      <Route path="*" element={<div className="page"><h1>Not found</h1></div>} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/signin" element={<AuthPage key="signin" />} />
        <Route path="/signup" element={<AuthPage key="signup" register />} />
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" register />} />

        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <AppShell>
                <AppPage />
              </AppShell>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<main className="landing-shell"><h1>Page not found</h1></main>} />
      </Routes>
    </AuthProvider>
  );
}
