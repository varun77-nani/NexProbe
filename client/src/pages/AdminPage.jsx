import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Activity, ChevronRight, Eye, Folder, FolderOpen, Search, ShieldCheck, Trash2, Users, X } from 'lucide-react';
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
  return <ul className="admin-folder-tree">{folders.map((folder) => <li key={folder._id || folder.id}>
    {folder.children.length ? <details open><summary><ChevronRight size={14} aria-hidden="true" /><Folder size={15} aria-hidden="true" /><span>{folder.name}</span></summary><AdminFolders folders={folder.children} /></details>
      : <div className="admin-folder-leaf"><Folder size={15} aria-hidden="true" /><span>{folder.name}</span></div>}
  </li>)}</ul>;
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

  return <div className="page admin-page">
    <header className="page-title admin-heading">
      <div><span className="section-eyebrow">PLATFORM OVERVIEW</span><h1>Admin</h1><p>Manage user access, collections and platform activity.</p></div>
      <span className="admin-heading-label"><ShieldCheck size={16} aria-hidden="true" /> Administration</span>
    </header>
    {error && <p className="form-error admin-notice" role="alert">{error}</p>}
    {message && <p className="admin-notice admin-success" role="status">{message}</p>}
    {loading ? <p role="status">Loading admin data...</p> : <>
      <section className="settings-card admin-section" aria-labelledby="admin-users-title">
        <div className="admin-section-heading">
          <div className="admin-section-title"><span className="admin-section-icon"><Users size={19} aria-hidden="true" /></span><div><h2 id="admin-users-title">Users</h2><p>Manage roles and account access.</p></div></div>
          <span className="admin-count">{users.length} {users.length === 1 ? 'user' : 'users'}</span>
        </div>
        {!users.length ? <p className="admin-empty">No users found.</p> : <div className="table-wrapper admin-table-wrapper" role="region" aria-label="Users table" tabIndex={0}><table className="table admin-table admin-users-table"><thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead><tbody>
          {users.map((item) => <tr key={userId(item)}>
            <td className="admin-cell-name">{item.name || 'Unnamed user'}</td><td className="admin-cell-muted">{item.email}</td>
            <td><select aria-label={`Role for ${item.name || item.email}`} value={item.role || 'user'} disabled={Boolean(busy)} onChange={(event) => update(item, { role: event.target.value })}>
              {Array.from(new Set([...roles, ...(item.role ? [item.role] : [])])).map((role) => <option key={role} value={role}>{role}</option>)}
            </select></td>
            <td><span className={`admin-status ${item.disabled ? 'is-disabled' : 'is-enabled'}`}><span aria-hidden="true" />{item.disabled ? 'Disabled' : 'Enabled'}</span></td>
            <td><button className={`btn admin-action ${item.disabled ? '' : 'danger'}`} aria-label={`${item.disabled ? 'Enable' : 'Disable'} ${item.name || item.email}`} disabled={Boolean(busy)} onClick={() => update(item, { disabled: !item.disabled })}>{item.disabled ? 'Enable' : 'Disable'}</button></td>
          </tr>)}
        </tbody></table></div>}
      </section>

      <section className="settings-card admin-section admin-collections" aria-labelledby="admin-collections-title">
        <div className="admin-section-heading">
          <div className="admin-section-title"><span className="admin-section-icon"><FolderOpen size={19} aria-hidden="true" /></span><div><h2 id="admin-collections-title">Collections</h2><p>Inspect collections across the platform. Saved requests remain with their owner when a collection is deleted.</p></div></div>
          {!collectionsLoading && <span className="admin-count">{collections.length} shown</span>}
        </div>
        <div className="admin-collection-filters">
          <label className="form-field admin-search-field">Search collections<span className="admin-search-input"><Search size={16} aria-hidden="true" /><input type="search" value={collectionSearch} placeholder="Name, description or owner" onChange={(event) => setCollectionSearch(event.target.value)} /></span></label>
          <label className="form-field">Owner<select value={collectionOwner} onChange={(event) => setCollectionOwner(event.target.value)}><option value="">All owners</option>{users.map((item) => <option key={userId(item)} value={userId(item)}>{item.name || item.email}</option>)}</select></label>
          <label className="form-field">Sort<select value={collectionSort} onChange={(event) => setCollectionSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select></label>
        </div>
        {collectionError && <p className="form-error admin-collection-error" role="alert">{collectionError} <button className="btn" onClick={() => setCollectionRefresh((value) => value + 1)}>Retry</button></p>}
        {collectionsLoading ? <p className="admin-empty" role="status">Loading collections...</p> : !collections.length ? <p className="admin-empty">No collections found.</p> : <div className="table-wrapper admin-table-wrapper" role="region" aria-label="Collections table" tabIndex={0}><table className="table admin-table admin-collections-table"><thead><tr><th scope="col">Collection</th><th scope="col">Owner</th><th scope="col">Folders</th><th scope="col">Requests</th><th scope="col">Actions</th></tr></thead><tbody>
          {collections.map((item) => <tr key={item._id || item.id} className={(inspection?.collection._id || inspection?.collection.id) === (item._id || item.id) ? 'admin-selected-row' : ''}>
            <td className="admin-cell-name"><span className="admin-collection-name"><Folder size={16} aria-hidden="true" />{item.name}</span></td>
            <td>{item.owner ? <span className="admin-owner"><span>{item.owner.name || 'Unknown'}</span>{item.owner.email && <span>{item.owner.email}</span>}</span> : 'Unknown owner'}</td>
            <td>{item.folders?.length || 0}</td><td>{item.requestCount || 0}</td>
            <td><div className="admin-actions"><button className="btn admin-action" aria-label={`Inspect ${item.name}`} onClick={() => inspect(item)}><Eye size={15} aria-hidden="true" />Inspect</button><button className="btn danger admin-action" aria-label={`Delete ${item.name}`} onClick={() => setConfirmation(item)}><Trash2 size={15} aria-hidden="true" />Delete</button></div></td>
          </tr>)}
        </tbody></table></div>}

        {inspection && <section className="admin-inspection" aria-label="Collection inspection">
          <div className="admin-inspection-heading">
            <div><span className="admin-inspection-kicker">COLLECTION INSPECTION</span><h3>{inspection.collection.name}</h3><p>Owner: {inspection.collection.owner?.name || 'Unknown'} {inspection.collection.owner?.email || ''}</p></div>
            <button className="btn admin-action" onClick={() => { inspectionRequest.current++; setInspection(null); }}><X size={15} aria-hidden="true" />Close inspection</button>
          </div>
          {inspectionLoading ? <p className="admin-empty" role="status">Loading collection details...</p> : <div className="admin-inspection-grid">
            <div className="admin-inspection-panel"><h4>Folders <span>{inspection.data?.folders?.length || 0}</span></h4>{inspection.data?.folders?.length ? <AdminFolders folders={adminCollectionTree(inspection.data.folders)} /> : <p>No folders.</p>}</div>
            <div className="admin-inspection-panel"><h4>Saved requests <span>{inspection.data?.requests?.length || 0}</span></h4>{inspection.data?.requests?.length ? <ul className="admin-request-list">{inspection.data.requests.map((request) => <li key={request._id || request.id}>
              <details className="admin-request-details"><summary><ChevronRight size={15} aria-hidden="true" /><span className={`method-badge method-${(request.method || '').toLowerCase()}`}>{request.method}</span><span className="admin-request-summary"><strong>{request.name}</strong><code>{request.url}</code></span></summary>
                <div className="admin-request-content">{request.folderId && <div><strong>Folder:</strong> {inspection.data.folders?.find((item) => item._id === request.folderId)?.name || 'Unknown'}</div>}<div><strong>Authentication:</strong> {request.authentication || 'none'} <span aria-hidden="true">·</span> <strong>Body:</strong> {request.bodyType || 'json'}</div>{request.description && <p>{request.description}</p>}{Object.keys(request.headers || {}).length > 0 && <div><strong>Headers:</strong> {Object.entries(request.headers).map(([key, value]) => `${key}: ${value}`).join(', ')}</div>}{Object.keys(request.params || {}).length > 0 && <div><strong>Parameters:</strong> {Object.entries(request.params).map(([key, value]) => `${key}: ${value}`).join(', ')}</div>}</div>
              </details>
            </li>)}</ul> : <p>No saved requests.</p>}</div>
          </div>}
        </section>}
      </section>

      <section className="settings-card admin-section" aria-labelledby="admin-activity-title">
        <details className="admin-activity-section" open><summary className="admin-section-heading">
          <div className="admin-section-title"><span className="admin-section-icon"><Activity size={19} aria-hidden="true" /></span><div><h2 id="admin-activity-title">Activity</h2><span className="admin-section-description">Review recent platform events.</span></div></div>
          <span className="admin-activity-summary"><span className="admin-count">{activity.length} {activity.length === 1 ? 'event' : 'events'}</span><ChevronRight size={18} aria-hidden="true" /></span>
        </summary>
          {!activity.length ? <p className="admin-empty">No activity found.</p> : <div className="table-wrapper admin-table-wrapper" role="region" aria-label="Activity table" tabIndex={0}><table className="table admin-table admin-activity-table"><thead><tr><th scope="col">Action</th><th scope="col">User</th><th scope="col">Time</th></tr></thead><tbody>
            {activity.map((item, index) => <tr key={item._id || item.id || index}><td><span className="admin-activity-action">{activityText(item)}</span></td><td>{item.user?.name || item.user?.email || item.userEmail || item.email || (typeof item.user === 'string' ? item.user : '') || item.userId || '—'}</td><td className="admin-cell-muted">{activityTime(item)}</td></tr>)}
          </tbody></table></div>}
        </details>
      </section>
    </>}
    {confirmation && <div className="modal-overlay"><div className="modal-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-collection-title"><h3 id="delete-collection-title">Delete {confirmation.name}?</h3><p>This removes the collection and its folders for {confirmation.owner?.name || 'its owner'}. Saved requests remain with their owner. This cannot be undone.</p>{collectionError && <p className="form-error" role="alert">{collectionError}</p>}<div className="modal-actions"><button className="btn" autoFocus disabled={deleting} onClick={() => setConfirmation(null)}>Cancel</button><button className="btn primary" disabled={deleting} onClick={removeCollection}>{deleting ? 'Deleting...' : 'Delete collection'}</button></div></div></div>}
  </div>;
}
