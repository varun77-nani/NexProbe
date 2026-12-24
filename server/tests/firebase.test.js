import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAuthService } from '../src/services/authService.js';
import { firebaseConfigured } from '../src/services/firebaseService.js';
import { User } from '../src/models/User.js';

const id = '000000000000000000000001';
const other = '000000000000000000000002';
const secret = 'firebase-test-secret-at-least-32-characters';

function setup() {
  const records = new Map();
  const tokens = {
    google: { uid: 'firebase-1', email: 'ada@example.com', email_verified: true, name: 'Ada' },
    unverified: { uid: 'firebase-2', email: 'ada@example.com', email_verified: false },
    other: { uid: 'firebase-3', email: 'other@example.com', email_verified: true },
  };
  const users = {
    findByEmail: async (email) => [...records.values()].find((user) => user.email === email),
    findByFirebaseUid: async (uid) => [...records.values()].find((user) => user.firebaseUid === uid),
    findByIdWithPassword: async (key) => records.get(key),
    findById: async (key) => records.get(key),
    create: async (data) => { const user = { ...data, id }; records.set(id, user); return user; },
    linkFirebase: async (key, uid) => { const user = records.get(key); user.firebaseUid = uid; return user; },
    unlinkFirebase: async (key) => { const user = records.get(key); delete user.firebaseUid; return user; },
  };
  return { records, auth: createAuthService({ users, secret, firebaseVerify: async (token) => tokens[token] }) };
}

test('Firebase login creates a user without a local password and rejects unverified email', async () => {
  const { auth, records } = setup();
  await assert.rejects(auth.firebaseLogin('unverified'), /Verify your Firebase email/);
  const result = await auth.firebaseLogin('google');
  assert.equal(result.user.firebaseLinked, true);
  assert.equal(records.get(id).password, undefined);
  assert.equal(result.token.split('.').length, 3);
  assert.equal((await auth.firebaseLogin('google')).user.id, id);
});

test('an existing local account must explicitly link Firebase from Settings', async () => {
  const { auth, records } = setup();
  records.set(id, { id, email: 'ada@example.com', name: 'Ada', password: 'local-hash' });
  await assert.rejects(auth.firebaseLogin('google'), /Sign in with your NexProbe password/);
  assert.equal((await auth.linkFirebase(id, 'google')).firebaseLinked, true);
  assert.equal((await auth.firebaseLogin('google')).user.id, id);
  assert.equal((await auth.unlinkFirebase(id)).firebaseLinked, false);
  await assert.rejects(auth.linkFirebase(id, 'other'), /same verified email/);
});

test('Firebase-only accounts cannot unlink and another account cannot claim an existing UID', async () => {
  const { auth, records } = setup();
  await auth.firebaseLogin('google');
  await assert.rejects(auth.unlinkFirebase(id), /password is required/);
  records.set(other, { id: other, email: 'ada@example.com', name: 'Other', password: 'local-hash' });
  await assert.rejects(auth.linkFirebase(other, 'google'), /another NexProbe account/);
});

test('Firebase configuration and password model preserve existing authentication', () => {
  assert.equal(typeof firebaseConfigured(), 'boolean');
  assert.equal(User.schema.path('firebaseUid').options.sparse, true);
  assert.equal(User.schema.path('password').options.select, false);
});
