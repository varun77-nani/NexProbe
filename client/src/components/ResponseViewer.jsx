import { useState } from 'react';
import { Copy, Download, Search } from 'lucide-react';

function ResponseViewer({ response, loading }) {
  const [tab, setTab] = useState('pretty');
  const [searchTerm, setSearchTerm] = useState('');
  const [wrap, setWrap] = useState(false);
  const [actionError, setActionError] = useState('');

  if (!response && !loading) {
    return (
      <div className="response-pane empty-state">
        <svg className="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z" />
        </svg>
        <h3>No response yet</h3>
        <p>Send a request to see the response here</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="response-pane empty-state">
        <div className="loader" />
        <h3>Sending request...</h3>
        <p>Please wait</p>
      </div>
    );
  }

  if (response.error) {
    return (
      <div className="response-pane empty-state">
        <svg className="state-icon" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
        </svg>
        <h3>Error</h3>
        <p>{response.error}</p>
      </div>
    );
  }

  const { status, headers = {}, body = '', time = 0, size = 0 } = response;
  const statusClass = status >= 200 && status < 400 ? 'success' : status >= 400 ? 'error' : 'info';
  
  let parsedBody = body;
  let isJSON = typeof body === 'object' && body !== null;
  try {
    if (typeof body === 'string' && body) {
      parsedBody = JSON.parse(body);
      isJSON = true;
    }
  } catch (e) {
    isJSON = false;
  }

  const rawBody = typeof body === 'string' ? body : JSON.stringify(body);
<<<<<<< HEAD
  const displayBody = tab === 'raw' ? rawBody : isJSON ? JSON.stringify(parsedBody, null, 2) : formatXml(rawBody);
=======
  const formatXml = (text) => text.replace(/>\s*</g, '>\n<').split('\n').map((line, index, all) => { const depth = all.slice(0,index).reduce((value,item) => value + (item.match(/<[^/!][^>]*>/g) || []).filter((tag) => !tag.endsWith('/>')).length - (item.match(/<\//g) || []).length, 0); return '  '.repeat(Math.max(0,depth - (line.trim().startsWith('</') ? 1 : 0))) + line.trim(); }).join('\n');
  const displayBody = tab === 'raw' ? rawBody : isJSON ? JSON.stringify(parsedBody, null, 2) : /xml/i.test(headers['content-type'] || '') ? formatXml(rawBody) : rawBody;
>>>>>>> 04c96c1 (Implement remaining NexProbe platform features)
  
  let filteredBody = displayBody;
  if (searchTerm) {
    const lines = displayBody.split('\n');
    filteredBody = lines
      .map((line, idx) => ({
        line,
        idx,
        highlight: line.toLowerCase().includes(searchTerm.toLowerCase()),
      }))
      .filter(item => item.highlight)
      .map(item => item.line)
      .join('\n');
  }

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(displayBody); setActionError(''); }
    catch { setActionError('Unable to copy the response.'); }
  };

  const handleDownload = () => {
    const element = document.createElement('a');
    const file = new Blob([displayBody], { type: 'text/plain' });
    const url = URL.createObjectURL(file);
    element.href = url;
    element.download = `response-${Date.now()}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="response-pane">
      <div className="response-header">
        <div className="response-meta">
          <span className={`status-badge ${statusClass}`}>{status}</span>
          <span className="meta-item">{time}ms</span>
          <span className="meta-item">{(size / 1024).toFixed(2)} KB</span>
        </div>
        <div className="response-tabs">
          <button
            className={`tab-btn ${tab === 'pretty' ? 'active' : ''}`}
            onClick={() => setTab('pretty')}
          >
            Pretty
          </button>
          <button
            className={`tab-btn ${tab === 'raw' ? 'active' : ''}`}
            onClick={() => setTab('raw')}
          >
            Raw
          </button>
          <button
            className={`tab-btn ${tab === 'headers' ? 'active' : ''}`}
            onClick={() => setTab('headers')}
          >
            Headers
          </button>
          {(response.assertions || response.tests) && <button className={`tab-btn ${tab === 'tests' ? 'active' : ''}`} onClick={() => setTab('tests')}>Tests</button>}
        </div>
      </div>

      {tab === 'pretty' || tab === 'raw' ? (
        <>
          {actionError && <p role="alert" className="form-error">{actionError}</p>}
          <div className="response-toolbar">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search response..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="toolbar-actions">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={wrap}
                  onChange={(e) => setWrap(e.target.checked)}
                />
                Wrap
              </label>
              <button title="Copy" onClick={handleCopy}>
                <Copy size={16} />
              </button>
              <button title="Download" onClick={handleDownload}>
                <Download size={16} />
              </button>
            </div>
          </div>
          <div className={`response-body ${wrap ? 'wrap' : ''}`}>
            <pre>
              <code>{tab === 'pretty' && isJSON ? <JsonTokens text={filteredBody || ''} /> : filteredBody || '(empty)'}</code>
            </pre>
          </div>
        </>
      ) : tab === 'tests' ? <div className="response-headers">{[...(response.assertions || []), ...(response.tests || [])].map((item,index) => <div key={index} className="header-row"><div>{item.name}</div><div className={item.passed ? 'json-string' : 'form-error'}>{item.passed ? 'Passed' : item.message || `Failed (expected ${item.expected}, received ${item.actual})`}</div></div>)}</div> : (
        <div className="response-headers">
          {Object.entries(headers).map(([key, value]) => (
            <div key={key} className="header-row">
              <div className="header-key">{key}</div>
              <div className="header-value">{String(value)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatXml(text) {
  if (!text?.trim().startsWith('<')) return text;
  const document = new DOMParser().parseFromString(text, 'application/xml');
  if (document.querySelector('parsererror')) return text;
  const serializer = new XMLSerializer();
  function render(node, depth) {
    const prefix = '  '.repeat(depth);
    if (node.nodeType !== Node.ELEMENT_NODE) return prefix + serializer.serializeToString(node);
    const children = [...node.childNodes];
    if (!children.some((child) => child.nodeType === Node.ELEMENT_NODE) || children.some((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim())) return prefix + serializer.serializeToString(node);
    const serialized = serializer.serializeToString(node.cloneNode(false));
    const open = serialized.replace(/\s*\/>$/, '>');
    return `${prefix}${open}\n${children.filter((child) => child.nodeType !== Node.TEXT_NODE || child.textContent.trim()).map((child) => render(child, depth + 1)).join('\n')}\n${prefix}</${node.nodeName}>`;
  }
  return [...document.childNodes].map((node) => render(node, 0)).join('\n');
}

function JsonTokens({ text }) {
  const token = /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
  const parts = [];
  let position = 0;
  for (const match of text.matchAll(token)) {
    if (match.index > position) parts.push(text.slice(position, match.index));
    parts.push(<span key={match.index} className={match[1] ? 'json-key' : match[2] ? 'json-string' : match[3] ? 'json-literal' : 'json-number'}>{match[0]}</span>);
    position = match.index + match[0].length;
  }
  if (position < text.length) parts.push(text.slice(position));
  return parts.length ? parts : '(empty)';
}

export default ResponseViewer;
