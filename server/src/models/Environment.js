import mongoose from 'mongoose';
import { protect, reveal } from '../services/credentialService.js';

const variableSchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true, maxlength: 200 },
  value: { type: String, default: '', get: reveal },
  secret: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
}, { _id: false });

const environmentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  variables: { type: [variableSchema], default: [] },
}, { timestamps: true });

environmentSchema.index({ userId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
environmentSchema.index({ userId: 1, createdAt: -1 });
environmentSchema.pre('validate', function () {
  for (const variable of this.variables || []) if (variable.secret) variable.value = protect(variable.value);
});

export const Environment = mongoose.model('Environment', environmentSchema);
