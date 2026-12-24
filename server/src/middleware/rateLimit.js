import { HttpError } from '../utils/httpError.js';

export function createRateLimiter({ limit, windowMs, now = Date.now } = {}) {
  const entries = new Map();
  return (request, response, next) => {
    const time = now();
    const key = request.ip || 'unknown';
    let entry = entries.get(key);
    if (!entry || entry.until <= time) {
      entry = { count: 0, until: time + windowMs };
      entries.set(key, entry);
    }
    for (const [item, value] of entries) if (value.until <= time) entries.delete(item);
    entry.count++;
    if (entry.count > limit) {
      response.set('Retry-After', String(Math.ceil((entry.until - time) / 1000)));
      return next(new HttpError(429, 'Too many requests. Please try again later.'));
    }
    return next();
  };
}
