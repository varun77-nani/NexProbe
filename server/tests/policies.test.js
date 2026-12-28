import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/authService.js';
import { policyStatus } from '../src/services/policyService.js';

const id = '000000000000000000000001';
const secret = 'policy-test-secret-at-least-32-characters';

function fixture(version = '1.0') {
  const record = { id, name: 'Ada', email: 'ada@example.com' };
  const users = {
    findById: async () => record,
    acceptPolicy: async (_id, value, acceptedAt) => { if (record.policyAcceptance?.version === value) return null; record.policyAcceptance = { version: value, acceptedAt }; return record; },
  };
  const auth = createAuthService({ users, secret, policy: version });
  return { auth, record };
}

test('policy consent is explicit, versioned, timestamped and idempotent', async () => {
  const { auth, record } = fixture();
  assert.deepEqual(policyStatus(record, '1.0'), { requiredVersion: '1.0', acceptedVersion: null, acceptedAt: null, accepted: false });
  await assert.rejects(auth.acceptPolicies(id, { version: '1.0' }), (error) => error.status === 422);
  await assert.rejects(auth.acceptPolicies(id, { accepted: true, version: 'old' }), (error) => error.status === 409);
  const first = await auth.acceptPolicies(id, { accepted: true, version: '1.0' });
  assert.equal(first.policy.accepted, true);
  assert.ok(first.policy.acceptedAt instanceof Date);
  const date = first.policy.acceptedAt;
  assert.equal((await auth.acceptPolicies(id, { accepted: true, version: '1.0' })).policy.acceptedAt, date);
  assert.equal(policyStatus(record, '2.0').accepted, false);
});

test('policy gate protects feature routes but permits auth status and explicit acceptance', async () => {
  const { auth, record } = fixture();
  const server = createApp({ getStatus: () => 'connected', auth }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const token = (await import('jsonwebtoken')).default.sign({ purpose: 'access' }, secret, { subject: id });
  const call = (path, method = 'GET', body) => fetch(`http://127.0.0.1:${server.address().port}/api${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
  try {
    assert.equal((await call('/auth/me')).status, 200);
    assert.equal((await call('/users/me')).status, 200);
    const blocked = await call('/requests');
    assert.equal(blocked.status, 403);
    assert.equal((await blocked.json()).code, 'POLICY_ACCEPTANCE_REQUIRED');
    assert.equal((await call('/auth/policies/accept', 'POST', { accepted: true, version: 'old' })).status, 409);
    const accepted = await call('/auth/policies/accept', 'POST', { accepted: true, version: '1.0' });
    assert.equal(accepted.status, 200);
    assert.equal((await accepted.json()).data.user.policy.accepted, true);
    assert.ok(record.policyAcceptance.acceptedAt);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
