import mongoose from 'mongoose';
import { SavedRequest } from '../models/SavedRequest.js';
import { Collection } from '../models/Collection.js';
import { RequestHistory } from '../models/RequestHistory.js';
import { executeRequest } from '../services/requestExecutor.js';
import { HttpError } from '../utils/httpError.js';

const methods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const bodyTypes = new Set(['json', 'raw', 'form-urlencoded', 'form-data']);

function objectId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid identifier.');
  return value;
}

function validate(data, saving = false) {
  if (saving && (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 200)) throw new HttpError(400, 'A request name is required (maximum 200 characters).');
  if (typeof data.url !== 'string' || !data.url.trim() || data.url.length > 4096 || !methods.has(String(data.method).toUpperCase())) throw new HttpError(400, 'A valid HTTP method and URL are required.');
  if (data.bodyType && !bodyTypes.has(data.bodyType)) throw new HttpError(400, 'Unsupported request body format.');
  if (data.headers && (typeof data.headers !== 'object' || Array.isArray(data.headers))) throw new HttpError(400, 'Headers must be an object.');
  if (data.authentication && !['none', 'bearer', 'basic', 'api-key'].includes(data.authentication.type || 'none')) throw new HttpError(400, 'Unsupported authentication type.');
  return { ...data, method: data.method.toUpperCase() };
}

function cleanFields(value, auth = {}) {
  auth ||= {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const secret = /authorization|cookie|token|secret|password|api[-_]?key/i;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !secret.test(key) && (auth.apiKeyLocation !== 'header' || key.toLowerCase() !== auth.apiKeyName?.toLowerCase())));
}

async function collectionFor(userId, collectionId, folderId, collections) {
  if (!collectionId) return null;
  const collection = await collections.findOne({ _id: objectId(collectionId), userId });
  if (!collection) throw new HttpError(404, 'Collection not found.');
  if (folderId && !collection.folders?.some((folder) => String(folder._id) === String(folderId))) throw new HttpError(404, 'Folder not found.');
  return collection;
}

export function createRequestHandlers({ history = RequestHistory, requests = SavedRequest, collections = Collection, execute = executeRequest } = {}) {
  return {
    async execute(req, res) {
      const config = validate(req.body || {});
      const userId = req.user.id;
      const start = Date.now();
      let result;
      let failure;
      try {
        result = await execute(config.method, config.url, config.headers, config.body, 30000, { params: config.params, bodyType: config.bodyType, authentication: config.authentication });
      } catch (error) {
        failure = error;
      }
      await history.create({
        userId, method: config.method, url: config.url, statusCode: result?.status ?? null, responseTime: Date.now() - start, timestamp: new Date(),
        request: { params: cleanFields(config.params), headers: cleanFields(config.headers, config.authentication), bodyType: config.bodyType || 'json' },
      });
      if (failure) {
        const status = /timed out/i.test(failure.message) ? 408 : /too large/i.test(failure.message) ? 413 : /private|reserved|hostname|redirect|URL|header|JSON|multipart|method/i.test(failure.message) ? 400 : 502;
        throw new HttpError(status, failure.message);
      }
      return res.json({ success: true, data: result });
    },
    async save(req, res) {
      const data = validate(req.body || {}, true);
      await collectionFor(req.user.id, data.collectionId, data.folderId, collections);
      const request = await requests.create({ userId: req.user.id, name: data.name.trim(), method: data.method, url: data.url, params: data.params || {}, headers: data.headers || {}, body: data.body || '', bodyType: data.bodyType || 'json', authentication: data.authentication || { type: 'none' }, collectionId: data.collectionId || null, folderId: data.folderId || null });
      return res.status(201).json({ success: true, data: request });
    },
    async list(req, res) {
      const filter = { userId: req.user.id };
      if (req.query.collectionId) filter.collectionId = objectId(req.query.collectionId);
      const data = await requests.find(filter).sort({ createdAt: -1 });
      return res.json({ success: true, data });
    },
    async get(req, res) {
      const data = await requests.findOne({ _id: objectId(req.params.id), userId: req.user.id });
      if (!data) throw new HttpError(404, 'Request not found.');
      return res.json({ success: true, data });
    },
    async update(req, res) {
      const data = await requests.findOne({ _id: objectId(req.params.id), userId: req.user.id });
      if (!data) throw new HttpError(404, 'Request not found.');
      const update = validate({ ...data.toObject(), ...(req.body || {}) }, true);
      await collectionFor(req.user.id, update.collectionId, update.folderId, collections);
      for (const key of ['name', 'method', 'url', 'params', 'headers', 'body', 'bodyType', 'authentication', 'collectionId', 'folderId']) {
        if (key in (req.body || {})) data[key] = update[key];
      }
      await data.save();
      return res.json({ success: true, data });
    },
    async remove(req, res) {
      const data = await requests.findOneAndDelete({ _id: objectId(req.params.id), userId: req.user.id });
      if (!data) throw new HttpError(404, 'Request not found.');
      return res.json({ success: true });
    },
    async history(req, res) {
      const limit = Number(req.query.limit ?? 50);
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new HttpError(400, 'History limit must be between 1 and 200.');
      const data = await history.find({ userId: req.user.id }).sort({ timestamp: -1 }).limit(limit);
      return res.json({ success: true, data });
    },
    async clear(req, res) {
      await history.deleteMany({ userId: req.user.id });
      return res.json({ success: true });
    },
  };
}

const handlers = createRequestHandlers();
export const executeRequestHandler = handlers.execute;
export const saveRequestHandler = handlers.save;
export const getSavedRequestHandler = handlers.get;
export const updateSavedRequestHandler = handlers.update;
export const deleteSavedRequestHandler = handlers.remove;
export const listSavedRequestsHandler = handlers.list;
export const getRequestHistoryHandler = handlers.history;
export const clearHistoryHandler = handlers.clear;
