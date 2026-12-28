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
  const contact = await source('components/ContactLinks.jsx');
  for (const type of ['privacy-policy', 'cookie-policy', 'terms-and-conditions']) {
    assert.match(routes, new RegExp(`path="/${type}" element=\\{<LegalPage type="${type}"`));
  }
  for (const email of ['anumarivarun@gmail.com', 'dheerajkotla7@gmail.com']) {
    assert.ok(contact.includes(email));
  }
  assert.match(legal, /<ContactLinks\s*\/>/);
  assert.match(contact, /href=\{`mailto:\$\{email\}`\}/);
  assert.doesNotMatch(legal, /privacy@example\.com/);
});

test('contact is public and linked from the header, footer and dedicated page', async () => {
  const routes = await source('App.jsx');
  const layout = await source('components/MarketingLayout.jsx');
  const page = await source('pages/ContactPage.jsx');
  assert.match(routes, /path="\/contact" element=\{<ContactPage\s*\/>\}/);
  assert.equal((layout.match(/to="\/contact"/g) || []).length, 2);
  assert.match(page, /<h1 id="contact-title">Get in touch<\/h1>/);
  assert.match(page, /<ContactLinks showPhones\s*\/>/);
  assert.match(page, /className="contact-panel"/);
  assert.match(page, /<MarketingHeader showAccount=\{false\}/);
  assert.match(page, /<MarketingFooter showAccount=\{false\}/);
  assert.match(page, /Send Message/);
  assert.match(page, /sendContact/);
  assert.doesNotMatch(page, /to="\/signin"|to="\/signup"|\/documentation/);
  const styles = await source('styles/marketing.css');
  assert.match(styles, /\.contact-panel \{[^}]*grid-template-columns: minmax\(0, \.78fr\) minmax\(0, 1\.22fr\)/);
  assert.match(styles, /\.contact-panel \{ grid-template-columns: 1fr/);
});

test('about remains public while documentation pages and footer links are removed', async () => {
  const routes = await source('App.jsx');
  const header = await source('components/MarketingLayout.jsx');
  const about = await source('pages/InfoPage.jsx');
  const landing = await source('pages/LandingPage.jsx');
  assert.match(routes, /path="\/about"/);
  assert.match(header, /to="\/about"/);
  assert.match(header, /pathname !== '\/' && <Link to="\/about#session-management">/);
  assert.doesNotMatch(routes, /path="\/(documentation|testing-documentation)"/);
  assert.doesNotMatch(header, /Website documentation|Testing documentation|to="\/documentation"/);
  assert.match(about, /id: 'session-management'/);
  assert.match(about, /id: 'how-it-works'/);
  assert.doesNotMatch(about, /pm\.test/);
  assert.match(landing, /to="\/about#how-it-works"/);
});

test('theme and current session controls are wired to shared state and sign-out', async () => {
  const theme = await source('components/ThemeToggle.jsx');
  const settings = await source('pages/SettingsPage.jsx');
  const auth = await source('pages/AuthPage.jsx');
  const context = await source('context/ThemeContext.jsx');
  assert.match(theme, /changeTheme\(event.target.value\)/);
  assert.match(theme, /value="system"/);
  assert.match(settings, /Sign out of this browser/);
  assert.match(settings, /logout\(\); navigate\('\/signin'/);
  assert.match(settings, /<ThemeToggle showSystem/);
  assert.match(auth, /to="\/terms-and-conditions"/);
  assert.match(auth, /to="\/privacy-policy"/);
  assert.match(context, /setSystemTheme\(resolveTheme\('system'\)\)/);
});
