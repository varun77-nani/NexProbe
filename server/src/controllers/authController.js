import { HttpError } from '../utils/httpError.js';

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
    me(request, response) {
      return response.json({ success: true, data: { user: request.user } });
    },
    async update(request, response) {
      const user = await auth.updateUser(request.user.id, request.body);
      return response.json({ success: true, data: { user } });
    },
  };
}
