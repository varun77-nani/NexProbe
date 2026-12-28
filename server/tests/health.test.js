import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

let server;
let baseUrl;
let database = 'connected';

before(async () => {
  server = createApp({
    getStatus: () => database,
    clientUrl: 'http://localhost:5173',
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

test('health reports a connected database', async () => {
  database = 'connected';
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://localhost:5173' },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.deepEqual(await response.json(), {
    success: true, data: { status: 'ok', database: 'connected' },
  });
});

test('health reports readiness failure without exposing configuration', async () => {
  database = 'disconnected';
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    success: false, data: { status: 'degraded', database: 'disconnected' },
  });
});

test('unknown API routes return a consistent error', async () => {
  const response = await fetch(`${baseUrl}/api/missing`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { success: false, message: 'Route not found.' });
});

test('CORS does not authorize an unconfigured origin', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://untrusted.example' },
  });

  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('development CORS allows the equivalent loopback frontend origin', async () => {
  const response = await fetch(`${baseUrl}/api/health`, { headers: { Origin: 'http://127.0.0.1:5173' } });
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');
});

test('same-origin production serves the frontend without hiding API errors', async () => {
  const staticDir = await mkdtemp(join(tmpdir(), 'nexprobe-static-'));
  await mkdir(join(staticDir, 'assets'));
  await writeFile(join(staticDir, 'index.html'), '<!doctype html><title>NexProbe fixture</title>');
  await writeFile(join(staticDir, 'assets', 'app.js'), 'fixture');
  const app = createApp({ getStatus: () => 'connected', staticDir }).listen(0, '127.0.0.1');
  await once(app, 'listening');
  const base = `http://127.0.0.1:${app.address().port}`;
  try {
    assert.equal((await fetch(`${base}/`)).status, 200);
    assert.match(await (await fetch(`${base}/signin`)).text(), /NexProbe fixture/);
    assert.equal(await (await fetch(`${base}/assets/app.js`)).text(), 'fixture');
    const missing = await fetch(`${base}/api/missing`);
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { success: false, message: 'Route not found.' });
    assert.equal((await fetch(`${base}/api/health`)).status, 200);
  } finally {
    await new Promise((resolve) => app.close(resolve));
    await rm(staticDir, { recursive: true, force: true });
  }
});

test('removed password reset endpoints are unavailable', async () => {
  const app = createApp({ getStatus: () => 'connected' }).listen(0, '127.0.0.1');
  await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${app.address().port}/api/auth`;
    assert.equal((await fetch(`${base}/forgot-password/status`)).status, 404);
    assert.equal((await fetch(`${base}/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 404);
    assert.equal((await fetch(`${base}/reset-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 404);
  } finally { await new Promise((resolve) => app.close(resolve)); }
});

test('internal errors log route and safe error details without exposing secrets', () => {
  const original = console.error;
  const logs = [];
  const response = { status(value) { this.value = value; return this; }, json(value) { return value; } };
  console.error = (...args) => logs.push(args);
  try {
    const error = new Error('Database failed with password=private-token');
    const result = errorHandler(error, { method: 'GET', originalUrl: '/api/collections?token=private-token' }, response);
    assert.equal(response.value, 500);
    assert.deepEqual(result, { success: false, message: 'Internal server error.' });
    assert.equal(logs[0][1].path, '/api/collections');
    assert.equal(logs[0][1].method, 'GET');
    assert.match(logs[0][1].message, /password=\[redacted\]/);
    assert.doesNotMatch(JSON.stringify(logs), /private-token/);
  } finally { console.error = original; }
});
