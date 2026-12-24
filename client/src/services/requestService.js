import { api } from './api.js';

export const executeRequest = async (method, url, headers = {}, body = null, params = {}, bodyType = 'json', authentication = {}) => {
  const response = await api.post('/requests/execute', {
    method,
    url,
    headers,
    body,
    params,
    bodyType,
    authentication,
  });
  return response.data.data;
};

export const saveRequest = async (name, method, url, params, headers, body, bodyType, authentication, collectionId, folderId) => {
  const response = await api.post('/requests', {
    name,
    method,
    url,
    params,
    headers,
    body,
    bodyType,
    authentication,
    collectionId,
    folderId,
  });
  return response.data.data;
};

export const getSavedRequest = async (id) => {
  const response = await api.get(`/requests/${id}`);
  return response.data.data;
};

export const updateSavedRequest = async (id, data) => {
  const response = await api.patch(`/requests/${id}`, data);
  return response.data.data;
};

export const deleteSavedRequest = async (id) => {
  const response = await api.delete(`/requests/${id}`);
  return response.data;
};

export const listSavedRequests = async (collectionId = null) => {
  const params = collectionId ? { collectionId } : {};
  const response = await api.get('/requests', { params });
  return response.data.data;
};

export const getRequestHistory = async (limit = 50) => {
  const response = await api.get('/history', { params: { limit } });
  return response.data.data;
};
