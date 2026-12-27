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
  assert.equal(createPasswordReset({ smtp }).configured, false);
  assert.match(createPasswordReset({ smtp }).configurationMessage, /Gmail app password/);
  assert.equal(createPasswordReset({ smtp: { ...smtp, user: 'sender@example.com', password: 'test-value' } }).configured, true);
});

test('Gmail app passwords accept display-spaced values without changing other SMTP passwords', () => {
  assert.equal(normalizeSmtpPassword('smtp.gmail.com', 'abcd efgh ijkl mnop'), 'abcdefghijklmnop');
  assert.equal(normalizeSmtpPassword('mail.example.com', 'a spaced password'), 'a spaced password');
});
