import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApiClient } from '../src/services/api.js';
import { createEnvironment, deleteEnvironment, exportCollection, getAdminActivity, getCollectionDocumentation, importCollection, listAdminUsers, listEnvironments, updateAdminUser, updateEnvironment } from '../src/services/platformService.js';

function mockClient() {
  const client = createApiClient();
  const calls = [];
  client.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: { success: true, data: { result: config.url } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  return { client, calls };
}

test('environment helpers forward CRUD payloads and preserve cancellation', async () => {
  const { client, calls } = mockClient();
  const controller = new AbortController();
  const data = { name: 'development', variables: [{ key: 'TOKEN', value: 'private', secret: true }] };
  assert.deepEqual(await listEnvironments({ signal: controller.signal }, client), { result: '/environments' });
  assert.equal(calls[0].signal, controller.signal);
  assert.deepEqual(await createEnvironment(data, client), { result: '/environments' });
  assert.deepEqual(JSON.parse(calls[1].data), data);
  await updateEnvironment('environment-id', data, client);
  assert.deepEqual(JSON.parse(calls[2].data), data);
  await deleteEnvironment('environment-id', client);
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [['get', '/environments'], ['post', '/environments'], ['patch', '/environments/environment-id'], ['delete', '/environments/environment-id']]);
});

test('admin helpers forward user role and disabled updates and fetch activity', async () => {
  const { client, calls } = mockClient();
  await listAdminUsers({}, client);
  await updateAdminUser('user-id', { role: 'admin', disabled: true }, client);
  await getAdminActivity({}, client);
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [['get', '/admin/users'], ['patch', '/admin/users/user-id'], ['get', '/admin/activity']]);
  assert.deepEqual(JSON.parse(calls[1].data), { role: 'admin', disabled: true });
});

test('collection helpers forward import and return export and documentation data', async () => {
  const { client, calls } = mockClient();
  const collection = { info: { name: 'Example' }, item: [] };
  await importCollection(collection, client);
  assert.deepEqual(JSON.parse(calls[0].data), { collection });
  assert.deepEqual(await exportCollection('collection-id', client), { result: '/collections/collection-id/export' });
  assert.deepEqual(await getCollectionDocumentation('collection-id', client), { result: '/collections/collection-id/documentation' });
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [['post', '/collections/import'], ['get', '/collections/collection-id/export'], ['get', '/collections/collection-id/documentation']]);
});

test('platform helpers preserve unwrapped API data', async () => {
  const client = createApiClient();
  client.defaults.adapter = async (config) => ({ data: '# Documentation', status: 200, statusText: 'OK', headers: {}, config });
  assert.equal(await getCollectionDocumentation('collection-id', client), '# Documentation');
});
