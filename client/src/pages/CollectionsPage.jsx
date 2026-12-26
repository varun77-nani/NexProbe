import { useState } from 'react';
import { ArrowRight, Braces, ExternalLink, FolderTree } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
<<<<<<< HEAD
import CollectionTree from '../components/CollectionTree.jsx';

export default function CollectionsPage() {
=======
import { FolderPlus, Pencil, Trash2, Plus, Download, Upload, MoreHorizontal } from 'lucide-react';
import { api, apiErrorMessage } from '../services/api.js';
import { deleteSavedRequest, listSavedRequests } from '../services/requestService.js';
import { exportCollection, getCollectionDocumentation, importCollection } from '../services/platformService.js';

export default function CollectionsPage() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [requests, setRequests] = useState([]);
  const [documentation, setDocumentation] = useState('');
  const [menu, setMenu] = useState(null);
>>>>>>> 04c96c1 (Implement remaining NexProbe platform features)
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);

  function openWorkspace(request) {
    navigate('/workspace', { state: { request } });
  }
<<<<<<< HEAD
  function requestChanged(request, deletedId) {
    setSelected((current) => {
      if (!current || current._id !== (request?._id || deletedId)) return current;
      return request?.collectionId ? request : null;
    });
  }

  return <div className="page collections-page">
    <header className="collections-page-heading">
      <div><span className="section-eyebrow">YOUR API LIBRARY</span><h1>Collections</h1><p className="page-subtitle">A home for the requests you build and the APIs you explore.</p></div>
      <button className="btn" onClick={() => navigate('/workspace')}>Open workspace <ArrowRight size={16} /></button>
    </header>
    <div className="collections-explorer">
      <CollectionTree page initialCollectionId={search.get('selected')} createOnOpen={Boolean(search.get('new'))} selectedRequestId={selected?._id} onOpen={setSelected} onNew={(collectionId, folderId) => openWorkspace({ collectionId, folderId })} onRequestChanged={requestChanged} />
      <section className="collection-detail" aria-label="Request details">
        {selected ? <div className="collection-detail-content">
          <span className="section-eyebrow">SAVED REQUEST</span>
          <div className="collection-detail-heading"><span className={`method-badge method-${selected.method.toLowerCase()}`}>{selected.method}</span><h2>{selected.name}</h2></div>
          <p>Ready to inspect or run this request in your workspace.</p>
          <div className="collection-detail-url"><span>REQUEST URL</span><code>{selected.url}</code></div>
          <button className="btn primary" onClick={() => openWorkspace(selected)}>Open request <ExternalLink size={15} /></button>
        </div> : <div className="collection-detail-empty"><div className="collection-detail-icon"><FolderTree size={28} /><Braces size={15} /></div><h2>Your requests, organized.</h2><p>Expand a collection and select a request to see its details. Use the menu to create folders and keep your work organized.</p></div>}
      </section>
    </div>
