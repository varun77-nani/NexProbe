import axios from 'axios';

export function createApiClient(baseURL = import.meta.env?.VITE_API_URL || '/api') {
  return axios.create({ baseURL, timeout: 10000 });
}

export const api = createApiClient();

export async function getHealth(options = {}, client = api) {
  const response = await client.get('/health', options);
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
  const response = await client.post('/auth/firebase', { idToken });
  return response.data;
}

export async function linkFirebase(idToken, client = api) {
  const response = await client.post('/auth/firebase/link', { idToken });
  return response.data;
}

export async function unlinkFirebase(client = api) {
  const response = await client.delete('/auth/firebase/link');
  return response.data;
}

export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error.response?.data?.message || (error.request ? 'Cannot reach the API. Please try again.' : fallback);
}
