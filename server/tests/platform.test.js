import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlatformHandlers } from '../src/controllers/platformController.js';
import { Environment } from '../src/models/Environment.js';
import { PlatformActivity } from '../src/models/PlatformActivity.js';
import { exportPostman, generateDocumentation, generateOpenApi, importPostman } from '../src/services/platformService.js';
import { reveal } from '../src/services/credentialService.js';

const userId = '000000000000000000000001';
const otherId = '000000000000000000000002';
const collectionId = '000000000000000000000003';
const environmentId = '000000000000000000000004';
const schema = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';
const req = (extra = {}) => ({ user: { id: userId, role: 'user' }, params: {}, query: {}, ...extra });
const response = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { return data; } });
const requestItem = (name = 'Get', url = 'https://example.test/items') => ({ name, request: { method: 'GET', url, header: [{ key: 'Accept', value: 'application/json' }] } });
const postman = { info: { name: 'Public API', description: 'Public endpoints', schema }, item: [requestItem('Root'), { name: 'Accounts', item: [{ name: 'Nested', item: [requestItem('Nested request')] }, requestItem('Folder request')] }] };

test('Postman import and export preserve folder hierarchy, names, requests and request options', () => {
  const input = structuredClone(postman);
  input.item[1].item[0].item[0].request = { method: 'POST', url: { raw: 'https://example.test/items?page=1', protocol: 'https', host: ['example', 'test'], path: ['items'], query: [{ key: 'page', value: '1' }] }, header: [{ key: 'X-Token', value: 'abc' }], body: { mode: 'raw', raw: '{"ok":true}', options: { raw: { language: 'json' } } }, auth: { type: 'bearer', bearer: [{ key: 'token', value: 'value' }] } };
  const imported = importPostman(input);
  input.item[0].event = [{ listen: 'test', script: { exec: ['pm.test("ok", () => {});'] } }];
  assert.equal(importPostman(input).requests[0].script, 'pm.test("ok", () => {});');
  assert.equal(exportPostman(imported.collection, [{ ...imported.requests[0], script: 'pm.test("ok", () => {});' }]).item.find((item) => item.name === 'Root').event[0].script.exec[0], 'pm.test("ok", () => {});');
  assert.equal(imported.collection.name, 'Public API');
  assert.deepEqual(imported.collection.folders.map((folder) => folder.name), ['Accounts', 'Nested']);
  assert.equal(imported.collection.folders[1].parentId, imported.collection.folders[0]._id);
  assert.deepEqual(imported.requests[1].folderPath, ['Accounts', 'Nested']);
  assert.equal(imported.requests[1].folderId, imported.collection.folders[1]._id);
  assert.deepEqual(imported.requests[1].params, { page: '1' });
  assert.deepEqual(imported.requests[1].headers, { 'X-Token': 'abc' });
  assert.deepEqual(imported.requests[1].authentication, { type: 'bearer', bearer: 'value' });
  assert.equal(imported.requests[1].body, '{"ok":true}');
  assert.equal(imported.requests[1].bodyType, 'json');
  const output = exportPostman(imported.collection, imported.requests);
  assert.equal(output.info.schema, schema);
  assert.equal(output.item[0].name, 'Accounts');
  assert.equal(output.item[0].item[0].name, 'Nested');
  assert.equal(output.item[0].item[0].item[0].name, 'Nested request');
  assert.equal(output.item[0].item[0].item[0].request.auth.type, 'bearer');
  assert.equal(output.item[1].name, 'Root');
  assert.equal(importPostman(output).requests.length, 3);
});

