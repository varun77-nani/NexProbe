import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/authService.js';
import { createTwoFactor, matchingTwoFactorStep, recoveryCodeHash } from '../src/services/twoFactor.js';

const secret = 'two-factor-test-secret-at-least-32-characters';
const id = '000000000000000000000001';
const now = Date.now();

function codeFor(secret, step) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const character of secret) {
    value = (value << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((value >>> bits) & 255); }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
}

function fixtureFactory() {
  const records = new Map();
  const challenges = new Map();
  const record = (data) => ({ id, ...data });
  const users = {
    findByEmail: async (email) => [...records.values()].find((user) => user.email === email),
    findById: async (key) => records.get(key),
    findByIdWithTwoFactor: async (key) => records.get(key),
    findByFirebaseUid: async (uid) => [...records.values()].find((user) => user.firebaseUid === uid),
    create: async (data) => { const user = record(data); records.set(id, user); return user; },
    acceptPolicy: async (key, version, acceptedAt) => { const user = records.get(key); if (!user || user.policyAcceptance?.version === version) return null; user.policyAcceptance = { version, acceptedAt }; return user; },
    setTwoFactorPending: async (key, value, expires) => { const user = records.get(key); if (user.twoFactorSecret) return null; user.twoFactorPendingSecret = value; user.twoFactorPendingExpires = expires; return user; },
    enableTwoFactor: async (key, pending, value, codes) => { const user = records.get(key); if (user.twoFactorSecret || user.twoFactorPendingSecret !== pending || user.twoFactorPendingExpires.getTime() <= now) return null; user.twoFactorSecret = value; user.twoFactorRecoveryCodes = codes; delete user.twoFactorPendingSecret; delete user.twoFactorPendingExpires; return user; },
    claimTwoFactorStep: async (key, value, step) => { const user = records.get(key); if (user.twoFactorSecret !== value || user.twoFactorLastStep !== undefined && user.twoFactorLastStep >= step) return null; user.twoFactorLastStep = step; return user; },
    consumeRecoveryCode: async (key, value, hash) => { const user = records.get(key); if (user.twoFactorSecret !== value || !user.twoFactorRecoveryCodes.includes(hash)) return null; user.twoFactorRecoveryCodes = user.twoFactorRecoveryCodes.filter((item) => item !== hash); return user; },
    disableTwoFactor: async (key, value) => { const user = records.get(key); if (user.twoFactorSecret !== value) return null; delete user.twoFactorSecret; delete user.twoFactorRecoveryCodes; delete user.twoFactorLastStep; return user; },
    linkFirebase: async (key, uid) => { const user = records.get(key); user.firebaseUid = uid; return user; },
  };
  const challengeStore = {
    create: async (hash, expires) => { challenges.set(hash, expires); },
    exists: async (hash) => challenges.has(hash) && challenges.get(hash).getTime() > now,
    consume: async (hash) => { if (!challenges.has(hash) || challenges.get(hash).getTime() <= now) return null; challenges.delete(hash); return true; },
  };
  const auth = createAuthService({ users, challenges: challengeStore, secret, now: () => now, firebaseVerify: async () => ({ uid: 'firebase', email: 'ada@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' } }) });
  return { auth, records, challenges };
}

async function account(fixture) {
  return fixture.auth.register({ name: 'Ada', email: 'ada@example.com', password: 'CorrectHorse42' });
}

async function enable(fixture) {
  const setup = await fixture.auth.setupTwoFactor(id, 'CorrectHorse42');
  const result = await fixture.auth.enableTwoFactor(id, codeFor(setup.secret, Math.floor(now / 30000)));
  return { setup, result };
}

test('authenticator setup requires a password, protects the secret and returns one-time recovery codes', async () => {
  const fixture = fixtureFactory();
  await account(fixture);
  await assert.rejects(fixture.auth.setupTwoFactor(id, 'wrong'), (error) => error.status === 422);
  const setup = await fixture.auth.setupTwoFactor(id, 'CorrectHorse42');
  assert.match(setup.secret, /^[A-Z2-7]{32}$/);
  assert.match(setup.otpauthUrl, /otpauth:\/\/totp\/NexProbe/);
  assert.notEqual(fixture.records.get(id).twoFactorPendingSecret, setup.secret);
  await assert.rejects(fixture.auth.enableTwoFactor(id, 'invalid'), (error) => error.status === 422);
  const enabled = await fixture.auth.enableTwoFactor(id, codeFor(setup.secret, Math.floor(now / 30000)));
  assert.equal(enabled.user.twoFactorEnabled, true);
  assert.equal(enabled.recoveryCodes.length, 8);
  assert.equal(new Set(enabled.recoveryCodes).size, 8);
  assert.equal('twoFactorSecret' in enabled.user, false);
  assert.equal('password' in enabled.user, false);
  assert.deepEqual(fixture.records.get(id).twoFactorRecoveryCodes, enabled.recoveryCodes.map(recoveryCodeHash));
  await assert.rejects(fixture.auth.setupTwoFactor(id, 'CorrectHorse42'), (error) => error.status === 409);
});

