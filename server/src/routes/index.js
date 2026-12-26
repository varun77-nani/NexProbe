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
  getRequestHistoryDetailHandler,
  clearHistoryHandler,
  performanceHandler,
} from '../controllers/requestController.js';
import { adminActivityHandler, adminCollectionHandler, adminCollectionsHandler, adminDeleteCollectionHandler, adminUpdateUserHandler, adminUsersHandler, deleteEnvironmentHandler, documentationHandler, exportCollectionHandler, importCollectionHandler, listEnvironmentsHandler, saveEnvironmentHandler } from '../controllers/platformController.js';
import { createPlatformHandlers } from '../controllers/platformController.js';
import { createRequestHandlers } from '../controllers/requestController.js';
import {
  createCollectionHandler,
  listCollectionsHandler,
  getCollectionHandler,
  updateCollectionHandler,
  deleteCollectionHandler,
} from '../controllers/collectionController.js';

export function createApiRouter(getDatabaseStatus, auth, dashboard, { platform = {}, requests = {} } = {}) {
  const router = Router();
  const controller = createAuthController(auth, getDatabaseStatus);
  const platformHandlers = createPlatformHandlers(platform);
  const requestHandlers = createRequestHandlers(requests);
  const protectedRoute = authenticate(auth, getDatabaseStatus);
  const authLimit = createRateLimiter({ limit: 30, windowMs: 15 * 60 * 1000 });
  const executionLimit = createRateLimiter({ limit: 60, windowMs: 60 * 1000 });
  router.get('/health', healthController(getDatabaseStatus));
  router.use(['/auth', '/users', '/dashboard', '/requests', '/history', '/collections', '/environments', '/admin'], (_request, response, next) => {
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
  router.post('/requests/performance', protectedRoute, executionLimit, requests.execute ? requestHandlers.performance : performanceHandler);
  router.post('/requests', protectedRoute, saveRequestHandler);
  router.get('/requests', protectedRoute, listSavedRequestsHandler);
  router.get('/requests/:id', protectedRoute, getSavedRequestHandler);
  router.patch('/requests/:id', protectedRoute, updateSavedRequestHandler);
  router.delete('/requests/:id', protectedRoute, deleteSavedRequestHandler);
  
  router.get('/history', protectedRoute, requests.history ? requestHandlers.history : getRequestHistoryHandler);
  router.get('/history/:id', protectedRoute, requests.history ? requestHandlers.historyDetail : getRequestHistoryDetailHandler);
  router.delete('/history', protectedRoute, requests.history ? requestHandlers.clear : clearHistoryHandler);
  
  router.post('/collections', protectedRoute, createCollectionHandler);
  router.get('/collections', protectedRoute, listCollectionsHandler);
  router.post('/collections/import', protectedRoute, platform.collections ? platformHandlers.importCollection : importCollectionHandler);
  router.get('/collections/:id/export', protectedRoute, platform.collections ? platformHandlers.exportCollection : exportCollectionHandler);
  router.get('/collections/:id/documentation', protectedRoute, platform.collections ? platformHandlers.documentation : documentationHandler);
  router.get('/collections/:id', protectedRoute, getCollectionHandler);
  router.patch('/collections/:id', protectedRoute, updateCollectionHandler);
  router.delete('/collections/:id', protectedRoute, deleteCollectionHandler);
  router.get('/environments', protectedRoute, platform.environments ? platformHandlers.listEnvironments : listEnvironmentsHandler);
  router.post('/environments', protectedRoute, platform.environments ? platformHandlers.saveEnvironment : saveEnvironmentHandler);
  router.patch('/environments/:id', protectedRoute, platform.environments ? platformHandlers.saveEnvironment : saveEnvironmentHandler);
  router.delete('/environments/:id', protectedRoute, platform.environments ? platformHandlers.deleteEnvironment : deleteEnvironmentHandler);
  router.get('/admin/users', protectedRoute, platform.users ? platformHandlers.adminUsers : adminUsersHandler);
  router.patch('/admin/users/:id', protectedRoute, platform.users ? platformHandlers.adminUpdateUser : adminUpdateUserHandler);
  router.get('/admin/activity', protectedRoute, platform.activities ? platformHandlers.adminActivity : adminActivityHandler);
  router.get('/admin/collections', protectedRoute, platform.collections ? platformHandlers.adminCollections : adminCollectionsHandler);
  router.get('/admin/collections/:id', protectedRoute, platform.collections ? platformHandlers.adminCollection : adminCollectionHandler);
  router.delete('/admin/collections/:id', protectedRoute, platform.collections ? platformHandlers.adminDeleteCollection : adminDeleteCollectionHandler);
  
  return router;
}
