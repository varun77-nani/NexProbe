import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { createAuthService } from '../src/services/authService.js';
import { createPasswordReset, normalizeSmtpPassword, resetTokenHash } from '../src/services/passwordReset.js';

const id = '000000000000000000000001';
const token = 'a'.repeat(64);

function setup(configured = true) {
  const record = { id, email: 'ada@example.com', name: 'Ada', password: 'old-hash' };
  const sent = [];
  let hash;
  const users = {
    findByEmail: async (email) => email === record.email ? record : null,
    setResetToken: async (key, value) => { assert.equal(key, id); hash = value; },
    resetPassword: async (value, password) => {
      if (hash !== value) return null;
      record.password = password;
      hash = undefined;
      return record;
    },
  };
  const passwordReset = { configured, create: () => ({ token, hash: resetTokenHash(token), expires: new Date() }), send: async (...args) => sent.push(args) };
  return { auth: createAuthService({ users, passwordReset }), record, sent };
}

test('forgot password sends a reset link without disclosing whether an account exists', async () => {
  const { auth, sent } = setup();
  const existing = await auth.forgotPassword({ email: 'ADA@example.com' });
  const missing = await auth.forgotPassword({ email: 'missing@example.com' });
  assert.deepEqual(existing, missing);
  assert.deepEqual(sent, [['ada@example.com', token]]);
  await assert.rejects(setup(false).auth.forgotPassword({ email: 'ada@example.com' }), /not configured/);
});

test('reset tokens are hashed, single use and replace the password securely', async () => {
  const { auth, record } = setup();
  await auth.forgotPassword({ email: 'ada@example.com' });
  await assert.rejects(auth.resetPassword({ token: 'invalid', password: 'new-password' }), /invalid or expired/);
  await assert.rejects(auth.resetPassword({ token, password: 'short' }), /at least 8/);
  await auth.resetPassword({ token, password: 'new-password' });
  assert.equal(await bcrypt.compare('new-password', record.password), true);
  await assert.rejects(auth.resetPassword({ token, password: 'another-password' }), /invalid or expired/);
});

test('Gmail SMTP requires credentials and defaults the sender to the Gmail account', () => {
  const smtp = { host: 'smtp.gmail.com', port: 587, secure: false, user: '', password: '', from: '' };
  assert.equal(createPasswordReset({ smtp, resend: {} }).configured, false);
  assert.equal(createPasswordReset({ smtp: { ...smtp, from: 'sender@example.com' }, resend: {} }).configured, false);
  assert.match(createPasswordReset({ smtp, resend: {} }).configurationMessage, /Gmail app password/);
  assert.equal(createPasswordReset({ smtp: { ...smtp, user: 'sender@example.com', password: 'test-value' }, resend: {} }).configured, true);
});

test('Resend uses HTTPS and reports configuration and delivery failures without exposing secrets', async () => {
  const calls = [];
  const resend = { apiKey: 'private-key', from: 'NexProbe <reset@example.com>' };
  const reset = createPasswordReset({ smtp: {}, resend, clientUrl: 'https://nexprobe.onrender.com', fetcher: async (...args) => { calls.push(args); return { ok: true }; } });
  assert.deepEqual({ configured: reset.configured, provider: reset.provider }, { configured: true, provider: 'resend' });
  await reset.send('user@example.com', token);
  assert.equal(calls[0][0], 'https://api.resend.com/emails');
  assert.equal(calls[0][1].headers.Authorization, 'Bearer private-key');
  assert.deepEqual(JSON.parse(calls[0][1].body).to, ['user@example.com']);
  assert.match(JSON.parse(calls[0][1].body).text, /https:\/\/nexprobe\.onrender\.com\/reset-password\?token=/);
  assert.equal(createPasswordReset({ smtp: {}, resend: { apiKey: 'private-key' } }).configured, false);
  const failed = createPasswordReset({ smtp: {}, resend, fetcher: async () => ({ ok: false, status: 403, json: async () => ({}) }) });
  await assert.rejects(failed.send('user@example.com', token), (error) => error.status === 503 && /sender/.test(error.message) && !error.message.includes('private-key'));
  const invalid = createPasswordReset({ smtp: {}, resend, fetcher: async () => ({ ok: false, status: 400, json: async () => ({ message: 'API key is invalid' }) }) });
  await assert.rejects(invalid.send('user@example.com', token), (error) => error.status === 503 && /Resend rejected the API key/.test(error.message));
});

test('SMTP is retained as fallback when a hosted Resend request fails', async () => {
  const smtp = { host: 'smtp.example.com', port: 587, secure: false, user: 'sender@example.com', password: 'test-value', from: 'sender@example.com' };
  const reset = createPasswordReset({ smtp, resend: { apiKey: 'private-key', from: 'NexProbe <reset@example.com>' }, fetcher: async () => ({ ok: false, status: 403 }) });
  assert.equal(reset.provider, 'resend');
  assert.equal(reset.fallback, 'smtp');
});

test('explicit Gmail provider never calls Resend and normalizes app password spacing', async () => {
  let options;
  let called = false;
  const smtp = { host: 'smtp.gmail.com', port: 587, secure: false, user: 'sender@gmail.com', password: 'abcd efgh ijkl mnop' };
  const reset = createPasswordReset({ smtp, resend: { apiKey: 'private-key', from: 'onboarding@resend.dev' }, preferredProvider: 'gmail', transportFactory: (value) => { options = value; return { sendMail: async (message) => { called = true; assert.equal(message.from, 'sender@gmail.com'); } }; }, fetcher: async () => { throw new Error('Resend should not be called'); } });
  assert.equal(reset.provider, 'smtp');
  assert.equal(options.auth.pass, 'abcdefghijklmnop');
  await reset.send('recipient@example.com', token);
  assert.equal(called, true);
});

test('a placeholder sender reports the actionable Resend error even when SMTP fallback fails', async () => {
  const smtp = { host: 'smtp.example.com', port: 587, secure: false, user: 'sender@example.com', password: 'test-value', from: 'sender@example.com' };
  const reset = createPasswordReset({ smtp, resend: { apiKey: 'private-key', from: 'NexProbe <no-reply@yourdomain.com>' }, fetcher: async () => ({ ok: false, status: 403, json: async () => ({ message: 'The yourdomain.com domain is not verified.' }) }), transportFactory: () => ({ sendMail: async () => { throw new Error('fallback failed'); } }) });
  await assert.rejects(reset.send('user@example.com', token), (error) => error.status === 503 && /placeholder domain/.test(error.message));
});

test('Gmail app passwords accept display-spaced values without changing other SMTP passwords', () => {
  assert.equal(normalizeSmtpPassword('smtp.gmail.com', 'abcd efgh ijkl mnop'), 'abcdefghijklmnop');
  assert.equal(normalizeSmtpPassword('mail.example.com', 'a spaced password'), 'a spaced password');
});
