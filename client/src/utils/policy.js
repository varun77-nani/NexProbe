export function policyRequired(user) {
  return user?.policy?.accepted === false;
}

export function policyCanAccept(checked, busy, version) {
  return Boolean(checked && !busy && typeof version === 'string' && version);
}

export function initialTheme() {
  try { return localStorage.getItem('nexprobe.theme') || 'system'; }
  catch { return 'system'; }
}

export function resolveTheme(theme) {
  return theme === 'dark' || theme === 'light' ? theme : typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
