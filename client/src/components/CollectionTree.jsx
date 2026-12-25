import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Folder, FolderOpen, MoreHorizontal, Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, apiErrorMessage } from '../services/api.js';
import { deleteSavedRequest, listSavedRequests, saveRequest, updateSavedRequest } from '../services/requestService.js';
import { folderSubtreeIds } from '../utils/folders.js';

export default function CollectionTree({ onOpen, onNew, onRequestChanged, refresh }) {
  const [collections, setCollections] = useState([]);
  const [requests, setRequests] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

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

  function toggle(id) { setExpanded((items) => ({ ...items, [id]: !items[id] })); }
  async function changeFolders(collection, folders) {
    const response = await api.patch(`/collections/${collection._id}`, { folders });
    setCollections((items) => items.map((item) => item._id === collection._id ? response.data.data : item));
    return response.data.data;
  }
  async function addFolder(collection, parentId = null) {
    const name = prompt('Folder name');
    if (!name?.trim()) return;
    try {
      await changeFolders(collection, [...(collection.folders || []), { name: name.trim(), parentId }]);
      setExpanded((items) => ({ ...items, [collection._id]: true, ...(parentId && { [parentId]: true }) }));
      setError('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }
  async function renameFolder(collection, folder) {
    const name = prompt('Folder name', folder.name);
    if (!name?.trim() || name.trim() === folder.name) return;
    try { await changeFolders(collection, collection.folders.map((item) => item._id === folder._id ? { ...item, name: name.trim() } : item)); setError(''); }
    catch (failure) { setError(apiErrorMessage(failure)); }
  }
  async function duplicateFolder(collection, folder) {
    try {
      let updatedCollection = collection;
      async function copy(source, parentId, root = false, ancestors = new Set()) {
        if (ancestors.has(source._id)) throw new Error('The folder hierarchy contains a cycle.');
        const next = new Set(ancestors).add(source._id);
        const existingIds = new Set(updatedCollection.folders.map((item) => item._id));
        updatedCollection = await changeFolders(updatedCollection, [...updatedCollection.folders, { name: root ? `${source.name} copy` : source.name, parentId }]);
        const created = updatedCollection.folders.find((item) => !existingIds.has(item._id));
        if (!created) throw new Error('The copied folder could not be identified.');
        for (const request of requests.filter((item) => item.collectionId === collection._id && item.folderId === source._id)) {
          const duplicate = await saveRequest(`${request.name}`, request.method, request.url, request.params, request.headers, request.body, request.bodyType, request.authentication, collection._id, created._id);
          setRequests((items) => [duplicate, ...items]);
        }
        for (const child of collection.folders.filter((item) => item.parentId === source._id)) await copy(child, created._id, false, next);
      }
      await copy(folder, folder.parentId || null, true);
      setExpanded((items) => ({ ...items, [collection._id]: true }));
      setError('');
    } catch (failure) { setError(`${apiErrorMessage(failure, failure.message)} The copy may be incomplete.`); }
  }
  async function deleteFolder(collection, folder) {
    const ids = folderSubtreeIds(collection.folders, folder._id);
    if (!confirm(`Delete "${folder.name}" and its subfolders? Their requests will move to the collection root.`)) return;
    try {
      for (const request of requests.filter((item) => ids.has(item.folderId))) {
        const updated = await updateSavedRequest(request._id, { folderId: null });
        setRequests((items) => items.map((item) => item._id === updated._id ? updated : item));
        onRequestChanged(updated);
      }
      await changeFolders(collection, collection.folders.filter((item) => !ids.has(item._id)));
      setError('');
    } catch (failure) { setError(`${apiErrorMessage(failure)} Some requests may have already moved to the collection root.`); }
  }
  async function requestAction(action, request) {
    try {
      if (action === 'rename') {
        const name = prompt('Request name', request.name);
        if (!name?.trim() || name.trim() === request.name) return;
        const updated = await updateSavedRequest(request._id, { name: name.trim() });
        setRequests((items) => items.map((item) => item._id === updated._id ? updated : item));
        onRequestChanged(updated);
      } else if (action === 'duplicate') {
        const copy = await saveRequest(`${request.name} copy`, request.method, request.url, request.params, request.headers, request.body, request.bodyType, request.authentication, request.collectionId, request.folderId);
        setRequests((items) => [copy, ...items]);
      } else {
        if (!confirm(`Delete "${request.name}"?`)) return;
        await deleteSavedRequest(request._id);
        setRequests((items) => items.filter((item) => item._id !== request._id));
        onRequestChanged(null, request._id);
      }
      setError('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }

  function requestRow(request) {
    return <div className="tree-row tree-request" key={request._id}>
      <button className="tree-item" onClick={() => onOpen(request)} title={request.url}><span className={`tree-method method-${request.method.toLowerCase()}`}>{request.method}</span><span>{request.name}</span></button>
      <details className="tree-menu"><summary aria-label={`Actions for ${request.name}`}><MoreHorizontal size={16} /></summary><div><button onClick={() => requestAction('rename', request)}>Rename</button><button onClick={() => requestAction('duplicate', request)}>Duplicate</button><button onClick={() => requestAction('delete', request)}>Delete</button></div></details>
    </div>;
  }

  function folderRows(collection, parentId = null, ancestors = new Set()) {
    return (collection.folders || []).filter((folder) => (folder.parentId || null) === parentId && !ancestors.has(folder._id)).map((folder) => {
      const next = new Set(ancestors).add(folder._id);
      return <div key={folder._id}>
        <div className="tree-row"><button className="tree-item" onClick={() => toggle(folder._id)} aria-expanded={Boolean(expanded[folder._id])}>{expanded[folder._id] ? <ChevronDown size={15} /> : <ChevronRight size={15} />}{expanded[folder._id] ? <FolderOpen size={16} /> : <Folder size={16} />}<span>{folder.name}</span></button>
          <details className="tree-menu"><summary aria-label={`Actions for ${folder.name}`}><MoreHorizontal size={16} /></summary><div><button onClick={() => onNew(collection._id, folder._id)}>New request</button><button onClick={() => addFolder(collection, folder._id)}>New folder</button><button onClick={() => renameFolder(collection, folder)}>Rename</button><button onClick={() => duplicateFolder(collection, folder)}>Duplicate</button><button onClick={() => deleteFolder(collection, folder)}>Delete</button></div></details>
        </div>
        {expanded[folder._id] && <div className="tree-children">{folderRows(collection, folder._id, next)}{requests.filter((request) => request.collectionId === collection._id && request.folderId === folder._id && matches(request)).map(requestRow)}</div>}
      </div>;
    });
  }

  function matches(request) { return `${request.name} ${request.url} ${request.method}`.toLowerCase().includes(query.toLowerCase()); }

  return <aside className="collection-tree" aria-label="Workspace collections" onClick={(event) => {
    if (event.target.closest('.tree-menu > div button, .tree-menu > div a')) event.target.closest('details').open = false;
  }}>
    <div className="tree-heading"><div><span className="section-eyebrow">YOUR WORKSPACE</span><h2>Collections</h2></div><Link className="tree-add" to="/collections?new=1" aria-label="New collection"><Plus size={18} /></Link></div>
    <label className="tree-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a request" aria-label="Find a request" /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <p className="tree-note" role="status">Loading collections...</p> : !collections.length ? <p className="tree-note">Create a collection to organize your requests.</p> : collections.map((collection) => <div key={collection._id}>
      <div className="tree-row"><button className="tree-item tree-collection" onClick={() => toggle(collection._id)} aria-expanded={Boolean(expanded[collection._id])}>{expanded[collection._id] ? <ChevronDown size={15} /> : <ChevronRight size={15} />}<Folder size={16} /><span>{collection.name}</span></button>
        <details className="tree-menu"><summary aria-label={`Actions for ${collection.name}`}><MoreHorizontal size={16} /></summary><div><button onClick={() => onNew(collection._id, null)}>New request</button><button onClick={() => addFolder(collection)}>New folder</button><Link to={`/collections?selected=${collection._id}`}>Manage collection</Link></div></details>
      </div>
      {expanded[collection._id] && <div className="tree-children">{folderRows(collection)}{requests.filter((request) => request.collectionId === collection._id && !request.folderId && matches(request)).map(requestRow)}</div>}
    </div>)}
    {query && <p className="tree-note">Expand folders to see matching requests.</p>}
    <Link className="tree-manage" to="/collections">Manage collections <span aria-hidden="true">→</span></Link>
  </aside>;
}
