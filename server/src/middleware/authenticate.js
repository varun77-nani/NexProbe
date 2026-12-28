import { HttpError } from '../utils/httpError.js';

export function authenticate(auth, getStatus, requirePolicies = false) {
  return async (request, _response, next) => {
    const header = request.get('authorization');
    if (!header || !/^Bearer \S+$/i.test(header)) {
      return next(new HttpError(401, 'Authentication required.'));
    }
    let id;
    try {
      id = auth.verify(header.slice(7));
    } catch (error) {
      return next(error);
    }
    if (getStatus() !== 'connected') return next(new HttpError(503, 'Database unavailable. Please try again shortly.'));
    try {
      request.user = await auth.getUser(id);
      if (requirePolicies && typeof auth.policyStatus === 'function') {
        const policy = auth.policyStatus(request.user);
        if (!policy.accepted) {
          const error = new HttpError(403, 'Accept the current Terms & Conditions and Privacy Policy to continue.');
          error.code = 'POLICY_ACCEPTANCE_REQUIRED';
          error.policy = policy;
          return next(error);
        }
      }
      return next();
    } catch (error) {
      if (error instanceof HttpError) return next(error);
      if (getStatus() !== 'connected') return next(new HttpError(503, 'Database unavailable. Please try again shortly.'));
      return next(error);
    }
  };
}
