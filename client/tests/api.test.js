import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acceptPolicies, apiErrorMessage, createApiClient, disableTwoFactor, enableTwoFactor, firebaseLogin, getCurrentUser, getDashboard, getHealth, isFirebaseProxyFailure, loginAccount, registerAccount, setAccessToken, setupTwoFactor, verifyTwoFactor } from '../src/services/api.js';
import { validateAuth } from '../src/utils/authValidation.js';
import { formatDay, formatTimestamp, initials, statusLabel, statusTone } from '../src/utils/dashboard.js';
import { firebaseConfigured, firebaseConfigurationMessage, firebaseErrorMessage } from '../src/services/firebase.js';

test('the API client uses a same-origin default and a request timeout', () => {
  const client = createApiClient();
  assert.equal(client.defaults.baseURL, '/api');
  assert.equal(client.defaults.timeout, 10000);
});

test('health requests preserve cancellation and return the API payload', async () => {
  const client = createApiClient('https://api.example.test');
  const controller = new AbortController();
  const payload = { success: true, data: { status: 'ok', database: 'connected' } };
  client.defaults.adapter = async (config) => {
    assert.equal(config.baseURL, 'https://api.example.test');
    assert.equal(config.url, '/health');
    assert.equal(config.signal, controller.signal);
    return { data: payload, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.deepEqual(await getHealth({ signal: controller.signal }, client), payload);
});

test('authentication requests send only intended payloads and bearer tokens', async () => {
  const client = createApiClient();
  const calls = [];
  client.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: { success: true, data: {} }, status: 200, statusText: 'OK', headers: {}, config };
  };
  await registerAccount({ name: 'Ada', email: 'ada@example.com', password: 'secret123' }, client);
  await loginAccount({ email: 'ada@example.com', password: 'secret123' }, client);
  setAccessToken('test-token', client);
  await getCurrentUser(undefined, client);
  assert.equal(calls[0].url, '/auth/register');
  assert.equal(calls[1].url, '/auth/login');
  assert.equal(calls[2].headers.Authorization, 'Bearer test-token');
  assert.equal(JSON.parse(calls[0].data).name, 'Ada');
  setAccessToken(null, client);
  assert.equal(client.defaults.headers.common.Authorization, undefined);
});

test('client auth validation distinguishes registration and login', () => {
  assert.deepEqual(Object.keys(validateAuth({ email: 'invalid', password: '' }, true)), ['name', 'email', 'password']);
  assert.deepEqual(validateAuth({ email: 'ada@example.com', password: 'secret12' }, false), {});
  assert.ok(validateAuth({ email: 'ada@example.com', password: 'é'.repeat(37) }, true).password);
});

