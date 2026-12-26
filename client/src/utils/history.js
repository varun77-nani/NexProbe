export function historyRequest(entry = {}) {
  const saved = entry.request && typeof entry.request === 'object' && !Array.isArray(entry.request)
    ? entry.request
    : {};

  return {
    ...saved,
    method: saved.method || entry.method || 'GET',
    url: saved.url || entry.url || '',
    name: 'History request'
  };
}