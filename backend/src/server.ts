import { createApp } from './app.js';
import { config, ensureStorageDirs } from './config.js';
import { prisma } from './prisma.js';
import { startMaintenanceJobs } from './jobs/maintenance.js';
import { startReminderJobs } from './jobs/reminders.js';

ensureStorageDirs();

if (config.cookieSecure && !config.appUrl.startsWith('https://')) {
  console.warn('COOKIE_SECURE is enabled while APP_URL is not HTTPS. Login cookies may not persist.');
}

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log(`ZY & ICY savings server listening on ${config.host}:${config.port}`);
  startReminderJobs();
  startMaintenanceJobs();
});

server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 120_000;

let shuttingDown = false;

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  server.close();
  try {
    await prisma.$disconnect();
  } catch (error) {
    console.error('Failed to disconnect database', error);
  }
  process.exit(exitCode);
}

process.on('SIGINT', () => {
  void shutdown(0);
});
process.on('SIGTERM', () => {
  void shutdown(0);
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection', reason);
});
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception', error);
  void shutdown(1);
});
