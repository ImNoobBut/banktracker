import { prisma } from '../prisma.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runMaintenanceJobs() {
  await prisma.$queryRaw`SELECT 1`;
  const now = new Date();
  await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.passwordResetToken.deleteMany({
    where: {
      OR: [{ expiresAt: { lt: now } }, { usedAt: { not: null } }],
    },
  });
  await prisma.loginActivity.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - 90 * DAY_MS) } },
  });
}

export function startMaintenanceJobs() {
  runMaintenanceJobs().catch((error) => console.error('Maintenance job failed', error));
  setInterval(() => {
    runMaintenanceJobs().catch((error) => console.error('Maintenance job failed', error));
  }, 5 * 60 * 1000);
}
