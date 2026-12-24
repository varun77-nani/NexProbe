import { api } from './api.js';

export const executeRequest = async (method, url, headers = {}, body = null, params = {}) => {
  return api.post('/requests/execute', {
    method,
    url,
    headers,
    body,
    params,
  });
};

export const saveRequest = async (name, method, url, params, headers, body, bodyType, authentication, collectionId, folderId) => {
  return api.post('/requests', {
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
};

export const getSavedRequest = async (id) => {
  return api.get(`/requests/${id}`);
};

export const updateSavedRequest = async (id, data) => {
  return api.patch(`/requests/${id}`, data);
};

export const deleteSavedRequest = async (id) => {
  return api.delete(`/requests/${id}`);
};

export const listSavedRequests = async (collectionId = null) => {
  const params = collectionId ? { collectionId } : {};
  return api.get('/requests', { params });
};

export const getRequestHistory = async (limit = 50) => {
  return api.get('/history', { params: { limit } });
};
