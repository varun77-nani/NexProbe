export function historyRequest(entry = {}) {
  const saved = entry.request && typeof entry.request === 'object' && !Array.isArray(entry.request)
    ? entry.request
    : {};
  const { configuration, ...restorable } = saved;

  return {
    ...restorable,
    method: saved.method || entry.method || 'GET',
    url: saved.url || entry.url || '',
    name: 'History request',
    ...(entry.restorationUnavailable && { restorationUnavailable: true }),
  };
}
