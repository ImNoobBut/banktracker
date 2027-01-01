import { prisma } from '../prisma.js';
import { AppError } from '../utils/http.js';

export async function getJointAccount() {
  const account = await prisma.jointAccount.findFirst({
    include: {
      settings: true,
      memberships: { include: { user: true } },
    },
  });
  if (!account || !account.settings) {
    throw new AppError(503, 'Joint account has not been initialized. Run setup first.');
  }
  return account;
}

export async function getActiveUsers() {
  return prisma.user.findMany({
    where: { isActive: true },
    orderBy: { role: 'asc' },
  });
}

export function publicUser(user: {
  id: string;
  email: string;
  username: string;
  displayName: string;
  legalName: string;
  role: string;
  themePreference: string;
  lastLoginAt: Date | null;
}) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    legalName: user.legalName,
    role: user.role,
    themePreference: user.themePreference,
    lastLoginAt: user.lastLoginAt,
  };
}
