import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FolderPlus, Pencil, Trash2, Plus } from 'lucide-react';
import { api, apiErrorMessage } from '../services/api.js';
import { deleteSavedRequest, listSavedRequests } from '../services/requestService.js';

export default function CollectionsPage() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [requests, setRequests] = useState([]);
  const [search] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => { load(); }, []);
  useEffect(() => { if (search.get('new')) open(); if (search.get('selected')) setSelected(search.get('selected')); }, [search]);
  useEffect(() => {
    if (!selected) { setRequests([]); return; }
    listSavedRequests(selected).then(setRequests).catch((failure) => setError(apiErrorMessage(failure)));
  }, [selected]);

  async function load() {
    setLoading(true);
    try { const response = await api.get('/collections'); setCollections(response.data.data || []); } catch (failure) { setError(apiErrorMessage(failure)); } finally { setLoading(false); }
  }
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
  async function folder(collection) {
    const folderName = prompt('Folder name');
    if (!folderName?.trim()) return;
    try {
      const response = await api.patch(`/collections/${collection._id}`, { folders: [...(collection.folders || []), { name: folderName.trim() }] });
      setCollections((items) => items.map((item) => item._id === collection._id ? response.data.data : item));
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }
  async function removeRequest(request) {
    try { await deleteSavedRequest(request._id); setRequests((items) => items.filter((item) => item._id !== request._id)); } catch (failure) { setError(apiErrorMessage(failure)); }
  }

  return <div className="page"><div className="page-title"><h1>Collections</h1><button className="btn primary" onClick={() => open()}><FolderPlus size={16} />New collection</button></div>{error && <p role="alert" className="form-error">{error}</p>}{loading ? <p role="status">Loading collections...</p> : !collections.length ? <div className="empty-state"><FolderPlus size={32} /><h3>No collections yet</h3><p>Create a collection to organize your saved requests.</p><button className="btn primary" onClick={() => open()}>Create collection</button></div> : <div className="collections-grid">{collections.map((collection) => <article className="feature-card" key={collection._id}><div className="collection-heading"><button className="collection-title" onClick={() => setSelected(selected === collection._id ? '' : collection._id)}>{collection.name}</button><div><button className="btn" aria-label={`Rename ${collection.name}`} onClick={() => open(collection)}><Pencil size={16} /></button><button className="btn" aria-label={`Delete ${collection.name}`} onClick={() => remove(collection)}><Trash2 size={16} /></button></div></div><p>{collection.description || 'No description'}</p><button className="btn" onClick={() => folder(collection)}><Plus size={15} />Add folder</button>{collection.folders?.map((item) => <p key={item._id}>{item.name}</p>)}{selected === collection._id && <div className="collection-requests">{requests.length ? requests.map((request) => <div key={request._id}><button className="collection-title" onClick={() => navigate('/workspace', { state: { request } })}>{request.method} {request.name}</button><button className="btn" aria-label={`Delete ${request.name}`} onClick={() => removeRequest(request)}><Trash2 size={14} /></button></div>) : <p>No saved requests.</p>}</div>}</article>)}</div>}
    {editing && <div className="modal-overlay"><div className="modal-dialog"><h3>{editing._id ? 'Rename collection' : 'New collection'}</h3><label className="form-field">Name<input value={name} onChange={(event) => setName(event.target.value)} /></label><label className="form-field">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label><div className="modal-actions"><button className="btn" onClick={() => setEditing(null)}>Cancel</button><button className="btn primary" onClick={save}>Save</button></div></div></div>}
  </div>;
}
