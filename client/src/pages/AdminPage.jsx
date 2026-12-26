import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiErrorMessage } from '../services/api.js';
import { getAdminActivity, listAdminUsers, updateAdminUser } from '../services/platformService.js';

const roles = ['user', 'admin'];
const userId = (user) => user._id || user.id;
const list = (data, key) => Array.isArray(data) ? data : data?.[key] || [];

function activityText(activity) {
  if (typeof activity === 'string') return activity;
  return activity.action || activity.type || activity.event || activity.message || activity.description || 'Activity';
}

function activityTime(activity) {
  const value = activity.timestamp || activity.createdAt || activity.date;
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

export default function AdminPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin') return;
    const controller = new AbortController();
    setLoading(true);
    Promise.allSettled([listAdminUsers({ signal: controller.signal }), getAdminActivity({ signal: controller.signal })])
      .then(([usersResult, activityResult]) => {
        if (controller.signal.aborted) return;
        if (usersResult.status === 'fulfilled') setUsers(list(usersResult.value, 'users'));
        if (activityResult.status === 'fulfilled') setActivity(list(activityResult.value, 'activity'));
        const failure = usersResult.status === 'rejected' ? usersResult.reason : activityResult.status === 'rejected' ? activityResult.reason : null;
        if (failure) setError(apiErrorMessage(failure));
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [user?.role]);

  async function update(target, data) {
    setBusy(userId(target));
    setError('');
    setMessage('');
    try {
      const result = await updateAdminUser(userId(target), data);
      const saved = result?.user || result || {};
      setUsers((items) => items.map((item) => userId(item) === userId(target) ? { ...item, ...saved, ...data } : item));
      setMessage('User updated.');
      getAdminActivity().then((value) => setActivity(list(value, 'activity'))).catch(() => {});
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(''); }
  }

  if (user?.role !== 'admin') return <Navigate to="/dashboard" replace />;

  return <div className="page">
    <div className="page-title"><div><h1>Admin</h1><p>Manage user access and review account activity.</p></div></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {loading ? <p role="status">Loading admin data...</p> : <>
      <section className="settings-card" style={{ marginBottom: '24px', maxWidth: 'none' }}>
        <h2>Users</h2>
        {!users.length ? <p>No users found.</p> : <div style={{ overflowX: 'auto' }}><table className="table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {users.map((item) => <tr key={userId(item)}>
            <td>{item.name || 'Unnamed user'}</td><td>{item.email}</td>
            <td><select aria-label={`Role for ${item.name || item.email}`} value={item.role || 'user'} disabled={Boolean(busy)} onChange={(event) => update(item, { role: event.target.value })}>
              {Array.from(new Set([...roles, ...(item.role ? [item.role] : [])])).map((role) => <option key={role} value={role}>{role}</option>)}
            </select></td>
            <td>{item.disabled ? 'Disabled' : 'Enabled'}</td>
            <td><button className="btn" disabled={Boolean(busy)} onClick={() => update(item, { disabled: !item.disabled })}>{item.disabled ? 'Enable' : 'Disable'}</button></td>
          </tr>)}
        </tbody></table></div>}
      </section>
      <section className="settings-card" style={{ maxWidth: 'none' }}>
        <h2>Activity</h2>
        {!activity.length ? <p>No activity found.</p> : <div style={{ overflowX: 'auto' }}><table className="table"><thead><tr><th>Action</th><th>User</th><th>Time</th></tr></thead><tbody>
          {activity.map((item, index) => <tr key={item._id || item.id || index}><td>{activityText(item)}</td><td>{item.user?.name || item.user?.email || item.userEmail || item.email || (typeof item.user === 'string' ? item.user : '') || item.userId || '—'}</td><td>{activityTime(item)}</td></tr>)}
        </tbody></table></div>}
      </section>
    </>}
  </div>;
}
