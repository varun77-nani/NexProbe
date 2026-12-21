import cors from 'cors';
import express from 'express';
import { config } from './config/env.js';
import { getDatabaseStatus } from './config/database.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { createApiRouter } from './routes/index.js';

export function createApp({ getStatus = getDatabaseStatus, clientUrl = config.clientUrl } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: (origin, callback) => callback(null, !origin || origin === clientUrl) }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', createApiRouter(getStatus));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
