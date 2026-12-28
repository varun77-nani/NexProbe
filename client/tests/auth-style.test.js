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

test('sign-in and registration share a full-page split layout with a visual', async () => {
  const auth = await readFile(new URL('../src/pages/AuthPage.jsx', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  assert.match(auth, /className="auth-layout auth-layout-split"/);
  assert.match(auth, /<AuthVisual\s*\/>/);
  assert.match(auth, /to="\/contact"/);
  assert.match(css, /\.auth-layout-split\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)/);
  assert.match(css, /\.auth-layout-split\s*\{\s*grid-template-columns: 1fr/);
});

test('authentication uses the API workspace visual without changing explicit policy consent', async () => {
  const auth = await readFile(new URL('../src/pages/AuthPage.jsx', import.meta.url), 'utf8');
  const visual = await readFile(new URL('../src/components/AuthVisual.jsx', import.meta.url), 'utf8');
  const illustration = await readFile(new URL('../src/components/ApiIllustration.jsx', import.meta.url), 'utf8');
  assert.match(auth, /Get Started Now/);
  assert.match(auth, /explicitly accept them after sign-in/);
  assert.match(visual, /<ApiIllustration\s*\/>/);
  assert.match(illustration, /aria-label="Illustration of an API request and response"/);
  assert.doesNotMatch(visual, /botanical|\.jpg/);
});

test('sign-in and sign-up buttons center their text without an arrow', async () => {
  const auth = await readFile(new URL('../src/pages/AuthPage.jsx', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  assert.match(auth, /register \? 'Sign up' : 'Sign in'/);
  assert.doesNotMatch(auth, /ArrowRight/);
  assert.match(css, /\.auth-content \.auth-card \.auth-submit\s*\{[^}]*justify-content: center;[^}]*text-align: center/);
});
