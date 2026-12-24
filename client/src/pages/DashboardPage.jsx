import { useEffect, useState } from 'react';
import { Plus, Folder, Clock, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, apiErrorMessage } from '../services/api.js';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const response = await api.get('/dashboard');
        setStats(response.data.data);
      } catch (error) {
        setError(apiErrorMessage(error));
      } finally {
        setLoading(false);
      }
    }

    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="page">
        <h1>Dashboard</h1>
        <p style={{ color: 'var(--muted)' }}>Loading...</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="page">
        <h1>Dashboard</h1>
        <p role="alert" style={{ color: 'var(--danger)' }}>{error || 'Unable to load dashboard'}</p>
      </div>
    );
  }

  const total = stats.metrics?.total ?? stats.requestCount ?? 0;
  const successful = stats.metrics?.successful ?? stats.successfulCount ?? 0;
  const failed = stats.metrics?.failed ?? stats.failedCount ?? 0;

  return (
    <div className="page">
      <div className="page-title">
        <h1>Dashboard</h1>
        <Link className="btn primary" to="/workspace"><Radio className="icon" />New request</Link>
      </div>

      <div className="stat-strip">
        <div className="stat-card">
          <div className="stat-label">Total Requests</div>
          <div className="stat-value">{total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Successful (2xx, 3xx)</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{successful}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Failed (4xx, 5xx)</div>
          <div className="stat-value" style={{ color: 'var(--danger)' }}>{failed}</div>
        </div>
        <div className="stat-card"><div className="stat-label">Saved collections</div><div className="stat-value">{stats.metrics?.collections ?? stats.collections?.length ?? 0}</div></div>
      </div>
      {stats.activity && <p style={{ color: 'var(--muted)', marginBottom: '20px' }}>Recent API activity: {stats.activity.reduce((sum, day) => sum + day.total, 0)} requests in the last 7 days.</p>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        <section>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h2>Recent History</h2>
            <Link className="btn" to="/history" title="View all history">
              <Clock className="icon" />
              All
            </Link>
          </div>

          {stats.recentHistory && stats.recentHistory.length > 0 ? (
            <table className="table">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>URL</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentHistory.slice(0, 5).map((item) => {
                  const methodClass = `method-${item.method.toLowerCase()}`;
                  const statusClass = item.statusCode
                    ? item.statusCode < 300
                      ? 'status-2xx'
                      : item.statusCode < 400
                      ? 'status-3xx'
                      : item.statusCode < 500
                      ? 'status-4xx'
                      : 'status-5xx'
                    : '';

                  return (
                    <tr key={item.id || item._id}>
                      <td><span className={`method-badge ${methodClass}`}>{item.method}</span></td>
                      <td style={{ fontSize: '12px', fontFamily: '"JetBrains Mono", monospace', maxWidth: '250px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={item.url}>{item.url}</td>
                      <td>{item.statusCode ? <span className={`status-badge ${statusClass}`}>{item.statusCode}</span> : '—'}</td>
                      <td>{item.responseTime ? `${item.responseTime}ms` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty-state">
              <Clock size={32} />
              <h3>No requests yet</h3>
              <p>Your request history will appear here once you send your first API request.</p>
            </div>
          )}
        </section>

        <section>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h2>Collections</h2>
            <Link className="btn primary" to="/collections?new=1" title="Create a new collection">
              <Plus className="icon" />
              New
            </Link>
          </div>

          {stats.collections && stats.collections.length > 0 ? (
            <div style={{ display: 'grid', gap: '12px' }}>
              {stats.collections.map((collection) => (
                <Link key={collection.id || collection._id} to={`/collections?selected=${collection.id || collection._id}`} style={{ padding: '16px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', color: 'inherit', textDecoration: 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <Folder size={20} style={{ color: 'var(--primary)' }} />
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text)' }}>{collection.name}</div>
                      {collection.description && <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '2px' }}>{collection.description}</div>}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Folder size={32} />
              <h3>No collections yet</h3>
              <p>Create a collection to organize your API requests by project or domain.</p>
              <Link className="btn primary" to="/collections?new=1" style={{ marginTop: '16px' }}>
                <Plus className="icon" />
                Create Collection
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

