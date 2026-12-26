import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Folder, FolderOpen, FolderPlus, MoreHorizontal, Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api, apiErrorMessage } from '../services/api.js';
import { deleteSavedRequest, duplicateSavedRequest, listSavedRequests, updateSavedRequest } from '../services/requestService.js';
import { folderSubtreeIds, matchingTreeIds } from '../utils/folders.js';

export default function CollectionTree({ onOpen, onNew, onRequestChanged, onExport, onOpenApiExport, onDocumentation, refresh, selectedRequestId, initialCollectionId, createOnOpen = false, page = false }) {
  const [collections, setCollections] = useState([]);
  const [requests, setRequests] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [searchCollapsed, setSearchCollapsed] = useState({});
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(createOnOpen ? {} : null);
  const [moving, setMoving] = useState(null);
  const [moveCollectionId, setMoveCollectionId] = useState('');
  const [moveFolderId, setMoveFolderId] = useState('');
  const [dragging, setDragging] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const treeRef = useRef(null);
  const navigate = useNavigate();

  async function load() {
    try {
      const [collectionResponse, saved] = await Promise.all([api.get('/collections'), listSavedRequests()]);
      setCollections(collectionResponse.data.data);
      setRequests(saved);
      setError('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [refresh]);
  useEffect(() => {
    if (initialCollectionId) setExpanded((items) => ({ ...items, [initialCollectionId]: true }));
  }, [initialCollectionId]);
  useEffect(() => {
    if (createOnOpen) { setName(''); setDescription(''); setEditing({}); }
  }, [createOnOpen]);
  useEffect(() => {
    function dismiss(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && event.target.closest('.tree-menu')) return;
      treeRef.current?.querySelectorAll('.tree-menu[open]').forEach((item) => { item.open = false; });
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', dismiss); };
  }, []);

  function toggle(id) {
    if (query.trim()) setSearchCollapsed((items) => ({ ...items, [id]: !items[id] }));
    else setExpanded((items) => ({ ...items, [id]: !items[id] }));
  }
  function editCollection(collection = null) {
    setEditing(collection || {});
    setName(collection?.name || '');
    setDescription(collection?.description || '');
    setError('');
  }
  async function saveCollection() {
    if (!name.trim()) { setError('Enter a collection name.'); return; }
    setBusy(true);
    try {
      const response = editing._id
        ? await api.patch(`/collections/${editing._id}`, { name: name.trim(), description })
        : await api.post('/collections', { name: name.trim(), description });
      const collection = response.data.data;
      setCollections((items) => editing._id ? items.map((item) => item._id === collection._id ? collection : item) : [collection, ...items]);
      setExpanded((items) => ({ ...items, [collection._id]: true }));
      setEditing(null);
      setError('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function deleteCollection(collection) {
    if (!confirm(`Delete "${collection.name}"? Saved requests will remain without a collection.`)) return;
    setBusy(true);
    try {
      await api.delete(`/collections/${collection._id}`);
      setCollections((items) => items.filter((item) => item._id !== collection._id));
      for (const request of requests.filter((item) => item.collectionId === collection._id)) {
        onRequestChanged({ ...request, collectionId: null, folderId: null });
      }
      setRequests((items) => items.map((item) => item.collectionId === collection._id ? { ...item, collectionId: null, folderId: null } : item));
      setError('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function changeFolders(collection, folders) {
    const response = await api.patch(`/collections/${collection._id}`, { folders });
    setCollections((items) => items.map((item) => item._id === collection._id ? response.data.data : item));
    return response.data.data;
  }
  async function addFolder(collection, parentId = null) {
    const folderName = prompt('Folder name');
    if (!folderName?.trim()) return;
    setBusy(true);
    try {
      await changeFolders(collection, [...(collection.folders || []), { name: folderName.trim(), parentId }]);
      setExpanded((items) => ({ ...items, [collection._id]: true, ...(parentId && { [parentId]: true }) }));
      setError('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function renameFolder(collection, folder) {
    const folderName = prompt('Folder name', folder.name);
    if (!folderName?.trim() || folderName.trim() === folder.name) return;
    setBusy(true);
    try { await changeFolders(collection, collection.folders.map((item) => item._id === folder._id ? { ...item, name: folderName.trim() } : item)); setError(''); }
    catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  async function copyFolders(sourceCollection, destination, roots, renameRoot) {
    let updatedCollection = destination;
    async function copy(source, parentId, root = false, ancestors = new Set()) {
      if (ancestors.has(source._id)) throw new Error('The folder hierarchy contains a cycle.');
      const next = new Set(ancestors).add(source._id);
      const existingIds = new Set(updatedCollection.folders.map((item) => item._id));
      updatedCollection = await changeFolders(updatedCollection, [...updatedCollection.folders, { name: root && renameRoot ? `${source.name} copy` : source.name, parentId }]);
      const created = updatedCollection.folders.find((item) => !existingIds.has(item._id));
      if (!created) throw new Error('The copied folder could not be identified.');
      for (const request of requests.filter((item) => item.collectionId === sourceCollection._id && item.folderId === source._id)) {
        await copyRequest(request, updatedCollection._id, created._id);
      }
      for (const child of sourceCollection.folders.filter((item) => item.parentId === source._id)) await copy(child, created._id, false, next);
    }
    for (const root of roots) await copy(root, renameRoot ? root.parentId || null : null, true);
  }
  async function copyRequest(request, collectionId, folderId, name = request.name) {
    const copy = await duplicateSavedRequest(request, collectionId, folderId, name);
    setRequests((items) => [copy, ...items]);
  }
  async function duplicateFolder(collection, folder) {
    setBusy(true);
    try {
      await copyFolders(collection, collection, [folder], true);
      setExpanded((items) => ({ ...items, [collection._id]: true, ...(folder.parentId && { [folder.parentId]: true }) }));
      setError('');
    } catch (failure) { setError(`${apiErrorMessage(failure, failure.message)} The copy may be incomplete.`); }
    finally { setBusy(false); }
  }
  async function duplicateCollection(collection) {
    setBusy(true);
    try {
      const roots = (collection.folders || []).filter((folder) => !folder.parentId);
      const reachable = new Set(roots.flatMap((folder) => [...folderSubtreeIds(collection.folders, folder._id)]));
      if (reachable.size !== (collection.folders || []).length || requests.some((item) => item.collectionId === collection._id && item.folderId && !reachable.has(item.folderId))) throw new Error('The collection contains an invalid folder hierarchy.');
      const response = await api.post('/collections', { name: `${collection.name} copy`, description: collection.description || '' });
      const copy = response.data.data;
      setCollections((items) => [copy, ...items]);
      await copyFolders(collection, copy, roots, false);
      for (const request of requests.filter((item) => item.collectionId === collection._id && !item.folderId)) await copyRequest(request, copy._id, null);
      setExpanded((items) => ({ ...items, [copy._id]: true }));
      setError('');
    } catch (failure) { setError(`${apiErrorMessage(failure, failure.message)} The copy may be incomplete.`); }
    finally { setBusy(false); }
  }
  async function deleteFolder(collection, folder) {
    const ids = folderSubtreeIds(collection.folders, folder._id);
    if (!confirm(`Delete "${folder.name}" and its subfolders? Their requests will move to the collection root.`)) return;
    setBusy(true);
    try {
      for (const request of requests.filter((item) => item.collectionId === collection._id && ids.has(item.folderId))) {
        const updated = await updateSavedRequest(request._id, { folderId: null });
        setRequests((items) => items.map((item) => item._id === updated._id ? updated : item));
        onRequestChanged(updated);
      }
      await changeFolders(collection, collection.folders.filter((item) => !ids.has(item._id)));
      setError('');
    } catch (failure) { setError(`${apiErrorMessage(failure)} Some requests may have already moved to the collection root.`); }
    finally { setBusy(false); }
  }
  async function requestAction(action, request) {
    if (action === 'move') {
      setMoving(request);
      setMoveCollectionId(request.collectionId);
      setMoveFolderId(request.folderId || '');
      setError('');
      return;
    }
    if (action === 'rename') {
      const requestName = prompt('Request name', request.name);
      if (!requestName?.trim() || requestName.trim() === request.name) return;
      setBusy(true);
      try {
        const updated = await updateSavedRequest(request._id, { name: requestName.trim() });
        setRequests((items) => items.map((item) => item._id === updated._id ? updated : item));
        onRequestChanged(updated);
        setError('');
      } catch (failure) { setError(apiErrorMessage(failure)); }
      finally { setBusy(false); }
      return;
    }
    if (action === 'delete' && !confirm(`Delete "${request.name}"?`)) return;
    setBusy(true);
    try {
      if (action === 'duplicate') await copyRequest(request, request.collectionId, request.folderId, `${request.name} copy`);
      else {
        await deleteSavedRequest(request._id);
        setRequests((items) => items.filter((item) => item._id !== request._id));
        onRequestChanged(null, request._id);
      }
      setError('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  async function moveRequest(request, collectionId, folderId) {
    if (request.collectionId === collectionId && (request.folderId || '') === (folderId || '')) { setMoving(null); return; }
    setBusy(true);
    try {
      const updated = await updateSavedRequest(request._id, { collectionId, folderId: folderId || null });
      setRequests((items) => items.map((item) => item._id === updated._id ? updated : item));
      setExpanded((items) => ({ ...items, [collectionId]: true, ...(folderId && { [folderId]: true }) }));
      onRequestChanged(updated);
      setMoving(null);
      setError('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }
  function dropHandlers(collectionId, folderId = null) {
    const target = folderId || collectionId;
    return {
      onDragOver: (event) => {
        if (!dragging || busy) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'move';
        setDropTarget(target);
      },
      onDragLeave: (event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDropTarget(null);
      },
      onDrop: (event) => {
        event.preventDefault();
        event.stopPropagation();
        const request = requests.find((item) => item._id === event.dataTransfer.getData('text/x-nexprobe-request'));
        setDragging(null);
        setDropTarget(null);
        if (request && !busy) moveRequest(request, collectionId, folderId);
      },
    };
  }

  const matches = matchingTreeIds(collections, requests, query);
  const isExpanded = (id) => matches ? !searchCollapsed[id] && (matches.collectionIds.has(id) || matches.folderIds.has(id)) : Boolean(expanded[id]);
  const visible = collections.filter((collection) => (!matches || matches.collectionIds.has(collection._id)) && (filter === 'all' || collection.folders?.length))
    .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'oldest' ? new Date(a.createdAt) - new Date(b.createdAt) : new Date(b.createdAt) - new Date(a.createdAt));

  function menu(label, items) {
    return <details className="tree-menu" onToggle={(event) => {
      if (event.currentTarget.open) treeRef.current?.querySelectorAll('.tree-menu[open]').forEach((item) => { if (item !== event.currentTarget) item.open = false; });
    }}><summary aria-label={`Actions for ${label}`}><MoreHorizontal size={16} /></summary><div>{items.map((item) => <button key={item.label} disabled={busy} onClick={item.action}>{item.label}</button>)}</div></details>;
  }
  function requestRow(request) {
    return <div className={`tree-row tree-request ${selectedRequestId === request._id ? 'selected' : ''} ${dragging === request._id ? 'dragging' : ''}`} key={request._id} draggable={!busy} onDragStart={(event) => { event.dataTransfer.setData('text/x-nexprobe-request', request._id); event.dataTransfer.effectAllowed = 'move'; setDragging(request._id); }} onDragEnd={() => { setDragging(null); setDropTarget(null); }}>
      <button className="tree-item" onClick={() => onOpen(request)} title={request.url} aria-current={selectedRequestId === request._id ? 'true' : undefined}><span className={`tree-method method-${request.method.toLowerCase()}`}>{request.method}</span><span>{request.name}</span></button>
      {menu(request.name, [{ label: 'Move to...', action: () => requestAction('move', request) }, { label: 'Rename', action: () => requestAction('rename', request) }, { label: 'Duplicate', action: () => requestAction('duplicate', request) }, { label: 'Delete', action: () => requestAction('delete', request) }])}
    </div>;
  }
  function folderRows(collection, parentId = null, ancestors = new Set()) {
    return (collection.folders || []).filter((folder) => (folder.parentId || null) === parentId && !ancestors.has(folder._id) && (!matches || matches.folderIds.has(folder._id))).map((folder) => {
      const next = new Set(ancestors).add(folder._id);
      const open = isExpanded(folder._id);
      return <div key={folder._id}>
        <div className={`tree-row ${dropTarget === folder._id ? 'drop-target' : ''}`} {...dropHandlers(collection._id, folder._id)}><button className="tree-item" onClick={() => toggle(folder._id)} aria-expanded={open}>{open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}{open ? <FolderOpen size={16} /> : <Folder size={16} />}<span>{folder.name}</span></button>
          {menu(folder.name, [{ label: 'New request', action: () => onNew(collection._id, folder._id) }, { label: 'New folder', action: () => addFolder(collection, folder._id) }, { label: 'Rename', action: () => renameFolder(collection, folder) }, { label: 'Duplicate', action: () => duplicateFolder(collection, folder) }, { label: 'Delete', action: () => deleteFolder(collection, folder) }])}
        </div>
        {open && <div className="tree-children">{folderRows(collection, folder._id, next)}{requests.filter((request) => request.collectionId === collection._id && request.folderId === folder._id && (!matches || matches.requestIds.has(request._id))).map(requestRow)}</div>}
      </div>;
    });
  }

  return <aside ref={treeRef} className={`collection-tree ${page ? 'collection-tree-page' : ''}`} aria-label={page ? 'Collection explorer' : 'Workspace collections'} onClick={(event) => {
    if (event.target.closest('.tree-menu > div button')) event.target.closest('details').open = false;
  }}>
    <div className="tree-heading"><div><span className="section-eyebrow">{page ? 'EXPLORE YOUR LIBRARY' : 'YOUR WORKSPACE'}</span><h2>Collections</h2></div>{page ? <button className="tree-add" onClick={() => editCollection()} aria-label="New collection"><Plus size={18} /></button> : <Link className="tree-add" to="/collections?new=1" aria-label="New collection"><Plus size={18} /></Link>}</div>
    <label className="tree-search"><Search size={15} /><input value={query} onChange={(event) => { setQuery(event.target.value); setSearchCollapsed({}); }} placeholder="Search collections and requests" aria-label="Search collections and requests" /></label>
    {page && <div className="tree-filters"><select aria-label="Filter collections" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All collections</option><option value="folders">With folders</option></select><select aria-label="Sort collections" value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select></div>}
    {error && !editing && !moving && <p className="form-error tree-error" role="alert">{error}</p>}
    {busy && <p className="tree-note" role="status">Saving changes...</p>}
    {loading ? <p className="tree-note" role="status">Loading collections...</p> : !collections.length ? <div className="tree-empty"><FolderPlus size={22} /><p>No collections yet.</p>{page && <button className="btn" onClick={() => editCollection()}>Create collection</button>}</div> : !visible.length ? <p className="tree-note">No matching collections. Try a different search or filter.</p> : <div className="tree-list">{visible.map((collection) => {
      const open = isExpanded(collection._id);
      return <div key={collection._id}>
        <div className={`tree-row ${dropTarget === collection._id ? 'drop-target' : ''}`} {...dropHandlers(collection._id)}><button className="tree-item tree-collection" onClick={() => toggle(collection._id)} aria-expanded={open}>{open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}{open ? <FolderOpen size={16} /> : <Folder size={16} />}<span>{collection.name}</span></button>
          {menu(collection.name, [{ label: 'New request', action: () => onNew(collection._id, null) }, { label: 'New folder', action: () => addFolder(collection) }, ...(page ? [{ label: 'Rename', action: () => editCollection(collection) }, { label: 'Duplicate', action: () => duplicateCollection(collection) }, ...(onExport ? [{ label: 'Export Postman', action: () => onExport(collection) }] : []), ...(onOpenApiExport ? [{ label: 'Export OpenAPI 3.0', action: () => onOpenApiExport(collection) }] : []), ...(onDocumentation ? [{ label: 'Documentation', action: () => onDocumentation(collection) }] : []), { label: 'Delete', action: () => deleteCollection(collection) }] : [{ label: 'Manage collection', action: () => navigate(`/collections?selected=${collection._id}`) }])])}
        </div>
        {open && <div className="tree-children">{folderRows(collection)}{requests.filter((request) => request.collectionId === collection._id && !request.folderId && (!matches || matches.requestIds.has(request._id))).map(requestRow)}</div>}
      </div>;
    })}</div>}
    {!page && <Link className="tree-manage" to="/collections">Manage collections <span aria-hidden="true">→</span></Link>}
    {editing && <div className="modal-overlay"><div className="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="collection-dialog-title"><h3 id="collection-dialog-title">{editing._id ? 'Edit collection' : 'New collection'}</h3><label className="form-field">Name<input autoFocus maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label><label className="form-field">Description<textarea maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} /></label>{error && <p role="alert" className="form-error">{error}</p>}<div className="modal-actions"><button className="btn" disabled={busy} onClick={() => { setEditing(null); setError(''); }}>Cancel</button><button className="btn primary" disabled={busy} onClick={saveCollection}>{busy ? 'Saving...' : 'Save'}</button></div></div></div>}
    {moving && <div className="modal-overlay"><div className="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="move-dialog-title"><h3 id="move-dialog-title">Move {moving.name}</h3><label className="form-field">Collection<select value={moveCollectionId} onChange={(event) => { setMoveCollectionId(event.target.value); setMoveFolderId(''); }}>{collections.map((collection) => <option key={collection._id} value={collection._id}>{collection.name}</option>)}</select></label><label className="form-field">Folder<select value={moveFolderId} onChange={(event) => setMoveFolderId(event.target.value)}><option value="">Collection root</option>{collections.find((collection) => collection._id === moveCollectionId)?.folders?.map((folder) => <option key={folder._id} value={folder._id}>{folder.name}</option>)}</select></label>{error && <p role="alert" className="form-error">{error}</p>}<div className="modal-actions"><button className="btn" disabled={busy} onClick={() => { setMoving(null); setError(''); }}>Cancel</button><button className="btn primary" disabled={busy || !moveCollectionId} onClick={() => moveRequest(moving, moveCollectionId, moveFolderId)}>{busy ? 'Moving...' : 'Move'}</button></div></div></div>}
  </aside>;
}
