import mongoose from 'mongoose';

const historySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  method: { type: String, required: true, uppercase: true, maxlength: 12 },
  url: { type: String, required: true, maxlength: 4096 },
  statusCode: { type: Number, min: 0, max: 599, default: null },
  responseTime: { type: Number, min: 0, default: null },
  timestamp: { type: Date, default: Date.now, required: true },
  request: { type: mongoose.Schema.Types.Mixed, default: undefined },
  error: { type: String, maxlength: 500 },
});

historySchema.index({ userId: 1, timestamp: -1 });

export const RequestHistory = mongoose.model('RequestHistory', historySchema);
