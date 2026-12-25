import { useState } from 'react';
import { ArrowRight, Braces, ExternalLink, FolderTree } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import CollectionTree from '../components/CollectionTree.jsx';

export default function CollectionsPage() {
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);

  function openWorkspace(request) {
    navigate('/workspace', { state: { request } });
  }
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
  </div>;
}
