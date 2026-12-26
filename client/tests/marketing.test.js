import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const source = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('marketing routes and footer expose all legal policies without replacing app routes', async () => {
  const routes = await source('App.jsx');
  const footer = await source('components/MarketingLayout.jsx');
  for (const path of ['privacy-policy', 'cookie-policy', 'terms-and-conditions']) {
    assert.match(routes, new RegExp(`path="/${path}"`));
    assert.match(footer, new RegExp(`to="/${path}"`));
  }
  assert.match(routes, /path="\/dashboard"/);
  assert.match(routes, /path="\/workspace"/);
  assert.match(routes, /path="\/signin"/);
});

test('marketing styles scope responsive rules and preserve reduced motion', async () => {
  const styles = await source('styles/marketing.css');
  assert.match(styles, /@media \(max-width: 720px\)/);
  assert.match(styles, /@media \(max-width: 390px\)/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
  assert.match(styles, /\.landing-site \{/);
});

test('all legal routes use the shared contact section with both email links', async () => {
  const routes = await source('App.jsx');
  const legal = await source('pages/LegalPage.jsx');
  for (const type of ['privacy-policy', 'cookie-policy', 'terms-and-conditions']) {
    assert.match(routes, new RegExp(`path="/${type}" element=\\{<LegalPage type="${type}"`));
  }
  for (const email of ['anumarivarun@gmail.com', 'dheerajkotla7@gmail.com']) {
    assert.ok(legal.includes(`<a href="mailto:${email}">${email}</a>`));
  }
  assert.doesNotMatch(legal, /privacy@example\.com/);
});
