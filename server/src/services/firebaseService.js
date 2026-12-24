import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { config } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

let application;

export function firebaseConfigured() {
  return Boolean(config.firebaseProjectId);
}

export async function verifyFirebaseToken(token) {
  if (!firebaseConfigured()) throw new HttpError(503, 'Firebase authentication is not configured on the server.');
  if (typeof token !== 'string' || !token || token.length > 12000) throw new HttpError(400, 'A valid Firebase ID token is required.');
  try {
    if (!application) application = getApps().find((app) => app.name === 'nexprobe') || initializeApp({ projectId: config.firebaseProjectId, credential: applicationDefault() }, 'nexprobe');
    return await getAuth(application).verifyIdToken(token, true);
  } catch {
    throw new HttpError(401, 'The Firebase session is invalid or expired. Sign in again.');
  }
}
