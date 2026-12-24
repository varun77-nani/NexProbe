import { useState, useEffect } from 'react';
import { Plus, X, Copy, Trash2 } from 'lucide-react';

function RequestEditor({ initialValue = {}, onSave, loading }) {
  const [method, setMethod] = useState(initialValue.method || 'GET');
  const [url, setUrl] = useState(initialValue.url || '');
  const [params, setParams] = useState(initialValue.params || {});
  const [headers, setHeaders] = useState(initialValue.headers || {});
  const [bodyType, setBodyType] = useState(initialValue.bodyType || 'json');
  const [body, setBody] = useState(initialValue.body || '');
  const [authType, setAuthType] = useState(initialValue.authentication?.type || 'none');
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [authValue, setAuthValue] = useState(initialValue.authentication?.bearer || '');
  const [activeTab, setActiveTab] = useState('params');

  const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

  const addParam = () => {
    setParams({ ...params, '': '' });
  };

  const removeParam = (key) => {
    const newParams = { ...params };
    delete newParams[key];
    setParams(newParams);
  };

  const updateParam = (oldKey, newKey, value) => {
    const newParams = { ...params };
    if (oldKey !== newKey && oldKey in newParams) {
      delete newParams[oldKey];
    }
    newParams[newKey] = value;
    setParams(newParams);
  };

  const addHeader = () => {
    setHeaders({ ...headers, '': '' });
  };

  const removeHeader = (key) => {
    const newHeaders = { ...headers };
    delete newHeaders[key];
    setHeaders(newHeaders);
  };

  const updateHeader = (oldKey, newKey, value) => {
    const newHeaders = { ...headers };
    if (oldKey !== newKey && oldKey in newHeaders) {
      delete newHeaders[oldKey];
    }
    newHeaders[newKey] = value;
    setHeaders(newHeaders);
  };

  const handleSend = () => {
    const authentication = {
      type: authType,
      bearer: authType === 'bearer' ? authValue : '',
    };

    if (headers['Authorization'] && authType !== 'none') {
      delete headers['Authorization'];
    }

    if (authType === 'bearer' && authValue) {
      headers['Authorization'] = `Bearer ${authValue}`;
    }

    onSave({
      method,
      url,
      params,
      headers,
      body,
      bodyType,
      authentication,
    });
  };

  return (
    <div className="request-editor">
      <div className="request-bar">
        <select value={method} onChange={(e) => setMethod(e.target.value)} className="method-select">
          {methods.map(m => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/endpoint"
          className="url-input"
        />
        <button
          className="btn btn-primary"
          onClick={handleSend}
          disabled={loading || !url}
          title="Send (Ctrl+Enter)"
        >
          {loading ? 'Sending...' : 'Send'}
        </button>
      </div>

      <div className="request-tabs">
        <button
          className={`tab-btn ${activeTab === 'params' ? 'active' : ''}`}
          onClick={() => setActiveTab('params')}
        >
          Params
        </button>
        <button
          className={`tab-btn ${activeTab === 'headers' ? 'active' : ''}`}
          onClick={() => setActiveTab('headers')}
        >
          Headers
        </button>
        <button
          className={`tab-btn ${activeTab === 'body' ? 'active' : ''}`}
          onClick={() => setActiveTab('body')}
        >
          Body
        </button>
        <button
          className={`tab-btn ${activeTab === 'auth' ? 'active' : ''}`}
          onClick={() => setActiveTab('auth')}
        >
          Auth
        </button>
      </div>

      <div className="request-content">
        {activeTab === 'params' && (
          <div className="tab-pane">
            <div className="key-value-list">
              {Object.entries(params).map(([key, value]) => (
                <div key={key} className="kv-row">
                  <input
                    type="text"
                    value={key}
                    onChange={(e) => updateParam(key, e.target.value, value)}
                    placeholder="Key"
                    className="kv-key"
                  />
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => updateParam(key, key, e.target.value)}
                    placeholder="Value"
                    className="kv-value"
                  />
                  <button
                    className="btn-icon"
                    onClick={() => removeParam(key)}
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            <button className="btn btn-secondary btn-sm" onClick={addParam}>
              <Plus size={16} /> Add Parameter
            </button>
          </div>
        )}

        {activeTab === 'headers' && (
          <div className="tab-pane">
            <div className="key-value-list">
              {Object.entries(headers).map(([key, value]) => (
                <div key={key} className="kv-row">
                  <input
                    type="text"
                    value={key}
                    onChange={(e) => updateHeader(key, e.target.value, value)}
                    placeholder="Key"
                    className="kv-key"
                  />
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => updateHeader(key, key, e.target.value)}
                    placeholder="Value"
                    className="kv-value"
                  />
                  <button
                    className="btn-icon"
                    onClick={() => removeHeader(key)}
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            <button className="btn btn-secondary btn-sm" onClick={addHeader}>
              <Plus size={16} /> Add Header
            </button>
          </div>
        )}

        {activeTab === 'body' && (
          <div className="tab-pane">
            <div className="body-type-selector">
              {['json', 'raw', 'form-urlencoded', 'form-data'].map(type => (
                <label key={type} className="radio-label">
                  <input
                    type="radio"
                    name="bodyType"
                    value={type}
                    checked={bodyType === type}
                    onChange={(e) => setBodyType(e.target.value)}
                  />
                  {type === 'form-urlencoded' ? 'Form URL-encoded' : 
                   type === 'form-data' ? 'Form Data' :
                   type.charAt(0).toUpperCase() + type.slice(1)}
                </label>
              ))}
            </div>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={bodyType === 'json' ? '{\n  "key": "value"\n}' : 'Enter request body'}
              className="body-editor"
            />
          </div>
        )}

        {activeTab === 'auth' && (
          <div className="tab-pane">
            <div className="auth-selector">
              {['none', 'bearer', 'basic', 'api-key'].map(type => (
                <label key={type} className="radio-label">
                  <input
                    type="radio"
                    name="authType"
                    value={type}
                    checked={authType === type}
                    onChange={(e) => setAuthType(e.target.value)}
                  />
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </label>
              ))}
            </div>
            {authType === 'bearer' && (
              <div className="auth-form">
                <label>Token</label>
                <input
                  type="password"
                  value={authValue}
                  onChange={(e) => setAuthValue(e.target.value)}
                  placeholder="Paste your token here"
                  className="form-field"
                />
              </div>
            )}
            {authType === 'none' && (
              <p className="text-muted">No authentication</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default RequestEditor;
