import { Router } from 'express';
import { healthController } from '../controllers/healthController.js';
import { createAuthController } from '../controllers/authController.js';
import { createDashboardController } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authenticate.js';

export function createApiRouter(getDatabaseStatus, auth, dashboard) {
  const router = Router();
  const controller = createAuthController(auth, getDatabaseStatus);
  const protectedRoute = authenticate(auth, getDatabaseStatus);
  router.get('/health', healthController(getDatabaseStatus));
  router.use(['/auth', '/users', '/dashboard'], (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.post('/auth/register', controller.register);
  router.post('/auth/login', controller.login);
  router.get('/auth/me', protectedRoute, controller.me);
  router.get('/users/me', protectedRoute, controller.me);
  router.patch('/users/me', protectedRoute, controller.update);
  router.get('/dashboard', protectedRoute, createDashboardController(dashboard));
  return router;
}
