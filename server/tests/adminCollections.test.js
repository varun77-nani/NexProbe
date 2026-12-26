import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { createPlatformHandlers } from '../src/controllers/platformController.js';

const adminId = '000000000000000000000001';
const ownerId = '000000000000000000000002';
const otherId = '000000000000000000000003';
const collectionId = '000000000000000000000004';
const secondId = '000000000000000000000005';
const folderId = '000000000000000000000006';
const requestId = '000000000000000000000007';
const actor = { id: adminId, role: 'admin' };
const regular = { id: ownerId, role: 'user' };
const res = () => ({ status(code) { this.statusCode = code; return this; }, json(data) { return data; } });

function fixture() {
  const collections = [{ _id: collectionId, userId: ownerId, name: 'Payments', description: 'API endpoints', createdAt: '2026-01-02', folders: [{ _id: folderId, name: 'Orders', parentId: null }] }, { _id: secondId, userId: otherId, name: 'Public', description: 'Other collection', createdAt: '2026-01-01', folders: [] }];
  const requests = [{ _id: requestId, collectionId, userId: ownerId, folderId, name: 'Create payment', method: 'POST', url: 'https://example.test/pay?token=hidden', headers: { Accept: 'application/json', Authorization: 'Bearer hidden' }, params: { page: '1', token: 'hidden' }, authentication: { type: 'bearer', bearer: 'hidden' }, bodyType: 'json', description: 'Visible description' }];
  const users = [{ _id: ownerId, name: 'Ada', email: 'ada@example.test' }, { _id: otherId, name: 'Grace', email: 'grace@example.test' }];
  const activity = [];
  const calls = [];
  const stores = {
    collections: {
      find(filter) {
        calls.push(['list', filter]);
        const values = collections.filter((item) => (!filter.userId || item.userId === filter.userId) && (!filter.$or || filter.$or.some((condition) => condition.name ? condition.name.test(item.name) : condition.description ? condition.description.test(item.description) : condition.userId.$in.includes(item.userId))));
        return { sort(order) { return values.sort((a,b) => order.name ? a.name.localeCompare(b.name) : order.createdAt === 1 ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)); } };
      },
      async findOne(filter) { return collections.find((item) => item._id === filter._id) || null; },
      async deleteOne(filter) { calls.push(['delete', filter]); const index = collections.findIndex((item) => item._id === filter._id && item.userId === filter.userId); if (index < 0) return { deletedCount: 0 }; collections.splice(index, 1); return { deletedCount: 1 }; },
    },
    requests: {
      find(filter) { calls.push(['requests', filter]); return requests.filter((item) => filter.collectionId?.$in ? filter.collectionId.$in.includes(item.collectionId) : item.collectionId === filter.collectionId && item.userId === filter.userId); },
      async updateMany(filter, update) { calls.push(['detach', filter, update]); for (const item of requests) if (item.collectionId === filter.collectionId && item.userId === filter.userId) Object.assign(item, update.$set); },
    },
    users: { find(filter) { const data = filter._id ? users.filter((item) => filter._id.$in.includes(item._id)) : users.filter((item) => filter.$or.some((value) => value.name ? value.name.test(item.name) : value.email.test(item.email))); return data; } },
    activities: { async create(data) { activity.push(data); } },
  };
  return { stores, collections, requests, users, activity, calls, handlers: createPlatformHandlers(stores) };
}