test('dashboard requests preserve cancellation and return dashboard data', async () => {
  const client = createApiClient();
  const controller = new AbortController();
  client.defaults.adapter = async (config) => {
    assert.equal(config.url, '/dashboard');
    assert.equal(config.signal, controller.signal);
    return { data: { success: true, data: { metrics: { total: 2 } } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.deepEqual(await getDashboard({ signal: controller.signal }, client), { success: true, data: { metrics: { total: 2 } } });
});

test('dashboard formatting handles empty values and HTTP failures', () => {
  assert.equal(initials('Ada Lovelace'), 'AL');
  assert.equal(initials(''), 'N');
  assert.equal(statusLabel(null), 'Failed');
  assert.equal(statusTone(201), 'success');
  assert.equal(statusTone(503), 'failed');
  assert.equal(statusTone(101), 'neutral');
  assert.equal(formatTimestamp(null), 'Unknown time');
  assert.equal(formatTimestamp('invalid'), 'Unknown time');
  assert.equal(formatDay('2026-12-21'), 'Mon');
});

test('Firebase requires all public web configuration fields', () => {
  assert.equal(firebaseConfigured({}), false);
  assert.equal(firebaseConfigured({ VITE_FIREBASE_API_KEY: 'public', VITE_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com' }), false);
  assert.equal(firebaseConfigured({ VITE_FIREBASE_API_KEY: ' ', VITE_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com', VITE_FIREBASE_PROJECT_ID: 'project' }), false);
  assert.equal(firebaseConfigured({ VITE_FIREBASE_API_KEY: 'public', VITE_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com', VITE_FIREBASE_PROJECT_ID: 'project' }), true);
  assert.match(firebaseErrorMessage({ code: 'auth/popup-blocked' }), /pop-ups/);
  assert.match(firebaseErrorMessage({ code: 'auth/network-request-failed' }), /connection/);
});

test('Google sign-in gives deployment-specific configuration and authorized-domain guidance', () => {
  const configuration = firebaseConfigurationMessage();
  assert.match(configuration, /VITE_FIREBASE_API_KEY/);
  assert.match(configuration, /VITE_FIREBASE_AUTH_DOMAIN/);
  assert.match(configuration, /VITE_FIREBASE_PROJECT_ID/);
  assert.match(configuration, /redeploy/);
  assert.match(firebaseErrorMessage({ code: 'auth/unauthorized-domain' }, 'nexprobe.onrender.com'), /"nexprobe\.onrender\.com".*Authorized domains/);
});

test('Google sign-in sends the Firebase ID token and gives actionable API errors', async () => {
  const client = createApiClient();
  client.defaults.adapter = async (config) => {
    assert.equal(config.url, '/auth/firebase');
    assert.equal(config.timeout, 20000);
    assert.deepEqual(JSON.parse(config.data), { idToken: 'test-token' });
    return { data: { success: true, data: { user: { id: '1' } } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.equal((await firebaseLogin('test-token', client)).data.user.id, '1');
  assert.match(apiErrorMessage({ request: {} }), /backend is running/);
  assert.equal(isFirebaseProxyFailure({ request: {}, response: { status: 500, data: '' } }), true);
  assert.equal(isFirebaseProxyFailure({ request: {}, response: { status: 503, data: { success: false } } }), false);
});

test('two-factor endpoints send only setup passwords, verification codes and challenges', async () => {
  const client = createApiClient();
  const calls = [];
  client.defaults.adapter = async (config) => {
    calls.push([config.url, JSON.parse(config.data), config.headers.Authorization]);
    return { data: { success: true, data: {} }, status: 200, statusText: 'OK', headers: {}, config };
  };
  setAccessToken('access', client);
  await setupTwoFactor('current', client);
  await enableTwoFactor('123456', client);
  await disableTwoFactor('654321', client);
  setAccessToken(null, client);
  await verifyTwoFactor('challenge', '123456', client);
  assert.deepEqual(calls, [
    ['/auth/two-factor/setup', { password: 'current' }, 'Bearer access'],
    ['/auth/two-factor/enable', { code: '123456' }, 'Bearer access'],
    ['/auth/two-factor/disable', { code: '654321' }, 'Bearer access'],
    ['/auth/two-factor/verify', { challenge: 'challenge', code: '123456' }, undefined],
  ]);
});

test('API errors still distinguish network failures and missing proxies', () => {
  assert.match(apiErrorMessage({ request: {}, code: 'ECONNABORTED' }), /waking up/);
  assert.match(apiErrorMessage({ request: {}, response: { status: 404, data: '<!doctype html><html></html>' } }), /VITE_API_URL/);
  assert.match(apiErrorMessage({ request: {} }), /CLIENT_URL/);
  assert.equal(apiErrorMessage({ request: {}, response: { status: 503, data: { message: 'Email is not configured.' } } }), 'Email is not configured.');
});

test('policy acceptance sends explicit consent and version with the current bearer token', async () => {
  const client = createApiClient();
  let call;
  client.defaults.adapter = async (config) => { call = config; return { data: { success: true, data: { user: { policy: { accepted: true } } } }, status: 200, statusText: 'OK', headers: {}, config }; };
  setAccessToken('access', client);
  assert.equal((await acceptPolicies('2.0', client)).data.user.policy.accepted, true);
  assert.equal(call.url, '/auth/policies/accept');
  assert.equal(call.headers.Authorization, 'Bearer access');
  assert.deepEqual(JSON.parse(call.data), { accepted: true, version: '2.0' });
});
