import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User, publicUser } from '../models/User.js';
import { HttpError } from '../utils/httpError.js';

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
  findByEmail: (email) => User.findOne({ email }).select('+password').exec(),
  findById: (id) => User.findById(id).exec(),
  create: (data) => User.create(data),
  updateName: (id, name) => User.findByIdAndUpdate(id, { name }, { new: true, runValidators: true }).exec(),
};

export function createAuthService({
  users = userStore, secret = config.jwtSecret, expiresIn = config.jwtExpiresIn,
} = {}) {
  const dummyHash = bcrypt.hashSync('nexprobe-dummy-password', 10);

  function tokenFor(user) {
    return jwt.sign({}, secret, { subject: String(user._id || user.id), expiresIn, algorithm: 'HS256' });
  }

  function session(user) {
    return { user: publicUser(user), token: tokenFor(user) };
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
