import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('authentication typography stays compact', async () => {
  const css = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  assert.match(css, /\.auth-card h1\s*\{[^}]*font-size: 24px/);
  assert.match(css, /\.auth-card \.form-field input\s*\{[^}]*font-size: 13px/);
  assert.match(css, /\.auth-card \.description\s*\{[^}]*font-size: 13px/);
});

test('forgot-password is removed from navigation and authenticator setup', async () => {
  const auth = await readFile(new URL('../src/pages/AuthPage.jsx', import.meta.url), 'utf8');
  const settings = await readFile(new URL('../src/pages/SettingsPage.jsx', import.meta.url), 'utf8');
  const routes = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(auth, /forgot-password|Forgot password/);
  assert.doesNotMatch(settings, /forgot-password|set a password first/);
  assert.match(settings, /user\.hasPassword !== false/);
  assert.doesNotMatch(routes, /forgot-password|reset-password|PasswordPage/);
});
