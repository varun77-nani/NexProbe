import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { Collection } from '../src/models/Collection.js';
import { RequestHistory } from '../src/models/RequestHistory.js';
import { createDashboardService } from '../src/services/dashboardService.js';

const userId = '000000000000000000000001';
const otherId = '000000000000000000000002';
const calls = [];
const sample = {
  [userId]: { history: [{ _id: 'a', method: 'GET', url: 'https://example.test', statusCode: 200, responseTime: 34, timestamp: new Date('2026-12-21T08:00:00Z') }], collections: [{ _id: 'b', name: 'Public API', description: 'Examples' }], summary: [{ totals: [{ total: 3, successful: 2, failed: 1 }], activity: [{ _id: '2026-12-21', total: 2, successful: 1, failed: 1 }, { _id: '2026-12-15', total: 1, successful: 1, failed: 0 }] }] },
  [otherId]: { history: [], collections: [], summary: [] },
};
const store = {
  async getHistorySummary(id, since) { calls.push(['summary', String(id), since]); return sample[String(id)].summary; },
  async getRecentHistory(id, limit) { calls.push(['history', String(id), limit]); return sample[String(id)].history; },
  async getCollectionCount(id) { calls.push(['count', String(id)]); return sample[String(id)].collections.length; },
  async getRecentCollections(id, limit) { calls.push(['collections', String(id), limit]); return sample[String(id)].collections; },
};
const auth = { verify: () => userId, getUser: async () => ({ id: userId, name: 'Ada' }) };
let server;
let baseUrl;

before(async () => {
  server = createApp({ getStatus: () => 'connected', auth, dashboard: createDashboardService(store) }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

test('dashboard aggregates real data and supplies all seven UTC dates', async () => {
  const service = createDashboardService(store);
  const data = await service(userId, new Date('2026-12-21T21:00:00Z'));
  assert.deepEqual(data.metrics, { total: 3, successful: 2, failed: 1, collections: 1 });
  assert.deepEqual(data.activity.map((day) => day.date), ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21']);
  assert.deepEqual(data.activity[1], { date: '2026-12-16', total: 0, successful: 0, failed: 0 });
  assert.deepEqual(data.recentHistory[0], { id: 'a', method: 'GET', url: 'https://example.test', statusCode: 200, responseTime: 34, timestamp: new Date('2026-12-21T08:00:00Z') });
  assert.equal(data.collections[0].name, 'Public API');
  assert.equal(calls.find(([kind]) => kind === 'summary')[2].toISOString(), '2026-12-15T00:00:00.000Z');
});

test('dashboard returns an empty workspace for another user', async () => {
  const data = await createDashboardService(store)(otherId);
  assert.deepEqual(data.metrics, { total: 0, successful: 0, failed: 0, collections: 0 });
  assert.deepEqual(data.recentHistory, []);
  assert.deepEqual(data.collections, []);
});

test('dashboard API is protected and returns only the authenticated user data', async () => {
  const denied = await fetch(`${baseUrl}/api/dashboard`);
  assert.equal(denied.status, 401);
  const response = await fetch(`${baseUrl}/api/dashboard`, { headers: { Authorization: 'Bearer test-token' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.data.collections[0].name, 'Public API');
  assert.equal(calls.at(-1)[1], userId);
});

test('dashboard models index user-specific activity and collections', () => {
  assert.ok(RequestHistory.schema.indexes().some(([index]) => index.userId === 1 && index.timestamp === -1));
  assert.ok(Collection.schema.indexes().some(([index]) => index.userId === 1 && index.createdAt === -1));
  assert.equal(RequestHistory.schema.path('statusCode').options.default, null);
});
