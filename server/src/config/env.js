import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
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

const nodeEnv = process.env.NODE_ENV || 'development';
const suppliedSecret = process.env.JWT_ACCESS_SECRET;
const placeholder = !suppliedSecret || suppliedSecret === 'replace-with-a-long-random-secret';
if (placeholder && nodeEnv === 'production') {
  throw new Error('JWT_ACCESS_SECRET must be set to a unique, long random value in production.');
}
if (suppliedSecret && !placeholder && suppliedSecret.length < 32) {
  throw new Error('JWT_ACCESS_SECRET must contain at least 32 characters.');
}

export const config = {
  nodeEnv,
  port: portFrom(process.env.PORT || '5000'),
  mongoUri: mongoUriFrom(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nexprobe'),
  clientUrl: originFrom(process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173'),
  jwtSecret: placeholder ? randomBytes(48).toString('hex') : suppliedSecret,
  jwtExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h',
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || '',
  firebaseCheckRevoked: process.env.FIREBASE_CHECK_REVOKED === 'true',
  adminEmails: (process.env.ADMIN_EMAILS || '').split(',').map((value) => value.trim().toLowerCase()).filter(Boolean),
  passwordResetProvider: process.env.PASSWORD_RESET_PROVIDER?.trim().toLowerCase() || '',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || '',
  },
  resend: {
    apiKey: process.env.RESEND_API_KEY || '',
    from: process.env.RESEND_FROM || process.env.SMTP_FROM || '',
  },
};
