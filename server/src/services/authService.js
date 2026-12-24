import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User, publicUser } from '../models/User.js';
import { HttpError } from '../utils/httpError.js';
import { firebaseConfigured, verifyFirebaseToken, verifyGoogleCredential } from './firebaseService.js';
import { createPasswordReset, resetTokenHash } from './passwordReset.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function validateRegistration(body) {
  const errors = {};
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = normalizeEmail(body?.email);
  const password = typeof body?.password === 'string' ? body.password : '';
  if (name.length < 2 || name.length > 80) errors.name = 'Name must be between 2 and 80 characters.';
  if (email.length > 254 || !emailPattern.test(email)) errors.email = 'Enter a valid email address.';
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    errors.password = 'Password must be at least 8 characters and at most 72 bytes.';
  }
  if (Object.keys(errors).length) throw new HttpError(422, 'Please check your details.', errors);
  return { name, email, password };
}

export function validateLogin(body) {
  const errors = {};
  const email = normalizeEmail(body?.email);
  const password = typeof body?.password === 'string' ? body.password : '';
  if (email.length > 254 || !emailPattern.test(email)) errors.email = 'Enter a valid email address.';
  if (!password || Buffer.byteLength(password, 'utf8') > 72) errors.password = 'Enter a valid password.';
  if (Object.keys(errors).length) throw new HttpError(422, 'Please check your details.', errors);
  return { email, password };
}

export function validateProfile(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (name.length < 2 || name.length > 80) {
    throw new HttpError(422, 'Please check your details.', { name: 'Name must be between 2 and 80 characters.' });
  }
  return { name };
}

export const userStore = {
  findByEmail: (email) => User.findOne({ email }).select('+password +firebaseUid').exec(),
  findById: (id) => User.findById(id).select('+firebaseUid').exec(),
  findByFirebaseUid: (uid) => User.findOne({ firebaseUid: uid }).select('+firebaseUid').exec(),
  findByIdWithPassword: (id) => User.findById(id).select('+password +firebaseUid').exec(),
  create: (data) => User.create(data),
  updateName: (id, name) => User.findByIdAndUpdate(id, { name }, { new: true, runValidators: true }).select('+firebaseUid').exec(),
  linkFirebase: (id, uid) => User.findOneAndUpdate({ _id: id, $or: [{ firebaseUid: { $exists: false } }, { firebaseUid: null }, { firebaseUid: uid }] }, { firebaseUid: uid }, { new: true, runValidators: true }).select('+firebaseUid').exec(),
  unlinkFirebase: (id) => User.findByIdAndUpdate(id, { $unset: { firebaseUid: 1 } }, { new: true, runValidators: true }).exec(),
  setResetToken: (id, hash, expires) => User.findByIdAndUpdate(id, { resetTokenHash: hash, resetTokenExpires: expires }).exec(),
  resetPassword: (hash, password) => User.findOneAndUpdate({ resetTokenHash: hash, resetTokenExpires: { $gt: new Date() } }, { $set: { password }, $unset: { resetTokenHash: 1, resetTokenExpires: 1 } }, { new: true }).exec(),
};

