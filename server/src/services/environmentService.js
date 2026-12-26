import mongoose from 'mongoose';
import { Environment } from '../models/Environment.js';
import { reveal } from './credentialService.js';

export function substitute(value, variables = {}) {
  if (typeof value === 'string') return value.replace(/\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}/g, (all, name) => {
    if (!Object.hasOwn(variables, name)) throw new Error(`Environment variable "${name}" is not defined.`);
    return String(variables[name]);
  });
  if (Array.isArray(value)) return value.map((item) => substitute(item, variables));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key,item]) => [key, substitute(item, variables)]));
  return value;
}

export async function resolveEnvironment(userId, environmentId, store = Environment) {
  if (!environmentId) return {};
  if (!mongoose.isObjectIdOrHexString(environmentId)) throw new Error('Invalid environment identifier.');
  const environment = await store.findOne({ _id: environmentId, userId });
  if (!environment) throw new Error('Environment not found.');
  return Object.fromEntries((environment.variables || []).filter((item) => item.key && !item.disabled).map((item) => [item.key, item.secret ? reveal(item.value) : item.value]));
}
