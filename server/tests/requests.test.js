import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import http from 'node:http';
import { buildRequest, executeRequest, inspectResponseBody, isPrivateIP, resolveAndValidateHost, validateURL, validateXml } from '../src/services/requestExecutor.js';
import { createRequestHandlers } from '../src/controllers/requestController.js';
import { createCollectionHandlers } from '../src/controllers/collectionController.js';
import { SavedRequest } from '../src/models/SavedRequest.js';
import { createRateLimiter } from '../src/middleware/rateLimit.js';
import { reveal } from '../src/services/credentialService.js';
import { createApp } from '../src/app.js';

const userId = '000000000000000000000001';

test('request execution blocks private, reserved and mapped addresses', async () => {
  for (const value of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '169.254.169.254', '100.64.0.1', '192.168.1.1', '224.0.0.1', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '2001:db8::1']) assert.equal(isPrivateIP(value), true, value);
  assert.equal(isPrivateIP('8.8.8.8'), false);
  assert.equal(isPrivateIP('2606:4700:4700::1111'), false);
  assert.throws(() => validateURL('http://127.0.0.1'), /private/);
  assert.throws(() => validateURL('http://user:password@example.com'), /credentials/);
  await assert.rejects(resolveAndValidateHost('example.test', async () => [{ address: '8.8.8.8' }, { address: '127.0.0.1' }]), /private/);
});

test('query parameters, basic and API key authentication, JSON and form data are prepared', () => {
  const request = buildRequest({ method: 'POST', url: 'https://example.test/api', params: { page: '2' }, headers: { 'X-Test': 'yes' }, body: '{"a":1}', authentication: { type: 'basic', basicUsername: 'user', basicPassword: 'pass' } });
  assert.equal(request.url.search, '?page=2');
  assert.equal(request.headers.Authorization, 'Basic dXNlcjpwYXNz');
  assert.equal(request.headers['Content-Type'], 'application/json');
  assert.equal(request.data, '{"a":1}');
  const apiKey = buildRequest({ method: 'GET', url: 'https://example.test', authentication: { type: 'api-key', apiKeyLocation: 'query', apiKeyName: 'token', apiKeyValue: 'value' } });
  assert.equal(apiKey.url.searchParams.get('token'), 'value');
  const form = buildRequest({ method: 'POST', url: 'https://example.test', bodyType: 'form-urlencoded', body: [{ key: 'name', value: 'Ada Lovelace' }] });
  assert.equal(form.data, 'name=Ada+Lovelace');
  const multipart = buildRequest({ method: 'POST', url: 'https://example.test', bodyType: 'form-data', body: [{ key: 'name', value: 'Ada' }, { key: 'file', value: { file: { name: 'hello.txt', type: 'text/plain', data: Buffer.from('hello').toString('base64') } } }] });
  assert.match(multipart.data.toString(), /filename="hello.txt"/);
  assert.match(multipart.data.toString(), /hello/);
  assert.throws(() => buildRequest({ method: 'POST', url: 'https://example.test', body: '{invalid' }), /JSON/);
  assert.throws(() => buildRequest({ method: 'GET', url: 'https://example.test', headers: { Host: '127.0.0.1' } }), /not allowed/);
});

test('request listing survives unreadable saved credentials and warns the owner', async () => {
  const data = { _id: 'request', name: 'Existing', method: 'GET', url: 'https://example.test', headers: { Authorization: 'enc:v1:invalid', Accept: 'application/json' }, authentication: { type: 'bearer', bearer: 'enc:v1:invalid' }, body: '{"token":"plain raw JSON"}' };
  const handlers = createRequestHandlers({ requests: { find: () => ({ sort: async () => [data] }) } });
  const result = await handlers.list({ user: { id: userId }, query: {} }, { json: (value) => value });
  assert.equal(result.data[0].headers.Authorization, '');
  assert.equal(result.data[0].authentication.bearer, '');
  assert.equal(result.data[0].headers.Accept, 'application/json');
  assert.equal(result.data[0].body, '{"token":"plain raw JSON"}');
  assert.match(result.data[0].credentialWarning, /Re-enter/);
});

