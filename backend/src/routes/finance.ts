import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { authed, requireAuth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { dateOnly, money } from '../validators/common.js';
import { AppError, clientIp } from '../utils/http.js';
import { parseDateOnly } from '../utils/dates.js';
import { moneyString, prismaDecimal, subMoney } from '../utils/money.js';
import { getJointAccount } from '../services/account.js';
import {
  contributionCalendar,
  dashboardSummary,
  estimatedBalance,
  monthlyContribution,
  ownershipSnapshot,
} from '../services/finance.js';
import { addLedgerEntry } from '../services/ledger.js';
import { writeAudit } from '../services/audit.js';
import { notifyAllActive } from '../services/notify.js';
import { manilaDateParts } from '../utils/dates.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', async (_req, res, next) => {
  try {
    res.json(await dashboardSummary());
  } catch (error) {
    next(error);
  }
});

router.get('/contributions', async (req, res, next) => {
  try {
    const year = Number(req.query.year || manilaDateParts().year);
    res.json({ year, months: await contributionCalendar(year) });
  } catch (error) {
    next(error);
  }
});

router.get('/contributions/summary', async (req, res, next) => {
  try {
    const today = manilaDateParts();
    const year = Number(req.query.year || today.year);
    const month = Number(req.query.month || today.month);
    res.json({
      current: await monthlyContribution(year, month),
      ownership: await ownershipSnapshot(),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/ownership', async (_req, res, next) => {
  try {
    res.json(await ownershipSnapshot());
  } catch (error) {
    next(error);
  }
});

router.get('/balance', async (_req, res, next) => {
  try {
    const account = await getJointAccount();
    const ledger = await prisma.accountLedgerEntry.findMany({
      orderBy: [{ occurredOn: 'desc' }, { createdAt: 'desc' }],
      take: 50,
      include: { createdBy: true },
    });
    const adjustments = await prisma.accountAdjustment.findMany({
      orderBy: { occurredOn: 'desc' },
      include: { createdBy: true },
    });
    const latest = await prisma.bankReconciliation.findFirst({
      orderBy: [{ statementDate: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({
      openingBalance: moneyString(account.openingBalance),
      estimatedBalance: await estimatedBalance(),
      actualBankBalance: latest ? moneyString(latest.statementBalance) : null,
      ledger: ledger.map((entry) => ({
        ...entry,
        amount: moneyString(entry.amount),
        signedAmount: moneyString(entry.signedAmount),
      })),
      adjustments: adjustments.map((item) => ({ ...item, amount: moneyString(item.amount) })),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/adjustments', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        type: z.enum(['INTEREST', 'FEE', 'CREDIT', 'DEBIT', 'OPENING_BALANCE', 'OTHER']),
        amount: money,
        occurredOn: dateOnly,
        description: z.string().min(3).max(500),
      })
      .parse(req.body);
    const account = await getJointAccount();
    const credit = ['INTEREST', 'CREDIT', 'OPENING_BALANCE'].includes(body.type);
    const created = await prisma.$transaction(async (tx) => {
      if (body.type === 'OPENING_BALANCE') {
        await tx.jointAccount.update({
          where: { id: account.id },
          data: { openingBalance: prismaDecimal(body.amount) },
        });
      }
      const adjustment = await tx.accountAdjustment.create({
        data: {
          jointAccountId: account.id,
          type: body.type,
          amount: prismaDecimal(body.amount),
          occurredOn: parseDateOnly(body.occurredOn),
          description: body.description,
          createdById: current.user.id,
        },
      });
      if (body.type !== 'OPENING_BALANCE') {
        const entryType =
          body.type === 'INTEREST'
            ? 'INTEREST'
            : body.type === 'FEE'
              ? 'FEE'
              : body.type === 'CREDIT'
                ? 'CREDIT'
                : body.type === 'DEBIT'
                  ? 'DEBIT'
                  : 'ADJUSTMENT';
        await addLedgerEntry(tx, {
          jointAccountId: account.id,
          entryType,
          amount: body.amount,
          occurredOn: parseDateOnly(body.occurredOn),
          description: body.description,
          createdById: current.user.id,
          adjustmentId: adjustment.id,
          credit,
        });
      }
      return adjustment;
    });
    await writeAudit({
      userId: current.user.id,
      action: 'ACCOUNT_ADJUSTMENT',
      entityType: 'AccountAdjustment',
      entityId: created.id,
      newValue: body,
      ipAddress: clientIp(req),
    });
    res.status(201).json({ ...created, amount: moneyString(created.amount) });
  } catch (error) {
    next(error);
  }
});

router.get('/reconciliations', async (_req, res, next) => {
  try {
    const items = await prisma.bankReconciliation.findMany({
      include: { createdBy: true, reviewedBy: true, receipts: true },
      orderBy: [{ statementDate: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({
      estimatedBalance: await estimatedBalance(),
      items: items.map((item) => ({
        ...item,
        statementBalance: moneyString(item.statementBalance),
        estimatedBalance: moneyString(item.estimatedBalance),
        difference: moneyString(item.difference),
        receipts: item.receipts.map((receipt) => ({
          id: receipt.id,
          originalName: receipt.originalName,
        })),
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/reconciliations', upload.single('statement'), async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        statementDate: dateOnly,
        statementBalance: z.string().regex(/^-?\d+(\.\d{1,2})?$/),
        notes: z.string().max(1000).optional().or(z.literal('')),
      })
      .parse(req.body);
    const account = await getJointAccount();
    const estimated = await estimatedBalance();
    const difference = moneyString(subMoney(body.statementBalance, estimated));
    const status = difference === '0.00' ? 'MATCHED' : 'DIFFERENCE_FOUND';
    const created = await prisma.bankReconciliation.create({
      data: {
        jointAccountId: account.id,
        createdById: current.user.id,
        statementDate: parseDateOnly(body.statementDate),
        statementBalance: prismaDecimal(body.statementBalance),
        estimatedBalance: prismaDecimal(estimated),
        difference: prismaDecimal(difference),
        status,
        notes: body.notes || null,
      },
    });
    if (req.file) {
      await prisma.receipt.create({
        data: {
          jointAccountId: account.id,
          uploadedById: current.user.id,
          reconciliationId: created.id,
          originalName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
        },
      });
    }
    await writeAudit({
      userId: current.user.id,
      action: 'RECONCILIATION_CREATE',
      entityType: 'BankReconciliation',
      entityId: created.id,
      newValue: { statementBalance: body.statementBalance, estimated, difference, status },
      ipAddress: clientIp(req),
    });
    await notifyAllActive({
      type: 'RECONCILIATION_PENDING',
      title: 'Bank reconciliation recorded',
      body:
        status === 'MATCHED'
          ? 'A statement balance matched the estimated application balance and still needs review confirmation.'
          : 'A statement balance differs from the estimated application balance and needs review.',
      linkPath: '/reconciliation',
    });
    res.status(201).json({
      ...created,
      statementBalance: moneyString(created.statementBalance),
      estimatedBalance: moneyString(created.estimatedBalance),
      difference: moneyString(created.difference),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/reconciliations/:id/review', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        status: z.enum(['MATCHED', 'DIFFERENCE_FOUND', 'PENDING_REVIEW']),
        notes: z.string().max(1000).optional(),
      })
      .parse(req.body);
    const existing = await prisma.bankReconciliation.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Reconciliation not found');
    const updated = await prisma.bankReconciliation.update({
      where: { id: existing.id },
      data: {
        status: body.status,
        notes: body.notes ?? existing.notes,
        reviewedById: current.user.id,
      },
    });
    await writeAudit({
      userId: current.user.id,
      action: 'RECONCILIATION_REVIEW',
      entityType: 'BankReconciliation',
      entityId: updated.id,
      previousValue: { status: existing.status },
      newValue: { status: updated.status },
      ipAddress: clientIp(req),
    });
    res.json({
      ...updated,
      statementBalance: moneyString(updated.statementBalance),
      estimatedBalance: moneyString(updated.estimatedBalance),
      difference: moneyString(updated.difference),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
