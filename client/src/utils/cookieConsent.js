export const cookieConsentVersion = '1';
const key = 'nexprobe.cookie-consent';
export const cookiePreferencesEvent = 'nexprobe:cookie-preferences';

export function readCookieConsent(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(key) || 'null');
    return value?.version === cookieConsentVersion && typeof value.analytics === 'boolean' && typeof value.date === 'string' ? value : null;
  } catch { return null; }
}

export function saveCookieConsent(analytics, storage = globalThis.localStorage) {
  const value = { version: cookieConsentVersion, analytics: Boolean(analytics), date: new Date().toISOString() };
  try { storage?.setItem(key, JSON.stringify(value)); } catch { /* The preference still applies to this page when storage is unavailable. */ }
  return value;
}

export function openCookiePreferences() {
  window.dispatchEvent(new Event(cookiePreferencesEvent));
}
