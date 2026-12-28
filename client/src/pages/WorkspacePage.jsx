
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ArrowDownToLine,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radio,
  Save,
  X
} from 'lucide-react';

import CollectionTree from '../components/CollectionTree.jsx';
import RequestEditor from '../components/RequestEditor.jsx';
import ResponseViewer from '../components/ResponseViewer.jsx';
import { api, apiErrorMessage } from '../services/api.js';
import {
  executeRequest,
  runPerformance,
  saveRequest,
  updateSavedRequest
} from '../services/requestService.js';

function tabFor(request = {}) {
  return {
    id: crypto.randomUUID(),
    name: request.name || 'Untitled',
    data: request,
    savedId: request._id || null,
    unsaved: false
  };
}

export default function WorkspacePage() {
  const location = useLocation();
  const seenLocation = useRef(location.key);

  const [tabs, setTabs] = useState(() => [
    tabFor(location.state?.request)
  ]);

  const [active, setActive] = useState(() => tabs[0].id);
  const [responses, setResponses] = useState({});
  const [loading, setLoading] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [collections, setCollections] = useState([]);
  const [collectionId, setCollectionId] = useState('');
  const [folderId, setFolderId] = useState('');
  const [error, setError] = useState(location.state?.warning || location.state?.request?.credentialWarning || (location.state?.request?.restorationUnavailable ? 'Some saved credentials could not be restored. Re-enter them before sending this request.' : ''));

  // Collection sidebar
  const [treeOpen, setTreeOpen] = useState(true);
  const [treeRefresh, setTreeRefresh] = useState(0);

  // Environment management
  const [environments, setEnvironments] = useState([]);

  // Performance testing
  const [iterations, setIterations] = useState(10);
  const [concurrency, setConcurrency] = useState(1);
  const [performance, setPerformance] = useState({});

  const current = tabs.find((tab) => tab.id === active);
  const environmentId = current?.data.environmentId || '';

  useEffect(() => {
    api.get('/environments')
      .then((response) => {
        setEnvironments(response.data.data || []);
      })
      .catch((failure) => {
        setError(apiErrorMessage(failure));
      });
  }, []);

  useEffect(() => {
    if (seenLocation.current === location.key) return;

    seenLocation.current = location.key;

    if (!location.state?.request) return;

    const tab = tabFor(location.state.request);

    setTabs((items) => [...items, tab]);
    setActive(tab.id);
    if (location.state.warning) setError(location.state.warning);
  }, [location.key]);

  function addTab(request = {}) {
    if (!Object.keys(request).length && current?.data.environmentId) request = { environmentId: current.data.environmentId };
    const tab = tabFor(request);

    setTabs((items) => [...items, tab]);
    setActive(tab.id);
    if (request.credentialWarning) setError(request.credentialWarning);
  }

  function selectEnvironment(value) {
    setTabs((items) => items.map((tab) => tab.id === active ? { ...tab, data: { ...tab.data, environmentId: value }, unsaved: true } : tab));
  }

  function closeTab(id) {
    const remaining = tabs.filter((tab) => tab.id !== id);

    if (!remaining.length) {
      const tab = tabFor();

      setTabs([tab]);
      setActive(tab.id);
      return;
    }

    setTabs(remaining);

    if (id === active) {
      setActive(remaining[0].id);
    }
  }

  function change(data) {
    setTabs((items) =>
      items.map((tab) =>
        tab.id === active
          ? {
              ...tab,
              data: { ...tab.data, ...data },
              unsaved: true
            }
          : tab
      )
    );
  }

  function requestChanged(request, deletedId) {
    setTabs((items) =>
      items.map((tab) => {
        if (tab.savedId !== (request?._id || deletedId)) {
          return tab;
        }

        if (!request) {
          return {
            ...tab,
            savedId: null,
            unsaved: true
          };
        }

        return {
          ...tab,
          name: request.name,
          data: {
            ...tab.data,
            collectionId: request.collectionId,
            folderId: request.folderId
          }
        };
      })
    );
  }

  async function send(data) {
    const id = active;

    setLoading((items) => ({ ...items, [id]: true }));
    setResponses((items) => ({ ...items, [id]: null }));
    setError('');

    try {
      const response = await executeRequest(
        data.method,
        data.url,
        data.headers,
        data.body,
        data.params,
        data.bodyType,
        data.authentication,
        {
          environmentId,
          assertions: data.assertions,
          script: data.script
        }
      );

      setResponses((items) => ({
        ...items,
        [id]: response
      }));
    } catch (failure) {
      setResponses((items) => ({
        ...items,
        [id]: {
          error: apiErrorMessage(failure)
        }
      }));
    } finally {
      setLoading((items) => ({
        ...items,
        [id]: false
      }));
    }
  }

  async function openSave() {
    if (!current) return;

    setSaveName(
      current.name === 'Untitled' ? '' : current.name
    );

    setCollectionId(current.data.collectionId || '');
    setFolderId(current.data.folderId || '');
    setError('');
    setSaving(true);

    try {
      const response = await api.get('/collections');
      setCollections(response.data.data || []);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    }
  }

  async function benchmark() {
    if (!current) return;

    const id = active;

    setError('');
    setLoading((items) => ({ ...items, [id]: true }));

    try {
      const data = current.data;

      const result = await runPerformance(
        { ...data, environmentId },
        iterations,
        concurrency
      );

      setPerformance((items) => ({
        ...items,
        [id]: result
      }));
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      setLoading((items) => ({
        ...items,
        [id]: false
      }));
    }
  }

  function downloadPerformance(report) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexprobe-performance-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function save() {
    if (!current) return;

    if (!saveName.trim()) {
      setError('Enter a request name.');
      return;
    }

    const data = current.data;

    const payload = {
      name: saveName.trim(),
      method: data.method || 'GET',
      url: data.url || '',
      params: data.params || {},
      headers: data.headers || {},
      body: data.body || '',
      bodyType: data.bodyType || 'json',
      authentication: data.authentication || {
        type: 'none'
      },
      collectionId: collectionId || null,
      folderId: folderId || null,
      assertions: data.assertions || [],
      script: data.script || '',
      description: data.description || ''
    };

    if (!payload.url) {
      setError('Enter a request URL before saving.');
      return;
    }

    try {
      const result = current.savedId
        ? await updateSavedRequest(current.savedId, payload)
        : await saveRequest(
            payload.name,
            payload.method,
            payload.url,
            payload.params,
            payload.headers,
            payload.body,
            payload.bodyType,
            payload.authentication,
            payload.collectionId,
            payload.folderId,
            {
              assertions: payload.assertions,
              script: payload.script,
              description: payload.description
            }
          );

      setTabs((items) =>
        items.map((tab) =>
          tab.id === active
            ? {
                ...tab,
                name: result.name,
                savedId: result._id,
                data: {
                  ...tab.data,
                  collectionId: result.collectionId ?? payload.collectionId,
                  folderId: result.folderId ?? payload.folderId
                },
                unsaved: false
              }
            : tab
        )
      );

      setSaving(false);
      setTreeRefresh((value) => value + 1);
    } catch (failure) {
      setError(apiErrorMessage(failure));
    }
  }

  return (
    <div className="page workspace-page">
      <header className="workspace-heading">
        <div>
          <span className="section-eyebrow">
            BUILD / INSPECT / ITERATE
          </span>
          <h1>API workspace</h1>
          <p>Build, send and inspect your API requests.</p>
        </div>

        <button className="btn" onClick={() => addTab()}>
          <Plus size={16} />
          New request
        </button>
      </header>

      <div className="workspace-frame">

        {treeOpen && (
          <CollectionTree
            onOpen={addTab}
            onNew={(collectionId, folderId) =>
              addTab({ collectionId, folderId })
            }
            onRequestChanged={requestChanged}
            refresh={treeRefresh}
            selectedRequestId={current?.savedId}
          />
        )}

        <div className="workspace-container">

          <div className="tabs-bar">

            <button
              className="tree-toggle"
              onClick={() => setTreeOpen((value) => !value)}
              aria-label={
                treeOpen ? 'Hide collections' : 'Show collections'
              }
              title={
                treeOpen ? 'Hide collections' : 'Show collections'
              }
            >
              {treeOpen
                ? <PanelLeftClose size={17} />
                : <PanelLeftOpen size={17} />}
            </button>

            <div className="tabs-scroll">
              {tabs.map((tab) => (
                <div
                  key={tab.id}
                  className={`tab ${
                    tab.id === active ? 'active' : ''
                  }`}
                >
                  <button
                    className="tab-label"
                    onClick={() => setActive(tab.id)}
                  >
                    {tab.name}
                    {tab.unsaved && <span> •</span>}
                  </button>

                  <button
                    className="tab-close"
                    aria-label={`Close ${tab.name}`}
                    onClick={() => closeTab(tab.id)}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>

            <button
              className="btn"
              aria-label="New tab"
              onClick={() => addTab()}
            >
              <Plus size={16} />
            </button>
          </div>

          <div className="workspace-split">

            <div className="request-panel">

              <h2 className="workspace-panel-title">
                <Radio size={17} aria-hidden="true" />
                Request
              </h2>

              <label className="form-field">
                Environment

                <select
                  value={environmentId}
                  onChange={(event) => selectEnvironment(event.target.value)}
                >
                  <option value="">No environment</option>

                  {environments.map((item) => (
                    <option
                      key={item._id}
                      value={item._id}
                    >
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              {current && (
                <>
                  <RequestEditor
                    key={current.id}
                    initialValue={current.data}
                    onChange={change}
                    onSave={send}
                    loading={Boolean(loading[active])}
                  />

                  <button className="btn" onClick={openSave}>
                    <Save size={16} />
                    Save request
                  </button>

                  <div className="performance-controls">

                    <h3>Performance test</h3>

                    <label>
                      Iterations

                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={iterations}
                        onChange={(event) =>
                          setIterations(Number(event.target.value))
                        }
                      />
                    </label>

                    <label>
                      Concurrency

                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={concurrency}
                        onChange={(event) =>
                          setConcurrency(Number(event.target.value))
                        }
                      />
                    </label>

                    <button
                      className="btn"
                      disabled={
                        loading[active] || !current.data.url
                      }
                      onClick={benchmark}
                    >
                      Run performance test
                    </button>

                    {performance[active] && (
                      <><p role="status">
                        Runs: {performance[active].iterations}
                        {' • '}
                        Success: {performance[active].successful}
                        {' • '}
                        Failed: {performance[active].failed}
                        {' • '}
                        Average: {performance[active].average} ms
                        {' • '}
                        P95: {performance[active].p95} ms
                        {' • '}
                        P99: {performance[active].p99} ms
                      </p><details className="performance-report"><summary>View performance report</summary><p>Minimum: {performance[active].min} ms · Maximum: {performance[active].max} ms · P50: {performance[active].p50} ms</p><ol>{performance[active].results?.map((item, index) => <li key={index}>{item.status ?? 'Failed'} · {item.time} ms{item.error && ` · ${item.error}`}</li>)}</ol><button className="btn" onClick={() => downloadPerformance(performance[active])}>Download report</button></details></>
                    )}

                    {error && (
                      <p className="form-error" role="alert">
                        {error}
                      </p>
                    )}

                  </div>
                </>
              )}
            </div>

            <div className="response-panel">

              <h2 className="workspace-panel-title">
                <ArrowDownToLine
                  size={17}
                  aria-hidden="true"
                />
                Response
              </h2>

              <ResponseViewer
                response={responses[active]}
                loading={Boolean(loading[active])}
              />

            </div>
          </div>
        </div>
      </div>

      {saving && (
        <div className="modal-overlay">
          <div className="modal-dialog">

            <h3>Save request</h3>

            <label className="form-field">
              Name

              <input
                value={saveName}
                onChange={(event) =>
                  setSaveName(event.target.value)
                }
              />
            </label>

            <label className="form-field">
              Collection

              <select
                value={collectionId}
                onChange={(event) => {
                  setCollectionId(event.target.value);
                  setFolderId('');
                }}
              >
                <option value="">No collection</option>

                {collections.map((item) => (
                  <option
                    key={item._id}
                    value={item._id}
                  >
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            {collectionId && (
              <label className="form-field">
                Folder

                <select
                  value={folderId}
                  onChange={(event) =>
                    setFolderId(event.target.value)
                  }
                >
                  <option value="">Root</option>

                  {collections
                    .find((item) => item._id === collectionId)
                    ?.folders?.map((folder) => (
                      <option
                        key={folder._id}
                        value={folder._id}
                      >
                        {folder.name}
                      </option>
                    ))}
                </select>
              </label>
            )}

            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}

            <div className="modal-actions">
              <button
                className="btn"
                onClick={() => setSaving(false)}
              >
                Cancel
              </button>

              <button
                className="btn primary"
                onClick={save}
              >
                Save
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