test('admin collection list and detail include ownership and folders without exposing request credentials', async () => {
  const f = fixture();
  const list = await f.handlers.adminCollections({ user: actor, query: {} }, res());
  assert.deepEqual(list.data.map((item) => [item.name, item.owner.name, item.requestCount]), [['Payments', 'Ada', 1], ['Public', 'Grace', 0]]);
  assert.equal((await f.handlers.adminCollections({ user: actor, query: { search: 'grace@' } }, res())).data[0].name, 'Public');
  assert.equal((await f.handlers.adminCollections({ user: actor, query: { userId: ownerId, search: 'Payments' } }, res())).data.length, 1);
  assert.equal((await f.handlers.adminCollections({ user: actor, query: { sort: 'name' } }, res())).data[0].name, 'Payments');
  const detail = await f.handlers.adminCollection({ user: actor, params: { id: collectionId } }, res());
  assert.equal(detail.data.owner.email, 'ada@example.test');
  assert.equal(detail.data.folders[0].name, 'Orders');
  assert.deepEqual(detail.data.requests[0].headers, { Accept: 'application/json' });
  assert.deepEqual(detail.data.requests[0].params, { page: '1' });
  assert.equal(detail.data.requests[0].url, 'https://example.test/pay');
  assert.equal(detail.data.requests[0].authentication, 'bearer');
  assert.equal('bearer' in detail.data.requests[0], false);
  assert.equal(f.activity[0].action, 'admin.collection.view');
  f.requests[0].authentication = { type: 'api-key', apiKeyName: 'X-Custom', apiKeyLocation: 'query', apiKeyValue: 'hidden' };
  f.requests[0].url = 'https://example.test/pay?X-Custom=hidden';
  f.requests[0].params = { 'X-Custom': 'hidden', page: '1' };
  const apiKey = await f.handlers.adminCollection({ user: actor, params: { id: collectionId } }, res());
  assert.equal(apiKey.data.requests[0].url, 'https://example.test/pay');
  assert.deepEqual(apiKey.data.requests[0].params, { page: '1' });
  await assert.rejects(f.handlers.adminCollections({ user: actor, query: { sort: 'invalid' } }, res()), (error) => error.status === 400);
  await assert.rejects(f.handlers.adminCollection({ user: actor, params: { id: 'invalid' } }, res()), (error) => error.status === 400);
});

test('admin deletion preserves owner requests and records actor, owner and collection details', async () => {
  const f = fixture();
  assert.deepEqual(await f.handlers.adminDeleteCollection({ user: actor, params: { id: collectionId } }, res()), { success: true });
  assert.equal(f.collections.length, 1);
  assert.equal(f.requests[0].collectionId, null);
  assert.equal(f.requests[0].folderId, null);
  assert.equal(f.requests[0].userId, ownerId);
  assert.deepEqual(f.calls.find(([action]) => action === 'detach'), ['detach', { collectionId, userId: ownerId }, { $set: { collectionId: null, folderId: null } }]);
  assert.deepEqual(f.activity[0], { userId: adminId, action: 'admin.collection.delete', targetId: collectionId, details: { collectionName: 'Payments', ownerId, folderCount: 1, requestCount: 1 } });
  await assert.rejects(f.handlers.adminDeleteCollection({ user: actor, params: { id: collectionId } }, res()), (error) => error.status === 404);
  assert.equal(f.activity.length, 1);
});

test('every administrative collection operation rejects regular and unauthenticated users', async () => {
  const f = fixture();
  for (const method of ['adminCollections', 'adminCollection', 'adminDeleteCollection']) {
    for (const user of [regular, undefined]) await assert.rejects(f.handlers[method]({ user, params: { id: collectionId }, query: {} }, res()), (error) => error.status === (user ? 403 : 401));
  }
  assert.deepEqual(f.calls, []);
});

test('admin collection HTTP routes enforce authorization and return consistent API envelopes', async () => {
  const f = fixture();
  const server = createApp({ getStatus: () => 'connected', auth: { verify: (token) => token === 'admin' ? adminId : ownerId, getUser: async (id) => id === adminId ? actor : regular }, platform: f.stores }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const call = (path, method = 'GET', token) => fetch(`http://127.0.0.1:${server.address().port}/api/admin/collections${path}`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  try {
    for (const path of ['', `/${collectionId}`]) {
      assert.equal((await call(path)).status, 401);
      assert.equal((await call(path, 'GET', 'regular')).status, 403);
    }
    assert.equal((await call(`/${collectionId}`, 'DELETE', 'regular')).status, 403);
    assert.equal((await call('', 'GET', 'admin')).status, 200);
    const detail = await call(`/${collectionId}`, 'GET', 'admin');
    assert.equal(detail.status, 200);
    assert.equal((await detail.json()).data.requests.length, 1);
    assert.equal((await call(`/${collectionId}`, 'DELETE', 'admin')).status, 200);
    assert.equal((await call(`/${collectionId}`, 'GET', 'admin')).status, 404);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
