import cors from 'cors';
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config/env.js';
import { getDatabaseStatus } from './config/database.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { createApiRouter } from './routes/index.js';
import { createAuthService } from './services/authService.js';
import { createDashboardService } from './services/dashboardService.js';
import { createContactService } from './services/contactService.js';

export function createApp({ getStatus = getDatabaseStatus, clientUrl = config.clientUrl, auth = createAuthService(), dashboard = createDashboardService(), contact = createContactService(), platform, requests, staticDir = fileURLToPath(new URL('../../client/dist', import.meta.url)) } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const origins = new Set([clientUrl]);
  if (config.nodeEnv !== 'production') {
    const local = new URL(clientUrl);
    if (['localhost', '127.0.0.1', '[::1]'].includes(local.hostname)) {
      for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
        local.hostname = hostname;
        origins.add(local.origin);
      }
    }
  }
  app.use(cors({ origin: (origin, callback) => callback(null, !origin || origins.has(origin)) }));
  app.use(express.json({ limit: '6mb' }));
  app.use('/api', createApiRouter(getStatus, auth, dashboard, { platform, requests, contact }));
  if (staticDir && existsSync(`${staticDir}/index.html`)) {
    app.use(express.static(staticDir, { index: false }));
    app.get(/^(?!\/api(?:\/|$)).*/, (_request, response) => response.sendFile('index.html', { root: staticDir }));
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
