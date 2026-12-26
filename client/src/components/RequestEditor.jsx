
import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { formatJson as formatJsonBody, formatXml } from '../utils/response.js';

const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const authTypes = ['none', 'bearer', 'basic', 'api-key'];
const bodyTypes = ['json', 'xml', 'raw', 'form-urlencoded', 'form-data'];

function rows(value) {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) || parsed && typeof parsed === 'object') return rows(parsed);
    } catch { /* URL-encoded values are handled below. */ }
    return [...new URLSearchParams(value)].map(([key, item]) => ({ id: crypto.randomUUID(), key, value: item, file: null }));
  }
  if (Array.isArray(value)) {
    return value.map((item) => ({
      id: crypto.randomUUID(),
      key: item.key || '',
      value: item.value?.file ? '' : item.value ?? '',
      file: item.file || item.value?.file || null
    }));
  }

  return Object.entries(value || {}).map(([key, item]) => ({
    id: crypto.randomUUID(),
    key,
    value: item ?? '',
    file: null
  }));
}

function fields(value) {
  return Object.fromEntries(
    value
      .filter((item) => item.key.trim())
      .map((item) => [item.key.trim(), item.value])
  );
}

function bodyFields(value) {
  return value
    .filter((item) => item.key.trim())
    .map((item) => ({
      key: item.key.trim(),
      value: item.file ? { file: item.file } : item.value
    }));
}

function KeyValues({ value, onChange, label, multipart = false }) {
  function update(id, changes) {
    onChange(
      value.map((row) =>
        row.id === id ? { ...row, ...changes } : row
      )
    );
  }

  async function fileChange(id, file) {
    if (!file) {
      return update(id, { file: null });
    }

    if (file.size > 2 * 1024 * 1024) {
      update(id, {
        file: null,
        error: 'File must be 2 MB or smaller.'
      });
      return;
    }

    const reader = new FileReader();

    reader.onload = () =>
      update(id, {
        error: '',
        file: {
          name: file.name,
          type: file.type,
          data: String(reader.result).split(',')[1]
        }
      });

    reader.onerror = () =>
      update(id, { error: 'Could not read this file.' });

    reader.readAsDataURL(file);
  }

  return (
    <div className="key-value-list">
      {value.map((row) => (
        <div key={row.id} className="kv-row">
          <input
            aria-label={`${label} key`}
            value={row.key}
            placeholder="Key"
            onChange={(event) =>
              update(row.id, { key: event.target.value })
            }
          />

          <input
            aria-label={`${label} value`}
            value={row.value}
            placeholder="Value"
            onChange={(event) =>
              update(row.id, { value: event.target.value })
            }
          />

          {multipart && (
            <input
              type="file"
              aria-label={`${label} file`}
              onChange={(event) =>
                fileChange(row.id, event.target.files[0])
              }
            />
          )}

          <button
            className="btn"
            aria-label={`Remove ${label.toLowerCase()}`}
            onClick={() =>
              onChange(value.filter((item) => item.id !== row.id))
            }
          >
            <Trash2 size={16} />
          </button>

          {row.error && (
            <span role="alert" className="form-error">
              {row.error}
            </span>
          )}
        </div>
      ))}

      <button
        className="btn"
        onClick={() =>
          onChange([
            ...value,
            {
              id: crypto.randomUUID(),
              key: '',
              value: '',
              file: null
            }
          ])
        }
      >
        <Plus size={16} />
        Add {label.toLowerCase()}
      </button>
    </div>
  );
}

