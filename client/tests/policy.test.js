import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { policyCanAccept, policyRequired, resolveTheme } from '../src/utils/policy.js';

test('policy gating and explicit checkbox consent are required', () => {
  assert.equal(policyRequired({ policy: { accepted: false } }), true);
  assert.equal(policyRequired({ policy: { accepted: true } }), false);
  assert.equal(policyCanAccept(false, false, '1.0'), false);
  assert.equal(policyCanAccept(true, true, '1.0'), false);
  assert.equal(policyCanAccept(true, false, ''), false);
  assert.equal(policyCanAccept(true, false, '1.0'), true);
});

test('system theme follows the browser and explicit theme overrides it', () => {
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  assert.equal(resolveTheme('system'), 'dark');
  assert.equal(resolveTheme('light'), 'light');
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  assert.equal(resolveTheme('system'), 'light');
  assert.equal(resolveTheme('dark'), 'dark');
  delete globalThis.window;
});

test('policy modal uses existing legal routes and never accepts implicitly', async () => {
  const modal = await readFile(new URL('../src/components/PolicyModal.jsx', import.meta.url), 'utf8');
  const protectedRoute = await readFile(new URL('../src/components/ProtectedRoute.jsx', import.meta.url), 'utf8');
  assert.match(modal, /href="\/terms-and-conditions"/);
  assert.match(modal, /href="\/privacy-policy"/);
  assert.match(modal, /useState\(false\)/);
  assert.match(modal, /onClick=\{logout\}/);
  assert.match(modal, /policyCanAccept/);
  assert.match(modal, /<ThemeToggle/);
  assert.match(protectedRoute, /policyRequired\(user\)/);
});
