import { createApp } from './app.js';
import { config, ensureStorageDirs } from './config.js';
import { prisma } from './prisma.js';
import { startReminderJobs } from './jobs/reminders.js';

ensureStorageDirs();

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log(`ZY & ICY savings server listening on ${config.host}:${config.port}`);
  startReminderJobs();
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
