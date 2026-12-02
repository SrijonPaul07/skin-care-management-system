import { env } from './config/env';
import { createApp } from './app';
import { pool } from './db/pool';

const app = createApp();

// Render provides PORT; bind to 0.0.0.0 so the service is reachable.
const server = app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`SCMS API listening on http://localhost:${env.PORT}/api (${env.NODE_ENV})`);
});

function shutdown() {
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
