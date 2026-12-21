import { HttpError } from '../utils/httpError.js';

export function authenticate(auth, getStatus) {
  return async (request, _response, next) => {
    const header = request.get('authorization');
    if (!header || !/^Bearer \S+$/i.test(header)) {
      return next(new HttpError(401, 'Authentication required.'));
    }
    try {
      const id = auth.verify(header.slice(7));
      if (getStatus() !== 'connected') throw new HttpError(503, 'Database unavailable. Please try again shortly.');
      request.user = await auth.getUser(id);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