=======
  function open(collection = null) { setEditing(collection || {}); setName(collection?.name || ''); setDescription(collection?.description || ''); setError(''); }
  async function save() {
    if (!name.trim()) { setError('Enter a collection name.'); return; }
    try {
      const response = editing._id ? await api.patch(`/collections/${editing._id}`, { name, description }) : await api.post('/collections', { name, description });
      const data = response.data.data;
      setCollections((items) => editing._id ? items.map((item) => item._id === data._id ? data : item) : [data, ...items]);
      setEditing(null);
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }
  async function remove(collection) {
    if (!confirm(`Delete "${collection.name}"? Saved requests will remain without a collection.`)) return;
    try { await api.delete(`/collections/${collection._id}`); setCollections((items) => items.filter((item) => item._id !== collection._id)); if (selected === collection._id) setSelected(''); } catch (failure) { setError(apiErrorMessage(failure)); }
  }
  async function folder(collection, parentId = null, existing = null) {
    const folderName = prompt(existing ? 'Rename folder' : 'Folder name', existing?.name || '');
    if (!folderName?.trim()) return;
    if (folderName.trim().length > 100) { setError('Folder names must be at most 100 characters.'); return; }
    try {
      const folders = collection.folders || [];
      const next = existing ? folders.map((item) => item._id === existing._id ? { ...item, name: folderName.trim() } : item) : [...folders, { _id: crypto.randomUUID().replace(/-/g,'').slice(0,24), name: folderName.trim(), parentId }];
      const response = await api.patch(`/collections/${collection._id}`, { folders: next });
      setCollections((items) => items.map((item) => item._id === collection._id ? response.data.data : item));
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }
  async function removeFolder(collection, folder) {
    if (!confirm(`Delete "${folder.name}"? Its requests will move to the collection root.`)) return;
    const descendants = new Set([folder._id]);
    let changed = true;
    while (changed) { changed = false; for (const current of collection.folders || []) if (descendants.has(current.parentId) && !descendants.has(current._id)) { descendants.add(current._id); changed = true; } }
    try {
      const response = await api.patch(`/collections/${collection._id}`, { folders: (collection.folders || []).filter((item) => !descendants.has(item._id)) });
      setCollections((items) => items.map((item) => item._id === collection._id ? response.data.data : item));
      if (selected === collection._id) setRequests(await listSavedRequests(selected));
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }
  async function importFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw new Error('Collection file must be at most 1 MB.');
      const data = JSON.parse(await file.text());
      const result = await importCollection(data);
      setCollections((items) => [result.collection, ...items]);
      setSelected(result.collection._id);
    } catch (failure) { setError(failure instanceof SyntaxError ? 'Invalid JSON collection file.' : apiErrorMessage(failure, failure.message)); }
    finally { event.target.value = ''; }
  }
  async function download(collection) {
    try {
      const data = await exportCollection(collection._id);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = `${collection.name}.postman_collection.json`; link.click(); URL.revokeObjectURL(url);
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }
  async function docs(collection) {
    try { const data = await getCollectionDocumentation(collection._id); setDocumentation(typeof data === 'string' ? data : data.markdown || ''); }
    catch (failure) { setError(apiErrorMessage(failure)); }
  }
  function context(event, collection, folder = null) { event.preventDefault(); event.stopPropagation(); setMenu({ collection, folder }); }
  function menuAction(action) { setMenu(null); action(); }
  async function removeRequest(request) {
    try { await deleteSavedRequest(request._id); setRequests((items) => items.filter((item) => item._id !== request._id)); } catch (failure) { setError(apiErrorMessage(failure)); }
  }

  function renderFolders(collection, parent = null) {
    return (collection.folders || []).filter((item) => (item.parentId || null) === parent).map((item) => <details key={item._id} open><summary onContextMenu={(event) => context(event,collection,item)}>{item.name}<button className="btn" aria-label={`Actions for folder ${item.name}`} onClick={(event) => context(event,collection,item)}><MoreHorizontal size={14} /></button></summary><div className="collection-tools"><button className="btn" onClick={() => folder(collection,item._id)}>Add subfolder</button><button className="btn" onClick={() => folder(collection,item.parentId,item)}>Rename</button><button className="btn" aria-label={`Delete folder ${item.name}`} onClick={() => removeFolder(collection,item)}><Trash2 size={14} /></button></div>{renderFolders(collection,item._id)}{selected === collection._id && requests.filter((request) => request.folderId === item._id).map(renderRequest)}</details>);
  }
  function renderRequest(request) { return <div key={request._id}><button className="collection-title" onClick={() => navigate('/workspace', { state: { request } })}>{request.method} {request.name}</button><button className="btn" aria-label={`Delete ${request.name}`} onClick={() => removeRequest(request)}><Trash2 size={14} /></button></div>; }

  return <div className="page"><div className="page-title"><h1>Collections</h1><div className="collection-tools"><label className="btn"><Upload size={16} />Import Postman<input type="file" accept=".json,application/json" hidden onChange={importFile} /></label><button className="btn primary" onClick={() => open()}><FolderPlus size={16} />New collection</button></div></div>{error && <p role="alert" className="form-error">{error}</p>}{loading ? <p role="status">Loading collections...</p> : !collections.length ? <div className="empty-state"><FolderPlus size={32} /><h3>No collections yet</h3><p>Create a collection to organize your saved requests.</p><button className="btn primary" onClick={() => open()}>Create collection</button></div> : <div className="collections-grid">{collections.map((collection) => <article className="feature-card" key={collection._id} onContextMenu={(event) => context(event,collection)}><div className="collection-heading"><button className="collection-title" onClick={() => setSelected(selected === collection._id ? '' : collection._id)}>{collection.name}</button><div><button className="btn" aria-label={`Actions for ${collection.name}`} onClick={(event) => context(event,collection)}><MoreHorizontal size={16} /></button><button className="btn" aria-label={`Rename ${collection.name}`} onClick={() => open(collection)}><Pencil size={16} /></button><button className="btn" aria-label={`Delete ${collection.name}`} onClick={() => remove(collection)}><Trash2 size={16} /></button></div></div><p>{collection.description || 'No description'}</p><div className="collection-tools"><button className="btn" onClick={() => folder(collection)}><Plus size={15} />Add folder</button><button className="btn" onClick={() => download(collection)}><Download size={15} />Export</button><button className="btn" onClick={() => docs(collection)}>Documentation</button></div><div className="collection-folders">{renderFolders(collection)}</div>{selected === collection._id && <div className="collection-requests">{requests.length ? requests.filter((item) => !item.folderId).map(renderRequest) : <p>No saved requests.</p>}</div>}</article>)}</div>}
    {menu && <div className="modal-overlay" onClick={() => setMenu(null)}><div className="modal-dialog" role="dialog" aria-label="Collection actions" onClick={(event) => event.stopPropagation()}><h3>{menu.folder?.name || menu.collection.name}</h3><div className="collection-tools"><button className="btn" onClick={() => menuAction(() => menu.folder ? folder(menu.collection,menu.folder.parentId,menu.folder) : open(menu.collection))}>Rename</button><button className="btn" onClick={() => menuAction(() => folder(menu.collection,menu.folder?._id || null))}>Add folder</button><button className="btn" onClick={() => menuAction(() => menu.folder ? removeFolder(menu.collection,menu.folder) : remove(menu.collection))}>Delete</button>{!menu.folder && <><button className="btn" onClick={() => menuAction(() => download(menu.collection))}>Export</button><button className="btn" onClick={() => menuAction(() => docs(menu.collection))}>Documentation</button></>}<button className="btn" onClick={() => setMenu(null)}>Close</button></div></div></div>}
    {documentation && <section className="settings-card"><h2>API documentation</h2><pre className="collection-docs">{documentation}</pre><button className="btn" onClick={() => setDocumentation('')}>Close</button></section>}
    {editing && <div className="modal-overlay"><div className="modal-dialog"><h3>{editing._id ? 'Rename collection' : 'New collection'}</h3><label className="form-field">Name<input value={name} onChange={(event) => setName(event.target.value)} /></label><label className="form-field">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label><div className="modal-actions"><button className="btn" onClick={() => setEditing(null)}>Cancel</button><button className="btn primary" onClick={save}>Save</button></div></div></div>}
>>>>>>> 04c96c1 (Implement remaining NexProbe platform features)
  </div>;
}
