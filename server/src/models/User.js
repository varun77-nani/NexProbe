import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  disabled: { type: Boolean, default: false },
  password: { type: String, required: function () { return !this.firebaseUid; }, select: false },
  firebaseUid: { type: String, unique: true, sparse: true, select: false },
  resetTokenHash: { type: String, select: false },
  resetTokenExpires: { type: Date, select: false },
  twoFactorSecret: { type: String, select: false },
  twoFactorPendingSecret: { type: String, select: false },
  twoFactorPendingExpires: { type: Date, select: false },
  twoFactorRecoveryCodes: { type: [String], select: false },
  twoFactorLastStep: { type: Number, select: false },
}, { timestamps: { createdAt: true, updatedAt: false } });

userSchema.index({ resetTokenHash: 1 }, { sparse: true });

export function publicUser(user) {
  return { id: String(user._id || user.id), name: user.name, email: user.email, createdAt: user.createdAt, firebaseLinked: Boolean(user.firebaseUid), hasPassword: Boolean(user.password), twoFactorEnabled: Boolean(user.twoFactorSecret), role: user.role || 'user', disabled: Boolean(user.disabled) };
}

export const User = mongoose.model('User', userSchema);
