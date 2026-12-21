import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ArrowUpRight, Radio } from 'lucide-react';
import { getHealth } from './services/api.js';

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
      <header className="brand">
        <span className="brand-mark"><Radio size={22} aria-hidden="true" /></span>
        <span>NexProbe</span>
      </header>
      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">API TESTING & MANAGEMENT</p>
        <h1 id="page-title">Explore. Test. Validate.</h1>
        <p className="description">
          A focused workspace for understanding your APIs, from the first request to the final response.
        </p>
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
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="*" element={<main className="shell"><h1>Page not found</h1></main>} />
    </Routes>
  );
}
