import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../prisma.js';
import { config } from '../config.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  setupSchema,
} from '../validators/auth.js';
import { hashPassword, randomToken, sha256, verifyPassword } from '../utils/crypto.js';
import { AppError, clientIp } from '../utils/http.js';
import {
  authed,
  createSession,
  destroySession,
  requireAuth,
} from '../middleware/auth.js';
import { publicUser } from '../services/account.js';
import { writeAudit } from '../services/audit.js';
import { notifyUsers } from '../services/notify.js';
import { Decimal } from '@prisma/client/runtime/library';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' },
});

async function provisionUsers(input: {
  zyEmail: string;
  zyUsername: string;
  zyPassword: string;
  icyEmail: string;
  icyUsername: string;
  icyPassword: string;
}) {
  const userCount = await prisma.user.count();
  if (userCount > 0) throw new AppError(409, 'Accounts have already been provisioned');

  let account = await prisma.jointAccount.findFirst({ include: { settings: true } });
  if (!account) {
    account = await prisma.jointAccount.create({
      data: {
        bankName: 'MariBank',
        currency: 'PHP',
        openingDate: new Date('2027-01-01'),
        openingBalance: new Decimal('0.00'),
        monthlyDeadlineDay: 16,
        settings: {
          create: {
            zyMonthlyTarget: new Decimal('5000.00'),
            icyMonthlyTarget: new Decimal('5000.00'),
            combinedMonthlyTarget: new Decimal('10000.00'),
            monthlyDeadlineDay: 16,
            annualSavingsTarget: new Decimal('120000.00'),
          },
        },
      },
      include: { settings: true },
    });
  }

  const zy = await prisma.user.create({
    data: {
      email: input.zyEmail.toLowerCase(),
      username: input.zyUsername.toLowerCase(),
      displayName: 'Zy',
      legalName: 'Zymer Lee Perez Abasolo',
      passwordHash: await hashPassword(input.zyPassword),
      role: 'PARTY_A',
    },
  });
  const icy = await prisma.user.create({
    data: {
      email: input.icyEmail.toLowerCase(),
      username: input.icyUsername.toLowerCase(),
      displayName: 'Icy',
      legalName: 'Jopearlson Icy De Leon Ituriaga',
      passwordHash: await hashPassword(input.icyPassword),
      role: 'PARTY_B',
    },
  });

  await prisma.accountMembership.createMany({
    data: [
      { jointAccountId: account.id, userId: zy.id, monthlyTarget: new Decimal('5000.00') },
      { jointAccountId: account.id, userId: icy.id, monthlyTarget: new Decimal('5000.00') },
    ],
  });

  const existingGoals = await prisma.savingsGoal.count();
  if (existingGoals === 0) {
    await prisma.savingsGoal.createMany({
      data: [
        {
          jointAccountId: account.id,
          createdById: zy.id,
          name: 'Reunion and Travel Fund',
          description: 'Shared fund for reunion and travel plans.',
          category: 'REUNION_TRAVEL',
          targetAmount: new Decimal('0.00'),
        },
        {
          jointAccountId: account.id,
          createdById: zy.id,
          name: 'Relocation and Settlement',
          description: 'Shared fund for relocation and settlement expenses.',
          category: 'RELOCATION_SETTLEMENT',
          targetAmount: new Decimal('0.00'),
        },
        {
          jointAccountId: account.id,
          createdById: zy.id,
          name: 'Wedding and Family Starting Expenses',
          description: 'Shared fund for wedding and family starting expenses.',
          category: 'WEDDING_FAMILY',
          targetAmount: new Decimal('0.00'),
        },
        {
          jointAccountId: account.id,
          createdById: zy.id,
          name: 'Household Emergency Reserve',
          description: 'Reserve for household emergencies.',
          category: 'HOUSEHOLD_EMERGENCY',
          targetAmount: new Decimal('0.00'),
        },
      ],
    });
  }

  await writeAudit({
    userId: zy.id,
    action: 'SETUP_PROVISION',
    entityType: 'User',
    entityId: zy.id,
    newValue: { users: ['Zy', 'Icy'] },
  });

  return { zy: publicUser(zy), icy: publicUser(icy) };
}

router.get('/setup-status', async (_req, res) => {
  const users = await prisma.user.count();
  res.json({ needsSetup: users === 0 });
});

