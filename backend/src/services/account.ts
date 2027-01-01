import { prisma } from '../prisma.js';
import { AppError } from '../utils/http.js';

type JointAccountRecord = NonNullable<Awaited<ReturnType<typeof loadJointAccount>>>;

let cachedAccount: JointAccountRecord | null = null;

async function loadJointAccount() {
  return prisma.jointAccount.findFirst({
    include: {
      settings: true,
      memberships: { include: { user: true } },
    },
  });
}

export function invalidateJointAccount() {
  cachedAccount = null;
}

export async function getJointAccount() {
  if (cachedAccount?.settings) return cachedAccount;
  const account = await loadJointAccount();
  if (!account || !account.settings) {
    throw new AppError(503, 'Joint account has not been initialized. Run setup first.');
  }
  cachedAccount = account;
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
