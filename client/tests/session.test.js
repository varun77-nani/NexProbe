import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isExpiredSession } from '../src/utils/session.js';

test('expired protected sessions are distinguished from failed sign-in attempts', () => {
  const error = (status, url) => ({ response: { status }, config: { url } });
  assert.equal(isExpiredSession(error(401, '/requests')), true);
  assert.equal(isExpiredSession(error(401, '/auth/me')), true);
  assert.equal(isExpiredSession(error(403, '/requests')), false);
  assert.equal(isExpiredSession(error(401, '/auth/login')), false);
  assert.equal(isExpiredSession(error(401, '/auth/register')), false);
  assert.equal(isExpiredSession(error(401, '/auth/firebase')), false);
  assert.equal(isExpiredSession(error(401, '/auth/two-factor/verify')), false);
  assert.equal(isExpiredSession(error(401, '/auth/firebase/link')), true);
  assert.equal(isExpiredSession(), false);
});