test('Postman validates format, methods, folders and rejects unsafe identifiers', () => {
  for (const input of [{}, { ...postman, info: { ...postman.info, schema: 'bad' } }, { ...postman, item: [{ name: 'Bad', request: { method: 'TRACE', url: 'https://example.test' } }] }, { ...postman, item: [{ name: 'Folder', item: 'bad' }] }, { ...postman, item: [{ name: 'Bad', request: { url: '' } }] }]) assert.throws(() => importPostman(input), (error) => error.status === 400);
  assert.throws(() => exportPostman({ name: 'bad', folders: [{ _id: 'a', name: 'A', parentId: 'b' }, { _id: 'b', name: 'B', parentId: 'a' }] }, []), /cycles/);
  assert.throws(() => exportPostman({ name: 'bad' }, [{ name: 'bad', method: 'GET', url: 'https://example.test', folderId: 'missing' }]), /folder not found/);
  assert.throws(() => importPostman({ ...postman, item: [{ name: 'Bad', request: { url: 'https://example.test', header: [{ key: '__proto__', value: 'bad' }] } }] }), /valid text/);
});

test('Postman file fields import as explicit reattachment placeholders and export as v2.1 file entries', () => {
  const input = structuredClone(postman);
  input.item[0].request.body = {
    mode: 'formdata',
    formdata: [
      { key: 'upload', type: 'file', src: 'C:\\Users\\Ada\\Desktop\\report.csv', contentType: 'text/csv' },
      { key: 'attachment', type: 'file', src: ['/tmp/first.bin', '/tmp/second.bin'] },
      { key: 'note', type: 'text', value: 'sample' },
    ],
  };
  const imported = importPostman(input);
  assert.deepEqual(imported.requests[0].body.slice(0, 2).map((field) => field.value.file), [
    { name: 'report.csv', type: 'text/csv', data: '', missing: true },
    { name: 'first.bin', type: 'application/octet-stream', data: '', missing: true },
  ]);
  assert.equal(imported.requests[0].body.length, 4);
  const exported = exportPostman(imported.collection, imported.requests);
  const formdata = exported.item.find((item) => item.name === 'Root').request.body.formdata;
  assert.deepEqual(formdata.slice(0, 2), [
    { key: 'upload', type: 'file', src: 'report.csv', contentType: 'text/csv' },
    { key: 'attachment', type: 'file', src: 'first.bin', contentType: 'application/octet-stream' },
  ]);
  assert.equal(formdata[2].key, 'attachment');
  assert.equal(formdata[3].value, 'sample');
  assert.doesNotMatch(JSON.stringify(exported), /"data"|"missing"/);
  assert.equal(importPostman(exported).requests.find((request) => request.name === 'Root').body[0].value.file.missing, true);
});

test('OpenAPI export generates safe OpenAPI 3 paths, parameters, security and body schemas', () => {
  const collection = { name: 'Example API', description: 'Public endpoints', folders: [{ _id: 'users', name: 'Users' }] };
  const requests = [
    {
      name: 'Get user', method: 'GET', url: 'https://api.example.test/users/:id?page=2&token=query-secret',
      params: { filter: 'active' }, headers: { Accept: 'application/json', Authorization: 'Bearer header-secret' },
      authentication: { type: 'bearer', bearer: 'auth-secret' }, folderId: 'users',
    },
    {
      name: 'Create user', method: 'POST', url: 'https://api.example.test/users',
      bodyType: 'json', body: '{"name":"Ada","password":"body-secret","active":true}',
      authentication: { type: 'basic', basicUsername: 'user', basicPassword: 'basic-secret' },
    },
    {
      name: 'Upload file', method: 'POST', url: 'https://api.example.test/files',
      bodyType: 'form-data', body: [{ key: 'document', value: { file: { name: 'private.csv', data: 'file-secret' } } }],
      authentication: { type: 'api-key', apiKeyName: 'X-API-Key', apiKeyValue: 'key-secret', apiKeyLocation: 'header' },
    },
  ];
  const document = generateOpenApi(collection, requests);
  assert.equal(document.openapi, '3.0.3');
  assert.equal(document.paths['/users/{id}'].get.operationId, 'Get_user');
  assert.deepEqual(document.paths['/users/{id}'].get.parameters.map(({ name, in: location }) => [name, location]), [['id', 'path'], ['page', 'query'], ['filter', 'query'], ['Accept', 'header']]);
  assert.equal(document.paths['/users/{id}'].get.tags[0], 'Users');
  assert.deepEqual(document.paths['/users/{id}'].get.security, [{ bearerAuth: [] }]);
  assert.equal(document.paths['/users'].post.requestBody.content['application/json'].schema.properties.password.type, 'string');
  assert.equal(document.paths['/files'].post.requestBody.content['multipart/form-data'].schema.properties.document.format, 'binary');
  const serialized = JSON.stringify(document);
  for (const secretValue of ['query-secret', 'header-secret', 'auth-secret', 'body-secret', 'basic-secret', 'file-secret', 'key-secret']) assert.equal(serialized.includes(secretValue), false);
  assert.equal(document.components.securitySchemes['apiKey_header_X-API-Key'].name, 'X-API-Key');
});

