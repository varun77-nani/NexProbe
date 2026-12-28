import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateContact } from '../src/utils/contact.js';
import { createApiClient, sendContact } from '../src/services/api.js';

test('contact validation requires a name, valid email and message', () => {
  assert.deepEqual(Object.keys(validateContact({ name: '', email: 'bad', message: 'short' })), ['name', 'email', 'message']);
  assert.deepEqual(validateContact({ name: 'A User', email: 'user@example.com', message: 'I have a question.' }), {});
  assert.ok(validateContact({ name: 'A User', email: 'user@example.com', message: 'x'.repeat(2001) }).message);
});

test('contact submissions send the form to the API', async () => {
  const client = createApiClient();
  const values = { name: 'A & B', email: 'user@example.com', message: 'Hello & thanks!\nAnother line.' };
  client.defaults.adapter = async (config) => {
    assert.equal(config.url, '/contact');
    assert.equal(config.method, 'post');
    assert.equal(config.timeout, 45000);
    assert.deepEqual(JSON.parse(config.data), values);
    return { data: { success: true }, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.deepEqual(await sendContact(values, client), { success: true });
  client.defaults.adapter = async (config) => ({ data: '<html></html>', status: 200, statusText: 'OK', headers: {}, config });
  await assert.rejects(sendContact(values, client), /Invalid contact response/);
});
