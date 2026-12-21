import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApiClient, getHealth } from '../src/services/api.js';

test('the API client uses a same-origin default and a request timeout', () => {
  const client = createApiClient();
  assert.equal(client.defaults.baseURL, '/api');
  assert.equal(client.defaults.timeout, 10000);
});

test('health requests preserve cancellation and return the API payload', async () => {
  const client = createApiClient('https://api.example.test');
  const controller = new AbortController();
  const payload = { success: true, data: { status: 'ok', database: 'connected' } };
  client.defaults.adapter = async (config) => {
    assert.equal(config.baseURL, 'https://api.example.test');
    assert.equal(config.url, '/health');
    assert.equal(config.signal, controller.signal);
    return { data: payload, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.deepEqual(await getHealth({ signal: controller.signal }, client), payload);
});
