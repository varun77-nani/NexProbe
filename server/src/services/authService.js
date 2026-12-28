import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes, createHash } from 'node:crypto';
import { config } from '../config/env.js';
import { User, publicUser } from '../models/User.js';
import { TwoFactorChallenge } from '../models/TwoFactorChallenge.js';
import { HttpError } from '../utils/httpError.js';
import { firebaseConfigured, verifyFirebaseToken, verifyGoogleCredential } from './firebaseService.js';
import { createRecoveryCodes, createTwoFactor, createTwoFactorSecret, matchingTwoFactorStep, normalizeRecoveryCode, recoveryCodeHash, twoFactorUri } from './twoFactor.js';
import { recordActivity } from './activityService.js';
import { policyStatus, policyVersion } from './policyService.js';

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
  findByEmail: (email) => User.findOne({ email }).select('+password +firebaseUid +twoFactorSecret').exec(),
  findById: (id) => User.findById(id).select('+password +firebaseUid +twoFactorSecret').exec(),
  findByFirebaseUid: (uid) => User.findOne({ firebaseUid: uid }).select('+password +firebaseUid +twoFactorSecret').exec(),
  findByIdWithPassword: (id) => User.findById(id).select('+password +firebaseUid').exec(),
  findByIdWithTwoFactor: (id) => User.findById(id).select('+password +firebaseUid +twoFactorSecret +twoFactorPendingSecret +twoFactorPendingExpires +twoFactorRecoveryCodes +twoFactorLastStep').exec(),
  create: (data) => User.create(data),
  updateName: (id, name) => User.findByIdAndUpdate(id, { name }, { new: true, runValidators: true }).select('+password +firebaseUid +twoFactorSecret').exec(),
  acceptPolicy: (id, version, acceptedAt) => User.findOneAndUpdate({ _id: id, 'policyAcceptance.version': { $ne: version } }, { $set: { policyAcceptance: { version, acceptedAt } } }, { new: true, runValidators: true }).select('+password +firebaseUid +twoFactorSecret').exec(),
  linkFirebase: (id, uid) => User.findOneAndUpdate({ _id: id, $or: [{ firebaseUid: { $exists: false } }, { firebaseUid: null }, { firebaseUid: uid }] }, { firebaseUid: uid }, { new: true, runValidators: true }).select('+password +firebaseUid +twoFactorSecret').exec(),
  unlinkFirebase: (id) => User.findByIdAndUpdate(id, { $unset: { firebaseUid: 1 } }, { new: true, runValidators: true }).select('+password +twoFactorSecret').exec(),
  setTwoFactorPending: (id, secret, expires) => User.findOneAndUpdate({ _id: id, twoFactorSecret: { $exists: false } }, { $set: { twoFactorPendingSecret: secret, twoFactorPendingExpires: expires } }, { new: true }).exec(),
  enableTwoFactor: (id, pending, secret, codes) => User.findOneAndUpdate({ _id: id, twoFactorSecret: { $exists: false }, twoFactorPendingSecret: pending, twoFactorPendingExpires: { $gt: new Date() } }, { $set: { twoFactorSecret: secret, twoFactorRecoveryCodes: codes }, $unset: { twoFactorPendingSecret: 1, twoFactorPendingExpires: 1, twoFactorLastStep: 1 } }, { new: true }).select('+password +firebaseUid +twoFactorSecret').exec(),
  disableTwoFactor: (id, secret) => User.findOneAndUpdate({ _id: id, twoFactorSecret: secret }, { $unset: { twoFactorSecret: 1, twoFactorPendingSecret: 1, twoFactorPendingExpires: 1, twoFactorRecoveryCodes: 1, twoFactorLastStep: 1 } }, { new: true }).select('+password +firebaseUid +twoFactorSecret').exec(),
  claimTwoFactorStep: (id, secret, step) => User.findOneAndUpdate({ _id: id, twoFactorSecret: secret, $or: [{ twoFactorLastStep: { $exists: false } }, { twoFactorLastStep: { $lt: step } }] }, { $set: { twoFactorLastStep: step } }, { new: true }).exec(),
  consumeRecoveryCode: (id, secret, hash) => User.findOneAndUpdate({ _id: id, twoFactorSecret: secret, twoFactorRecoveryCodes: hash }, { $pull: { twoFactorRecoveryCodes: hash } }, { new: true }).exec(),
};

const challengeStore = {
  create: (hash, expires) => TwoFactorChallenge.create({ hash, expires }),
  exists: (hash) => TwoFactorChallenge.exists({ hash, expires: { $gt: new Date() } }).exec(),
  consume: (hash) => TwoFactorChallenge.findOneAndDelete({ hash, expires: { $gt: new Date() } }).exec(),
};

