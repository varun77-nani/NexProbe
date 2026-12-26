import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApiClient } from '../src/services/api.js';
import { createEnvironment, deleteAdminCollection, deleteEnvironment, exportCollection, exportCollectionOpenApi, getAdminActivity, getAdminCollection, getCollectionDocumentation, importCollection, listAdminCollections, listAdminUsers, listEnvironments, updateAdminUser, updateEnvironment } from '../src/services/platformService.js';
import { adminCollectionTree } from '../src/utils/adminCollections.js';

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
  await exportCollectionOpenApi('collection-id', client);
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [['post', '/collections/import'], ['get', '/collections/collection-id/export'], ['get', '/collections/collection-id/documentation'], ['get', '/collections/collection-id/openapi']]);
});

test('platform helpers preserve unwrapped API data', async () => {
  const client = createApiClient();
  client.defaults.adapter = async (config) => ({ data: '# Documentation', status: 200, statusText: 'OK', headers: {}, config });
  assert.equal(await getCollectionDocumentation('collection-id', client), '# Documentation');
});

test('admin collection helpers scope requests, forward filters and preserve inspection cancellation', async () => {
  const { client, calls } = mockClient();
  const controller = new AbortController();
  await listAdminCollections({ search: 'api', userId: 'owner', sort: 'name' }, { signal: controller.signal }, client);
  await getAdminCollection('collection/id', { signal: controller.signal }, client);
  await deleteAdminCollection('collection/id', client);
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [['get', '/admin/collections'], ['get', '/admin/collections/collection%2Fid'], ['delete', '/admin/collections/collection%2Fid']]);
  assert.deepEqual(calls[0].params, { search: 'api', userId: 'owner', sort: 'name' });
  assert.equal(calls[0].signal, controller.signal);
  assert.equal(calls[1].signal, controller.signal);
});

test('admin collection inspection builds nested folder trees safely', () => {
  const folders = [{ _id: 'b', name: 'Child', parentId: 'a' }, { _id: 'a', name: 'Root' }, { _id: 'c', name: 'Missing parent', parentId: 'missing' }, { _id: 'd', name: 'Cycle', parentId: 'e' }, { _id: 'e', name: 'Cycle two', parentId: 'd' }];
  const tree = adminCollectionTree(folders);
  assert.equal(tree[0].name, 'Root');
  assert.equal(tree[0].children[0].name, 'Child');
  assert.equal(tree[1].name, 'Missing parent');
  assert.equal(tree[2].name, 'Cycle');
  assert.equal(tree[2].children[0].name, 'Cycle two');
  assert.equal(tree[2].children[0].children.length, 0);
});
