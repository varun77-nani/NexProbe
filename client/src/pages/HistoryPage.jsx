
import { useState, useEffect, useRef } from 'react';
import { Search, Trash2, Copy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getRequestHistory, getRequestHistoryDetail } from '../services/requestService.js';
import { api, apiErrorMessage } from '../services/api.js';
import { historyRequest } from '../utils/history.js';

function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sort, setSort] = useState('newest');

  // Method and date filters
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [error, setError] = useState('');
  const [reopening, setReopening] = useState('');
  const historyLoad = useRef(0);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(loadHistory, 200);
    return () => { clearTimeout(timer); historyLoad.current++; };
  }, [method, filterStatus, from, to, sort, searchTerm]);

  const loadHistory = async () => {
    const sequence = ++historyLoad.current;
    try {
      setLoading(true);
      setError('');

      const response = await getRequestHistory(100, {
        configuration: false,
        sort,
        ...(searchTerm.trim() && { search: searchTerm.trim() }),
        ...(method && { method }),
        ...(filterStatus !== 'all' && {
          status: filterStatus
        }),
        ...(from && { from }),
        ...(to && { to })
      });

      if (sequence === historyLoad.current) setHistory(response || []);
    } catch (err) {
      if (sequence === historyLoad.current) setError(apiErrorMessage(err));
    } finally {
      if (sequence === historyLoad.current) setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (
      !window.confirm(
        'Are you sure? This will permanently delete all history.'
      )
    ) {
      return;
    }

    try {
      await api.delete('/history');
      setHistory([]);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const handleCopyUrl = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setError('');
    } catch {
      setError('Unable to copy the URL.');
    }
  };

  async function reopen(item) {
    setError('');
    if (!item._id || item.restorable === false) { navigate('/workspace', { state: { request: historyRequest(item) } }); return; }
    setReopening(item._id);
    try {
      const detail = await getRequestHistoryDetail(item._id);
      if (detail.restorationUnavailable) setError('The saved credentials could not be restored. Reopen this entry with the available safe fields, or re-enter your credentials.');
      navigate('/workspace', { state: { request: historyRequest(detail), ...(detail.restorationUnavailable && { warning: 'Some saved credentials could not be restored. Re-enter them before sending this request.' }) } });
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setReopening(''); }
  }

  const filteredHistory = history
    .filter((item) => {
      const url = (item.url || '').toLowerCase();
      const itemMethod = (item.method || '').toUpperCase();

      const matchesSearch =
        url.includes(searchTerm.toLowerCase()) ||
        itemMethod.includes(searchTerm.toUpperCase());

      const matchesFilter =
        filterStatus === 'all' ||
        (
          filterStatus === 'success' &&
          item.statusCode >= 200 &&
          item.statusCode < 400
        ) ||
        (
          filterStatus === 'error' &&
          (!item.statusCode || item.statusCode >= 400)
        );

      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      const dateA = new Date(a.timestamp).getTime() || 0;
      const dateB = new Date(b.timestamp).getTime() || 0;

      return sort === 'oldest'
        ? dateA - dateB
        : dateB - dateA;
    });

  return (
    <div className="page history-page">
      <header className="history-heading">
        <div>
          <span className="section-eyebrow">YOUR REQUEST TIMELINE</span>
          <h1>History</h1>
          <p className="page-subtitle">Find and revisit your recent API activity.</p>
        </div>
        {history.length > 0 && (
          <button className="btn danger" onClick={handleClearHistory}>
            <Trash2 size={16} />Clear history
          </button>
        )}
      </header>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      <div className="history-controls">
        <div className="search-box history-search">
          <Search size={16} />
          <input
            type="text"
            aria-label="Search history"
            placeholder="Search by URL or method..."
            value={searchTerm}
            onChange={(event) =>
              setSearchTerm(event.target.value)
            }
          />
        </div>

        <select
          value={filterStatus}
          aria-label="Filter by status"
          onChange={(event) =>
            setFilterStatus(event.target.value)
          }
          className="history-filter"
        >
          <option value="all">All statuses</option>
          <option value="success">Success (2xx-3xx)</option>
          <option value="error">Error (4xx-5xx)</option>
        </select>

        <select
          aria-label="Filter method"
          value={method}
          onChange={(event) =>
            setMethod(event.target.value)
          }
        >
          <option value="">All methods</option>

          {[
            'GET',
            'POST',
            'PUT',
            'PATCH',
            'DELETE',
            'HEAD',
            'OPTIONS'
          ].map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <label className="history-date">
          <span>From</span>
          <input
            type="date"
            value={from}
            onChange={(event) =>
              setFrom(event.target.value)
            }
          />
        </label>

        <label className="history-date">
          <span>To</span>
          <input
            type="date"
            value={to}
            onChange={(event) =>
              setTo(event.target.value)
            }
          />
        </label>

        <select
          aria-label="Sort history"
          value={sort}
          onChange={(event) =>
            setSort(event.target.value)
          }
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>

      {loading ? <div className="empty-state"><div className="loader" /><h3>Loading history...</h3></div> : filteredHistory.length === 0 ? (
        <div className="empty-state">

          <svg
            className="state-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          >
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>

          <h3>
            {history.length
              ? 'No matching requests'
              : 'No requests in history'}
          </h3>

          <p>
            {history.length
              ? 'Try a different search or filter.'
              : 'Your API requests will appear here as you send them.'}
          </p>

        </div>
      ) : (
        <div className="table-wrapper">

          <table className="table">

            <thead>
              <tr>
                <th className="history-method-column">Method</th>
                <th className="history-url-column">URL</th>
                <th>Status</th>
                <th>Time</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredHistory.map((item) => (
                <tr key={item._id}>

                  <td>
                    <span
                      className={`method-badge method-${(
                        item.method || 'get'
                      ).toLowerCase()}`}
                    >
                      {item.method}
                    </span>
                  </td>

                  <td className="history-url">
                    {item.url}
                  </td>

                  <td>
                    {item.statusCode ? (
                      <span
                        className={`status-badge status-${Math.floor(
                          item.statusCode / 100
                        )}xx`}
                      >
                        {item.statusCode}
                      </span>
                    ) : (
                      <span className="form-error">
                        Error
                      </span>
                    )}
                  </td>

                  <td className="history-time">
                    {item.responseTime != null
                      ? `${item.responseTime} ms`
                      : '—'}
                  </td>

                  <td className="history-date-value">
                    {item.timestamp
                      ? new Date(item.timestamp).toLocaleString()
                      : '—'}
                  </td>

                  <td>
                    <div className="history-actions">
                      <button
                        className="btn icon-button"
                        onClick={() => handleCopyUrl(item.url)}
                        title="Copy URL"
                        aria-label="Copy URL"
                      >
                        <Copy size={14} />
                      </button>

                      <button
                        className="btn"
                        disabled={Boolean(reopening)}
                        onClick={() => reopen(item)}
                      >
                        {reopening === item._id ? 'Opening...' : 'Reopen'}
                      </button>
                    </div>
                  </td>

                </tr>
              ))}
            </tbody>

          </table>
        </div>
      )}

    </div>
  );
}

export default HistoryPage;
