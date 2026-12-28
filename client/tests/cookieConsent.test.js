import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { cookieConsentVersion, readCookieConsent, saveCookieConsent } from '../src/utils/cookieConsent.js';

test('cookie consent defaults to unset and stores explicit choices for the current version', () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  assert.equal(readCookieConsent(storage), null);
  const saved = saveCookieConsent(false, storage);
  assert.equal(saved.analytics, false);
  assert.equal(saved.version, cookieConsentVersion);
  assert.deepEqual(readCookieConsent(storage), saved);
  assert.equal(readCookieConsent({ getItem: () => '{"version":"old","analytics":true,"date":"old"}' }), null);
});

test('cookie consent has separate accept and preference controls and links to both policies', async () => {
  const source = await readFile(new URL('../src/components/CookieConsent.jsx', import.meta.url), 'utf8');
  assert.match(source, /I Agree and Continue/);
  assert.match(source, /Manage preferences/);
  assert.match(source, /to="\/cookie-policy"/);
  assert.match(source, /to="\/privacy-policy"/);
  assert.match(source, /Essential only/);
});
