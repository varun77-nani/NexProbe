import { useState, useEffect } from 'react';
import { Plus, Save } from 'lucide-react';
import RequestEditor from '../components/RequestEditor.jsx';
import ResponseViewer from '../components/ResponseViewer.jsx';
import { executeRequest, saveRequest } from '../services/requestService.js';

function WorkspacePage() {
  const [tabs, setTabs] = useState([
    { id: 'untitled-1', name: 'Untitled', data: {}, unsaved: false }
  ]);
  const [activeTabId, setActiveTabId] = useState('untitled-1');
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveName, setSaveName] = useState('');

  const activeTab = tabs.find(t => t.id === activeTabId);

  const addTab = () => {
    const id = `tab-${Date.now()}`;
    const newTab = { id, name: 'Untitled', data: {}, unsaved: false };
    setTabs([...tabs, newTab]);
    setActiveTabId(id);
  };

  const closeTab = (id) => {
    const newTabs = tabs.filter(t => t.id !== id);
    if (newTabs.length === 0) {
      addTab();
    }
    if (activeTabId === id) {
      setActiveTabId(newTabs[0].id);
    }
    setTabs(newTabs);
  };

  const handleSend = async (data) => {
    const updatedTabs = tabs.map(t =>
      t.id === activeTabId ? { ...t, data, unsaved: true } : t
    );
    setTabs(updatedTabs);

    setLoading(true);
    setResponse(null);

    try {
      const result = await executeRequest(
        data.method,
        data.url,
        data.headers,
        data.body,
        data.params
      );
      setResponse(result);
    } catch (err) {
      setResponse({ error: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRequest = async () => {
    if (!saveName.trim()) return;

    try {
      await saveRequest(
        saveName,
        activeTab.data.method || 'GET',
        activeTab.data.url || '',
        activeTab.data.params || {},
        activeTab.data.headers || {},
        activeTab.data.body || '',
        activeTab.data.bodyType || 'json',
        activeTab.data.authentication || { type: 'none' },
        null,
        null
      );

      const updatedTabs = tabs.map(t =>
        t.id === activeTabId ? { ...t, name: saveName, unsaved: false } : t
      );
      setTabs(updatedTabs);

      setShowSaveDialog(false);
      setSaveName('');
    } catch (err) {
      alert('Failed to save request');
    }
  };

  return (
    <div className="page workspace-page">
      <div className="workspace-container">
        <div className="tabs-bar">
          <div className="tabs-scroll">
            {tabs.map(tab => (
              <div
                key={tab.id}
                className={`tab ${tab.id === activeTabId ? 'active' : ''}`}
              >
                <button
                  className="tab-label"
                  onClick={() => setActiveTabId(tab.id)}
                >
                  {tab.name}
                  {tab.unsaved && <span className="unsaved-dot">●</span>}
                </button>
                <button
                  className="tab-close"
                  onClick={() => closeTab(tab.id)}
                  title="Close"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button className="btn-icon" onClick={addTab} title="New tab">
            <Plus size={16} />
          </button>
        </div>

        <div className="workspace-split">
          <div className="request-panel">
            {activeTab && (
              <>
                <RequestEditor
                  initialValue={activeTab.data}
                  onSave={handleSend}
                  loading={loading}
                />
                <div className="request-actions">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowSaveDialog(true)}
                  >
                    <Save size={16} /> Save
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="response-panel">
            <ResponseViewer response={response} loading={loading} />
          </div>
        </div>
      </div>

      {showSaveDialog && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <h3>Save Request</h3>
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Request name"
              className="form-field"
              autoFocus
            />
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowSaveDialog(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleSaveRequest}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkspacePage;
