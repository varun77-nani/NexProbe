import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';

export function startServer() {
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.info(`NexProbe API listening on port ${config.port}.`);
  });
  let retryTimer;
  let stopping = false;

  function attemptConnection() {
    connectDatabase().then(() => {
      console.info('MongoDB connected.');
    }).catch(() => {
      if (stopping) return;
      console.error('MongoDB connection failed; check MONGODB_URI and that MongoDB is running. Retrying in 10 seconds.');
      retryTimer = setTimeout(attemptConnection, 10000);
    });
  }

  attemptConnection();

  async function shutdown() {
    if (stopping) return;
    stopping = true;
    clearTimeout(retryTimer);
    const forceExit = setTimeout(() => process.exit(1), 10000);
    forceExit.unref();
    try {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
      await disconnectDatabase();
    } finally {
      clearTimeout(forceExit);
    }
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  server.on('error', (error) => {
    console.error(`HTTP server failed to start (${error.code || 'unknown error'}).`);
    shutdown().finally(() => process.exit(1));
  });
  return server;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  startServer();
}
