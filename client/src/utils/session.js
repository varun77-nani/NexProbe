export function isExpiredSession(error) {
  const url = error?.config?.url || '';
  return error?.response?.status === 401 && !/\/auth\/(login|register|firebase|two-factor\/verify)\/?(?:\?.*)?$/.test(url);
}
