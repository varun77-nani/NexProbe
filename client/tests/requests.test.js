import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api } from '../src/services/api.js';
import { duplicateSavedRequest, executeRequest, getRequestHistory, getRequestHistoryDetail, listSavedRequests, updateSavedRequest } from '../src/services/requestService.js';

test('workspace service forwards all configuration and unwraps API envelopes', async () => {
  const original = api.defaults.adapter;
  const calls = [];
  api.defaults.adapter = async (config) => {
    calls.push(config);
    const data = config.url === '/requests/execute' ? { status: 200, body: 'ok' } : [];
    return { data: { success: true, data }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const result = await executeRequest('POST', 'https://example.test', { Accept: 'application/json' }, [{ key: 'name', value: 'Ada' }], { page: '2' }, 'form-urlencoded', { type: 'basic', basicUsername: 'Ada' });
    assert.deepEqual(result, { status: 200, body: 'ok' });
    assert.equal(calls[0].timeout, 45000);
    assert.deepEqual(JSON.parse(calls[0].data), { method: 'POST', url: 'https://example.test', headers: { Accept: 'application/json' }, body: [{ key: 'name', value: 'Ada' }], params: { page: '2' }, bodyType: 'form-urlencoded', authentication: { type: 'basic', basicUsername: 'Ada' } });
    assert.deepEqual(await listSavedRequests('collection'), []);
    assert.deepEqual(calls[1].params, { collectionId: 'collection' });
    assert.deepEqual(await getRequestHistory(10), []);
    assert.deepEqual(calls[2].params, { limit: 10 });
  } finally { api.defaults.adapter = original; }
});

test('moving a saved request sends the destination collection and folder to the existing API', async () => {
  const original = api.defaults.adapter;
  let call;
  api.defaults.adapter = async (config) => {
    call = config;
    return { data: { success: true, data: { _id: 'request', collectionId: 'target', folderId: null } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    assert.deepEqual(await updateSavedRequest('request', { collectionId: 'target', folderId: null }), { _id: 'request', collectionId: 'target', folderId: null });
    assert.equal(call.method, 'patch');
    assert.equal(call.url, '/requests/request');
    assert.deepEqual(JSON.parse(call.data), { collectionId: 'target', folderId: null });
  } finally { api.defaults.adapter = original; }
});

test('duplicating a collection request preserves assertions, test scripts and documentation', async () => {
  const original = api.defaults.adapter;
  let call;
  api.defaults.adapter = async (config) => {
    call = config;
    return { data: { success: true, data: { _id: 'copy' } }, status: 201, statusText: 'Created', headers: {}, config };
  };
  try {
    const request = { name: 'Original', method: 'POST', url: 'https://example.test', bodyType: 'json', assertions: [{ source: 'status', expected: 200 }], script: 'pm.test("ok", () => {});', description: 'Request documentation' };
    assert.deepEqual(await duplicateSavedRequest(request, 'collection', 'folder', 'Copy'), { _id: 'copy' });
    const payload = JSON.parse(call.data);
    assert.equal(payload.name, 'Copy');
    assert.equal(payload.collectionId, 'collection');
    assert.equal(payload.folderId, 'folder');
    assert.deepEqual(payload.assertions, request.assertions);
    assert.equal(payload.script, request.script);
    assert.equal(payload.description, request.description);
  } finally { api.defaults.adapter = original; }
});

test('history detail requests are owner-scoped and list requests can omit credentials', async () => {
  const original = api.defaults.adapter;
  const calls = [];
  api.defaults.adapter = async (config) => { calls.push(config); return { data: { success: true, data: {} }, status: 200, statusText: 'OK', headers: {}, config }; };
  try {
    await getRequestHistory(20, { configuration: false });
    await getRequestHistoryDetail('entry/id');
    assert.deepEqual(calls[0].params, { limit: 20, configuration: false });
    assert.equal(calls[1].url, '/history/entry%2Fid');
  } finally { api.defaults.adapter = original; }
});
