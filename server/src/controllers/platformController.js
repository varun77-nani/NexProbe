import mongoose from 'mongoose';
import { Collection } from '../models/Collection.js';
import { Environment } from '../models/Environment.js';
import { PlatformActivity } from '../models/PlatformActivity.js';
import { SavedRequest } from '../models/SavedRequest.js';
import { User } from '../models/User.js';
import { bodyCredentials, credentials, protect, reveal, safeFields, safeUrl } from '../services/credentialService.js';
import { environmentFields, exportPostman, generateDocumentation, generateOpenApi, importPostman, publicEnvironment } from '../services/platformService.js';
import { HttpError } from '../utils/httpError.js';

function identifier(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid identifier.');
  return value;
}
function param(request, name, alternate) { return request.params?.[name] || request.params?.[alternate] || request.params?.id; }
function owner(request) {
  if (!request.user?.id) throw new HttpError(401, 'Authentication required.');
  return request.user.id;
}
function admin(request) {
  if (!request.user?.id) throw new HttpError(401, 'Authentication required.');
  if (request.user.role !== 'admin') throw new HttpError(403, 'Administrator access is required.');
}
function result(value) { return { success: true, data: value }; }
function plain(value) { return value && typeof value.toObject === 'function' ? value.toObject() : value; }
function duplicate(error) {
  if (error?.code === 11000) throw new HttpError(409, 'An environment with that name already exists.');
  throw error;
}
async function ordered(query, field = 'createdAt', direction = -1) {
  if (Array.isArray(query)) return query;
  if (typeof query?.sort === 'function') query = query.sort({ [field]: direction });
  return await query;
}
function safeUser(user) {
  if (!user) return user;
  const data = plain(user);
  return { id: String(data._id || data.id), name: data.name, email: data.email, role: data.role || 'user', disabled: Boolean(data.disabled), createdAt: data.createdAt };
}
function safeActivity(activity) {
  const data = plain(activity);
  if (!data) return data;
  const result = { ...data };
  if (result.details && typeof result.details === 'object') {
    const secret = /secret|password|token|authorization|cookie|api[-_]?key/i;
    result.details = Object.fromEntries(Object.entries(result.details).filter(([key]) => !secret.test(key)));
  }
  return result;
}

function requestCredentials(value, transform) {
  const data = credentials(value || {}, transform);
  for (const key of ['bearer', 'basicPassword', 'apiKeyValue']) if (data[key]) data[key] = transform(data[key]);
  return data;
}

function savedRequest(request) {
  const data = plain(request);
  if (!data) return data;
  return { ...data, headers: credentials(data.headers instanceof Map ? Object.fromEntries(data.headers) : data.headers, reveal), authentication: requestCredentials(data.authentication, reveal), body: bodyCredentials(data.body, reveal) };
}

function adminCollection(collection, owner) {
  const data = plain(collection);
  if (!data) return data;
  const user = plain(owner);
  return { _id: data._id || data.id, name: data.name, description: data.description || '', createdAt: data.createdAt, userId: data.userId, owner: user ? { id: String(user._id || user.id), name: user.name, email: user.email } : null, folders: (data.folders || []).map((folder) => { const value = plain(folder); return { _id: value._id || value.id, name: value.name, parentId: value.parentId || null }; }) };
}

function adminRequest(request) {
  const data = plain(request);
  const auth = data.authentication || {};
  const params = safeFields(data.params instanceof Map ? Object.fromEntries(data.params) : data.params);
  if (auth.apiKeyLocation === 'query' && auth.apiKeyName) delete params[auth.apiKeyName];
  let url = safeUrl(data.url);
  if (auth.apiKeyLocation === 'query' && auth.apiKeyName) {
    try { const target = new URL(url); target.searchParams.delete(auth.apiKeyName); url = target.toString(); } catch { /* Invalid or templated URLs are already sanitized by safeUrl. */ }
  }
  return { _id: data._id || data.id, name: data.name, method: data.method, url, description: data.description || '', bodyType: data.bodyType, folderId: data.folderId || null, collectionId: data.collectionId || null, createdAt: data.createdAt, params, headers: safeFields(data.headers instanceof Map ? Object.fromEntries(data.headers) : data.headers, auth), authentication: auth.type || 'none' };
}