router.post('/setup', async (req, res, next) => {
  try {
    const body = setupSchema.parse(req.body);
    if (!config.setupToken || body.setupToken !== config.setupToken) {
      throw new AppError(403, 'Invalid setup token');
    }
    const result = await provisionUsers(body);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const username = body.username.trim().toLowerCase();
    const user = await prisma.user.findFirst({
      where: { OR: [{ username }, { email: username }] },
    });

    const fail = async (reason: string, userId?: string) => {
      await prisma.loginActivity.create({
        data: {
          userId,
          username,
          success: false,
          ipAddress: clientIp(req),
          userAgent: req.headers['user-agent']?.slice(0, 300),
          reason,
        },
      });
      throw new AppError(401, 'Invalid username or password');
    };

    if (!user || !user.isActive) await fail('UNKNOWN_USER');
    if (user!.lockedUntil && user!.lockedUntil.getTime() > Date.now()) {
      await fail('LOCKED', user!.id);
    }

    const valid = await verifyPassword(user!.passwordHash, body.password);
    if (!valid) {
      const failedLoginCount = user!.failedLoginCount + 1;
      const lockedUntil = failedLoginCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
      await prisma.user.update({
        where: { id: user!.id },
        data: { failedLoginCount, lockedUntil },
      });
      await fail(lockedUntil ? 'LOCKED' : 'BAD_PASSWORD', user!.id);
    }

    await prisma.user.update({
      where: { id: user!.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    await prisma.loginActivity.create({
      data: {
        userId: user!.id,
        username,
        success: true,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent']?.slice(0, 300),
      },
    });
    const session = await createSession(user!.id, req, res);
    await writeAudit({
      userId: user!.id,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user!.id,
      ipAddress: clientIp(req),
    });
    res.json({ user: publicUser(user!), csrfToken: session.csrfToken });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    const authedReq = authed(req);
    await destroySession(req, res);
    await writeAudit({
      userId: authedReq.user.id,
      action: 'LOGOUT',
      entityType: 'User',
      entityId: authedReq.user.id,
      ipAddress: clientIp(req),
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  const current = authed(req);
  res.json({ user: current.user, csrfToken: current.csrfToken });
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const authedReq = authed(req);
    const body = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: authedReq.user.id } });
    const valid = await verifyPassword(user.passwordHash, body.currentPassword);
    if (!valid) throw new AppError(400, 'Current password is incorrect');
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(body.newPassword) },
    });
    await prisma.session.deleteMany({ where: { userId: user.id, id: { not: authedReq.sessionId } } });
    await writeAudit({
      userId: user.id,
      action: 'PASSWORD_CHANGE',
      entityType: 'User',
      entityId: user.id,
      ipAddress: clientIp(req),
    });
    await notifyUsers({
      userIds: [user.id],
      type: 'PASSWORD_CHANGED',
      title: 'Password changed',
      body: 'Your password was changed. If this was not you, contact the other account holder immediately.',
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

router.post('/forgot-password', loginLimiter, async (req, res, next) => {
  try {
    const body = forgotPasswordSchema.parse(req.body);
    const username = body.username.trim().toLowerCase();
    const user = await prisma.user.findFirst({
      where: { OR: [{ username }, { email: username }] },
    });
    let resetUrl: string | undefined;
    if (user) {
      const token = randomToken(24);
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      resetUrl = `${config.appUrl.replace(/\/$/, '')}/reset-password?token=${token}`;
      if (config.smtp.host) {
        await notifyUsers({
          userIds: [user.id],
          type: 'GENERIC',
          title: 'Password reset requested',
          body: 'A password reset was requested for your account. Use the reset page in the app if you made this request.',
          linkPath: '/reset-password',
        });
      }
      await writeAudit({
        userId: user.id,
        action: 'PASSWORD_RESET_REQUEST',
        entityType: 'User',
        entityId: user.id,
        ipAddress: clientIp(req),
      });
    }
    res.json({
      ok: true,
      message: config.smtp.host
        ? 'If the account exists, a reset notice was sent.'
        : 'If the account exists, a reset token was created. Email is not configured, so use the development reset link or the reset-password command.',
      resetUrl: config.isProd ? undefined : resetUrl,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/reset-password', loginLimiter, async (req, res, next) => {
  try {
    const body = resetPasswordSchema.parse(req.body);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(body.token) },
    });
    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new AppError(400, 'Reset token is invalid or expired');
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: await hashPassword(body.newPassword), failedLoginCount: 0, lockedUntil: null },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.session.deleteMany({ where: { userId: record.userId } }),
    ]);
    await writeAudit({
      userId: record.userId,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: record.userId,
      ipAddress: clientIp(req),
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

router.get('/login-activity', requireAuth, async (req, res, next) => {
  try {
    const authedReq = authed(req);
    const rows = await prisma.loginActivity.findMany({
      where: { userId: authedReq.user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ items: rows });
  } catch (error) {
    next(error);
  }
});

export default router;
export { provisionUsers };
