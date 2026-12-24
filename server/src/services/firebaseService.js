import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import jwt from 'jsonwebtoken';
import { createPublicKey } from 'node:crypto';
import { config } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

let application;
let googleKeys;

export function firebaseConfigured() {
  return Boolean(config.firebaseProjectId);
}

export function firebaseVerificationFailure(error) {
  const code = error?.code || '';
  if (['auth/id-token-expired', 'auth/id-token-revoked', 'auth/argument-error', 'auth/invalid-id-token', 'auth/user-disabled'].includes(code)) {
    return new HttpError(401, 'The Firebase session is invalid or expired. Sign in again.');
  }
  return new HttpError(503, 'Could not verify the Firebase session. Please try again shortly.');
}

export async function verifyGoogleCredential(token, firebase) {
  if (typeof token !== 'string' || token.length > 12000) throw new HttpError(401, 'Google did not return a valid sign-in token.');
  try {
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded?.header?.kid) throw new Error();
    if (!googleKeys || googleKeys.expires < Date.now()) {
      const response = await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error();
      googleKeys = { keys: (await response.json()).keys, expires: Date.now() + 60 * 60 * 1000 };
    }
    const key = googleKeys.keys.find((item) => item.kid === decoded.header.kid);
    if (!key) throw new Error();
    const payload = jwt.verify(token, createPublicKey({ key: { kty: key.kty, n: key.n, e: key.e }, format: 'jwk' }), { algorithms: ['RS256'], issuer: ['accounts.google.com', 'https://accounts.google.com'] });
    const googleUid = firebase?.firebase?.identities?.['google.com']?.[0];
    if (googleUid && payload.sub !== googleUid) throw new Error();
    if (firebase?.email && payload.email.toLowerCase() !== firebase.email.toLowerCase()) throw new Error();
    if (!payload.email || payload.email_verified !== true) throw new Error();
    return { email: payload.email };
  } catch {
    throw new HttpError(401, 'Google did not provide a verified email address. Try a Google account with a verified email.');
  }
}

export async function verifyFirebaseToken(token, { verify, checkRevoked = config.firebaseCheckRevoked } = {}) {
  if (!firebaseConfigured() && !verify) throw new HttpError(503, 'Firebase authentication is not configured on the server.');
  if (typeof token !== 'string' || !token || token.length > 12000) throw new HttpError(400, 'A valid Firebase ID token is required.');
  try {
    if (verify) return await verify(token, checkRevoked);
    if (!application) application = getApps().find((app) => app.name === 'nexprobe') || initializeApp({ projectId: config.firebaseProjectId, ...(process.env.GOOGLE_APPLICATION_CREDENTIALS && { credential: applicationDefault() }) }, 'nexprobe');
    return await getAuth(application).verifyIdToken(token, checkRevoked);
  } catch (error) {
    throw firebaseVerificationFailure(error);
  }
}
