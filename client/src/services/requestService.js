import { api } from './api.js';

export const executeRequest = async (method, url, headers = {}, body = null, params = {}, bodyType = 'json', authentication = {}, options = {}) => {
  const response = await api.post('/requests/execute', {
    method,
    url,
    headers,
    body,
    params,
    bodyType,
    authentication,
    ...options,
  }, { timeout: 45000 });
  return response.data.data;
};

export const saveRequest = async (name, method, url, params, headers, body, bodyType, authentication, collectionId, folderId, options = {}) => {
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
    ...options,
  });
  return response.data.data;
};

export const getSavedRequest = async (id) => {
  const response = await api.get(`/requests/${id}`);
  return response.data.data;
};

export const duplicateSavedRequest = (request, collectionId, folderId, name = request.name) => saveRequest(
  name, request.method, request.url, request.params, request.headers, request.body, request.bodyType, request.authentication, collectionId, folderId,
  { assertions: request.assertions, script: request.script, description: request.description },
);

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

export const getRequestHistory = async (limit = 50, filters = {}) => {
  const response = await api.get('/history', { params: { limit, ...filters } });
  return response.data.data;
};

export const getRequestHistoryDetail = async (id) => {
  const response = await api.get(`/history/${encodeURIComponent(id)}`);
  return response.data.data;
};

export const runPerformance = async (request, iterations, concurrency) => {
  const response = await api.post('/requests/performance', { ...request, iterations, concurrency });
  return response.data.data;
};
