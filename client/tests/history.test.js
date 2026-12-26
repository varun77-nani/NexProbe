import assert from 'node:assert/strict';
import { test } from 'node:test';
import { historyRequest } from '../src/utils/history.js';

test('history restoration returns the complete stored configuration without losing file or auth fields', () => {
  const configuration = {
    method: 'POST',
    url: 'https://api.example.test/items?mode={{mode}}',
    params: { page: '2' },
    headers: { Accept: 'application/json' },
    body: [{ key: 'upload', value: { file: { name: 'data.csv', type: 'text/csv', data: 'YQ==' } } }],
    bodyType: 'form-data',
    authentication: { type: 'bearer', bearer: 'user-token' },
    assertions: [{ source: 'status', operator: 'equals', value: 201 }],
    script: 'pm.test("created", () => {});',
    description: 'Create item',
    environmentId: 'environment-id'
  };

  assert.deepEqual(historyRequest({ method: 'GET', url: 'https://safe.example.test', request: configuration }), {
    ...configuration,
    name: 'History request'
  });
});

test('legacy history entries still reopen using their safe method and URL', () => {
  assert.deepEqual(historyRequest({ method: 'PATCH', url: 'https://api.example.test/item', request: { bodyType: 'json' } }), {
    bodyType: 'json',
    method: 'PATCH',
    url: 'https://api.example.test/item',
    name: 'History request'
  });
});

test('history utility never exposes encrypted blobs and marks restoration failures', () => {
  assert.deepEqual(historyRequest({ method: 'GET', url: 'https://example.test', restorationUnavailable: true, request: { headers: { Accept: 'application/json' }, configuration: 'encrypted' } }), { method: 'GET', url: 'https://example.test', headers: { Accept: 'application/json' }, name: 'History request', restorationUnavailable: true });
});
