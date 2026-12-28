import mongoose from 'mongoose';
import { SavedRequest } from '../models/SavedRequest.js';
import { Collection } from '../models/Collection.js';
import { RequestHistory } from '../models/RequestHistory.js';
import { executeRequest, inspectResponseBody, validateURL } from '../services/requestExecutor.js';
import { HttpError } from '../utils/httpError.js';
import { assertionsFor, runPerformance, runScript } from '../services/testingService.js';
import { resolveEnvironment, substitute } from '../services/environmentService.js';
import { bodyCredentials, credentials, protect, restoreCredentials, reveal, safeFields, safeUrl } from '../services/credentialService.js';
import { recordActivity } from '../services/activityService.js';

const methods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const bodyTypes = new Set(['json', 'xml', 'raw', 'form-urlencoded', 'form-data']);
let activeExecutions = 0;
const maxExecutions = 20;

function objectId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid identifier.');
  return value;
}

function validate(data, saving = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpError(400, 'A request object is required.');
  if (saving && (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 200)) throw new HttpError(400, 'A request name is required (maximum 200 characters).');
  if (typeof data.url !== 'string' || !data.url.trim() || data.url.length > 4096 || !methods.has(String(data.method).toUpperCase())) throw new HttpError(400, 'A valid HTTP method and URL are required.');
  if (data.bodyType && !bodyTypes.has(data.bodyType)) throw new HttpError(400, 'Unsupported request body format.');
  if (data.headers && (typeof data.headers !== 'object' || Array.isArray(data.headers))) throw new HttpError(400, 'Headers must be an object.');
  if (data.authentication && !['none', 'bearer', 'basic', 'api-key'].includes(data.authentication.type || 'none')) throw new HttpError(400, 'Unsupported authentication type.');
  if (data.assertions && (!Array.isArray(data.assertions) || data.assertions.length > 50)) throw new HttpError(400, 'At most 50 assertions are allowed.');
  if (data.script !== undefined && (typeof data.script !== 'string' || data.script.length > 12000)) throw new HttpError(400, 'Test script must be text up to 12000 characters.');
  if (data.description !== undefined && (typeof data.description !== 'string' || data.description.length > 5000)) throw new HttpError(400, 'Description must be text up to 5000 characters.');
  return { ...data, method: data.method.toUpperCase() };
}

function plain(value) {
  if (value instanceof Map) return Object.fromEntries(value);
  return value || {};
}

function saved(value) {
  if (!value) return value;
  const data = typeof value.toObject === 'function' ? value.toObject() : value;
  let unavailable = false;
  function restore(item) {
    const result = restoreCredentials(item);
    if (result.unavailable) unavailable = true;
    return result.value;
  }
  const headers = credentials(plain(data.headers), restore);
  const authentication = credentials(plain(data.authentication), restore);
  const body = bodyCredentials(data.body, restore);
  return { ...data, params: plain(data.params), headers, authentication, body, ...(unavailable && { credentialWarning: 'Some saved credentials could not be restored. Re-enter them before sending this request.' }) };
}

function restorableRequest(config) {
  return Object.fromEntries(['method', 'url', 'params', 'headers', 'body', 'bodyType', 'authentication', 'assertions', 'script', 'description', 'environmentId'].filter((key) => config[key] !== undefined).map((key) => [key, config[key]]));
}

function historyRecord(value, configuration = true) {
  const data = typeof value?.toObject === 'function' ? value.toObject() : value;
  if (!data) return data;
  const { configuration: encrypted, ...safe } = data.request || {};
  if (!encrypted) return { ...data, ...(data.request && { request: safe }), restorable: false };
  if (!configuration) return { ...data, request: safe, restorable: true };
  try { return { ...data, request: JSON.parse(reveal(encrypted)), restorable: true }; }
  catch { return { ...data, request: safe, restorable: true, restorationUnavailable: true }; }
}

function historySafeFields(value, auth = {}, location) {
  auth ||= {};
  const fields = safeFields(value, auth);
  if (auth.apiKeyLocation === location && auth.apiKeyName) {
    for (const key of Object.keys(fields)) if (key.toLowerCase() === auth.apiKeyName.toLowerCase()) delete fields[key];
  }
  return fields;
}

