import { Router } from 'express';
import { healthController } from '../controllers/healthController.js';
import { createAuthController } from '../controllers/authController.js';
import { createDashboardController } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authenticate.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import {
  executeRequestHandler,
  saveRequestHandler,
  getSavedRequestHandler,
  updateSavedRequestHandler,
  deleteSavedRequestHandler,
  listSavedRequestsHandler,
  getRequestHistoryHandler,
  clearHistoryHandler,
} from '../controllers/requestController.js';
import {
  createCollectionHandler,
  listCollectionsHandler,
  getCollectionHandler,
  updateCollectionHandler,
  deleteCollectionHandler,
} from '../controllers/collectionController.js';

export function createApiRouter(getDatabaseStatus, auth, dashboard) {
  const router = Router();
  const controller = createAuthController(auth, getDatabaseStatus);
  const protectedRoute = authenticate(auth, getDatabaseStatus);
  const authLimit = createRateLimiter({ limit: 30, windowMs: 15 * 60 * 1000 });
  const executionLimit = createRateLimiter({ limit: 60, windowMs: 60 * 1000 });
  router.get('/health', healthController(getDatabaseStatus));
  router.use(['/auth', '/users', '/dashboard', '/requests', '/history', '/collections'], (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.post('/auth/register', authLimit, controller.register);
  router.post('/auth/login', authLimit, controller.login);
  router.post('/auth/two-factor/verify', authLimit, controller.verifyTwoFactor);
  router.post('/auth/two-factor/setup', protectedRoute, authLimit, controller.setupTwoFactor);
  router.post('/auth/two-factor/enable', protectedRoute, authLimit, controller.enableTwoFactor);
  router.post('/auth/two-factor/disable', protectedRoute, authLimit, controller.disableTwoFactor);
  router.post('/auth/forgot-password', authLimit, controller.forgotPassword);
  router.post('/auth/reset-password', authLimit, controller.resetPassword);
  router.get('/auth/firebase/status', controller.firebaseStatus);
  router.post('/auth/firebase', authLimit, controller.firebaseLogin);
  router.post('/auth/firebase/link', protectedRoute, controller.linkFirebase);
  router.delete('/auth/firebase/link', protectedRoute, controller.unlinkFirebase);
  router.get('/auth/me', protectedRoute, controller.me);
  router.get('/users/me', protectedRoute, controller.me);
  router.patch('/users/me', protectedRoute, controller.update);
  router.get('/dashboard', protectedRoute, createDashboardController(dashboard));
  
  router.post('/requests/execute', protectedRoute, executionLimit, executeRequestHandler);
  router.post('/requests', protectedRoute, saveRequestHandler);
  router.get('/requests', protectedRoute, listSavedRequestsHandler);
  router.get('/requests/:id', protectedRoute, getSavedRequestHandler);
  router.patch('/requests/:id', protectedRoute, updateSavedRequestHandler);
  router.delete('/requests/:id', protectedRoute, deleteSavedRequestHandler);
  
  router.get('/history', protectedRoute, getRequestHistoryHandler);
  router.delete('/history', protectedRoute, clearHistoryHandler);
  
  router.post('/collections', protectedRoute, createCollectionHandler);
  router.get('/collections', protectedRoute, listCollectionsHandler);
  router.get('/collections/:id', protectedRoute, getCollectionHandler);
  router.patch('/collections/:id', protectedRoute, updateCollectionHandler);
  router.delete('/collections/:id', protectedRoute, deleteCollectionHandler);
  
  return router;
}
