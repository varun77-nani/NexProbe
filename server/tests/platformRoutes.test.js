import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';

const userId = '000000000000000000000001';
const collectionId = '000000000000000000000002';
const environmentId = '000000000000000000000003';

test('platform routes are wired, protected and return real API envelopes', async () => {
  const user = { id: userId, role: 'admin', name: 'Ada' };
  const environment = { _id: environmentId, userId, name: 'development', variables: [] };
  const collection = { _id: collectionId, name: 'API', folders: [] };
  const environments = { find: () => [environment], findOne: async (query) => query._id === environmentId ? environment : null, create: async (data) => ({ _id: environmentId, ...data }), findOneAndUpdate: async (_query, data) => ({ ...environment, ...data.$set }), deleteOne: async () => ({ deletedCount: 1 }) };
  const collections = { findOne: async () => collection, create: async (data) => ({ _id: collectionId, ...data }) };
  const requests = { find: () => [], create: async (data) => data };
  const users = { find: () => [user], findByIdAndUpdate: async (_id, data) => ({ ...user, ...data.$set }) };
  const activities = { find: () => [], create: async () => {} };
  const server = createApp({ getStatus: () => 'connected', auth: { verify: () => userId, getUser: async () => user }, platform: { environments, collections, requests, users, activities }, requests: { execute: async () => ({ status: 200, body: 'ok', headers: {} }) } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const call = (path, method = 'GET', body, authorized = true) => fetch(`http://127.0.0.1:${server.address().port}/api${path}`, { method, headers: { ...(authorized && { Authorization: 'Bearer token' }), ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
  try {
    assert.equal((await call('/environments', 'GET', undefined, false)).status, 401);
    assert.equal((await call('/environments')).status, 200);
    assert.equal((await call('/environments', 'POST', { name: 'testing' })).status, 201);
    assert.equal((await call(`/environments/${environmentId}`, 'PATCH', { name: 'production' })).status, 200);
    assert.equal((await call(`/environments/${environmentId}`, 'DELETE')).status, 200);
    assert.equal((await call('/admin/users')).status, 200);
    assert.equal((await call('/admin/activity')).status, 200);
    assert.equal((await call(`/admin/users/${userId}`, 'PATCH', { role: 'admin' })).status, 200);
    assert.equal((await call(`/collections/${collectionId}/export`)).status, 200);
    assert.equal((await call(`/collections/${collectionId}/documentation`)).status, 200);
    assert.equal((await call(`/collections/${collectionId}/openapi`, 'GET', undefined, false)).status, 401);
    const openApi = await call(`/collections/${collectionId}/openapi`);
    assert.equal(openApi.status, 200);
    assert.equal((await openApi.json()).data.openapi, '3.0.3');
    const postman = { info: { name: 'Imported', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' }, item: [] };
    assert.equal((await call('/collections/import', 'POST', { collection: postman })).status, 201);
    const performance = await call('/requests/performance', 'POST', { method: 'GET', url: 'https://example.test', iterations: 2, concurrency: 1 });
    assert.equal(performance.status, 200);
    assert.equal((await performance.json()).data.successful, 2);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
