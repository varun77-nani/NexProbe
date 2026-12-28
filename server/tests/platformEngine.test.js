import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertionsFor, runPerformance, runScript } from '../src/services/testingService.js';
import { substitute } from '../src/services/environmentService.js';
import { bodyCredentials, credentials, restoreCredentials, reveal, safeFields, safeUrl } from '../src/services/credentialService.js';
import { buildRequest } from '../src/services/requestExecutor.js';

test('environment placeholders resolve nested values and reject missing variables', () => {
  assert.deepEqual(substitute({ url: '{{BASE_URL}}/items', headers: { Authorization: 'Bearer {{TOKEN}}' } }, { BASE_URL: 'https://example.test', TOKEN: 'abc' }), { url: 'https://example.test/items', headers: { Authorization: 'Bearer abc' } });
  assert.throws(() => substitute('{{MISSING}}', {}), /MISSING/);
});

test('assertions validate status, headers and nested JSON properties', () => {
  const response = { status: 201, headers: { 'Content-Type': 'application/json' }, body: '{"items":[{"name":"Ada"}]}' };
  assert.deepEqual(assertionsFor(response, [{ source: 'status', expected: 201 }, { source: 'header', path: 'content-type', operator: 'contains', expected: 'json' }, { source: 'body', path: 'items[0].name', expected: 'Ada' }]).map((item) => item.passed), [true,true,true]);
  assert.equal(assertionsFor(response, [{ source: 'body', path: 'items[1].name', operator: 'exists' }])[0].passed, false);
});

test('test scripts run isolated without process, require, filesystem or unrestricted eval', async () => {
  const response = { status: 200, body: '{"ok":true}', headers: {} };
  const result = await runScript('pm.test("status", () => { pm.expect(pm.response.code).to.equal(200); }); pm.test("body", () => { pm.expect(pm.response.json().ok).to.be.true; });', response);
  assert.deepEqual(result, [{ name: 'status', passed: true }, { name: 'body', passed: true }]);
  const denied = await runScript('pm.test("no process", () => { pm.expect(typeof process).to.equal("undefined"); }); pm.test("no require", () => { pm.expect(typeof require).to.equal("undefined"); });', response);
  assert.equal(denied.every((item) => item.passed), true);
  const escape = await runScript('pm.test("no host constructor", () => { try { pm.test.constructor.constructor("return typeof process")(); throw new Error("constructor escaped"); } catch (error) { pm.expect(error.message).to.include("Code generation from strings disallowed"); } });', response);
  assert.equal(escape[0].passed, true, escape[0].message);
  await assert.rejects(runScript('while (true) {}', response, { timeout: 2000 }), /timed out|Script execution timed out/);
});

test('performance runs bounded concurrency and reports percentile statistics', async () => {
  let active = 0;
  let peak = 0;
  const result = await runPerformance({}, async () => { active++; peak = Math.max(active,peak); await new Promise((resolve) => setTimeout(resolve, 5)); active--; return { status: 200 }; }, { iterations: 7, concurrency: 2 });
  assert.equal(result.iterations, 7);
  assert.equal(result.successful, 7);
  assert.equal(peak, 2);
  assert.ok(result.p95 >= result.p50);
  await assert.rejects(runPerformance({}, async () => {}, { iterations: 101 }), /Iterations/);
});

test('request credentials encrypt at rest and history strips sensitive fields and query values', () => {
  const encrypted = credentials({ Authorization: 'Bearer secret', Accept: 'application/json' });
  assert.notEqual(encrypted.Authorization, 'Bearer secret');
  assert.equal(credentials(encrypted, reveal).Authorization, 'Bearer secret');
  assert.equal(credentials({ bearer: 'secret', apiKeyName: 'X-Key', apiKeyValue: 'secret' }).apiKeyName, 'X-Key');
  assert.notEqual(credentials({ bearer: 'secret' }).bearer, 'secret');
  assert.equal(bodyCredentials(bodyCredentials({ password: 'hidden', safe: 'visible' }), reveal).password, 'hidden');
  assert.equal(bodyCredentials('{"token":"plain raw JSON"}'), '{"token":"plain raw JSON"}');
  assert.deepEqual(restoreCredentials('enc:v1:invalid'), { value: '', unavailable: true });
  assert.deepEqual(safeFields({ Authorization: 'secret', Accept: 'json' }), { Accept: 'json' });
  assert.equal(safeUrl('https://example.test/?token=secret&page=1'), 'https://example.test/?page=1');
  assert.equal(buildRequest({ method: 'POST', url: 'https://example.test', bodyType: 'xml', body: '<item>ok</item>' }).headers['Content-Type'], 'application/xml');
  assert.throws(() => buildRequest({ method: 'POST', url: 'https://example.test', bodyType: 'xml', body: '<a><b></a>' }), /XML/);
});
