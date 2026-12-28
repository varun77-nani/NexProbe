import axios from 'axios';
import { getGoogleCredential } from './firebase.js';

export function createApiClient(baseURL = import.meta.env?.VITE_API_URL || '/api') {
  return axios.create({ baseURL, timeout: 10000 });
}

export const api = createApiClient();

export async function acceptPolicies(version, client = api) {
  const response = await client.post('/auth/policies/accept', { accepted: true, version });
  return response.data;
}

export async function getHealth(options = {}, client = api) {
  const response = await client.get('/health', options);
  return response.data;
}

export async function sendContact(values, client = api) {
  const response = await client.post('/contact', values, { timeout: 45000 });
  if (response.data?.success !== true) throw new Error('Invalid contact response.');
  return response.data;
}

export function setAccessToken(token, client = api) {
  if (token) client.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete client.defaults.headers.common.Authorization;
}

export async function registerAccount(data, client = api) {
  const response = await client.post('/auth/register', data);
  return response.data;
}

export async function loginAccount(data, client = api) {
  const response = await client.post('/auth/login', data);
  return response.data;
}

export async function setupTwoFactor(password, client = api) {
  const response = await client.post('/auth/two-factor/setup', { password });
  return response.data;
}

export async function enableTwoFactor(code, client = api) {
  const response = await client.post('/auth/two-factor/enable', { code });
  return response.data;
}

export async function disableTwoFactor(code, client = api) {
  const response = await client.post('/auth/two-factor/disable', { code });
  return response.data;
}

export async function verifyTwoFactor(challenge, code, client = api) {
  const response = await client.post('/auth/two-factor/verify', { challenge, code });
  return response.data;
}

export async function getCurrentUser(token, client = api) {
  const response = await client.get('/auth/me', token ? { headers: { Authorization: `Bearer ${token}` } } : {});
  return response.data;
}

export async function getDashboard(options = {}, client = api) {
  const response = await client.get('/dashboard', options);
  return response.data;
}

export async function firebaseStatus(client = api) {
  const response = await client.get('/auth/firebase/status');
  return response.data;
}

export async function firebaseLogin(idToken, client = api) {
  const googleIdToken = client === api ? getGoogleCredential() : null;
  const response = await postFirebase('/auth/firebase', { idToken, ...(googleIdToken && { googleIdToken }) }, client);
  return response.data;
}

export async function linkFirebase(idToken, client = api) {
  const googleIdToken = client === api ? getGoogleCredential() : null;
  const response = await postFirebase('/auth/firebase/link', { idToken, ...(googleIdToken && { googleIdToken }) }, client);
  return response.data;
}

async function postFirebase(path, data, client) {
  const options = { timeout: 20000 };
  try {
    return await client.post(path, data, options);
  } catch (error) {
    const env = import.meta.env;
    if (client !== api || !env?.DEV || env.VITE_API_URL && env.VITE_API_URL !== '/api' || !isFirebaseProxyFailure(error)) throw error;
    const target = (env.VITE_API_PROXY_TARGET || 'http://localhost:5000').replace(/\/$/, '');
    const fallback = createApiClient(target.endsWith('/api') ? target : `${target}/api`);
    const token = client.defaults.headers.common.Authorization;
    if (token) fallback.defaults.headers.common.Authorization = token;
    return fallback.post(path, data, options);
  }
}

export function isFirebaseProxyFailure(error) {
  if (!error.request) return false;
  if (!error.response) return true;
  return error.response.status >= 500 && (!error.response.data || typeof error.response.data === 'string');
}

export async function unlinkFirebase(client = api) {
  const response = await client.delete('/auth/firebase/link');
  return response.data;
}

export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const response = error.response;
  if (response?.data?.message) return response.data.message;
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return 'The server took too long to respond. It may be waking up; wait a moment and try again. Check your inbox before retrying, as the email may already have been sent.';
  if (response?.status === 404 && typeof response.data === 'string' && /<!doctype html|<html/i.test(response.data)) return 'The NexProbe API was not found. Configure VITE_API_URL to the backend /api URL and redeploy the frontend, or use the same-origin deployment.';
  if (error.request) return 'Cannot reach the NexProbe API. Check that the backend is running and try again. If it is hosted separately, check VITE_API_URL and the backend CLIENT_URL.';
  return fallback;
}
