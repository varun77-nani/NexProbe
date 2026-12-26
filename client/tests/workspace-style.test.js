import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('workspace styling applies at desktop widths and stacks only on smaller screens', async () => {
  const css = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  const workspace = css.indexOf('.workspace-container');
  const responsive = css.indexOf('@media (max-width: 850px)');
  const before = css.slice(0, workspace);
  assert.ok(workspace > 0);
  assert.ok(responsive > workspace);
  assert.equal((before.match(/\{/g) || []).length, (before.match(/\}/g) || []).length);
  assert.match(css.slice(responsive), /grid-template-columns: 1fr/);
  assert.match(css.slice(workspace, responsive), /grid-template-columns: minmax\(0, 1\.1fr\) minmax\(0, 1fr\)/);
});

test('mobile navigation and history controls remain usable at narrow widths', async () => {
  const css = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  assert.match(css, /\.sidebar-backdrop\s*\{[^}]*display: none/);
  assert.match(css, /@media \(max-width: 768px\)\s*\{\s*\.sidebar-backdrop/);
  assert.match(css, /\.history-controls > select, \.history-controls > label/);
});
