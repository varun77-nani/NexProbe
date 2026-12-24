import { Router } from 'express';
import { healthController } from '../controllers/healthController.js';
import { createAuthController } from '../controllers/authController.js';
import { createDashboardController } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  executeRequestHandler,
  saveRequestHandler,
  getSavedRequestHandler,
  updateSavedRequestHandler,
  deleteSavedRequestHandler,
  listSavedRequestsHandler,
  getRequestHistoryHandler,
} from '../controllers/requestController.js';
import {
  createCollectionHandler,
  listCollectionsHandler,
  getCollectionHandler,
  updateCollectionHandler,
  deleteCollectionHandler,
  clearHistoryHandler,
} from '../controllers/collectionController.js';

export function createApiRouter(getDatabaseStatus, auth, dashboard) {
  const router = Router();
  const controller = createAuthController(auth, getDatabaseStatus);
  const protectedRoute = authenticate(auth, getDatabaseStatus);
  router.get('/health', healthController(getDatabaseStatus));
  router.use(['/auth', '/users', '/dashboard', '/requests', '/history', '/collections'], (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.post('/auth/register', controller.register);
  router.post('/auth/login', controller.login);
  router.get('/auth/me', protectedRoute, controller.me);
  router.get('/users/me', protectedRoute, controller.me);
  router.patch('/users/me', protectedRoute, controller.update);
  router.get('/dashboard', protectedRoute, createDashboardController(dashboard));
  
  router.post('/requests/execute', protectedRoute, executeRequestHandler);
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
