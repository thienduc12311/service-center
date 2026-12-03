import { createApp } from './app.js';
import { config } from './config.js';
import { configureTransports } from './lib/transports.js';

configureTransports();

const app = createApp();

const server = app.listen(config.PORT, () => {
  console.info(`service-center api listening on http://localhost:${config.PORT} (${config.NODE_ENV})`);
});
// Keep idle sockets open longer than common 60s reverse-proxy / ALB timeouts.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

const shutdown = (signal: string) => () => {
  console.info(`\n${signal} received, shutting down`);
  server.close(() => process.exit(0));
  // Don't let a hung connection block a container restart.
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGINT', shutdown('SIGINT'));
process.on('SIGTERM', shutdown('SIGTERM'));
