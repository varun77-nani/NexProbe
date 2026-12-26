
import { useState, useEffect } from 'react';
import { Search, Trash2, Copy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getRequestHistory } from '../services/requestService.js';
import { api, apiErrorMessage } from '../services/api.js';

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
  const navigate = useNavigate();

  useEffect(() => {
    loadHistory();
  }, [method, filterStatus, from, to]);

  const loadHistory = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await getRequestHistory(100, {
        ...(method && { method }),
        ...(filterStatus !== 'all' && {
          status: filterStatus
        }),
        ...(from && { from }),
        ...(to && { to })
      });

      setHistory(response || []);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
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

  if (loading) {
    return (
      <div className="page">
        <div className="empty-state">
          <div className="loader" />
          <h3>Loading history...</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="page">

      {/* Page heading */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '24px'
        }}
      >
        <div>
          <span className="section-eyebrow">
            YOUR REQUEST TIMELINE
          </span>

          <h1>History</h1>

          <p className="page-subtitle">
            Find and revisit your recent API activity.
          </p>
        </div>

        {history.length > 0 && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleClearHistory}
            style={{ color: 'var(--danger)' }}
          >
            <Trash2 size={16} />
            Clear All
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      {/* Search and filters */}
      <div
        className="history-controls"
        style={{
          display: 'flex',
          gap: '12px',
          marginBottom: '24px',
          flexWrap: 'wrap'
        }}
      >
        <div
          className="search-box"
          style={{ flex: 1, maxWidth: 'none' }}
        >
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

        {/* Status filter */}
        <select
          value={filterStatus}
          aria-label="Filter by status"
          onChange={(event) =>
            setFilterStatus(event.target.value)
          }
          className="form-field"
          style={{ minWidth: '150px' }}
        >
          <option value="all">All statuses</option>
          <option value="success">Success (2xx-3xx)</option>
          <option value="error">Error (4xx-5xx)</option>
        </select>

        {/* HTTP method filter */}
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

        {/* Date filters */}
        <label>
          From

          <input
            type="date"
            value={from}
            onChange={(event) =>
              setFrom(event.target.value)
            }
          />
        </label>

        <label>
          To

          <input
            type="date"
            value={to}
            onChange={(event) =>
              setTo(event.target.value)
            }
          />
        </label>

        {/* Sorting */}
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

      {/* History results */}
      {filteredHistory.length === 0 ? (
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
                <th style={{ minWidth: '100px' }}>Method</th>
                <th style={{ minWidth: '250px' }}>URL</th>
                <th style={{ minWidth: '100px' }}>Status</th>
                <th style={{ minWidth: '100px' }}>Time</th>
                <th style={{ minWidth: '180px' }}>Date</th>
                <th style={{ minWidth: '120px' }}>Actions</th>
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

                  <td
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: '12px',
                      wordBreak: 'break-word'
                    }}
                  >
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
                      <span
                        style={{
                          color: 'var(--danger)',
                          fontSize: '12px'
                        }}
                      >
                        Error
                      </span>
                    )}
                  </td>

                  <td
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: '12px'
                    }}
                  >
                    {item.responseTime != null
                      ? `${item.responseTime} ms`
                      : '—'}
                  </td>

                  <td
                    style={{
                      fontSize: '12px',
                      color: 'var(--muted)'
                    }}
                  >
                    {item.timestamp
                      ? new Date(item.timestamp).toLocaleString()
                      : '—'}
                  </td>

                  <td>
                    <div
                      style={{
                        display: 'flex',
                        gap: '8px'
                      }}
                    >
                      <button
                        className="btn-icon"
                        onClick={() => handleCopyUrl(item.url)}
                        title="Copy URL"
                        aria-label="Copy URL"
                        style={{
                          width: '28px',
                          height: '28px'
                        }}
                      >
                        <Copy size={14} />
                      </button>

                      <button
                        className="btn"
                        onClick={() =>
                          navigate('/workspace', {
                            state: {
                              request: {
                                method: item.method,
                                url: item.url,
                                ...(item.request || {}),
                                name: 'History request'
                              }
                            }
                          })
                        }
                      >
                        Reopen
                      </button>
                    </div>
                  </td>

                </tr>
              ))}
            </tbody>

          </table>
        </div>
      )}

      <style>{`
        .table-wrapper {
          overflow-x: auto;
          border-radius: var(--radius-lg);
        }
      `}</style>

    </div>
  );
}

export default HistoryPage;
