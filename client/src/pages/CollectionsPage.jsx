import { useState } from 'react';
import { ArrowRight, Braces, ExternalLink, FolderTree, Upload } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import CollectionTree from '../components/CollectionTree.jsx';
import { apiErrorMessage } from '../services/api.js';
import { exportCollection, exportCollectionOpenApi, getCollectionDocumentation, importCollection } from '../services/platformService.js';

export default function CollectionsPage() {
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [collectionId, setCollectionId] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [documentation, setDocumentation] = useState('');
  const [error, setError] = useState('');

  function openWorkspace(request) {
    navigate('/workspace', { state: { request } });
  }

  function requestChanged(request, deletedId) {
    setSelected((current) => {
      if (!current || current._id !== (request?._id || deletedId)) return current;
      return request?.collectionId ? request : null;
    });
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      if (file.size > 1024 * 1024) throw new Error('Collection file must be at most 1 MB.');
      const result = await importCollection(JSON.parse(await file.text()));
      setCollectionId(result.collection._id);
      setRefresh((value) => value + 1);
    } catch (failure) {
      setError(failure instanceof SyntaxError ? 'Invalid JSON collection file.' : apiErrorMessage(failure, failure.message));
    } finally {
      event.target.value = '';
    }
  }

  async function download(collection) {
    setError('');
    try {
      const data = await exportCollection(collection._id);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${collection.name}.postman_collection.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }

  async function downloadOpenApi(collection) {
    setError('');
    try {
      const data = await exportCollectionOpenApi(collection._id);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${collection.name}.openapi.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }

  async function docs(collection) {
    setError('');
    try {
      const data = await getCollectionDocumentation(collection._id);
      setDocumentation(typeof data === 'string' ? data : data.markdown || '');
    } catch (failure) { setError(apiErrorMessage(failure)); }
  }

  return <div className="page collections-page">
    <header className="collections-page-heading">
      <div><span className="section-eyebrow">YOUR API LIBRARY</span><h1>Collections</h1><p className="page-subtitle">A home for the requests you build and the APIs you explore.</p></div>
      <div className="collection-tools"><label className="btn"><Upload size={16} />Import Postman<input type="file" accept=".json,application/json" hidden onChange={importFile} /></label><button className="btn" onClick={() => navigate('/workspace')}>Open workspace <ArrowRight size={16} /></button></div>
    </header>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="collections-explorer">
      <CollectionTree page initialCollectionId={collectionId || search.get('selected')} createOnOpen={Boolean(search.get('new'))} refresh={refresh} selectedRequestId={selected?._id} onOpen={setSelected} onNew={(collectionId, folderId) => openWorkspace({ collectionId, folderId })} onRequestChanged={requestChanged} onExport={download} onOpenApiExport={downloadOpenApi} onDocumentation={docs} />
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
    {documentation && <section className="settings-card"><h2>API documentation</h2><pre className="collection-docs">{documentation}</pre><button className="btn" onClick={() => setDocumentation('')}>Close</button></section>}
  </div>;
}