test('Google-only accounts can set up the authenticator without a local password', async () => {
  const fixture = fixtureFactory();
  fixture.records.set(id, { id, email: 'ada@example.com', name: 'Ada', firebaseUid: 'firebase' });
  const setup = await fixture.auth.setupTwoFactor(id);
  assert.match(setup.secret, /^[A-Z2-7]{32}$/);
  const enabled = await fixture.auth.enableTwoFactor(id, codeFor(setup.secret, Math.floor(now / 30000)));
  assert.equal(enabled.user.twoFactorEnabled, true);
  fixture.records.set(id, { id, email: 'ada@example.com', name: 'Ada' });
  await assert.rejects(fixture.auth.setupTwoFactor(id), (error) => error.status === 409);
});

test('password and Google sign-in require a single-use challenge that cannot access protected routes', async () => {
  const fixture = fixtureFactory();
  await account(fixture);
  const { setup, result } = await enable(fixture);
  const login = await fixture.auth.login({ email: 'ada@example.com', password: 'CorrectHorse42' });
  assert.equal(login.token, undefined);
  assert.equal(login.user, undefined);
  assert.equal(jwt.verify(login.challenge, secret).purpose, 'two-factor');
  assert.throws(() => fixture.auth.verify(login.challenge), /invalid or expired/);
  await assert.rejects(fixture.auth.verifyTwoFactor(login.challenge, 'wrong'), (error) => error.status === 422);
  const step = Math.floor(now / 30000) + 1;
  const completed = await fixture.auth.verifyTwoFactor(login.challenge, codeFor(setup.secret, step));
  assert.equal(completed.user.id, id);
  assert.equal(fixture.auth.verify(completed.token), id);
  await assert.rejects(fixture.auth.verifyTwoFactor(login.challenge, codeFor(setup.secret, step + 1)), (error) => error.status === 401);
  const google = await fixture.auth.firebaseLogin('firebase-token');
  assert.ok(google.challenge);
  const replay = await fixture.auth.verifyTwoFactor(google.challenge, result.recoveryCodes[0]);
  assert.equal(replay.user.id, id);
  assert.equal(replay.user.firebaseLinked, true);
  assert.equal(fixture.challenges.size, 0);
  const another = await fixture.auth.login({ email: 'ada@example.com', password: 'CorrectHorse42' });
  await assert.rejects(fixture.auth.verifyTwoFactor(another.challenge, codeFor(setup.secret, step)), (error) => error.status === 422);
});

test('recovery codes are single-use and can disable authentication', async () => {
  const fixture = fixtureFactory();
  await account(fixture);
  const { result } = await enable(fixture);
  const first = await fixture.auth.login({ email: 'ada@example.com', password: 'CorrectHorse42' });
  assert.equal((await fixture.auth.verifyTwoFactor(first.challenge, result.recoveryCodes[0])).user.id, id);
  const second = await fixture.auth.login({ email: 'ada@example.com', password: 'CorrectHorse42' });
  await assert.rejects(fixture.auth.verifyTwoFactor(second.challenge, result.recoveryCodes[0]), (error) => error.status === 422);
  assert.equal((await fixture.auth.disableTwoFactor(id, result.recoveryCodes[1])).twoFactorEnabled, false);
  const signed = await fixture.auth.login({ email: 'ada@example.com', password: 'CorrectHorse42' });
  assert.ok(signed.token);
  assert.equal(signed.user.twoFactorEnabled, false);
});

test('TOTP follows the standard vector and encryption round-trips', () => {
  const standard = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(matchingTwoFactorStep(standard, '287082', 59000), 1);
  assert.equal(matchingTwoFactorStep(standard, '000000', 59000), null);
  const encryption = createTwoFactor(secret);
  const value = encryption.encrypt(standard);
  assert.notEqual(value, standard);
  assert.equal(encryption.decrypt(value), standard);
});

test('invalid encrypted authenticator data returns a validation error instead of crashing', async () => {
  const fixture = fixtureFactory();
  await account(fixture);
  fixture.records.get(id).twoFactorSecret = 'invalid.encrypted.secret';
  const login = await fixture.auth.login({ email: 'ada@example.com', password: 'CorrectHorse42' });
  await assert.rejects(
    fixture.auth.verifyTwoFactor(login.challenge, '627239'),
    (error) => error.status === 422 && /authenticator setup is invalid/i.test(error.message),
  );
});

test('HTTP settings endpoints require authentication and password sign-in returns a challenge', async () => {
  const fixture = fixtureFactory();
  const registration = await account(fixture);
  const server = createApp({ getStatus: () => 'connected', auth: fixture.auth }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const request = (path, body, token) => fetch(`http://127.0.0.1:${server.address().port}/api/auth${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) });
    assert.equal((await request('/two-factor/setup', { password: 'CorrectHorse42' })).status, 401);
    const policy = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/policies/accept`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${registration.token}` }, body: JSON.stringify({ accepted: true, version: '1.0' }) });
    assert.equal(policy.status, 200);
    const setup = await request('/two-factor/setup', { password: 'CorrectHorse42' }, registration.token);
    assert.equal(setup.status, 200);
    const data = (await setup.json()).data;
    const enabled = await request('/two-factor/enable', { code: codeFor(data.secret, Math.floor(now / 30000)) }, registration.token);
    assert.equal(enabled.status, 200);
    const login = await request('/login', { email: 'ada@example.com', password: 'CorrectHorse42' });
    const challenge = (await login.json()).data.challenge;
    assert.ok(challenge);
    const result = await request('/two-factor/verify', { challenge, code: codeFor(data.secret, Math.floor(now / 30000) + 1) });
    assert.equal(result.status, 200);
    assert.equal((await result.json()).data.user.id, id);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
