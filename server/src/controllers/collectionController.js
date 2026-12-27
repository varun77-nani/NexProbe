import mongoose from 'mongoose';
import { Collection } from '../models/Collection.js';
import { SavedRequest } from '../models/SavedRequest.js';
import { HttpError } from '../utils/httpError.js';
import { recordActivity } from '../services/activityService.js';

function id(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid identifier.');
  return value;
}

function fields(body) {
  if (typeof body?.name !== 'string' || !body.name.trim() || body.name.length > 100) throw new HttpError(400, 'A name between 1 and 100 characters is required.');
  if (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 500)) throw new HttpError(400, 'Description must be text up to 500 characters.');
  return { name: body.name.trim(), ...(body.description !== undefined && { description: body.description.trim() }) };
}

export function createCollectionHandlers({ collections = Collection, requests = SavedRequest } = {}) {
  async function get(userId, collectionId) {
    const collection = await collections.findOne({ _id: id(collectionId), userId });
    if (!collection) throw new HttpError(404, 'Collection not found.');
    return collection;
  }
  return {
    async create(req, res) {
      const data = await collections.create({ userId: req.user.id, ...fields(req.body) });
      await recordActivity(req.user.id, 'collection.create', data._id);
      return res.status(201).json({ success: true, data });
    },
    async list(req, res) {
      const data = await collections.find({ userId: req.user.id }).sort({ createdAt: -1 });
      return res.json({ success: true, data });
    },
    async get(req, res) {
      return res.json({ success: true, data: await get(req.user.id, req.params.id) });
    },
    async update(req, res) {
      const collection = await get(req.user.id, req.params.id);
      const data = req.body || {};
      if ('name' in data) collection.name = fields({ name: data.name }).name;
      if ('description' in data) {
        if (typeof data.description !== 'string' || data.description.length > 500) throw new HttpError(400, 'Description must be text up to 500 characters.');
        collection.description = data.description.trim();
      }
      if ('folders' in data) {
        if (!Array.isArray(data.folders)) throw new HttpError(400, 'Folders must be an array.');
        const seen = new Set();
        for (const folder of data.folders) {
          if (!folder.name || typeof folder.name !== 'string' || folder.name.length > 100) throw new HttpError(400, 'Each folder needs a name up to 100 characters.');
          if (folder._id) {
            if (!mongoose.isObjectIdOrHexString(folder._id)) throw new HttpError(400, 'Invalid folder identifier.');
            if (seen.has(String(folder._id))) throw new HttpError(400, 'Duplicate folder identifiers are not allowed.');
            seen.add(String(folder._id));
          }
        }
        for (const folder of data.folders) {
          if (folder.parentId && !seen.has(String(folder.parentId))) throw new HttpError(400, 'Folder parent not found.');
          const visited = new Set([String(folder._id)]);
          let parent = folder.parentId;
          while (parent) {
            if (visited.has(String(parent))) throw new HttpError(400, 'Folder hierarchy cannot contain a cycle.');
            visited.add(String(parent));
            parent = data.folders.find((item) => String(item._id) === String(parent))?.parentId;
          }
        }
        const retained = new Set(data.folders.filter((folder) => folder._id).map((folder) => String(folder._id)));
        await requests.updateMany({ userId: req.user.id, collectionId: collection._id, folderId: { $nin: [...retained] } }, { $set: { folderId: null } });
        collection.folders = data.folders;
      }
      await collection.save();
      await recordActivity(req.user.id, 'collection.update', collection._id);
      return res.json({ success: true, data: collection });
    },
    async remove(req, res) {
      const collection = await get(req.user.id, req.params.id);
      await requests.updateMany({ userId: req.user.id, collectionId: collection._id }, { $set: { collectionId: null, folderId: null } });
      await collections.deleteOne({ _id: collection._id, userId: req.user.id });
      await recordActivity(req.user.id, 'collection.delete', collection._id);
      return res.json({ success: true });
    },
  };
}

const handlers = createCollectionHandlers();
export const createCollectionHandler = handlers.create;
export const listCollectionsHandler = handlers.list;
export const getCollectionHandler = handlers.get;
export const updateCollectionHandler = handlers.update;
export const deleteCollectionHandler = handlers.remove;
