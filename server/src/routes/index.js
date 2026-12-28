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

export function createApiRouter(getDatabaseStatus, auth, dashboard, { platform = {}, requests = {}, contact } = {}) {
  const router = Router();
  const controller = createAuthController(auth, getDatabaseStatus);
  const platformHandlers = createPlatformHandlers(platform);
  const requestHandlers = createRequestHandlers(requests);
  const protectedRoute = authenticate(auth, getDatabaseStatus);
  const policyRoute = authenticate(auth, getDatabaseStatus, true);
  const authLimit = createRateLimiter({ limit: 30, windowMs: 15 * 60 * 1000 });
  const executionLimit = createRateLimiter({ limit: 60, windowMs: 60 * 1000 });
  const contactLimit = createRateLimiter({ limit: 5, windowMs: 15 * 60 * 1000 });
  router.get('/health', healthController(getDatabaseStatus));
  router.post('/contact', contactLimit, async (request, response) => {
    await contact.send(request.body);
    response.status(200).json({ success: true });
  });
  router.use(['/auth', '/users', '/dashboard', '/requests', '/history', '/collections', '/environments', '/admin'], (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.post('/auth/register', authLimit, controller.register);
  router.post('/auth/login', authLimit, controller.login);
  router.post('/auth/policies/accept', protectedRoute, authLimit, controller.acceptPolicies);
  router.post('/auth/two-factor/verify', authLimit, controller.verifyTwoFactor);
  router.post('/auth/two-factor/setup', policyRoute, authLimit, controller.setupTwoFactor);
  router.post('/auth/two-factor/enable', policyRoute, authLimit, controller.enableTwoFactor);
  router.post('/auth/two-factor/disable', policyRoute, authLimit, controller.disableTwoFactor);
  router.get('/auth/firebase/status', controller.firebaseStatus);
  router.post('/auth/firebase', authLimit, controller.firebaseLogin);
  router.post('/auth/firebase/link', policyRoute, controller.linkFirebase);
  router.delete('/auth/firebase/link', policyRoute, controller.unlinkFirebase);
  router.get('/auth/me', protectedRoute, controller.me);
  router.get('/users/me', protectedRoute, controller.me);
  router.patch('/users/me', policyRoute, controller.update);
  router.get('/dashboard', policyRoute, createDashboardController(dashboard));
  
  router.post('/requests/execute', policyRoute, executionLimit, executeRequestHandler);
  router.post('/requests/performance', policyRoute, executionLimit, requests.execute ? requestHandlers.performance : performanceHandler);
  router.post('/requests', policyRoute, saveRequestHandler);
  router.get('/requests', policyRoute, listSavedRequestsHandler);
  router.get('/requests/:id', policyRoute, getSavedRequestHandler);
  router.patch('/requests/:id', policyRoute, updateSavedRequestHandler);
  router.delete('/requests/:id', policyRoute, deleteSavedRequestHandler);
  
  router.get('/history', policyRoute, requests.history ? requestHandlers.history : getRequestHistoryHandler);
  router.get('/history/:id', policyRoute, requests.history ? requestHandlers.historyDetail : getRequestHistoryDetailHandler);
  router.delete('/history', policyRoute, requests.history ? requestHandlers.clear : clearHistoryHandler);
  
  router.post('/collections', policyRoute, createCollectionHandler);
  router.get('/collections', policyRoute, listCollectionsHandler);
  router.post('/collections/import', policyRoute, platform.collections ? platformHandlers.importCollection : importCollectionHandler);
  router.get('/collections/:id/export', policyRoute, platform.collections ? platformHandlers.exportCollection : exportCollectionHandler);
  router.get('/collections/:id/documentation', policyRoute, platform.collections ? platformHandlers.documentation : documentationHandler);
  router.get('/collections/:id', policyRoute, getCollectionHandler);
  router.patch('/collections/:id', policyRoute, updateCollectionHandler);
  router.delete('/collections/:id', policyRoute, deleteCollectionHandler);
  router.get('/environments', policyRoute, platform.environments ? platformHandlers.listEnvironments : listEnvironmentsHandler);
  router.post('/environments', policyRoute, platform.environments ? platformHandlers.saveEnvironment : saveEnvironmentHandler);
  router.patch('/environments/:id', policyRoute, platform.environments ? platformHandlers.saveEnvironment : saveEnvironmentHandler);
  router.delete('/environments/:id', policyRoute, platform.environments ? platformHandlers.deleteEnvironment : deleteEnvironmentHandler);
  router.get('/admin/users', policyRoute, platform.users ? platformHandlers.adminUsers : adminUsersHandler);
  router.patch('/admin/users/:id', policyRoute, platform.users ? platformHandlers.adminUpdateUser : adminUpdateUserHandler);
  router.get('/admin/activity', policyRoute, platform.activities ? platformHandlers.adminActivity : adminActivityHandler);
  router.get('/admin/collections', policyRoute, platform.collections ? platformHandlers.adminCollections : adminCollectionsHandler);
  router.get('/admin/collections/:id', policyRoute, platform.collections ? platformHandlers.adminCollection : adminCollectionHandler);
  router.delete('/admin/collections/:id', policyRoute, platform.collections ? platformHandlers.adminDeleteCollection : adminDeleteCollectionHandler);
  
  return router;
}
