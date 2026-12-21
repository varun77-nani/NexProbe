import mongoose from 'mongoose';
import { config } from './env.js';

let pendingConnection;

export function connectDatabase(uri = config.mongoUri) {
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose.connection);
  if (!pendingConnection) {
    pendingConnection = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    }).finally(() => { pendingConnection = undefined; });
  }
  return pendingConnection;
}

export function getDatabaseStatus() {
  return {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  }[mongoose.connection.readyState] || 'disconnected';
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}
