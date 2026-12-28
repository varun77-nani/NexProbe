import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contactMailto, validateContact } from '../src/utils/contact.js';

test('contact validation requires a name, valid email and message', () => {
  assert.deepEqual(Object.keys(validateContact({ name: '', email: 'bad', message: 'short' })), ['name', 'email', 'message']);
  assert.deepEqual(validateContact({ name: 'A User', email: 'user@example.com', message: 'I have a question.' }), {});
  assert.ok(validateContact({ name: 'A User', email: 'user@example.com', message: 'x'.repeat(2001) }).message);
});

test('contact email includes both recipients and safely encodes the supplied message', () => {
  const href = contactMailto({ name: 'A & B', email: 'user@example.com', message: 'Hello & thanks!\nAnother line.' });
  assert.ok(href.startsWith('mailto:anumarivarun@gmail.com,dheerajkotla7@gmail.com?'));
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(params.get('subject'), 'NexProbe contact from A & B');
  assert.equal(params.get('body'), 'Name: A & B\nEmail: user@example.com\n\nHello & thanks!\nAnother line.');
});
