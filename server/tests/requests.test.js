import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import http from 'node:http';
import { buildRequest, executeRequest, isPrivateIP, resolveAndValidateHost, validateURL } from '../src/services/requestExecutor.js';
import { createRequestHandlers } from '../src/controllers/requestController.js';
import { createCollectionHandlers } from '../src/controllers/collectionController.js';
import { createRateLimiter } from '../src/middleware/rateLimit.js';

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

test('collections scope lookups by user and detach requests instead of deleting them', async () => {
  const calls = [];
  const collection = { _id: 'a' };
  const handlers = createCollectionHandlers({ collections: { findOne: async (query) => { calls.push(query); return collection; }, deleteOne: async (query) => calls.push(query) }, requests: { updateMany: async (...args) => calls.push(args) } });
  const response = { json: (data) => data };
  assert.deepEqual(await handlers.remove({ user: { id: userId }, params: { id: userId } }, response), { success: true });
  assert.equal(calls[0].userId, userId);
  assert.deepEqual(calls[1][1], { $set: { collectionId: null, folderId: null } });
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
