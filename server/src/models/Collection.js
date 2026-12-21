import mongoose from 'mongoose';

const folderSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  parentId: { type: mongoose.Schema.Types.ObjectId, default: null },
});

const collectionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  folders: { type: [folderSchema], default: [] },
}, { timestamps: { createdAt: true, updatedAt: false } });

collectionSchema.index({ userId: 1, createdAt: -1 });

export const Collection = mongoose.model('Collection', collectionSchema);
