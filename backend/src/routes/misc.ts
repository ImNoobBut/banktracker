import path from 'node:path';
import fs from 'node:fs';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { authed, requireAuth } from '../middleware/auth.js';
import { AppError, clientIp } from '../utils/http.js';
import { config } from '../config.js';
import { moneyString, prismaDecimal } from '../utils/money.js';
import { getJointAccount, invalidateJointAccount } from '../services/account.js';
import { writeAudit } from '../services/audit.js';
import { notifyOtherParty, notifyUsers } from '../services/notify.js';
import { annualReport, exportReport, monthlyReport, quarterlyReport } from '../services/reports.js';
import { manilaDateParts } from '../utils/dates.js';
import { serializeGoal } from './goals.js';
import { encryptText, maskAccountNumber } from '../utils/crypto.js';

const router = Router();
router.use(requireAuth);

router.get('/reports/monthly', async (req, res, next) => {
  try {
    const today = manilaDateParts();
    const year = Number(req.query.year || today.year);
    const month = Number(req.query.month || today.month);
    res.json(await monthlyReport(year, month));
  } catch (error) {
    next(error);
  }
});

router.get('/reports/quarterly', async (req, res, next) => {
  try {
    const today = manilaDateParts();
    const year = Number(req.query.year || today.year);
    const quarter = Number(req.query.quarter || Math.ceil(today.month / 3));
    res.json(await quarterlyReport(year, quarter));
  } catch (error) {
    next(error);
  }
});

router.get('/reports/annual', async (req, res, next) => {
  try {
    const year = Number(req.query.year || manilaDateParts().year);
    res.json(await annualReport(year));
  } catch (error) {
    next(error);
  }
});

router.get('/reports/export', async (req, res, next) => {
  try {
    const query = z
      .object({
        type: z.enum(['monthly', 'quarterly', 'annual']),
        format: z.enum(['csv', 'xlsx', 'pdf']),
        year: z.coerce.number().optional(),
        month: z.coerce.number().optional(),
        quarter: z.coerce.number().optional(),
      })
      .parse(req.query);
    const today = manilaDateParts();
    const year = query.year || today.year;
    const report =
      query.type === 'monthly'
        ? await monthlyReport(year, query.month || today.month)
        : query.type === 'quarterly'
          ? await quarterlyReport(year, query.quarter || Math.ceil(today.month / 3))
          : await annualReport(year);
    const exported = await exportReport(report as Record<string, unknown>, query.format);
    res.setHeader('Content-Type', exported.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${query.type}-${exported.filename}"`);
    res.send(exported.buffer);
  } catch (error) {
    next(error);
  }
});

router.get('/reviews', async (_req, res, next) => {
  try {
    const items = await prisma.quarterlyReview.findMany({
      include: { createdBy: true },
      orderBy: [{ year: 'desc' }, { quarter: 'desc' }],
    });
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

router.post('/reviews', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        year: z.number().int(),
        quarter: z.number().int().min(1).max(4),
        notes: z.string().min(5).max(4000),
      })
      .parse(req.body);
    const account = await getJointAccount();
    const saved = await prisma.quarterlyReview.upsert({
      where: { jointAccountId_year_quarter: { jointAccountId: account.id, year: body.year, quarter: body.quarter } },
      update: { notes: body.notes, createdById: current.user.id },
      create: {
        jointAccountId: account.id,
        year: body.year,
        quarter: body.quarter,
        notes: body.notes,
        createdById: current.user.id,
      },
    });
    await writeAudit({
      userId: current.user.id,
      action: 'QUARTERLY_REVIEW_SAVE',
      entityType: 'QuarterlyReview',
      entityId: saved.id,
      newValue: body,
      ipAddress: clientIp(req),
    });
    res.json(saved);
  } catch (error) {
    next(error);
  }
});

router.get('/notifications/unread', async (req, res, next) => {
  try {
    const current = authed(req);
    const unread = await prisma.notification.count({ where: { userId: current.user.id, readAt: null } });
    res.json({ unread });
  } catch (error) {
    next(error);
  }
});

