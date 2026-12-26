import mongoose from 'mongoose';
import { PlatformActivity } from '../models/PlatformActivity.js';

export async function recordActivity(userId, action, targetId) {
  if (mongoose.connection.readyState !== 1) return;
  await PlatformActivity.create({ userId, action, ...(targetId && { targetId }) });
}
