import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { policyStatus } from '../services/policyService.js';

const policyAcceptanceSchema = new mongoose.Schema({
  version: { type: String, required: true, maxlength: 64 },
  acceptedAt: { type: Date, required: true },
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  disabled: { type: Boolean, default: false },
  password: { type: String, required: function () { return !this.firebaseUid; }, select: false },
  firebaseUid: { type: String, unique: true, sparse: true, select: false },
  twoFactorSecret: { type: String, select: false },
  twoFactorPendingSecret: { type: String, select: false },
  twoFactorPendingExpires: { type: Date, select: false },
  twoFactorRecoveryCodes: { type: [String], select: false },
  twoFactorLastStep: { type: Number, select: false },
  policyAcceptance: { type: policyAcceptanceSchema, default: undefined },
}, { timestamps: { createdAt: true, updatedAt: false } });

export function publicUser(user, version = config.policyVersion) {
  return { id: String(user._id || user.id), name: user.name, email: user.email, createdAt: user.createdAt, firebaseLinked: Boolean(user.firebaseUid), hasPassword: Boolean(user.password), twoFactorEnabled: Boolean(user.twoFactorSecret), role: user.role || 'user', disabled: Boolean(user.disabled), policy: policyStatus(user, version) };
}

export const User = mongoose.model('User', userSchema);
