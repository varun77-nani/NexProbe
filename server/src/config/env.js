import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

function portFrom(value) {
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535) {
    throw new Error('PORT must be a number between 1 and 65535.');
  }
  return Number(value);
}

function originFrom(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin === 'null') throw new Error();
    return url.origin;
  } catch {
    throw new Error('CLIENT_URL must be a valid HTTP or HTTPS origin.');
  }
}

function mongoUriFrom(value) {
  if (!/^mongodb(?:\+srv)?:\/\//.test(value)) {
    throw new Error('MONGODB_URI must start with mongodb:// or mongodb+srv://.');
  }
  return value;
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: portFrom(process.env.PORT || '5000'),
  mongoUri: mongoUriFrom(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nexprobe'),
  clientUrl: originFrom(process.env.CLIENT_URL || 'http://localhost:5173'),
};
