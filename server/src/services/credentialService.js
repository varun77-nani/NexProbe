import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { config } from '../config/env.js';

const secret = /authorization|cookie|token|secret|password|api[-_]?key|bearer/i;
const prefix = 'enc:v1:';

function key() { return createHash('sha256').update(config.jwtSecret).digest(); }

export function protect(value) {
  if (typeof value !== 'string' || !value || value.startsWith(prefix)) return value;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(value), cipher.final()]);
  return prefix + [iv, cipher.getAuthTag(), data].map((item) => item.toString('base64')).join('.');
}

export function reveal(value) {
  if (typeof value !== 'string' || !value.startsWith(prefix)) return value;
  const parts = value.slice(prefix.length).split('.');
  if (parts.length !== 3 || parts.some((part) => !part)) throw new Error('Stored credential is invalid.');
  const [iv, tag, data] = parts.map((part) => Buffer.from(part, 'base64'));
  if (iv.length !== 12 || tag.length !== 16 || !data.length) throw new Error('Stored credential is invalid.');
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString();
}

export function restoreCredentials(value, transform = reveal) {
  if (typeof value !== 'string' || !value.startsWith(prefix)) return { value, unavailable: false };
  try { return { value: transform(value), unavailable: false }; }
  catch { return { value: '', unavailable: true }; }
}

export function credentials(value = {}, transform = protect) {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, secret.test(name) && name !== 'apiKeyName' ? transform(item) : item]));
}

export function bodyCredentials(value, transform = protect) {
  if (typeof value === 'string') {
    if (value.startsWith(prefix)) return transform(value);
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => item && typeof item === 'object' && 'key' in item && secret.test(item.key) ? { ...item, value: transform(item.value) } : bodyCredentials(item, transform));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, secret.test(name) ? transform(item) : bodyCredentials(item, transform)]));
  return value;
}

export function safeFields(value = {}, auth = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  auth ||= {};
  return Object.fromEntries(Object.entries(value).filter(([name]) => !secret.test(name) && (auth.apiKeyLocation !== 'header' || name.toLowerCase() !== auth.apiKeyName?.toLowerCase())));
}

export function safeUrl(value) {
  try {
    const url = new URL(value);
    for (const key of [...url.searchParams.keys()]) if (secret.test(key)) url.searchParams.delete(key);
    return url.toString();
  } catch { return typeof value === 'string' ? value.replace(/([?&][^=&]*(?:token|secret|password|key|authorization)[^=&]*=)[^&#]*/gi, '$1[redacted]') : value; }
}
