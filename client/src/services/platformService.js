import { api } from './api.js';

function payload(response) {
  return response.data && Object.prototype.hasOwnProperty.call(response.data, 'data') ? response.data.data : response.data;
}

export async function listEnvironments(options = {}, client = api) {
  return payload(await client.get('/environments', options));
}

export async function createEnvironment(data, client = api) {
  return payload(await client.post('/environments', data));
}

export async function updateEnvironment(id, data, client = api) {
  return payload(await client.patch(`/environments/${id}`, data));
}

export async function deleteEnvironment(id, client = api) {
  return payload(await client.delete(`/environments/${id}`));
}

export async function listAdminUsers(options = {}, client = api) {
  return payload(await client.get('/admin/users', options));
}

export async function updateAdminUser(id, data, client = api) {
  return payload(await client.patch(`/admin/users/${id}`, data));
}

export async function getAdminActivity(options = {}, client = api) {
  return payload(await client.get('/admin/activity', options));
}

export async function listAdminCollections(filters = {}, options = {}, client = api) {
  return payload(await client.get('/admin/collections', { ...options, params: filters }));
}

export async function getAdminCollection(id, options = {}, client = api) {
  return payload(await client.get(`/admin/collections/${encodeURIComponent(id)}`, options));
}

export async function deleteAdminCollection(id, client = api) {
  return payload(await client.delete(`/admin/collections/${encodeURIComponent(id)}`));
}

export async function importCollection(collection, client = api) {
  return payload(await client.post('/collections/import', { collection }));
}

export async function exportCollection(id, client = api) {
  return payload(await client.get(`/collections/${id}/export`));
}

export async function getCollectionDocumentation(id, client = api) {
  return payload(await client.get(`/collections/${id}/documentation`));
}

export async function exportCollectionOpenApi(id, client = api) {
  return payload(await client.get(`/collections/${id}/openapi`));
}

export const listUsers = listAdminUsers;
export const updateUser = updateAdminUser;
export const getActivity = getAdminActivity;
export const getDocumentation = getCollectionDocumentation;
export const getEnvironments = listEnvironments;
export const getAdminUsers = listAdminUsers;
export const getUsers = listAdminUsers;
