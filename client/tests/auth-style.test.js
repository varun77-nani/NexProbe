import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('authentication typography stays compact across sign-in and password pages', async () => {
  const css = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  assert.match(css, /\.auth-card h1\s*\{[^}]*font-size: 24px/);
  assert.match(css, /\.auth-card \.form-field input\s*\{[^}]*font-size: 13px/);
  assert.match(css, /\.auth-card \.description\s*\{[^}]*font-size: 13px/);
});