test('imported Postman file placeholders cannot be sent as empty files', () => {
  const request = { method: 'POST', url: 'https://example.test', bodyType: 'form-data', body: [{ key: 'file', value: { file: { name: 'data.csv', type: 'text/csv', data: '', missing: true } } }] };
  assert.throws(() => buildRequest(request), /Multipart file is missing/);
  const attached = structuredClone(request);
  attached.body[0].value.file = { name: 'data.csv', type: 'text/csv', data: Buffer.from('a,b').toString('base64'), missing: false };
  assert.match(buildRequest(attached).data.toString(), /a,b/);
});

test('response validation reports malformed JSON/XML and accepts valid declared bodies', () => {
  assert.deepEqual(inspectResponseBody('{"ok":true}', { 'content-type': 'application/problem+json; charset=utf-8' }), { format: 'json', valid: true });
  assert.equal(inspectResponseBody('{broken', { 'content-type': 'application/json' }).valid, false);
  assert.equal(inspectResponseBody('<root><item/></root>', { 'content-type': 'application/xml' }).valid, true);
  assert.equal(inspectResponseBody('<root><item></root>', { 'content-type': 'text/xml' }).valid, false);
  assert.equal(inspectResponseBody('<html>', { 'content-type': 'text/html' }), null);
});

test('XML request validation rejects unmatched markup and malformed attributes', () => {
  for (const body of ['<a></a><', '<a key=value/>', '<a key="x" key="y"/>', '<a>&unknown;</a>', '<!DOCTYPE a [<!ENTITY known "value">]><a>&unknown;</a>', '<!DOCTYPE a><b/>', '<a>&#0;</a>', '<a>]]></a>']) assert.throws(() => validateXml(body), /XML/);
  for (const body of ['<?xml version="1.0"?><a key="x">ok</a>', '<!DOCTYPE a [<!ENTITY x "ok">]><a>&x;</a>', '<a><![CDATA[<not-markup>]]></a>']) assert.doesNotThrow(() => validateXml(body));
});