test('OpenAPI export preserves duplicate operations as extensions and rejects unresolved URLs', () => {
  const request = { name: 'Get', method: 'GET', url: 'https://api.example.test/items' };
  const document = generateOpenApi({ name: 'API' }, [request, { ...request, name: 'Another' }]);
  assert.equal(document.paths['/items'].get['x-nexprobe-alternatives'][0].summary, 'Another');
  assert.equal(document.paths['/items'].get['x-nexprobe-alternatives'][0].operationId, 'Another');
  assert.throws(() => generateOpenApi({ name: 'API' }, [{ ...request, url: '{{BASE_URL}}/items' }]), /concrete HTTP or HTTPS/);
});

test('documentation includes collection, folder and request names without exposing secrets', () => {
  const imported = importPostman(postman);
  imported.requests[0].authentication = { type: 'bearer', bearer: 'do-not-print' };
  const documentation = generateDocumentation(imported.collection, imported.requests);
  assert.match(documentation, /# Public API/);
  assert.match(documentation, /Public endpoints/);
  assert.match(documentation, /## Accounts/);
  assert.match(documentation, /### Nested/);
  assert.match(documentation, /GET.*https:\/\/example.test\/items/);
  assert.doesNotMatch(documentation, /do-not-print/);
});

test('environment CRUD is scoped and unique; secrets are stored but never returned', async () => {
  const stored = new Map();
  const filters = [];
  const environments = {
    find(query) { filters.push(query); return [...stored.values()].filter((item) => item.userId === query.userId); },
    async findOne(query) {
      filters.push(query);
      return [...stored.values()].find((item) => item.userId === query.userId && (query._id ? item._id === query._id : query.name instanceof RegExp ? query.name.test(item.name) : item.name === query.name)) || null;
    },
    async create(data) { const item = { _id: environmentId, ...data }; stored.set(item._id, item); return item; },
    async findOneAndUpdate(query, data) { const item = stored.get(query._id); if (!item || item.userId !== query.userId) return null; Object.assign(item, data.$set); return item; },
    async deleteOne(query) { filters.push(query); const item = stored.get(query._id); if (!item || item.userId !== query.userId) return { deletedCount: 0 }; stored.delete(query._id); return { deletedCount: 1 }; },
  };
  const handlers = createPlatformHandlers({ environments });
  const res = response();
  const saved = await handlers.saveEnvironment(req({ body: { name: 'development', variables: [{ key: 'TOKEN', value: 'top-secret', isSecret: true }, { key: 'URL', value: 'https://example.test' }] } }), res);
  assert.equal(res.statusCode, 201);
  assert.equal(saved.data.variables[0].value, '');
  assert.match(stored.get(environmentId).variables[0].value, /^enc:v1:/);
  assert.equal(reveal(stored.get(environmentId).variables[0].value), 'top-secret');
  assert.equal((await handlers.listEnvironments(req(), response())).data[0].variables[0].value, '');
  assert.equal((await handlers.listEnvironments(req({ user: { id: otherId } }), response())).data.length, 0);
  await assert.rejects(handlers.saveEnvironment(req({ body: { name: 'Development' } }), response()), (error) => error.status === 409);
  await assert.rejects(handlers.deleteEnvironment(req({ user: { id: otherId }, params: { id: environmentId } }), response()), (error) => error.status === 404);
  const updated = await handlers.saveEnvironment(req({ params: { id: environmentId }, body: { name: 'testing', variables: [{ key: 'TOKEN', value: '', secret: true }] } }), response());
  assert.equal(updated.data.variables[0].value, '');
  assert.equal(reveal(stored.get(environmentId).variables[0].value), 'top-secret');
  assert.deepEqual(await handlers.deleteEnvironment(req({ params: { id: environmentId } }), response()), { success: true });
  assert.ok(filters.every((query) => query.userId === userId || query.userId === otherId));
});

test('import/export/documentation only access owned collections and write scoped requests', async () => {
  const calls = [];
  const collection = { _id: collectionId, ...importPostman(postman).collection };
  const handlers = createPlatformHandlers({
    collections: { async create(data) { calls.push(['createCollection', data]); return { _id: collectionId, ...data }; }, async findOne(query) { calls.push(['findCollection', query]); return query.userId === userId ? collection : null; } },
    requests: { async create(data) { calls.push(['createRequest', data]); return { _id: 'request', ...data }; }, find(query) { calls.push(['findRequests', query]); return importPostman(postman).requests; } },
    activities: { async create(data) { calls.push(['activity', data]); } },
  });
  const imported = await handlers.importCollection(req({ body: postman }), response());
  assert.equal(imported.data.collection.name, 'Public API');
  assert.equal(imported.data.requests.length, 3);
  assert.ok(calls.filter(([key]) => key === 'createRequest').every(([, data]) => data.userId === userId && data.collectionId === collectionId));
  assert.equal((await handlers.exportCollection(req({ params: { id: collectionId } }), response())).data.info.name, 'Public API');
  assert.match((await handlers.documentation(req({ params: { id: collectionId } }), response())).data, /Nested request/);
  assert.equal((await handlers.openApi(req({ params: { id: collectionId } }), response())).data.openapi, '3.0.3');
  await assert.rejects(handlers.exportCollection(req({ user: { id: otherId }, params: { id: collectionId } }), response()), (error) => error.status === 404);
  await assert.rejects(handlers.openApi(req({ user: { id: otherId }, params: { id: collectionId } }), response()), (error) => error.status === 404);
  assert.ok(calls.filter(([key]) => key === 'findCollection').every(([, query]) => query.userId === userId || query.userId === otherId));
});

test('admin access enforces roles, restricts public fields and records role changes', async () => {
  const calls = [];
  const handlers = createPlatformHandlers({
    users: { find(query) { calls.push(query); return [{ _id: userId, name: 'Ada', email: 'ada@example.test', role: 'admin', password: 'hidden', twoFactorSecret: 'hidden' }]; }, async findByIdAndUpdate(id, update) { calls.push([id, update]); return { _id: id, name: 'Ada', email: 'ada@example.test', role: update.$set.role || 'user', disabled: update.$set.disabled, password: 'hidden' }; } },
    activities: { find(query) { calls.push(query); return [{ action: 'test', details: { password: 'hidden', target: 'safe' } }]; }, async create(data) { calls.push(data); } },
  });
  for (const name of ['adminUsers', 'adminUpdateUser', 'adminActivity']) await assert.rejects(handlers[name](req(), response()), (error) => error.status === 403);
  const admin = req({ user: { id: userId, role: 'admin' } });
  const list = await handlers.adminUsers(admin, response());
  assert.deepEqual(list.data[0], { id: userId, name: 'Ada', email: 'ada@example.test', role: 'admin', disabled: false, createdAt: undefined });
  assert.deepEqual((await handlers.adminActivity(admin, response())).data[0].details, { target: 'safe' });
  await assert.rejects(handlers.adminUpdateUser({ ...admin, params: { id: otherId }, body: { role: 'root' } }, response()), (error) => error.status === 400);
  assert.equal((await handlers.adminUpdateUser({ ...admin, params: { id: otherId }, body: { role: 'admin' } }, response())).data.role, 'admin');
  assert.equal(calls.at(-1).action, 'user.role.update');
  assert.equal((await handlers.adminUpdateUser({ ...admin, params: { id: otherId }, body: { disabled: true } }, response())).data.disabled, true);
  await assert.rejects(handlers.adminUpdateUser({ ...admin, params: { id: userId }, body: { disabled: true } }, response()), (error) => error.status === 400);
  await assert.rejects(handlers.adminUpdateUser({ ...admin, params: { id: userId }, body: { role: 'user' } }, response()), (error) => error.status === 400);
});

test('request descriptions and XML roundtrip while documentation safely documents fields and samples', () => {
  const input = structuredClone(postman);
  input.item[0].request.description = { content: 'Get request details', type: 'text/plain' };
  input.item[0].request.body = { mode: 'raw', raw: '<item><password>hidden</password><name>visible</name></item>', options: { raw: { language: 'xml' } } };
  input.item[0].request.url = 'https://example.test/items?page=1&token=hidden-url';
  input.item[0].request.header.push({ key: 'Authorization', value: 'hidden-header' });
  const imported = importPostman(input);
  assert.equal(imported.requests[0].description, 'Get request details');
  assert.equal(imported.requests[0].bodyType, 'xml');
  const exported = exportPostman(imported.collection, imported.requests);
  assert.equal(exported.item[1].request.description, 'Get request details');
  assert.equal(exported.item[1].request.body.options.raw.language, 'xml');
  assert.equal(importPostman(exported).requests.find((request) => request.name === 'Root').description, 'Get request details');
  const docs = generateDocumentation(imported.collection, imported.requests);
  assert.match(docs, /Get request details/);
  assert.match(docs, /page/);
  assert.match(docs, /Accept/);
  assert.match(docs, /visible/);
  assert.doesNotMatch(docs, /hidden/);
  const json = generateDocumentation(imported.collection, [{ name: 'JSON', method: 'POST', url: 'https://example.test', body: '{"password":"hidden","safe":"visible"}', bodyType: 'json' }]);
  assert.doesNotMatch(json, /hidden/);
  assert.match(json, /visible/);
});

test('import encrypts sensitive headers and authentication and export preserves them for the owner', async () => {
  let stored;
  const input = structuredClone(postman);
  input.item[0].request.header.push({ key: 'Authorization', value: 'Bearer raw-secret' });
  input.item[0].request.auth = { type: 'bearer', bearer: [{ key: 'token', value: 'raw-token' }] };
  const handlers = createPlatformHandlers({
    collections: { async create(data) { return { _id: collectionId, ...data }; }, async findOne() { return { _id: collectionId, ...importPostman(input).collection }; } },
    requests: { async create(data) { if (data.name === 'Root') stored = data; return data; }, find() { return [stored]; } },
    activities: { async create() {} },
  });
  await handlers.importCollection(req({ body: input }), response());
  assert.match(stored.headers.Authorization, /^enc:v1:/);
  assert.match(stored.authentication.bearer, /^enc:v1:/);
  const exported = (await handlers.exportCollection(req({ params: { id: collectionId } }), response())).data;
  assert.equal(exported.item.find((item) => item.name === 'Root').request.header.find((item) => item.key === 'Authorization').value, 'Bearer raw-secret');
  assert.equal(exported.item.find((item) => item.name === 'Root').request.auth.bearer[0].value, 'raw-token');
});

test('platform models index ownership and activity, and environment names are case-insensitively unique', () => {
  assert.ok(Environment.schema.indexes().some(([index, options]) => index.userId === 1 && index.name === 1 && options.unique && options.collation.strength === 2));
  assert.ok(PlatformActivity.schema.indexes().some(([index]) => index.createdAt === -1));
  assert.equal(Environment.schema.path('variables').schema.path('secret').options.default, false);
});

test('environment model encrypts flagged values at rest and reveals them for execution', async () => {
  const environment = new Environment({ userId, name: 'production', variables: [{ key: 'TOKEN', value: 'top-secret', secret: true }, { key: 'URL', value: 'visible' }] });
  await environment.validate();
  assert.match(environment.toObject().variables[0].value, /^enc:v1:/);
  assert.equal(environment.variables[0].value, 'top-secret');
  assert.equal(environment.toObject().variables[1].value, 'visible');
});
