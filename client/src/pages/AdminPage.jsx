import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiErrorMessage } from '../services/api.js';
import { deleteAdminCollection, getAdminActivity, getAdminCollection, listAdminCollections, listAdminUsers, updateAdminUser } from '../services/platformService.js';
import { adminCollectionTree } from '../utils/adminCollections.js';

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

function AdminFolders({ folders }) {
  return <ul>{folders.map((folder) => <li key={folder._id || folder.id}>{folder.name}{folder.children.length > 0 && <AdminFolders folders={folder.children} />}</li>)}</ul>;
}

export default function AdminPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [collections, setCollections] = useState([]);
  const [collectionSearch, setCollectionSearch] = useState('');
  const [collectionOwner, setCollectionOwner] = useState('');
  const [collectionSort, setCollectionSort] = useState('newest');
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [collectionError, setCollectionError] = useState('');
  const [collectionRefresh, setCollectionRefresh] = useState(0);
  const [inspection, setInspection] = useState(null);
  const [inspectionLoading, setInspectionLoading] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const inspectionRequest = useRef(0);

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

  useEffect(() => {
    if (user?.role !== 'admin') return;
    const controller = new AbortController();
    setCollectionsLoading(true);
    setCollectionError('');
    listAdminCollections({ ...(collectionSearch.trim() && { search: collectionSearch.trim() }), ...(collectionOwner && { userId: collectionOwner }), sort: collectionSort }, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setCollections(list(data, 'collections')); })
      .catch((failure) => { if (!controller.signal.aborted) setCollectionError(apiErrorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setCollectionsLoading(false); });
    return () => controller.abort();
  }, [user?.role, collectionSearch, collectionOwner, collectionSort, collectionRefresh]);

  async function inspect(collection) {
    const id = collection._id || collection.id;
    const version = ++inspectionRequest.current;
    setInspection({ collection });
    setInspectionLoading(true);
    setCollectionError('');
    try {
      const data = await getAdminCollection(id);
      if (version === inspectionRequest.current) setInspection({ collection, data });
    } catch (failure) { if (version === inspectionRequest.current) { setInspection(null); setCollectionError(apiErrorMessage(failure)); } }
    finally { if (version === inspectionRequest.current) setInspectionLoading(false); }
  }

  async function removeCollection() {
    const collection = confirmation;
    setDeleting(true);
    setCollectionError('');
    try {
      await deleteAdminCollection(collection._id || collection.id);
      setConfirmation(null);
      if ((inspection?.collection._id || inspection?.collection.id) === (collection._id || collection.id)) setInspection(null);
      setCollections((items) => items.filter((item) => (item._id || item.id) !== (collection._id || collection.id)));
      setMessage(`Collection "${collection.name}" deleted. Its saved requests remain with their owner.`);
      getAdminActivity().then((value) => setActivity(list(value, 'activity'))).catch((failure) => setError(apiErrorMessage(failure)));
    } catch (failure) { setCollectionError(apiErrorMessage(failure)); }
    finally { setDeleting(false); }
  }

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
    <div className="page-title"><div><h1>Admin</h1><p>Manage user access, collections and platform activity.</p></div></div>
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
      <section className="settings-card admin-collections" style={{ marginBottom: '24px', maxWidth: 'none' }}>
        <h2>Collections</h2><p>Inspect collections across the platform. Deleting a collection keeps its saved requests with their owner.</p>
        <div className="admin-collection-filters">
          <label className="form-field">Search collections<input type="search" value={collectionSearch} placeholder="Collection name, description or owner" onChange={(event) => setCollectionSearch(event.target.value)} /></label>
          <label className="form-field">Owner<select value={collectionOwner} onChange={(event) => setCollectionOwner(event.target.value)}><option value="">All owners</option>{users.map((item) => <option key={userId(item)} value={userId(item)}>{item.name || item.email}</option>)}</select></label>
          <label className="form-field">Sort<select value={collectionSort} onChange={(event) => setCollectionSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select></label>
        </div>
        {collectionError && <p className="form-error" role="alert">{collectionError} <button className="btn" onClick={() => setCollectionRefresh((value) => value + 1)}>Retry</button></p>}
        {collectionsLoading ? <p role="status">Loading collections...</p> : !collections.length ? <p>No collections found.</p> : <div style={{ overflowX: 'auto' }}><table className="table"><thead><tr><th>Collection</th><th>Owner</th><th>Folders</th><th>Requests</th><th>Actions</th></tr></thead><tbody>{collections.map((item) => <tr key={item._id || item.id}><td>{item.name}</td><td>{item.owner ? `${item.owner.name || 'Unknown'}${item.owner.email ? ` (${item.owner.email})` : ''}` : 'Unknown owner'}</td><td>{item.folders?.length || 0}</td><td>{item.requestCount || 0}</td><td><div className="collection-tools"><button className="btn" onClick={() => inspect(item)}>Inspect</button><button className="btn" onClick={() => setConfirmation(item)}>Delete</button></div></td></tr>)}</tbody></table></div>}
        {inspection && <section className="admin-inspection" aria-label="Collection inspection"><h3>{inspection.collection.name}</h3><p>Owner: {inspection.collection.owner?.name || 'Unknown'} {inspection.collection.owner?.email || ''}</p>{inspectionLoading ? <p role="status">Loading collection details...</p> : <><h4>Folders</h4>{inspection.data?.folders?.length ? <AdminFolders folders={adminCollectionTree(inspection.data.folders)} /> : <p>No folders.</p>}<h4>Saved requests</h4>{inspection.data?.requests?.length ? <ul>{inspection.data.requests.map((request) => <li key={request._id}><strong>{request.method} {request.name}</strong><div><code>{request.url}</code></div>{request.folderId && <div>Folder: {inspection.data.folders.find((item) => item._id === request.folderId)?.name || 'Unknown'}</div>}<div>Authentication: {request.authentication || 'none'} · Body: {request.bodyType || 'json'}</div>{request.description && <p>{request.description}</p>}{Object.keys(request.headers || {}).length > 0 && <div>Headers: {Object.entries(request.headers).map(([key, value]) => `${key}: ${value}`).join(', ')}</div>}{Object.keys(request.params || {}).length > 0 && <div>Parameters: {Object.entries(request.params).map(([key, value]) => `${key}: ${value}`).join(', ')}</div>}</li>)}</ul> : <p>No saved requests.</p>}</>}<button className="btn" onClick={() => { inspectionRequest.current++; setInspection(null); }}>Close inspection</button></section>}
      </section>
      <section className="settings-card" style={{ maxWidth: 'none' }}>
        <h2>Activity</h2>
        {!activity.length ? <p>No activity found.</p> : <div style={{ overflowX: 'auto' }}><table className="table"><thead><tr><th>Action</th><th>User</th><th>Time</th></tr></thead><tbody>
          {activity.map((item, index) => <tr key={item._id || item.id || index}><td>{activityText(item)}</td><td>{item.user?.name || item.user?.email || item.userEmail || item.email || (typeof item.user === 'string' ? item.user : '') || item.userId || '—'}</td><td>{activityTime(item)}</td></tr>)}
        </tbody></table></div>}
      </section>
    </>}
    {confirmation && <div className="modal-overlay"><div className="modal-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-collection-title"><h3 id="delete-collection-title">Delete {confirmation.name}?</h3><p>This removes the collection and its folders for {confirmation.owner?.name || 'its owner'}. Saved requests remain with their owner. This cannot be undone.</p>{collectionError && <p className="form-error" role="alert">{collectionError}</p>}<div className="modal-actions"><button className="btn" autoFocus disabled={deleting} onClick={() => setConfirmation(null)}>Cancel</button><button className="btn primary" disabled={deleting} onClick={removeCollection}>{deleting ? 'Deleting...' : 'Delete collection'}</button></div></div></div>}
  </div>;
}
