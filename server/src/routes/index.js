import { Router } from 'express';
import { healthController } from '../controllers/healthController.js';

export function createApiRouter(getDatabaseStatus) {
  const router = Router();
  router.get('/health', healthController(getDatabaseStatus));
  return router;
}