export default function RequestEditor({
  initialValue = {},
  onSave,
  onChange,
  loading
}) {
  const [method, setMethod] = useState(initialValue.method || 'GET');
  const [url, setUrl] = useState(initialValue.url || '');
  const [params, setParams] = useState(() => rows(initialValue.params));
  const [headers, setHeaders] = useState(() => rows(initialValue.headers));
  const [bodyType, setBodyType] = useState(initialValue.bodyType || 'json');

  const [body, setBody] = useState(
    typeof initialValue.body === 'string'
      ? initialValue.body
      : initialValue.body && !Array.isArray(initialValue.body)
        ? JSON.stringify(initialValue.body, null, 2)
        : ''
  );

  const [bodyRows, setBodyRows] = useState(() =>
    rows(
      initialValue.body && typeof initialValue.body === 'object'
        ? initialValue.body
        : {}
    )
  );

  const [authentication, setAuthentication] = useState(
    initialValue.authentication || { type: 'none' }
  );

  const [assertions, setAssertions] = useState(
    initialValue.assertions || []
  );

  const [script, setScript] = useState(initialValue.script || '');
  const [description, setDescription] = useState(
    initialValue.description || ''
  );

  const [bodyMessage, setBodyMessage] = useState('');
  const [activeTab, setActiveTab] = useState('params');

  function configuration() {
    return {
      method,
      url,
      params: fields(params),
      headers: fields(headers),
      body: ['form-urlencoded', 'form-data'].includes(bodyType)
        ? bodyFields(bodyRows)
        : body,
      bodyType,
      authentication,
      assertions,
      script,
      description
    };
  }

  const previous = useRef(JSON.stringify(configuration()));

  useEffect(() => {
    const next = configuration();

    if (JSON.stringify(next) !== previous.current) {
      previous.current = JSON.stringify(next);
      onChange?.(next);
    }
  }, [
    method,
    url,
    params,
    headers,
    bodyType,
    body,
    bodyRows,
    authentication,
    assertions,
    script,
    description
  ]);

  function authChange(key, value) {
    setAuthentication((current) => ({
      ...current,
      [key]: value
    }));
  }

  function assertionChange(index, key, value) {
    setAssertions((items) =>
      items.map((item, position) =>
        position === index
          ? { ...item, [key]: value }
          : item
      )
    );
  }

  function formatJson() {
    const result = formatJsonBody(body);
    if (result.valid) setBody(result.text);
    setBodyMessage(result.valid ? 'Valid JSON' : result.message);
  }

  function formatXmlBody() {
    const result = formatXml(body);
    if (result.valid) setBody(result.text);
    setBodyMessage(result.valid ? 'Valid XML' : result.message);
  }

  return (
    <div className="request-editor">
      <div className="request-bar">
        <select
          aria-label="HTTP method"
          value={method}
          onChange={(event) => setMethod(event.target.value)}
        >
          {methods.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>

        <input
          aria-label="Request URL"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://api.example.com/endpoint"
        />

        <button
          className="btn primary"
          disabled={loading || !url.trim()}
          onClick={() => onSave(configuration())}
        >
          {loading ? 'Sending...' : 'Send'}
        </button>
      </div>

      {/* Request configuration tabs */}
      <div
        className="request-tabs"
        role="tablist"
        aria-label="Request configuration"
      >
        {['params', 'headers', 'body', 'auth', 'tests', 'docs'].map(
          (tab) => (
            <button
              role="tab"
              aria-selected={activeTab === tab}
              key={tab}
              className={activeTab === tab ? 'active' : ''}
              onClick={() => setActiveTab(tab)}
            >
              {tab === 'params'
                ? 'Params'
                : tab === 'auth'
                  ? 'Authorization'
                  : tab === 'docs'
                    ? 'Docs'
                    : tab[0].toUpperCase() + tab.slice(1)}
            </button>
          )
        )}
      </div>

      <div className="request-content">
        {activeTab === 'params' && (
          <KeyValues
            value={params}
            onChange={setParams}
            label="Parameter"
          />
        )}

        {activeTab === 'headers' && (
          <KeyValues
            value={headers}
            onChange={setHeaders}
            label="Header"
          />
        )}

        {activeTab === 'body' && (
          <>
            <div className="request-options">
              {bodyTypes.map((type) => (
                <label key={type}>
                  <input
                    type="radio"
                    name="body-type"
                    value={type}
                    checked={bodyType === type}
                    onChange={() => setBodyType(type)}
                  />

                  {
                    {
                      json: 'JSON',
                      xml: 'XML',
                      raw: 'Raw text',
                      'form-urlencoded': 'Form URL-encoded',
                      'form-data': 'Multipart form data'
                    }[type]
                  }
                </label>
              ))}
            </div>

            {['form-urlencoded', 'form-data'].includes(bodyType) ? (
              <KeyValues
                value={bodyRows}
                onChange={setBodyRows}
                label="Field"
                multipart={bodyType === 'form-data'}
              />
            ) : (
              <>
                <textarea
                  aria-label="Request body"
                  className="body-editor"
                  value={body}
                  onChange={(event) => { setBody(event.target.value); setBodyMessage(''); }}
                  placeholder={
                    bodyType === 'json'
                      ? '{ "key": "value" }'
                      : bodyType === 'xml'
                        ? '<root></root>'
                        : 'Enter request body'
                  }
                />

                {bodyType === 'json' && (
                  <>
                    <button className="btn" onClick={formatJson}>
                      Format / validate JSON
                    </button>

                    {bodyMessage && <p role="status">{bodyMessage}</p>}
                  </>
                )}
                {bodyType === 'xml' && <><button className="btn" onClick={formatXmlBody}>Format / validate XML</button>{bodyMessage && <p role="status">{bodyMessage}</p>}</>}
              </>
            )}
          </>
        )}

        {activeTab === 'auth' && (
          <>
            <div className="request-options">
              {authTypes.map((type) => (
                <label key={type}>
                  <input
                    type="radio"
                    name="auth-type"
                    value={type}
                    checked={authentication.type === type}
                    onChange={() => authChange('type', type)}
                  />

                  {
                    {
                      none: 'No Auth',
                      bearer: 'Bearer Token',
                      basic: 'Basic Auth',
                      'api-key': 'API Key'
                    }[type]
                  }
                </label>
              ))}
            </div>

            {authentication.type === 'bearer' && (
              <label className="form-field">
                Token
                <input
                  type="password"
                  value={authentication.bearer || ''}
                  onChange={(event) =>
                    authChange('bearer', event.target.value)
                  }
                />
              </label>
            )}

            {authentication.type === 'basic' && (
              <>
                <label className="form-field">
                  Username
                  <input
                    value={authentication.basicUsername || ''}
                    onChange={(event) =>
                      authChange('basicUsername', event.target.value)
                    }
                  />
                </label>

                <label className="form-field">
                  Password
                  <input
                    type="password"
                    value={authentication.basicPassword || ''}
                    onChange={(event) =>
                      authChange('basicPassword', event.target.value)
                    }
                  />
                </label>
              </>
            )}

            {authentication.type === 'api-key' && (
              <>
                <label className="form-field">
                  Key name
                  <input
                    value={authentication.apiKeyName || ''}
                    onChange={(event) =>
                      authChange('apiKeyName', event.target.value)
                    }
                  />
                </label>

                <label className="form-field">
                  Key value
                  <input
                    type="password"
                    value={authentication.apiKeyValue || ''}
                    onChange={(event) =>
                      authChange('apiKeyValue', event.target.value)
                    }
                  />
                </label>

                <label className="form-field">
                  Location
                  <select
                    value={authentication.apiKeyLocation || 'header'}
                    onChange={(event) =>
                      authChange('apiKeyLocation', event.target.value)
                    }
                  >
                    <option value="header">Header</option>
                    <option value="query">Query parameter</option>
                  </select>
                </label>
              </>
            )}
          </>
        )}

        {activeTab === 'tests' && (
          <>
            <h3>Response assertions</h3>

            {assertions.map((item, index) => (
              <div className="kv-row" key={index}>
                <select
                  aria-label="Assertion source"
                  value={item.source || 'status'}
                  onChange={(event) =>
                    assertionChange(index, 'source', event.target.value)
                  }
                >
                  <option value="status">Status</option>
                  <option value="header">Header</option>
                  <option value="body">Body property</option>
                  <option value="text">Raw body</option>
                </select>

                <input
                  aria-label="Assertion path"
                  placeholder="Property / header"
                  value={item.path || ''}
                  onChange={(event) =>
                    assertionChange(index, 'path', event.target.value)
                  }
                />

                <select
                  aria-label="Assertion operator"
                  value={item.operator || 'equals'}
                  onChange={(event) =>
                    assertionChange(index, 'operator', event.target.value)
                  }
                >
                  <option value="equals">Equals</option>
                  <option value="contains">Contains</option>
                  <option value="exists">Exists</option>
                  <option value="matches">Matches regex</option>
                  <option value="lessThan">Less than</option>
                  <option value="greaterThan">Greater than</option>
                </select>

                <input
                  aria-label="Expected value"
                  placeholder="Expected value"
                  value={item.expected ?? item.value ?? ''}
                  onChange={(event) =>
                    assertionChange(index, 'expected', event.target.value)
                  }
                />

                <button
                  className="btn"
                  aria-label="Remove assertion"
                  onClick={() =>
                    setAssertions(
                      assertions.filter((_, position) => position !== index)
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}

            <button
              className="btn"
              onClick={() =>
                setAssertions([
                  ...assertions,
                  {
                    source: 'status',
                    operator: 'equals',
                    expected: '200'
                  }
                ])
              }
            >
              <Plus size={15} />
              Add assertion
            </button>

            <label className="form-field">
              JavaScript tests

              <textarea
                className="body-editor"
                value={script}
                onChange={(event) => setScript(event.target.value)}
                placeholder={'pm.test("status", () => { pm.expect(pm.response.code).to.equal(200); });'}
              />
            </label>
          </>
        )}

        {activeTab === 'docs' && (
          <label className="form-field">
            Request documentation

            <textarea
              className="body-editor"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe this endpoint, parameters and expected response."
            />
          </label>
        )}
      </div>
    </div>
  );
}