function historySafeUrl(value, auth = {}) {
  auth ||= {};
  const url = safeUrl(value);
  if (auth.apiKeyLocation !== 'query' || !auth.apiKeyName) return url;
  try { const target = new URL(url); target.searchParams.delete(auth.apiKeyName); return target.toString(); }
  catch { return url.replace(/([?&])([^=&]+)=([^&#]*)/g, (all, separator, key, item) => key.toLowerCase() === auth.apiKeyName.toLowerCase() ? `${separator}${key}=[redacted]` : all); }
}

async function collectionFor(userId, collectionId, folderId, collections) {
  if (!collectionId) return null;
  const collection = await collections.findOne({ _id: objectId(collectionId), userId });
  if (!collection) throw new HttpError(404, 'Collection not found.');
  if (folderId && !collection.folders?.some((folder) => String(folder._id) === String(folderId))) throw new HttpError(404, 'Folder not found.');
  return collection;
}

export function createRequestHandlers({ history = RequestHistory, requests = SavedRequest, collections = Collection, execute = executeRequest, environments } = {}) {
  async function run(config, userId) {
    const variables = await resolveEnvironment(userId, config.environmentId, environments);
    const resolved = substitute({ url: config.url, headers: config.headers, params: config.params, body: config.body, authentication: config.authentication }, variables);
    if (activeExecutions >= maxExecutions) throw new HttpError(429, 'Too many active requests. Please try again shortly.');
    activeExecutions++;
    try { return await execute(config.method, resolved.url, resolved.headers, resolved.body, 30000, { params: resolved.params, bodyType: config.bodyType, authentication: resolved.authentication }); }
    finally { activeExecutions--; }
  }
  function saveData(data, userId) {
    return { userId, name: data.name.trim(), method: data.method, url: data.url, params: data.params || {}, headers: credentials(data.headers), body: bodyCredentials(data.body || ''), bodyType: data.bodyType || 'json', authentication: credentials(data.authentication), collectionId: data.collectionId || null, folderId: data.folderId || null, assertions: data.assertions || [], script: data.script || '', description: data.description || '' };
  }
  return {
    async execute(req, res) {
      const config = validate(req.body || {});
      const userId = req.user.id;
      const start = Date.now();
      let result;
      let failure;
      try {
        result = await run(config, userId);
        if (config.assertions?.length) result = { ...result, assertions: assertionsFor(result, config.assertions) };
        if (config.script) result = { ...result, tests: await runScript(config.script, result) };
        const bodyValidation = inspectResponseBody(result.body, result.headers);
        if (bodyValidation) result = { ...result, bodyValidation };
      } catch (error) {
        failure = error;
      }
      await history.create({
        userId, method: config.method, url: historySafeUrl(config.url, config.authentication), statusCode: result?.status ?? null, responseTime: Date.now() - start, timestamp: new Date(), ...(failure && { error: failure.message.slice(0, 500) }),
        request: { params: historySafeFields(config.params, config.authentication, 'query'), headers: historySafeFields(config.headers, config.authentication, 'header'), bodyType: config.bodyType || 'json', configuration: protect(JSON.stringify(restorableRequest(config))) },
      });
      if (failure) {
        if (failure instanceof HttpError) throw failure;
        const status = /timed out/i.test(failure.message) ? 408 : /too large/i.test(failure.message) ? 413 : /private|reserved|hostname|redirect|URL|header|JSON|XML|multipart|method|environment variable|environment identifier|environment not found|assertion|script/i.test(failure.message) ? 400 : 502;
        throw new HttpError(status, failure.message);
      }
      await recordActivity(userId, 'request.execute');
      return res.json({ success: true, data: result });
    },
    async performance(req, res) {
      const config = validate(req.body || {});
      const iterations = req.body.iterations ?? 10;
      const concurrency = req.body.concurrency ?? 1;
      if (!Number.isInteger(iterations) || iterations < 1 || iterations > 100 || !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 10) throw new HttpError(400, 'Iterations must be 1–100 and concurrency 1–10.');
      try {
        const variables = await resolveEnvironment(req.user.id, config.environmentId, environments);
        validateURL(substitute(config.url, variables));
      } catch (error) { throw new HttpError(400, error.message); }
      const result = await runPerformance(config, (item) => run(item, req.user.id), { iterations, concurrency });
      return res.json({ success: true, data: result });
    },
    async save(req, res) {
      const data = validate(req.body || {}, true);
      await collectionFor(req.user.id, data.collectionId, data.folderId, collections);
      const request = await requests.create(saveData(data, req.user.id));
      return res.status(201).json({ success: true, data: saved(request) });
    },
    async list(req, res) {
      const filter = { userId: req.user.id };
      if (req.query.collectionId) filter.collectionId = objectId(req.query.collectionId);
      const data = await requests.find(filter).sort({ createdAt: -1 });
      return res.json({ success: true, data: data.map(saved) });
    },
    async get(req, res) {
      const data = await requests.findOne({ _id: objectId(req.params.id), userId: req.user.id });
      if (!data) throw new HttpError(404, 'Request not found.');
      return res.json({ success: true, data: saved(data) });
    },
    async update(req, res) {
      const data = await requests.findOne({ _id: objectId(req.params.id), userId: req.user.id });
      if (!data) throw new HttpError(404, 'Request not found.');
      const update = validate({ ...saved(data), ...(req.body || {}) }, true);
      await collectionFor(req.user.id, update.collectionId, update.folderId, collections);
      const encrypted = saveData(update, req.user.id);
      for (const key of ['name', 'method', 'url', 'params', 'headers', 'body', 'bodyType', 'authentication', 'collectionId', 'folderId', 'assertions', 'script', 'description']) {
        if (key in (req.body || {})) data[key] = encrypted[key];
      }
      await data.save();
      return res.json({ success: true, data: saved(data) });
    },
    async remove(req, res) {
      const data = await requests.findOneAndDelete({ _id: objectId(req.params.id), userId: req.user.id });
      if (!data) throw new HttpError(404, 'Request not found.');
      return res.json({ success: true });
    },
    async history(req, res) {
      const limit = Number(req.query.limit ?? 50);
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new HttpError(400, 'History limit must be between 1 and 200.');
      if (req.query.sort && !['newest', 'oldest'].includes(req.query.sort)) throw new HttpError(400, 'History sort must be newest or oldest.');
      const filter = { userId: req.user.id };
      if (req.query.method) {
        const method = String(req.query.method).toUpperCase();
        if (!methods.has(method)) throw new HttpError(400, 'Unsupported history method.');
        filter.method = method;
      }
      if (req.query.status === 'success') filter.statusCode = { $gte: 200, $lt: 400 };
      if (req.query.status === 'error') filter.$or = [{ statusCode: null }, { statusCode: { $gte: 400 } }];
      if (req.query.search) filter.url = { $regex: String(req.query.search).slice(0, 200).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      if (req.query.from || req.query.to) {
        filter.timestamp = {};
        if (req.query.from && !Number.isNaN(Date.parse(req.query.from))) filter.timestamp.$gte = new Date(req.query.from);
        if (req.query.to && !Number.isNaN(Date.parse(req.query.to))) {
          const end = new Date(req.query.to);
          if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) end.setUTCHours(23, 59, 59, 999);
          filter.timestamp.$lte = end;
        }
      }
      const data = await history.find(filter).sort({ timestamp: req.query.sort === 'oldest' ? 1 : -1 }).limit(limit);
      return res.json({ success: true, data: data.map((item) => historyRecord(item, req.query.configuration !== 'false')) });
    },
    async historyDetail(req, res) {
      const data = await history.findOne({ _id: objectId(req.params.id), userId: req.user.id });
      if (!data) throw new HttpError(404, 'History entry not found.');
      return res.json({ success: true, data: historyRecord(data) });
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
export const getRequestHistoryDetailHandler = handlers.historyDetail;
export const clearHistoryHandler = handlers.clear;
export const performanceHandler = handlers.performance;