export function createAuthService({
  users = userStore, secret = config.jwtSecret, expiresIn = config.jwtExpiresIn, firebaseVerify = verifyFirebaseToken, googleVerify = verifyGoogleCredential, passwordReset = createPasswordReset(),
} = {}) {
  const dummyHash = bcrypt.hashSync('nexprobe-dummy-password', 10);

  function tokenFor(user) {
    return jwt.sign({}, secret, { subject: String(user._id || user.id), expiresIn, algorithm: 'HS256' });
  }

  function session(user) {
    return { user: publicUser(user), token: tokenFor(user) };
  }

  async function firebaseIdentity(token, allowLinked = false, googleToken) {
    const decoded = await firebaseVerify(token);
    if (!decoded?.uid) throw new HttpError(401, 'Google did not return a user ID. Try signing in again.');
    let provider = decoded.firebase?.sign_in_provider || (decoded.firebase?.identities?.['google.com'] ? 'google.com' : undefined);
    let email = decoded.email;
    if (googleToken && (provider === 'google.com' || !provider)) {
      const google = await googleVerify(googleToken, decoded);
      email = google.email;
      provider ||= 'google.com';
    }
    if (!email) throw new HttpError(401, 'Google did not share an email address. Choose a Google account with an email address and try again.');
    if (!decoded.email_verified && provider !== 'google.com' && !(allowLinked && await users.findByFirebaseUid(decoded.uid))) throw new HttpError(401, 'Verify your Firebase email address before continuing.');
    if (config.firebaseProjectId && decoded.aud && decoded.aud !== config.firebaseProjectId) throw new HttpError(401, 'The Firebase token belongs to another project.');
    return { uid: decoded.uid, email: normalizeEmail(email), name: typeof decoded.name === 'string' ? decoded.name.trim().slice(0, 80) : '', provider };
  }

  return {
    verify: (token) => verifyToken(token, secret),
    async register(body) {
      const data = validateRegistration(body);
      if (await users.findByEmail(data.email)) throw new HttpError(409, 'An account with this email already exists.');
      const password = await bcrypt.hash(data.password, 12);
      try {
        const user = await users.create({ name: data.name, email: data.email, password });
        return session(user);
      } catch (error) {
        if (error.code === 11000) throw new HttpError(409, 'An account with this email already exists.');
        throw error;
      }
    },
    async login(body) {
      const data = validateLogin(body);
      const user = await users.findByEmail(data.email);
      const matches = await bcrypt.compare(data.password, user?.password || dummyHash);
      if (!user || !matches) throw new HttpError(401, 'Invalid email or password.');
      return session(user);
    },
    async forgotPassword(body) {
      const email = normalizeEmail(body?.email);
      if (email.length > 254 || !emailPattern.test(email)) throw new HttpError(422, 'Enter a valid email address.');
      if (!passwordReset.configured) throw new HttpError(503, passwordReset.configurationMessage || 'Password reset email is not configured. Please contact your administrator.');
      const user = await users.findByEmail(email);
      if (user) {
        const reset = passwordReset.create();
        await users.setResetToken(String(user._id || user.id), reset.hash, reset.expires);
        await passwordReset.send(email, reset.token);
      }
      return { message: 'If an account exists for this email, a password reset link has been sent.' };
    },
    async resetPassword(body) {
      const token = body?.token;
      const password = body?.password;
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw new HttpError(400, 'This password reset link is invalid or expired.');
      if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) throw new HttpError(422, 'Password must be at least 8 characters and at most 72 bytes.');
      const user = await users.resetPassword(resetTokenHash(token), await bcrypt.hash(password, 12));
      if (!user) throw new HttpError(400, 'This password reset link is invalid or expired.');
      return { message: 'Your password has been reset. You can now sign in.' };
    },
    async firebaseLogin(token, googleToken) {
      const identity = await firebaseIdentity(token, true, googleToken);
      let user = await users.findByFirebaseUid(identity.uid);
      if (!user) {
        const existing = await users.findByEmail(identity.email);
        if (existing) {
          if (identity.provider !== 'google.com') throw new HttpError(409, 'An account already exists with this email. Sign in with your NexProbe password, then connect Firebase in Settings.');
          if (existing.firebaseUid && existing.firebaseUid !== identity.uid) throw new HttpError(409, 'This email is already connected to another Firebase account.');
          user = await users.linkFirebase(String(existing._id || existing.id), identity.uid);
          if (!user) throw new HttpError(409, 'This account is already connected to another Firebase account.');
        } else {
          const name = identity.name.length >= 2 ? identity.name : identity.email.split('@')[0].slice(0, 80);
          user = await users.create({ name, email: identity.email, firebaseUid: identity.uid });
        }
      }
      return session(user);
    },
    async linkFirebase(id, token, googleToken) {
      const identity = await firebaseIdentity(token, false, googleToken);
      const user = await users.findByIdWithPassword(id);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      if (normalizeEmail(user.email) !== identity.email) throw new HttpError(409, 'Use a Firebase account with the same verified email address.');
      if (user.firebaseUid && user.firebaseUid !== identity.uid) throw new HttpError(409, 'Disconnect the current Firebase account before connecting another one.');
      const existing = await users.findByFirebaseUid(identity.uid);
      if (existing && String(existing._id || existing.id) !== id) throw new HttpError(409, 'This Firebase account is already connected to another NexProbe account.');
      return publicUser(await users.linkFirebase(id, identity.uid));
    },
    async unlinkFirebase(id) {
      const user = await users.findByIdWithPassword(id);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      if (!user.password) throw new HttpError(409, 'A NexProbe password is required before disconnecting Firebase.');
      return publicUser(await users.unlinkFirebase(id));
    },
    async getUser(id) {
      const user = await users.findById(id);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      return publicUser(user);
    },
    async updateUser(id, body) {
      const data = validateProfile(body);
      const user = await users.updateName(id, data.name);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      return publicUser(user);
    },
  };
}

export function verifyToken(token, secret = config.jwtSecret) {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload !== 'object' || typeof payload.sub !== 'string' || !/^[a-f\d]{24}$/i.test(payload.sub)) throw new Error();
    return payload.sub;
  } catch {
    throw new HttpError(401, 'Your session is invalid or expired. Please sign in again.');
  }
}
