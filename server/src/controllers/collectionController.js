import mongoose from 'mongoose';
import { Collection } from '../models/Collection.js';
import { SavedRequest } from '../models/SavedRequest.js';
import { HttpError } from '../utils/httpError.js';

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
            if (seen.has(String(folder._id))) throw new HttpError(400, 'Duplicate folder identifiers are not allowed.');
            seen.add(String(folder._id));
          }
        }
        for (const folder of data.folders) if (folder.parentId && !seen.has(String(folder.parentId))) throw new HttpError(400, 'Folder parent not found.');
        collection.folders = data.folders;
      }
      await collection.save();
      return res.json({ success: true, data: collection });
    },
    async remove(req, res) {
      const collection = await get(req.user.id, req.params.id);
      await requests.updateMany({ userId: req.user.id, collectionId: collection._id }, { $set: { collectionId: null, folderId: null } });
      await collections.deleteOne({ _id: collection._id, userId: req.user.id });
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
