import { useEffect, useState } from 'react';
import { Activity, ArrowRight, CheckCircle2, Clock3, Folder, Radio, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, apiErrorMessage } from '../services/api.js';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    async function fetchDashboard() {
      try { const response = await api.get('/dashboard'); setStats(response.data.data); }
      catch (failure) { setError(apiErrorMessage(failure)); }
      finally { setLoading(false); }
    }
    fetchDashboard();
  }, []);

  if (loading) return <div className="page"><h1>Dashboard</h1><p role="status">Loading dashboard...</p></div>;
  if (!stats) return <div className="page"><h1>Dashboard</h1><p role="alert" className="form-error">{error || 'Unable to load dashboard'}</p></div>;

  const total = stats.metrics?.total ?? stats.requestCount ?? 0;
  const successful = stats.metrics?.successful ?? stats.successfulCount ?? 0;
  const failed = stats.metrics?.failed ?? stats.failedCount ?? 0;
  const activity = stats.activity || [];
  const peak = Math.max(1, ...activity.map((day) => day.total));
  const day = activity.find((item) => item.date === selectedDay);
  const metrics = [
    { label: 'Total requests', value: total, icon: Activity, detail: 'All time', tone: 'violet' },
    { label: 'Successful', value: successful, icon: CheckCircle2, detail: '2xx and 3xx responses', tone: 'green' },
    { label: 'Failed', value: failed, icon: XCircle, detail: 'Errors and failed responses', tone: 'red' },
    { label: 'Collections', value: stats.metrics?.collections ?? stats.collections?.length ?? 0, icon: Folder, detail: 'Saved collections', tone: 'blue' },
  ];

  return <div className="page dashboard-page">
    <header className="dashboard-hero"><div><span className="section-eyebrow">YOUR API COMMAND CENTER</span><h1>Good to see you.</h1><p>Everything you need to keep your APIs moving.</p></div><Link className="btn primary" to="/workspace"><Radio size={16} />New request <ArrowRight size={15} /></Link></header>
    <div className="stat-strip">{metrics.map(({ label, value, icon: Icon, detail, tone }) => <div className="stat-card metric-card" key={label}><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon size={17} /></span></div><div className="stat-value">{value.toLocaleString()}</div><span className="metric-detail">{detail}</span></div>)}</div>
    <div className="dashboard-grid">
      <section className="dashboard-card activity-card"><div className="card-heading"><div><span className="section-eyebrow">LAST 7 DAYS · UTC</span><h2>Request activity</h2><p>{day ? `${day.total} requests · ${day.successful} successful · ${day.failed} failed` : 'Select a day to explore your activity.'}</p></div><Activity size={20} /></div>
        <div className="activity-chart" aria-label="Requests per day">{activity.map((item) => <button key={item.date} className={`activity-day ${selectedDay === item.date ? 'selected' : ''}`} onClick={() => setSelectedDay(item.date)} aria-pressed={selectedDay === item.date} aria-label={`${item.date}: ${item.total} requests`}><span className="activity-count">{item.total}</span><span className="activity-track"><span className="activity-bar" style={{ height: `${Math.max(item.total ? 8 : 2, item.total / peak * 100)}%` }} /></span><span>{new Date(`${item.date}T00:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' })}</span></button>)}</div>
      </section>
      <section className="dashboard-card dashboard-collections"><div className="card-heading"><div><span className="section-eyebrow">KEEP IT ORGANIZED</span><h2>Collections</h2><p>Your recently created collections.</p></div><Link className="text-link" to="/collections">View all <ArrowRight size={14} /></Link></div>
        {stats.collections?.length ? <div className="dashboard-list">{stats.collections.map((collection) => <Link className="dashboard-collection" key={collection.id || collection._id} to={`/collections?selected=${collection.id || collection._id}`}><span className="metric-icon violet"><Folder size={17} /></span><span><strong>{collection.name}</strong><small>{collection.description || 'No description'}</small></span><ArrowRight size={15} /></Link>)}</div> : <div className="dashboard-empty"><Folder size={24} /><p>No collections yet.</p><Link className="text-link" to="/collections?new=1">Create your first collection <ArrowRight size={14} /></Link></div>}
      </section>
      <section className="dashboard-card dashboard-recent"><div className="card-heading"><div><span className="section-eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Recent activity</h2><p>Your latest requests, all in one place.</p></div><Link className="text-link" to="/history">View history <ArrowRight size={14} /></Link></div>
        {stats.recentHistory?.length ? <div className="table-wrapper"><table className="table"><thead><tr><th>Method</th><th>Request URL</th><th>Status</th><th>Time</th></tr></thead><tbody>{stats.recentHistory.map((item) => <tr key={item.id || item._id}><td><span className={`method-badge method-${item.method.toLowerCase()}`}>{item.method}</span></td><td className="recent-url" title={item.url}>{item.url}</td><td>{item.statusCode ? <span className={`status-badge status-${Math.floor(item.statusCode / 100)}xx`}>{item.statusCode}</span> : <span className="form-error">Error</span>}</td><td>{item.responseTime != null ? `${item.responseTime} ms` : '—'}</td></tr>)}</tbody></table></div> : <div className="dashboard-empty"><Clock3 size={24} /><p>No requests yet. Send one to see it here.</p><Link className="text-link" to="/workspace">Open workspace <ArrowRight size={14} /></Link></div>}
      </section>
    </div>
  </div>;
}
