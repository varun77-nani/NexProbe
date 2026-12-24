import mongoose from 'mongoose';

const authSchema = new mongoose.Schema({
  type: { type: String, enum: ['none', 'bearer', 'basic', 'api-key'], default: 'none' },
  bearer: { type: String, default: '' },
  basicUsername: { type: String, default: '' },
  basicPassword: { type: String, default: '' },
  apiKeyName: { type: String, default: '' },
  apiKeyValue: { type: String, default: '' },
  apiKeyLocation: { type: String, enum: ['header', 'query'], default: 'header' },
}, { _id: false });

const savedRequestSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  collectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Collection', default: null },
  folderId: { type: mongoose.Schema.Types.ObjectId, default: null },
  name: { type: String, required: true, trim: true, maxlength: 200 },
  method: { type: String, required: true, uppercase: true, enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] },
  url: { type: String, required: true, maxlength: 4096 },
  params: { type: Map, of: String, default: new Map() },
  headers: { type: Map, of: String, default: new Map() },
  body: { type: String, default: '' },
  bodyType: { type: String, enum: ['json', 'raw', 'form-data', 'form-urlencoded'], default: 'json' },
  authentication: { type: authSchema, default: () => ({}) },
  createdAt: { type: Date, default: Date.now },
});

savedRequestSchema.index({ userId: 1, collectionId: 1, createdAt: -1 });
savedRequestSchema.index({ userId: 1, createdAt: -1 });

export const SavedRequest = mongoose.model('SavedRequest', savedRequestSchema);
