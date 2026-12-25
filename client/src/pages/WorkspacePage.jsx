import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowDownToLine, PanelLeftClose, PanelLeftOpen, Plus, Radio, Save, X } from 'lucide-react';
import CollectionTree from '../components/CollectionTree.jsx';
import RequestEditor from '../components/RequestEditor.jsx';
import ResponseViewer from '../components/ResponseViewer.jsx';
import { api, apiErrorMessage } from '../services/api.js';
import { executeRequest, saveRequest, updateSavedRequest } from '../services/requestService.js';

function tabFor(request = {}) {
  return { id: crypto.randomUUID(), name: request.name || 'Untitled', data: request, savedId: request._id || null, unsaved: false };
}

export default function WorkspacePage() {
  const location = useLocation();
  const seenLocation = useRef(location.key);
  const [tabs, setTabs] = useState(() => [tabFor(location.state?.request)]);
  const [active, setActive] = useState(() => tabs[0].id);
  const [responses, setResponses] = useState({});
  const [loading, setLoading] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [collections, setCollections] = useState([]);
  const [collectionId, setCollectionId] = useState('');
  const [folderId, setFolderId] = useState('');
  const [error, setError] = useState('');
  const [treeOpen, setTreeOpen] = useState(true);
  const [treeRefresh, setTreeRefresh] = useState(0);
  const current = tabs.find((tab) => tab.id === active);

  useEffect(() => {
    if (seenLocation.current === location.key) return;
    seenLocation.current = location.key;
    if (!location.state?.request) return;
    const tab = tabFor(location.state.request);
    setTabs((items) => [...items, tab]);
    setActive(tab.id);
  }, [location.key]);

  function addTab(request = {}) { const tab = tabFor(request); setTabs((items) => [...items, tab]); setActive(tab.id); }
  function closeTab(id) {
    const remaining = tabs.filter((tab) => tab.id !== id);
    if (!remaining.length) { const tab = tabFor(); setTabs([tab]); setActive(tab.id); return; }
    setTabs(remaining);
    if (id === active) setActive(remaining[0].id);
  }
  function change(data) { setTabs((items) => items.map((tab) => tab.id === active ? { ...tab, data: { ...tab.data, ...data }, unsaved: true } : tab)); }
  function requestChanged(request, deletedId) {
    setTabs((items) => items.map((tab) => {
      if (tab.savedId !== (request?._id || deletedId)) return tab;
      if (!request) return { ...tab, savedId: null, unsaved: true };
      return { ...tab, name: request.name, data: { ...tab.data, collectionId: request.collectionId, folderId: request.folderId } };
    }));
  }

  async function send(data) {
    const id = active;
    setLoading((items) => ({ ...items, [id]: true }));
    setResponses((items) => ({ ...items, [id]: null }));
    try {
      const response = await executeRequest(data.method, data.url, data.headers, data.body, data.params, data.bodyType, data.authentication);
      setResponses((items) => ({ ...items, [id]: response }));
    } catch (failure) {
      setResponses((items) => ({ ...items, [id]: { error: apiErrorMessage(failure) } }));
    } finally { setLoading((items) => ({ ...items, [id]: false })); }
  }

  async function openSave() {
    setSaveName(current.name === 'Untitled' ? '' : current.name);
    setCollectionId(current.data.collectionId || '');
    setFolderId(current.data.folderId || '');
    setError('');
    setSaving(true);
    try { const response = await api.get('/collections'); setCollections(response.data.data || []); } catch (failure) { setError(apiErrorMessage(failure)); }
  }

  async function save() {
    if (!saveName.trim()) { setError('Enter a request name.'); return; }
    const data = current.data;
    const payload = { name: saveName.trim(), method: data.method || 'GET', url: data.url || '', params: data.params || {}, headers: data.headers || {}, body: data.body || '', bodyType: data.bodyType || 'json', authentication: data.authentication || { type: 'none' }, collectionId: collectionId || null, folderId: folderId || null };
    if (!payload.url) { setError('Enter a request URL before saving.'); return; }
    try {
      const result = current.savedId ? await updateSavedRequest(current.savedId, payload) : await saveRequest(payload.name, payload.method, payload.url, payload.params, payload.headers, payload.body, payload.bodyType, payload.authentication, payload.collectionId, payload.folderId);
      setTabs((items) => items.map((tab) => tab.id === active ? { ...tab, name: result.name, savedId: result._id, data: { ...tab.data, collectionId: result.collectionId, folderId: result.folderId }, unsaved: false } : tab));
      setSaving(false);
      setTreeRefresh((value) => value + 1);
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }

  return <div className="page workspace-page"><header className="workspace-heading"><div><span className="section-eyebrow">BUILD / INSPECT / ITERATE</span><h1>API workspace</h1><p>Build, send and inspect your API requests.</p></div><button className="btn" onClick={() => addTab()}><Plus size={16} />New request</button></header><div className="workspace-frame">{treeOpen && <CollectionTree onOpen={addTab} onNew={(collectionId, folderId) => addTab({ collectionId, folderId })} onRequestChanged={requestChanged} refresh={treeRefresh} selectedRequestId={current?.savedId} />}<div className="workspace-container"><div className="tabs-bar"><button className="tree-toggle" onClick={() => setTreeOpen((value) => !value)} aria-label={treeOpen ? 'Hide collections' : 'Show collections'} title={treeOpen ? 'Hide collections' : 'Show collections'}>{treeOpen ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}</button><div className="tabs-scroll">{tabs.map((tab) => <div key={tab.id} className={`tab ${tab.id === active ? 'active' : ''}`}><button className="tab-label" onClick={() => setActive(tab.id)}>{tab.name}{tab.unsaved && <span> •</span>}</button><button className="tab-close" aria-label={`Close ${tab.name}`} onClick={() => closeTab(tab.id)}><X size={15} /></button></div>)}</div><button className="btn" aria-label="New tab" onClick={() => addTab()}><Plus size={16} /></button></div>
    <div className="workspace-split"><div className="request-panel"><h2 className="workspace-panel-title"><Radio size={17} aria-hidden="true" />Request</h2>{current && <><RequestEditor key={current.id} initialValue={current.data} onChange={change} onSave={send} loading={Boolean(loading[active])} /><button className="btn" onClick={openSave}><Save size={16} />Save request</button></>}</div><div className="response-panel"><h2 className="workspace-panel-title"><ArrowDownToLine size={17} aria-hidden="true" />Response</h2><ResponseViewer response={responses[active]} loading={Boolean(loading[active])} /></div></div></div></div>
    {saving && <div className="modal-overlay"><div className="modal-dialog"><h3>Save request</h3><label className="form-field">Name<input value={saveName} onChange={(event) => setSaveName(event.target.value)} /></label><label className="form-field">Collection<select value={collectionId} onChange={(event) => { setCollectionId(event.target.value); setFolderId(''); }}><option value="">No collection</option>{collections.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>{collectionId && <label className="form-field">Folder<select value={folderId} onChange={(event) => setFolderId(event.target.value)}><option value="">Root</option>{collections.find((item) => item._id === collectionId)?.folders?.map((folder) => <option key={folder._id} value={folder._id}>{folder.name}</option>)}</select></label>}{error && <p role="alert" className="form-error">{error}</p>}<div className="modal-actions"><button className="btn" onClick={() => setSaving(false)}>Cancel</button><button className="btn primary" onClick={save}>Save</button></div></div></div>}
  </div>;
}
