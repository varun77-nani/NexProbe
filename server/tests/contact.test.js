import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { createContactService } from '../src/services/contactService.js';

const values = { name: 'Test User', email: 'user@example.test', message: 'A sample message.' };
const env = { RESEND_API_KEY: 'test-key', CONTACT_FROM: 'sender@example.test', CONTACT_TO: 'team@example.test,other@example.test' };

test('contact service validates input and sends only to configured recipients', async () => {
  let call;
  const service = createContactService({ env, fetchEmail: async (url, options) => {
    call = { url, options };
    return { ok: true, status: 200 };
  } });
  await assert.rejects(service.send({ ...values, email: 'bad\r\nbcc@example.test' }), { status: 422 });
  assert.equal(call, undefined);
  await service.send({ ...values, to: 'attacker@example.test' });
  assert.equal(call.url, 'https://api.resend.com/emails');
  assert.equal(call.options.headers.Authorization, 'Bearer test-key');
  assert.deepEqual(JSON.parse(call.options.body), {
    from: 'sender@example.test',
    to: ['team@example.test', 'other@example.test'],
    reply_to: 'user@example.test',
    subject: 'NexProbe contact message',
    text: 'Name: Test User\nEmail: user@example.test\n\nA sample message.',
  });
});

test('contact service reports missing configuration and provider failures', async () => {
  const unconfigured = createContactService({ env: {}, fetchEmail: () => assert.fail('must not send') });
  await assert.rejects(unconfigured.send(values), { status: 503, message: /not configured/ });
  const rejected = createContactService({ env, fetchEmail: async () => ({ ok: false, status: 403 }) });
  await assert.rejects(rejected.send(values), { status: 503, message: /Unable to send/ });
  const unavailable = createContactService({ env, fetchEmail: async () => { throw new Error('network error'); } });
  await assert.rejects(unavailable.send(values), { status: 503, message: /Unable to send/ });
});

test('contact endpoint accepts valid submissions and limits repeated attempts', async () => {
  let deliveries = 0;
  const contact = createContactService({ env, fetchEmail: async () => {
    deliveries++;
    return { ok: true, status: 200 };
  } });
  const server = createApp({ contact, staticDir: null }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/contact`;
  const post = (body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const invalid = await post({ ...values, message: 'short' });
    assert.equal(invalid.status, 422);
    assert.equal(deliveries, 0);
    for (let i = 0; i < 4; i++) {
      const response = await post(values);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { success: true });
    }
    assert.equal((await post(values)).status, 429);
    assert.equal(deliveries, 4);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
