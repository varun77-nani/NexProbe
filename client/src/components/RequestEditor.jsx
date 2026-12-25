import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const authTypes = ['none', 'bearer', 'basic', 'api-key'];
const bodyTypes = ['json', 'raw', 'form-urlencoded', 'form-data'];

function rows(value) {
  if (Array.isArray(value)) return value.map((item) => ({ id: crypto.randomUUID(), key: item.key || '', value: item.value?.file ? '' : item.value ?? '', file: item.file || item.value?.file || null }));
  return Object.entries(value || {}).map(([key, item]) => ({ id: crypto.randomUUID(), key, value: item ?? '', file: null }));
}

function fields(value) {
  return Object.fromEntries(value.filter((item) => item.key.trim()).map((item) => [item.key.trim(), item.value]));
}

function bodyFields(value) {
  return value.filter((item) => item.key.trim()).map((item) => ({ key: item.key.trim(), value: item.file ? { file: item.file } : item.value }));
}

function KeyValues({ value, onChange, label, multipart = false }) {
  function update(id, changes) { onChange(value.map((row) => row.id === id ? { ...row, ...changes } : row)); }
  async function fileChange(id, file) {
    if (!file) return update(id, { file: null });
    if (file.size > 2 * 1024 * 1024) { update(id, { file: null, error: 'File must be 2 MB or smaller.' }); return; }
    const reader = new FileReader();
    reader.onload = () => update(id, { error: '', file: { name: file.name, type: file.type, data: String(reader.result).split(',')[1] } });
    reader.onerror = () => update(id, { error: 'Could not read this file.' });
    reader.readAsDataURL(file);
  }
  return <div className="key-value-list">{value.map((row) => <div key={row.id} className="kv-row"><input aria-label={`${label} key`} value={row.key} placeholder="Key" onChange={(event) => update(row.id, { key: event.target.value })} /><input aria-label={`${label} value`} value={row.value} placeholder="Value" onChange={(event) => update(row.id, { value: event.target.value })} />{multipart && <input type="file" aria-label={`${label} file`} onChange={(event) => fileChange(row.id, event.target.files[0])} />}<button className="btn" aria-label={`Remove ${label.toLowerCase()}`} onClick={() => onChange(value.filter((item) => item.id !== row.id))}><Trash2 size={16} /></button>{row.error && <span role="alert" className="form-error">{row.error}</span>}</div>)}<button className="btn" onClick={() => onChange([...value, { id: crypto.randomUUID(), key: '', value: '', file: null }])}><Plus size={16} />Add {label.toLowerCase()}</button></div>;
}

export default function RequestEditor({ initialValue = {}, onSave, onChange, loading }) {
  const [method, setMethod] = useState(initialValue.method || 'GET');
  const [url, setUrl] = useState(initialValue.url || '');
  const [params, setParams] = useState(() => rows(initialValue.params));
  const [headers, setHeaders] = useState(() => rows(initialValue.headers));
  const [bodyType, setBodyType] = useState(initialValue.bodyType || 'json');
  const [body, setBody] = useState(typeof initialValue.body === 'string' ? initialValue.body : '');
  const [bodyRows, setBodyRows] = useState(() => rows(initialValue.body && typeof initialValue.body === 'object' ? initialValue.body : {}));
  const [authentication, setAuthentication] = useState(initialValue.authentication || { type: 'none' });
  const [activeTab, setActiveTab] = useState('params');

  function configuration() {
    return { method, url, params: fields(params), headers: fields(headers), body: ['form-urlencoded', 'form-data'].includes(bodyType) ? bodyFields(bodyRows) : body, bodyType, authentication };
  }

  const previous = useRef(JSON.stringify(configuration()));
  useEffect(() => {
    const next = configuration();
    if (JSON.stringify(next) !== previous.current) {
      previous.current = JSON.stringify(next);
      onChange?.(next);
    }
  }, [method, url, params, headers, bodyType, body, bodyRows, authentication]);

  function authChange(key, value) { setAuthentication((current) => ({ ...current, [key]: value })); }

  return <div className="request-editor"><div className="request-bar"><select aria-label="HTTP method" value={method} onChange={(event) => setMethod(event.target.value)}>{methods.map((item) => <option key={item}>{item}</option>)}</select><input aria-label="Request URL" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://api.example.com/endpoint" /><button className="btn primary" disabled={loading || !url.trim()} onClick={() => onSave(configuration())}>{loading ? 'Sending...' : 'Send'}</button></div>
    <div className="request-tabs" role="tablist" aria-label="Request configuration">{['params', 'headers', 'auth', 'body'].map((tab) => <button role="tab" aria-selected={activeTab === tab} key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => setActiveTab(tab)}>{tab === 'params' ? 'Params' : tab === 'auth' ? 'Authorization' : tab[0].toUpperCase() + tab.slice(1)}</button>)}</div>
    <div className="request-content">
      {activeTab === 'params' && <KeyValues value={params} onChange={setParams} label="Parameter" />}
      {activeTab === 'headers' && <KeyValues value={headers} onChange={setHeaders} label="Header" />}
      {activeTab === 'body' && <><div className="request-options">{bodyTypes.map((type) => <label key={type}><input type="radio" name="body-type" value={type} checked={bodyType === type} onChange={() => setBodyType(type)} />{({ json: 'JSON', raw: 'Raw text', 'form-urlencoded': 'Form URL-encoded', 'form-data': 'Multipart form data' })[type]}</label>)}</div>{['form-urlencoded', 'form-data'].includes(bodyType) ? <KeyValues value={bodyRows} onChange={setBodyRows} label="Field" multipart={bodyType === 'form-data'} /> : <textarea aria-label="Request body" className="body-editor" value={body} onChange={(event) => setBody(event.target.value)} placeholder={bodyType === 'json' ? '{ "key": "value" }' : 'Enter request body'} />}</>}
      {activeTab === 'auth' && <><div className="request-options">{authTypes.map((type) => <label key={type}><input type="radio" name="auth-type" value={type} checked={authentication.type === type} onChange={() => authChange('type', type)} />{({ none: 'No Auth', bearer: 'Bearer Token', basic: 'Basic Auth', 'api-key': 'API Key' })[type]}</label>)}</div>{authentication.type === 'bearer' && <label className="form-field">Token<input type="password" value={authentication.bearer || ''} onChange={(event) => authChange('bearer', event.target.value)} /></label>}{authentication.type === 'basic' && <><label className="form-field">Username<input value={authentication.basicUsername || ''} onChange={(event) => authChange('basicUsername', event.target.value)} /></label><label className="form-field">Password<input type="password" value={authentication.basicPassword || ''} onChange={(event) => authChange('basicPassword', event.target.value)} /></label></>}{authentication.type === 'api-key' && <><label className="form-field">Key name<input value={authentication.apiKeyName || ''} onChange={(event) => authChange('apiKeyName', event.target.value)} /></label><label className="form-field">Key value<input type="password" value={authentication.apiKeyValue || ''} onChange={(event) => authChange('apiKeyValue', event.target.value)} /></label><label className="form-field">Location<select value={authentication.apiKeyLocation || 'header'} onChange={(event) => authChange('apiKeyLocation', event.target.value)}><option value="header">Header</option><option value="query">Query parameter</option></select></label></>}</>}
    </div></div>;
}
