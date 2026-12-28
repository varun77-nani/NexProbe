import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { createAuthService } from '../src/services/authService.js';

const secret = 'test-secret-that-is-at-least-32-characters-long';
const records = new Map();
let sequence = 0;
let database = 'connected';
let server;
let baseUrl;
const users = {
  async findByEmail(email) { return [...records.values()].find((user) => user.email === email); },
  async findById(id) { return records.get(id); },
  async create(data) {
    const id = (++sequence).toString(16).padStart(24, '0');
    const user = { ...data, id, createdAt: new Date() };
    records.set(id, user);
    return user;
  },
  async updateName(id, name) {
    const user = records.get(id);
    if (user) user.name = name;
    return user;
  },
  async acceptPolicy(id, version, acceptedAt) {
    const user = records.get(id);
    if (!user || user.policyAcceptance?.version === version) return null;
    user.policyAcceptance = { version, acceptedAt };
    return user;
  },
};

before(async () => {
  server = createApp({ getStatus: () => database, auth: createAuthService({ users, secret }) }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

function request(path, method = 'GET', body, token) {
  return fetch(`${baseUrl}/api${path}`, { method, headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) }, ...(body && { body: JSON.stringify(body) }) });
}

test('registration validates inputs and returns a signed token without a password', async () => {
  const invalid = await request('/auth/register', 'POST', { name: 'A', email: 'bad', password: 'short' });
  assert.equal(invalid.status, 422);
  assert.deepEqual(Object.keys((await invalid.json()).errors), ['name', 'email', 'password']);
  const response = await request('/auth/register', 'POST', { name: 'Ada Lovelace', email: ' ADA@Example.com ', password: 'CorrectHorse42' });
  assert.equal(response.status, 201);
  const { data } = await response.json();
  assert.equal(data.user.email, 'ada@example.com');
  assert.equal('password' in data.user, false);
  assert.equal(jwt.verify(data.token, secret).sub, data.user.id);
  assert.equal(await bcrypt.compare('CorrectHorse42', records.get(data.user.id).password), true);
  assert.notEqual(records.get(data.user.id).password, 'CorrectHorse42');
  const duplicate = await request('/auth/register', 'POST', { name: 'Another', email: 'ada@example.com', password: 'CorrectHorse42' });
  assert.equal(duplicate.status, 409);
});

test('login, protected profile and profile updates use the same account', async () => {
  const login = await request('/auth/login', 'POST', { email: 'ADA@example.com', password: 'CorrectHorse42' });
  assert.equal(login.status, 200);
  const { data } = await login.json();
  const me = await request('/auth/me', 'GET', undefined, data.token);
  assert.equal(me.status, 200);
  const profileData = (await me.json()).data.user;
  assert.equal(profileData.id, data.user.id);
  assert.equal((await request('/users/me', 'PATCH', { name: 'Ada Updated' }, data.token)).status, 403);
  const policy = profileData.policy;
  assert.equal((await request('/auth/policies/accept', 'POST', { accepted: true, version: policy.requiredVersion }, data.token)).status, 200);
  const patch = await request('/users/me', 'PATCH', { name: 'Ada Updated' }, data.token);
  assert.equal(patch.status, 200);
  assert.equal((await patch.json()).data.user.name, 'Ada Updated');
  const profile = await request('/users/me', 'GET', undefined, data.token);
  assert.equal((await profile.json()).data.user.name, 'Ada Updated');
  const incorrect = await request('/auth/login', 'POST', { email: 'ada@example.com', password: 'wrong-password' });
  assert.equal(incorrect.status, 401);
  const missing = await request('/auth/login', 'POST', { email: 'missing@example.com', password: 'wrong-password' });
  assert.equal(missing.status, 401);
  assert.equal((await missing.json()).message, (await incorrect.json()).message);
});

test('invalid tokens and unauthenticated protected requests are rejected', async () => {
  assert.equal((await request('/auth/me')).status, 401);
  assert.equal((await request('/users/me', 'GET', undefined, 'invalid')).status, 401);
  const expired = jwt.sign({}, secret, { subject: '000000000000000000000001', expiresIn: -1 });
  assert.equal((await request('/auth/me', 'GET', undefined, expired)).status, 401);
  const wrongSignature = jwt.sign({}, 'another-secret-that-is-long-enough', { subject: '000000000000000000000001' });
  assert.equal((await request('/users/me', 'GET', undefined, wrongSignature)).status, 401);
});

test('database outages return an explicit retryable error', async () => {
  const login = await request('/auth/login', 'POST', { email: 'ada@example.com', password: 'CorrectHorse42' });
  const { data } = await login.json();
  database = 'disconnected';
  const response = await request('/auth/login', 'POST', { email: 'ada@example.com', password: 'CorrectHorse42' });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).message, 'Database unavailable. Please try again shortly.');
  const protectedResponse = await request('/auth/me', 'GET', undefined, data.token);
  assert.equal(protectedResponse.status, 503);
  assert.equal((await protectedResponse.json()).message, 'Database unavailable. Please try again shortly.');
  database = 'connected';
});

test('the Mongoose user model indexes email and excludes password by default', async () => {
  assert.equal(User.schema.path('password').options.select, false);
  assert.equal(User.schema.path('email').options.unique, true);
  assert.equal(User.schema.path('createdAt').instance, 'Date');
  let invalid;
  try { await new User({ name: 'A', email: '', password: '' }).validate(); } catch (error) { invalid = error; }
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.password);
});