export function createAuthService({
  users = userStore, secret = config.jwtSecret, expiresIn = config.jwtExpiresIn, firebaseVerify = verifyFirebaseToken, googleVerify = verifyGoogleCredential, challenges = challengeStore, now = Date.now, policy = config.policyVersion,
} = {}) {
  const currentPolicy = policyVersion(policy);
  const dummyHash = bcrypt.hashSync('nexprobe-dummy-password', 10);
  const twoFactor = createTwoFactor(secret);

  function tokenFor(user) {
    return jwt.sign({ purpose: 'access' }, secret, { subject: String(user._id || user.id), expiresIn, algorithm: 'HS256' });
  }

  function session(user) {
    return { user: publicUser(user, currentPolicy), token: tokenFor(user) };
  }

  function userId(user) { return String(user._id || user.id); }

  async function signedIn(user) {
    const id = userId(user);
    if (user.disabled) throw new HttpError(403, 'This account is disabled.');
    if (!user.twoFactorSecret) return session(user);
    const nonce = randomBytes(32).toString('hex');
    const hash = createHash('sha256').update(nonce).digest('hex');
    await challenges.create(hash, new Date(now() + 5 * 60 * 1000));
    return { challenge: jwt.sign({ purpose: 'two-factor', jti: nonce }, secret, { subject: id, expiresIn: '5m', algorithm: 'HS256' }) };
  }

  async function securityUser(id) {
    const user = await users.findByIdWithTwoFactor(id);
    if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
    return user;
  }

  async function verifySecurityCode(user, code, claim = true) {
    let secret;
    try {
      secret = twoFactor.decrypt(user.twoFactorSecret);
    } catch {
      throw new HttpError(422, 'The authenticator setup is invalid. Reset two-factor authentication and try again.');
    }
    const step = matchingTwoFactorStep(secret, code, now());
    if (step !== null) {
      if (!claim || await users.claimTwoFactorStep(userId(user), user.twoFactorSecret, step)) return true;
      return false;
    }
    const recovery = normalizeRecoveryCode(code);
    if (!/^[A-F0-9]{10}$/.test(recovery)) return false;
    return Boolean(await users.consumeRecoveryCode(userId(user), user.twoFactorSecret, recoveryCodeHash(recovery)));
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
    policyStatus: (user) => policyStatus(user, currentPolicy),
    async acceptPolicies(id, body) {
      if (body?.accepted !== true) throw new HttpError(422, 'Select the checkbox to accept the Terms & Conditions and Privacy Policy.');
      if (body?.version !== currentPolicy) {
        const error = new HttpError(409, 'The policy version changed. Review and accept the current version.');
        error.code = 'POLICY_VERSION_CHANGED';
        error.policy = policyStatus(null, currentPolicy);
        throw error;
      }
      const user = await users.findById(id);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      if (user.disabled) throw new HttpError(403, 'This account is disabled.');
      if (user.policyAcceptance?.version === currentPolicy && user.policyAcceptance?.acceptedAt) return publicUser(user, currentPolicy);
      const saved = await users.acceptPolicy(id, currentPolicy, new Date(now()));
      if (saved) return publicUser(saved, currentPolicy);
      const current = await users.findById(id);
      if (!current?.policyAcceptance?.acceptedAt || current.policyAcceptance.version !== currentPolicy) throw new HttpError(409, 'Could not save policy acceptance. Please try again.');
      return publicUser(current, currentPolicy);
    },
    async register(body) {
      const data = validateRegistration(body);
      if (await users.findByEmail(data.email)) throw new HttpError(409, 'An account with this email already exists.');
      const password = await bcrypt.hash(data.password, 12);
      try {
        const user = await users.create({ name: data.name, email: data.email, password, role: config.adminEmails.includes(data.email) ? 'admin' : 'user' });
        return signedIn(user);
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
      if (user.disabled) throw new HttpError(403, 'This account is disabled.');
      await recordActivity(userId(user), 'user.login');
      return signedIn(user);
    },
    async setupTwoFactor(id, password) {
      const user = await securityUser(id);
      if (user.twoFactorSecret) throw new HttpError(409, 'Two-factor authentication is already enabled.');
      if (user.password) {
        if (typeof password !== 'string' || Buffer.byteLength(password, 'utf8') > 72 || !await bcrypt.compare(password, user.password)) throw new HttpError(422, 'Enter your current password.', { password: 'Enter your current password.' });
      } else if (!user.firebaseUid) {
        throw new HttpError(409, 'A NexProbe password is required to set up the authenticator.');
      }
      const value = createTwoFactorSecret();
      const pending = twoFactor.encrypt(value);
      const saved = await users.setTwoFactorPending(id, pending, new Date(now() + 10 * 60 * 1000));
      if (!saved) throw new HttpError(409, 'Two-factor authentication is already enabled.');
      return { secret: value, otpauthUrl: twoFactorUri(value, user.email) };
    },
    async enableTwoFactor(id, code) {
      const user = await securityUser(id);
      if (user.twoFactorSecret) throw new HttpError(409, 'Two-factor authentication is already enabled.');
      if (!user.twoFactorPendingSecret || new Date(user.twoFactorPendingExpires).getTime() <= now()) throw new HttpError(400, 'Start two-factor setup again; your previous setup has expired.');
      let pendingSecret;
      try {
        pendingSecret = twoFactor.decrypt(user.twoFactorPendingSecret);
      } catch {
        throw new HttpError(422, 'The authenticator setup is invalid. Start setup again.');
      }
      const step = matchingTwoFactorStep(pendingSecret, code, now());
      if (step === null) throw new HttpError(422, 'Enter a valid 6-digit authenticator code.', { code: 'Enter a valid 6-digit authenticator code.' });
      const recoveryCodes = createRecoveryCodes();
      const saved = await users.enableTwoFactor(id, user.twoFactorPendingSecret, user.twoFactorPendingSecret, recoveryCodes.map(recoveryCodeHash));
      if (!saved) throw new HttpError(409, 'Two-factor setup changed. Start setup again.');
      return { user: publicUser(saved, currentPolicy), recoveryCodes };
    },
    async disableTwoFactor(id, code) {
      const user = await securityUser(id);
      if (!user.twoFactorSecret) throw new HttpError(400, 'Two-factor authentication is not enabled.');
      if (!await verifySecurityCode(user, code, false)) throw new HttpError(422, 'Enter a valid authenticator or recovery code.', { code: 'Enter a valid authenticator or recovery code.' });
      const saved = await users.disableTwoFactor(id, user.twoFactorSecret);
      if (!saved) throw new HttpError(409, 'Two-factor authentication changed. Refresh and try again.');
      return publicUser(saved, currentPolicy);
    },
    async verifyTwoFactor(challenge, code) {
      let payload;
      try {
        payload = jwt.verify(challenge, secret, { algorithms: ['HS256'] });
        if (typeof payload !== 'object' || payload.purpose !== 'two-factor' || typeof payload.sub !== 'string' || !/^[a-f\d]{24}$/i.test(payload.sub) || typeof payload.jti !== 'string') throw new Error();
      } catch { throw new HttpError(401, 'This verification expired or is invalid. Sign in again.'); }
      const user = await securityUser(payload.sub);
      if (!user.twoFactorSecret) throw new HttpError(401, 'This verification is no longer valid. Sign in again.');
      const hash = createHash('sha256').update(payload.jti).digest('hex');
      if (!await challenges.exists(hash)) throw new HttpError(401, 'This verification expired or was already used. Sign in again.');
      if (!await verifySecurityCode(user, code)) throw new HttpError(422, 'Enter a valid authenticator or recovery code.', { code: 'Enter a valid authenticator or recovery code.' });
      if (!await challenges.consume(hash)) throw new HttpError(401, 'This verification expired or was already used. Sign in again.');
      return session(user);
    },
    async firebaseLogin(token, googleToken) {
      const identity = await firebaseIdentity(token, true, googleToken);
      let user = await users.findByFirebaseUid(identity.uid);
      if (!user) {
        const existing = await users.findByEmail(identity.email);
        if (existing) {
          if (identity.provider !== 'google.com') throw new HttpError(409, 'An account already exists with this email. Sign in with your NexProbe password to use this account.');
          if (existing.firebaseUid && existing.firebaseUid !== identity.uid) throw new HttpError(409, 'This email is already connected to another Firebase account.');
          user = await users.linkFirebase(String(existing._id || existing.id), identity.uid);
          if (!user) throw new HttpError(409, 'This account is already connected to another Firebase account.');
        } else {
          const name = identity.name.length >= 2 ? identity.name : identity.email.split('@')[0].slice(0, 80);
          user = await users.create({ name, email: identity.email, firebaseUid: identity.uid, role: config.adminEmails.includes(identity.email) ? 'admin' : 'user' });
        }
      }
      return signedIn(user);
    },
    async linkFirebase(id, token, googleToken) {
      const identity = await firebaseIdentity(token, false, googleToken);
      const user = await users.findByIdWithPassword(id);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      if (normalizeEmail(user.email) !== identity.email) throw new HttpError(409, 'Use a Firebase account with the same verified email address.');
      if (user.firebaseUid && user.firebaseUid !== identity.uid) throw new HttpError(409, 'Disconnect the current Firebase account before connecting another one.');
      const existing = await users.findByFirebaseUid(identity.uid);
      if (existing && String(existing._id || existing.id) !== id) throw new HttpError(409, 'This Firebase account is already connected to another NexProbe account.');
      return publicUser(await users.linkFirebase(id, identity.uid), currentPolicy);
    },
    async unlinkFirebase(id) {
      const user = await users.findByIdWithPassword(id);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      if (!user.password) throw new HttpError(409, 'A NexProbe password is required before disconnecting Firebase.');
      return publicUser(await users.unlinkFirebase(id), currentPolicy);
    },
    async getUser(id) {
      const user = await users.findById(id);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      if (user.disabled) throw new HttpError(403, 'This account is disabled.');
      return publicUser(user, currentPolicy);
    },
    async updateUser(id, body) {
      const data = validateProfile(body);
      const user = await users.updateName(id, data.name);
      if (!user) throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
      return publicUser(user, currentPolicy);
    },
  };
}

export function verifyToken(token, secret = config.jwtSecret) {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload !== 'object' || (payload.purpose && payload.purpose !== 'access') || typeof payload.sub !== 'string' || !/^[a-f\d]{24}$/i.test(payload.sub)) throw new Error();
    return payload.sub;
  } catch {
    throw new HttpError(401, 'Your session is invalid or expired. Please sign in again.');
  }
}