function adminCollectionFilters(query = {}) {
  if (query.search !== undefined && (typeof query.search !== 'string' || query.search.length > 200)) throw new HttpError(400, 'Search must be text up to 200 characters.');
  if (query.sort !== undefined && !['newest', 'oldest', 'name'].includes(query.sort)) throw new HttpError(400, 'Sort must be newest, oldest or name.');
  const filter = {};
  if (query.userId) filter.userId = identifier(query.userId);
  return filter;
}

function escapeSearch(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

export function createPlatformHandlers({ environments = Environment, activities = PlatformActivity, users = User, collections = Collection, requests = SavedRequest } = {}) {
  async function collectionFor(userId, collectionId) {
    const collection = await collections.findOne({ _id: identifier(collectionId), userId });
    if (!collection) throw new HttpError(404, 'Collection not found.');
    return collection;
  }
  async function environmentFor(userId, environmentId) {
    const environment = await environments.findOne({ _id: identifier(environmentId), userId });
    if (!environment) throw new HttpError(404, 'Environment not found.');
    return environment;
  }
  async function log(userId, action, targetId, details) {
    if (typeof activities.create !== 'function') return;
    await activities.create({ userId, action, ...(targetId && { targetId }), ...(details && { details }) });
  }
  async function listRequests(userId, collectionId) {
    const query = requests.find({ userId, collectionId });
    return await ordered(query, 'createdAt', 1);
  }
  async function adminOwners(ids) {
    const unique = [...new Set(ids.filter(Boolean).map(String))];
    if (!unique.length) return new Map();
    const query = users.find({ _id: { $in: unique } });
    const data = await ordered(typeof query?.select === 'function' ? query.select('name email') : query);
    return new Map(data.map((item) => { const user = plain(item); return [String(user._id || user.id), user]; }));
  }
  async function adminCollectionFor(id) {
    const collection = await collections.findOne({ _id: identifier(id) });
    if (!collection) throw new HttpError(404, 'Collection not found.');
    return plain(collection);
  }
  async function adminRequests(collection) {
    const query = requests.find({ collectionId: collection._id || collection.id, userId: collection.userId }, 'name method url folderId collectionId userId description bodyType headers params authentication.type authentication.apiKeyName authentication.apiKeyLocation createdAt');
    return (await ordered(query, 'createdAt', 1)).map(adminRequest);
  }
  return {
    async listEnvironments(req, res) {
      const userId = owner(req);
      const data = await ordered(environments.find({ userId }));
      return res.json(result(data.map(publicEnvironment)));
    },
    async saveEnvironment(req, res) {
      const userId = owner(req);
      const id = param(req, 'environmentId', 'id') || req.body?._id || req.body?.id;
      const previous = id ? await environmentFor(userId, id) : null;
      const fields = environmentFields(req.body, previous ? plain(previous) : undefined);
      if (typeof environments.findOne === 'function') {
        const escaped = fields.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const conflict = await environments.findOne({ userId, name: new RegExp(`^${escaped}$`, 'i') });
        if (conflict && (!id || String(conflict._id || conflict.id) !== String(id))) throw new HttpError(409, 'An environment with that name already exists.');
      }
      if (id && previous) {
        let data;
        try {
          if (typeof previous.save === 'function') {
            for (const [key, value] of Object.entries(fields)) previous[key] = value;
            data = await previous.save();
          } else {
            data = await environments.findOneAndUpdate({ _id: identifier(id), userId }, { $set: fields }, { new: true, runValidators: true });
          }
        } catch (error) { duplicate(error); }
        if (!data) throw new HttpError(404, 'Environment not found.');
        return res.json(result(publicEnvironment(data)));
      }
      let data;
      try { data = await environments.create({ userId, ...fields }); } catch (error) { duplicate(error); }
      return res.status(201).json(result(publicEnvironment(data)));
    },
    async deleteEnvironment(req, res) {
      const userId = owner(req);
      const id = param(req, 'environmentId', 'id');
      const query = { _id: identifier(id), userId };
      const data = typeof environments.deleteOne === 'function' ? await environments.deleteOne(query) : await environments.findOneAndDelete(query);
      if (!data || data.deletedCount === 0) throw new HttpError(404, 'Environment not found.');
      return res.json({ success: true });
    },
    async importCollection(req, res) {
      const userId = owner(req);
      const input = req.body?.collection?.info ? req.body.collection : req.body?.data?.info ? req.body.data : req.body;
      const imported = importPostman(input);
      const collection = await collections.create({ userId, ...imported.collection });
      const collectionId = collection._id || collection.id;
      const saved = [];
      try {
        for (const request of imported.requests) {
          const { folderPath, ...data } = request;
          const created = await requests.create({ userId, collectionId, ...data, headers: credentials(data.headers), authentication: requestCredentials(data.authentication, protect), body: bodyCredentials(data.body) });
          saved.push(savedRequest(created));
        }
      } catch (error) {
        if (typeof requests.deleteMany === 'function') await requests.deleteMany({ userId, collectionId });
        if (typeof collections.deleteOne === 'function') await collections.deleteOne({ _id: collectionId, userId });
        throw error;
      }
      await log(userId, 'collection.import', collectionId);
      return res.status(201).json(result({ collection, requests: saved }));
    },
    async exportCollection(req, res) {
      const userId = owner(req);
      const collection = await collectionFor(userId, param(req, 'collectionId', 'id'));
      const data = await listRequests(userId, collection._id || collection.id);
      return res.json(result(exportPostman(plain(collection), data.map(savedRequest))));
    },
    async documentation(req, res) {
      const userId = owner(req);
      const collection = await collectionFor(userId, param(req, 'collectionId', 'id'));
      const data = await listRequests(userId, collection._id || collection.id);
      return res.json(result(generateDocumentation(plain(collection), data.map(savedRequest))));
    },
    async openApi(req, res) {
      const userId = owner(req);
      const collection = await collectionFor(userId, param(req, 'collectionId', 'id'));
      const data = await listRequests(userId, collection._id || collection.id);
      return res.json(result(generateOpenApi(plain(collection), data.map(savedRequest))));
    },
    async adminUsers(req, res) {
      admin(req);
      let query = users.find({});
      if (typeof query?.select === 'function') query = query.select('name email role disabled createdAt');
      const data = await ordered(query);
      return res.json(result(data.map(safeUser)));
    },
    async adminUpdateUser(req, res) {
      admin(req);
      const id = identifier(param(req, 'userId', 'id'));
      const role = req.body?.role;
      const disabled = req.body?.disabled;
      if (role !== undefined && !['user', 'admin'].includes(role)) throw new HttpError(400, 'Role must be user or admin.');
      if (disabled !== undefined && typeof disabled !== 'boolean') throw new HttpError(400, 'Disabled must be boolean.');
      if (role === undefined && disabled === undefined) throw new HttpError(400, 'A role or disabled status is required.');
      if (String(id) === String(owner(req)) && (role === 'user' || disabled === true)) throw new HttpError(400, 'You cannot disable or demote your own account.');
      const changes = { ...(role !== undefined && { role }), ...(disabled !== undefined && { disabled }) };
      const data = typeof users.findByIdAndUpdate === 'function' ? await users.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }) : await users.findOneAndUpdate({ _id: id }, { $set: changes }, { new: true, runValidators: true });
      if (!data) throw new HttpError(404, 'User not found.');
      await log(owner(req), 'user.role.update', id);
      return res.json(result(safeUser(data)));
    },
    async adminActivity(req, res) {
      admin(req);
      const data = await ordered(activities.find({}));
      return res.json(result(data.map(safeActivity)));
    },
    async adminCollections(req, res) {
      admin(req);
      const filter = adminCollectionFilters(req.query);
      const search = req.query?.search?.trim();
      if (search) {
        const regex = new RegExp(escapeSearch(search), 'i');
        const matchingUsers = await ordered(users.find({ $or: [{ name: regex }, { email: regex }] }, 'name email'));
        const userIds = matchingUsers.map((item) => { const data = plain(item); return data._id || data.id; });
        if (filter.userId) {
          if (!userIds.some((id) => String(id) === String(filter.userId))) filter.$or = [{ name: regex }, { description: regex }];
        } else {
          filter.$or = [{ name: regex }, { description: regex }, ...(userIds.length ? [{ userId: { $in: userIds } }] : [])];
        }
      }
      const sort = req.query?.sort === 'name' ? { name: 1 } : { createdAt: req.query?.sort === 'oldest' ? 1 : -1 };
      const query = collections.find(filter);
      const data = await (typeof query?.sort === 'function' ? query.sort(sort) : query);
      const owners = await adminOwners(data.map((item) => plain(item).userId));
      const ids = data.map((item) => { const value = plain(item); return value._id || value.id; });
      const counts = new Map();
      if (ids.length) {
        const query = requests.find({ collectionId: { $in: ids } }, 'collectionId userId');
        const items = await ordered(query);
        for (const item of items) {
          const data = plain(item);
          const id = String(data.collectionId);
          counts.set(id, (counts.get(id) || 0) + 1);
        }
      }
      return res.json(result(data.map((item) => { const collection = plain(item); const id = collection._id || collection.id; return { ...adminCollection(collection, owners.get(String(collection.userId))), requestCount: counts.get(String(id)) || 0 }; })));
    },
    async adminCollection(req, res) {
      admin(req);
      const collection = await adminCollectionFor(param(req, 'collectionId', 'id'));
      const owners = await adminOwners([collection.userId]);
      const data = await adminRequests(collection);
      await log(owner(req), 'admin.collection.view', collection._id || collection.id, { collectionName: collection.name, ownerId: String(collection.userId) });
      return res.json(result({ ...adminCollection(collection, owners.get(String(collection.userId))), requests: data, requestCount: data.length }));
    },
    async adminDeleteCollection(req, res) {
      admin(req);
      const collection = await adminCollectionFor(param(req, 'collectionId', 'id'));
      const id = collection._id || collection.id;
      const ownerId = collection.userId;
      const data = await adminRequests(collection);
      await requests.updateMany({ collectionId: id, userId: ownerId }, { $set: { collectionId: null, folderId: null } });
      const deleted = await collections.deleteOne({ _id: id, userId: ownerId });
      if (deleted.deletedCount === 0) throw new HttpError(404, 'Collection not found.');
      await log(owner(req), 'admin.collection.delete', id, { collectionName: collection.name, ownerId: String(ownerId), folderCount: (collection.folders || []).length, requestCount: data.length });
      return res.json({ success: true });
    },
  };
}

const handlers = createPlatformHandlers();
export const listEnvironmentsHandler = handlers.listEnvironments;
export const saveEnvironmentHandler = handlers.saveEnvironment;
export const deleteEnvironmentHandler = handlers.deleteEnvironment;
export const importCollectionHandler = handlers.importCollection;
export const exportCollectionHandler = handlers.exportCollection;
export const documentationHandler = handlers.documentation;
export const openApiHandler = handlers.openApi;
export const adminUsersHandler = handlers.adminUsers;
export const adminUpdateUserHandler = handlers.adminUpdateUser;
export const adminActivityHandler = handlers.adminActivity;
export const adminCollectionsHandler = handlers.adminCollections;
export const adminCollectionHandler = handlers.adminCollection;
export const adminDeleteCollectionHandler = handlers.adminDeleteCollection;
