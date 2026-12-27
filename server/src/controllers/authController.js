import { HttpError } from '../utils/httpError.js';
import { firebaseConfigured } from '../services/firebaseService.js';

export function createAuthController(auth, getStatus) {
  function databaseReady() {
    if (getStatus() !== 'connected') throw new HttpError(503, 'Database unavailable. Please try again shortly.');
  }

  return {
    async register(request, response) {
      databaseReady();
      const data = await auth.register(request.body);
      return response.status(201).json({ success: true, data });
    },
    async login(request, response) {
      databaseReady();
      const data = await auth.login(request.body);
      return response.json({ success: true, data });
    },
    async setupTwoFactor(request, response) {
      return response.json({ success: true, data: await auth.setupTwoFactor(request.user.id, request.body?.password) });
    },
    async enableTwoFactor(request, response) {
      return response.json({ success: true, data: await auth.enableTwoFactor(request.user.id, request.body?.code) });
    },
    async disableTwoFactor(request, response) {
      const user = await auth.disableTwoFactor(request.user.id, request.body?.code);
      return response.json({ success: true, data: { user } });
    },
    async verifyTwoFactor(request, response) {
      databaseReady();
      return response.json({ success: true, data: await auth.verifyTwoFactor(request.body?.challenge, request.body?.code) });
    },
    async forgotPassword(request, response) {
      databaseReady();
      return response.json({ success: true, data: await auth.forgotPassword(request.body) });
    },
    passwordResetStatus(_request, response) {
      return response.json({ success: true, data: auth.passwordResetStatus() });
    },
    async resetPassword(request, response) {
      databaseReady();
      return response.json({ success: true, data: await auth.resetPassword(request.body) });
    },
    firebaseStatus(_request, response) {
      return response.json({ success: true, data: { configured: firebaseConfigured() } });
    },
    async firebaseLogin(request, response) {
      databaseReady();
      const data = await auth.firebaseLogin(request.body?.idToken, request.body?.googleIdToken);
      return response.json({ success: true, data });
    },
    async linkFirebase(request, response) {
      const user = await auth.linkFirebase(request.user.id, request.body?.idToken, request.body?.googleIdToken);
      return response.json({ success: true, data: { user } });
    },
    async unlinkFirebase(request, response) {
      const user = await auth.unlinkFirebase(request.user.id);
      return response.json({ success: true, data: { user } });
    },
    me(request, response) {
      return response.json({ success: true, data: { user: request.user } });
    },
    async update(request, response) {
      const user = await auth.updateUser(request.user.id, request.body);
      return response.json({ success: true, data: { user } });
    },
  };
}