test('execution returns a real HTTP response and handles safe and unsafe redirects', async () => {
  const server = http.createServer((request, response) => {
    if (request.url === '/redirect') { response.writeHead(302, { Location: '/ok' }); response.end(); return; }
    if (request.url === '/private') { response.writeHead(302, { Location: 'http://127.0.0.1/' }); response.end(); return; }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ host: request.headers.host, url: request.url }));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const allowed = async () => [{ address: '93.184.216.34' }];
  const transport = { http: { request: (options, callback) => http.request({ ...options, hostname: '127.0.0.1' }, callback) } };
  const publicUrl = `http://example.test:${server.address().port}`;
  try {
    const response = await executeRequest('GET', `${publicUrl}/ok`, {}, null, 2000, { lookup: allowed, transport });
    assert.equal(response.status, 200);
    assert.equal(JSON.parse(response.body).host, `example.test:${server.address().port}`);
    const redirected = await executeRequest('GET', `${publicUrl}/redirect`, {}, null, 2000, { lookup: allowed, transport });
    assert.equal(JSON.parse(redirected.body).url, '/ok');
    await assert.rejects(executeRequest('GET', `${publicUrl}/private`, {}, null, 2000, { lookup: allowed, transport }), /private/);
    await assert.rejects(executeRequest('GET', origin), /private/);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('execution failures are recorded without credentials and success is returned in a consistent envelope', async () => {
  const records = [];
  const handlers = createRequestHandlers({ history: { create: async (record) => records.push(record) }, execute: async () => { throw new Error('Request failed: offline'); } });
  const response = { json: (data) => data };
  await assert.rejects(handlers.execute({ user: { id: userId }, body: { method: 'GET', url: 'https://example.test', headers: { Authorization: 'Bearer secret', Accept: 'application/json' }, params: { token: 'hidden', page: '1' } } }, response), /offline/);
  assert.equal(records[0].userId, userId);
  assert.equal(records[0].statusCode, null);
  assert.deepEqual(records[0].request.headers, { Accept: 'application/json' });
  assert.deepEqual(records[0].request.params, { page: '1' });
  const success = createRequestHandlers({ history: { create: async () => {} }, execute: async () => ({ status: 200, body: 'ok' }) });
  assert.deepEqual(await success.execute({ user: { id: userId }, body: { method: 'GET', url: 'https://example.test' } }, response), { success: true, data: { status: 200, body: 'ok' } });
});

test('history encrypts and restores the complete request only for its owner', async () => {
  const records = [];
  const config = {
    method: 'POST',
    url: 'https://example.test/items?token=url-secret',
    params: { page: '2', token: 'query-secret' },
    headers: { Accept: 'application/json', Authorization: 'Bearer header-secret' },
    body: [
      { key: 'upload', value: { file: { name: 'report.csv', type: 'text/csv', data: 'file-secret', missing: false } } },
      { key: 'password', value: 'body-secret' },
    ],
    bodyType: 'form-data',
    authentication: { type: 'bearer', bearer: 'auth-secret' },
    assertions: [{ source: 'status', expected: 201 }],
    script: 'pm.test("created", () => {});',
    description: 'Create item',
    environmentId: '000000000000000000000004'
  };
  const executor = createRequestHandlers({
    history: { create: async (record) => records.push(record) },
    environments: { findOne: async (query) => query.userId === userId ? { variables: [] } : null },
    execute: async () => ({ status: 201, body: '{"id":1}', headers: { 'content-type': 'application/json' } }),
  });
  await executor.execute({ user: { id: userId }, body: config }, { json: (data) => data });
  assert.equal(records[0].url.includes('url-secret'), false);
  assert.equal(records[0].request.configuration.includes('auth-secret'), false);
  assert.equal(records[0].request.configuration.includes('body-secret'), false);
  assert.equal(records[0].request.configuration.includes('file-secret'), false);
  assert.deepEqual(JSON.parse(reveal(records[0].request.configuration)), config);

  const historyHandlers = createRequestHandlers({ history: { find(filter) {
    assert.deepEqual(filter, { userId });
    return { sort() { return this; }, limit() { return records; } };
  } } });
  const result = await historyHandlers.history({ user: { id: userId }, query: { limit: '10' } }, { json: (data) => data });
  assert.deepEqual(result.data[0].request, config);
});

test('history list can omit secrets while a scoped detail endpoint restores the complete request', async () => {
  const record = { _id: '000000000000000000000008', method: 'GET', url: 'https://example.test', request: { headers: { Accept: 'application/json' }, configuration: 'enc:v1:invalid' } };
  const calls = [];
  const handlers = createRequestHandlers({ history: {
    find(filter) { calls.push(filter); return { sort() { return this; }, limit() { return [record]; } }; },
    async findOne(filter) { calls.push(filter); return filter.userId === userId ? record : null; },
  } });
  const response = { json: (data) => data };
  const list = await handlers.history({ user: { id: userId }, query: { configuration: 'false' } }, response);
  assert.equal(list.data[0].request.configuration, undefined);
  assert.equal(list.data[0].restorable, true);
  const detail = await handlers.historyDetail({ user: { id: userId }, params: { id: record._id } }, response);
  assert.equal(detail.data.restorationUnavailable, true);
  assert.deepEqual(detail.data.request, { headers: { Accept: 'application/json' } });
  assert.deepEqual(calls[1], { _id: record._id, userId });
  await assert.rejects(handlers.historyDetail({ user: { id: '000000000000000000000009' }, params: { id: record._id } }, response), (error) => error.status === 404);
});

test('history redacts custom API-key query parameters while retaining the encrypted configuration', async () => {
  const records = [];
  const handlers = createRequestHandlers({ history: { create: async (value) => records.push(value) }, execute: async () => ({ status: 200, body: '' }) });
  const config = { method: 'GET', url: 'https://example.test/?custom=hidden', params: { custom: 'hidden', page: '1' }, authentication: { type: 'api-key', apiKeyName: 'custom', apiKeyValue: 'hidden', apiKeyLocation: 'query' } };
  await handlers.execute({ user: { id: userId }, body: config }, { json: (data) => data });
  assert.equal(records[0].url, 'https://example.test/');
  assert.deepEqual(records[0].request.params, { page: '1' });
  assert.deepEqual(JSON.parse(reveal(records[0].request.configuration)), config);
});

test('history sorting and date filters apply on the backend', async () => {
  let filter;
  let sort;
  const handlers = createRequestHandlers({ history: { find(value) { filter = value; return { sort(value) { sort = value; return this; }, limit() { return []; } }; } } });
  await handlers.history({ user: { id: userId }, query: { sort: 'oldest', from: '2026-12-01', to: '2026-12-26', method: 'post' } }, { json: (data) => data });
  assert.deepEqual(sort, { timestamp: 1 });
  assert.equal(filter.method, 'POST');
  assert.equal(filter.timestamp.$gte.toISOString(), '2026-12-01T00:00:00.000Z');
  assert.equal(filter.timestamp.$lte.toISOString(), '2026-12-26T23:59:59.999Z');
});

test('history detail HTTP route returns owner snapshots and rejects other users', async () => {
  const id = '000000000000000000000008';
  const other = '000000000000000000000009';
  const record = { _id: id, method: 'GET', url: 'https://example.test', request: { bodyType: 'json' } };
  const history = { async findOne(filter) { return filter.userId === userId ? record : null; } };
  const handlers = createRequestHandlers({ history });
  const server = createApp({ getStatus: () => 'connected', auth: { verify: (token) => token === 'owner' ? userId : other, getUser: async (id) => ({ id }) }, requests: { history } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const call = (token) => fetch(`http://127.0.0.1:${server.address().port}/api/history/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    assert.equal((await call()).status, 401);
    assert.equal((await call('other')).status, 404);
    const result = await call('owner');
    assert.equal(result.status, 200);
    assert.equal((await result.json()).data.request.bodyType, 'json');
    assert.equal((await handlers.historyDetail({ user: { id: userId }, params: { id } }, { json: (data) => data })).data.restorable, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('collections scope lookups by user and detach requests instead of deleting them', async () => {
  const calls = [];
  const collection = { _id: 'a' };
  const handlers = createCollectionHandlers({ collections: { findOne: async (query) => { calls.push(query); return collection; }, deleteOne: async (query) => calls.push(query) }, requests: { updateMany: async (...args) => calls.push(args) } });
  const response = { json: (data) => data };
  assert.deepEqual(await handlers.remove({ user: { id: userId }, params: { id: userId } }, response), { success: true });
  assert.equal(calls[0].userId, userId);
  assert.deepEqual(calls[1][1], { $set: { collectionId: null, folderId: null } });
});

test('adding folders keeps existing folder IDs valid when detaching deleted folders', async () => {
  const folderId = '000000000000000000000002';
  const collection = { _id: userId, folders: [{ _id: folderId, name: 'Existing', parentId: null }], async save() {} };
  let filter;
  const handlers = createCollectionHandlers({
    collections: { findOne: async () => collection },
    requests: { updateMany: async (value) => { filter = value; SavedRequest.find(value).cast(SavedRequest); } },
  });
  const folders = [...collection.folders, { name: 'New folder', parentId: null }];
  const response = await handlers.update({ user: { id: userId }, params: { id: userId }, body: { folders } }, { json: (data) => data });
  assert.deepEqual(filter.folderId.$nin, [folderId]);
  assert.equal(response.data.folders[1].name, 'New folder');
});

test('rate limiting exposes a retry delay and resets after the window', () => {
  let time = 0;
  const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => time });
  const request = { ip: '8.8.8.8' };
  const headers = {};
  const response = { set: (key, value) => { headers[key] = value; } };
  limiter(request, response, (error) => assert.equal(error, undefined));
  limiter(request, response, (error) => assert.equal(error.status, 429));
  assert.equal(headers['Retry-After'], '1');
  time = 1001;
  limiter(request, response, (error) => assert.equal(error, undefined));
});
