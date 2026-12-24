import { useEffect, useState } from 'react';
import { Plus, Folder, Clock } from 'lucide-react';
import { api } from '../services/api.js';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const response = await api.get('/dashboard');
        setStats(response.data.data);
      } catch (error) {
        console.error('Failed to load dashboard:', error);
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
        <p style={{ color: 'var(--muted)' }}>Unable to load dashboard</p>
      </div>
    );
  }

  const total = stats.requestCount || 0;
  const successful = stats.successfulCount || 0;
  const failed = stats.failedCount || 0;

  return (
    <div className="page">
      <div className="page-title">
        <h1>Dashboard</h1>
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
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        <section>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h2>Recent History</h2>
            <button className="btn" title="View all history">
              <Clock className="icon" />
              All
            </button>
          </div>

          {stats.recentHistory && stats.recentHistory.length > 0 ? (
            <div className="table">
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
                    <tr key={item._id}>
                      <td><span className={`method-badge ${methodClass}`}>{item.method}</span></td>
                      <td style={{ fontSize: '12px', fontFamily: '"JetBrains Mono", monospace', maxWidth: '250px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={item.url}>{item.url}</td>
                      <td>{item.statusCode ? <span className={`status-badge ${statusClass}`}>{item.statusCode}</span> : '—'}</td>
                      <td>{item.responseTime ? `${item.responseTime}ms` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </div>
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
            <button className="btn primary" title="Create a new collection">
              <Plus className="icon" />
              New
            </button>
          </div>

          {stats.collections && stats.collections.length > 0 ? (
            <div style={{ display: 'grid', gap: '12px' }}>
              {stats.collections.map((collection) => (
                <div key={collection._id} style={{ padding: '16px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', cursor: 'pointer', transition: 'all var(--transition)' }} onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.background = 'var(--bg)'; }} onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--surface)'; }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <Folder size={20} style={{ color: 'var(--primary)' }} />
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text)' }}>{collection.name}</div>
                      {collection.description && <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '2px' }}>{collection.description}</div>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Folder size={32} />
              <h3>No collections yet</h3>
              <p>Create a collection to organize your API requests by project or domain.</p>
              <button className="btn primary" style={{ marginTop: '16px' }}>
                <Plus className="icon" />
                Create Collection
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