router.get('/notifications', async (req, res, next) => {
  try {
    const current = authed(req);
    const items = await prisma.notification.findMany({
      where: { userId: current.user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const unread = await prisma.notification.count({ where: { userId: current.user.id, readAt: null } });
    res.json({ items, unread });
  } catch (error) {
    next(error);
  }
});

router.post('/notifications/:id/read', async (req, res, next) => {
  try {
    const current = authed(req);
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: current.user.id },
      data: { readAt: new Date() },
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

router.post('/notifications/read-all', async (req, res, next) => {
  try {
    const current = authed(req);
    await prisma.notification.updateMany({
      where: { userId: current.user.id, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

router.get('/audit', async (req, res, next) => {
  try {
    const take = Math.min(Number(req.query.limit || 100), 300);
    const items = await prisma.auditLog.findMany({
      include: { user: true },
      orderBy: { createdAt: 'desc' },
      take,
    });
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    const account = await getJointAccount();
    res.json({
      bankName: account.bankName,
      currency: account.currency,
      openingDate: account.openingDate,
      openingBalance: moneyString(account.openingBalance),
      accountNumberMasked: account.accountNumberLast4 ? `****${account.accountNumberLast4}` : null,
      settings: {
        ...account.settings,
        zyMonthlyTarget: moneyString(account.settings!.zyMonthlyTarget),
        icyMonthlyTarget: moneyString(account.settings!.icyMonthlyTarget),
        combinedMonthlyTarget: moneyString(account.settings!.combinedMonthlyTarget),
        annualSavingsTarget: moneyString(account.settings!.annualSavingsTarget),
      },
      members: account.memberships.map((member) => ({
        userId: member.userId,
        displayName: member.user.displayName,
        monthlyTarget: moneyString(member.monthlyTarget),
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/settings/targets', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        zyMonthlyTarget: z.string().regex(/^\d+(\.\d{1,2})?$/),
        icyMonthlyTarget: z.string().regex(/^\d+(\.\d{1,2})?$/),
        monthlyDeadlineDay: z.number().int().min(1).max(28),
        annualSavingsTarget: z.string().regex(/^\d+(\.\d{1,2})?$/),
      })
      .parse(req.body);
    const request = await prisma.approvalRequest.create({
      data: {
        type: 'CONTRIBUTION_TARGET',
        requestedById: current.user.id,
        payload: body,
      },
    });
    await notifyOtherParty(current.user.id, {
      type: 'APPROVAL_REQUESTED',
      title: 'Contribution target change needs approval',
      body: `${current.user.displayName} proposed a change to monthly contribution targets.`,
      linkPath: '/settings',
    });
    res.status(202).json({ request });
  } catch (error) {
    next(error);
  }
});

router.post('/settings/account-number', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z.object({ accountNumber: z.string().min(4).max(34) }).parse(req.body);
    const account = await getJointAccount();
    const digits = body.accountNumber.replace(/\s+/g, '');
    await prisma.jointAccount.update({
      where: { id: account.id },
      data: {
        accountNumberEncrypted: encryptText(digits),
        accountNumberLast4: digits.slice(-4),
      },
    });
    invalidateJointAccount();
    await writeAudit({
      userId: current.user.id,
      action: 'ACCOUNT_NUMBER_UPDATE',
      entityType: 'JointAccount',
      entityId: account.id,
      newValue: { masked: maskAccountNumber(digits) },
      ipAddress: clientIp(req),
    });
    res.json({ accountNumberMasked: maskAccountNumber(digits) });
  } catch (error) {
    next(error);
  }
});

router.get('/approvals', async (_req, res, next) => {
  try {
    const items = await prisma.approvalRequest.findMany({
      include: { requestedBy: true, decidedBy: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

router.post('/approvals/:id/decide', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z.object({ approved: z.boolean(), notes: z.string().max(500).optional() }).parse(req.body);
    const request = await prisma.approvalRequest.findUnique({ where: { id: req.params.id } });
    if (!request) throw new AppError(404, 'Approval request not found');
    if (request.status !== 'PENDING') throw new AppError(400, 'This request is no longer pending');
    if (request.requestedById === current.user.id) throw new AppError(403, 'You cannot approve your own request');

    if (body.approved) {
      const payload = request.payload as Record<string, unknown>;
      const account = await getJointAccount();
      if (request.type === 'CONTRIBUTION_TARGET') {
        const zy = String(payload.zyMonthlyTarget);
        const icy = String(payload.icyMonthlyTarget);
        const combined = (Number(zy) + Number(icy)).toFixed(2);
        await prisma.applicationSettings.update({
          where: { jointAccountId: account.id },
          data: {
            zyMonthlyTarget: prismaDecimal(zy),
            icyMonthlyTarget: prismaDecimal(icy),
            combinedMonthlyTarget: prismaDecimal(combined),
            monthlyDeadlineDay: Number(payload.monthlyDeadlineDay),
            annualSavingsTarget: prismaDecimal(String(payload.annualSavingsTarget)),
          },
        });
        const users = await prisma.user.findMany();
        for (const user of users) {
          await prisma.accountMembership.updateMany({
            where: { userId: user.id, jointAccountId: account.id },
            data: { monthlyTarget: prismaDecimal(user.role === 'PARTY_A' ? zy : icy) },
          });
        }
      }
      if (request.type === 'GOAL_CREATE') {
        const created = await prisma.savingsGoal.create({
          data: {
            jointAccountId: account.id,
            createdById: request.requestedById,
            name: String(payload.name),
            description: payload.description ? String(payload.description) : null,
            category: payload.category as never,
            targetAmount: prismaDecimal(String(payload.targetAmount)),
            targetDate: payload.targetDate ? new Date(String(payload.targetDate)) : null,
          },
        });
        await serializeGoal(created.id);
      }
      if (request.type === 'GOAL_UPDATE' || request.type === 'GOAL_ARCHIVE') {
        const changes = (payload.changes || {}) as Record<string, unknown>;
        await prisma.savingsGoal.update({
          where: { id: String(payload.goalId) },
          data: {
            name: changes.name ? String(changes.name) : undefined,
            description: changes.description !== undefined ? String(changes.description) : undefined,
            category: changes.category as never,
            targetAmount: changes.targetAmount ? prismaDecimal(String(changes.targetAmount)) : undefined,
            targetDate: changes.targetDate ? new Date(String(changes.targetDate)) : undefined,
            status: (changes.status as never) || (request.type === 'GOAL_ARCHIVE' ? 'ARCHIVED' : undefined),
          },
        });
      }
      invalidateJointAccount();
    }

    const updated = await prisma.approvalRequest.update({
      where: { id: request.id },
      data: {
        status: body.approved ? 'APPROVED' : 'REJECTED',
        decidedById: current.user.id,
        decidedAt: new Date(),
        notes: body.notes,
      },
    });
    await writeAudit({
      userId: current.user.id,
      action: 'APPROVAL_DECISION',
      entityType: 'ApprovalRequest',
      entityId: request.id,
      previousValue: { status: 'PENDING' },
      newValue: { status: updated.status },
      ipAddress: clientIp(req),
    });
    await notifyUsers({
      userIds: [request.requestedById],
      type: 'APPROVAL_DECIDED',
      title: body.approved ? 'Request approved' : 'Request rejected',
      body: `${current.user.displayName} ${body.approved ? 'approved' : 'rejected'} your request.`,
      linkPath: '/settings',
    });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

router.patch('/profile', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        email: z.string().email().optional(),
        themePreference: z.enum(['light', 'dark']).optional(),
      })
      .parse(req.body);
    const updated = await prisma.user.update({
      where: { id: current.user.id },
      data: {
        email: body.email?.toLowerCase(),
        themePreference: body.themePreference,
      },
    });
    res.json({
      id: updated.id,
      email: updated.email,
      username: updated.username,
      displayName: updated.displayName,
      themePreference: updated.themePreference,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/files/:id', async (req, res, next) => {
  try {
    const receipt = await prisma.receipt.findUnique({ where: { id: req.params.id } });
    if (!receipt) throw new AppError(404, 'File not found');
    const filePath = path.join(config.uploadDir, receipt.storedName);
    if (!fs.existsSync(filePath)) throw new AppError(404, 'File is missing from storage');
    res.setHeader('Content-Type', receipt.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${receipt.originalName.replaceAll('"', '')}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    next(error);
  }
});

router.get('/members', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, displayName: true, role: true, username: true },
      orderBy: { role: 'asc' },
    });
    res.json({ items: users });
  } catch (error) {
    next(error);
  }
});

export default router;
