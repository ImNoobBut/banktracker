import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { authed, requireAuth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { dateOnly, money } from '../validators/common.js';
import { AppError, clientIp } from '../utils/http.js';
import { parseDateOnly, publicId } from '../utils/dates.js';
import { moneyString, prismaDecimal } from '../utils/money.js';
import { getJointAccount } from '../services/account.js';
import { addLedgerEntry } from '../services/ledger.js';
import { writeAudit } from '../services/audit.js';
import { notifyOtherParty, notifyUsers } from '../services/notify.js';

const router = Router();
router.use(requireAuth);

const createSchema = z.object({
  transactionDate: dateOnly,
  depositorId: z.string().min(1),
  amount: money,
  method: z.enum(['BANK_TRANSFER', 'CASH_DEPOSIT', 'OTHER']),
  transactionReference: z.string().max(80).optional().or(z.literal('')),
  remarks: z.string().max(500).optional().or(z.literal('')),
});

function serialize(deposit: {
  amount: { toString(): string } | string;
  receipts: Array<{ id: string; originalName: string; mimeType: string; sizeBytes: number }>;
} & Record<string, unknown>) {
  return {
    ...deposit,
    amount: moneyString(deposit.amount as never),
    receipts: deposit.receipts.map((receipt) => ({
      id: receipt.id,
      originalName: receipt.originalName,
      mimeType: receipt.mimeType,
      sizeBytes: receipt.sizeBytes,
    })),
  };
}

async function loadDeposit(id: string) {
  const deposit = await prisma.deposit.findUnique({
    where: { id },
    include: {
      depositor: true,
      createdBy: true,
      reviewedBy: true,
      receipts: true,
    },
  });
  if (!deposit) throw new AppError(404, 'Deposit not found');
  return deposit;
}

router.get('/', async (req, res, next) => {
  try {
    const query = z
      .object({
        q: z.string().optional(),
        status: z.string().optional(),
        depositorId: z.string().optional(),
        from: dateOnly.optional(),
        to: dateOnly.optional(),
        month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
      })
      .parse(req.query);

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.depositorId) where.depositorId = query.depositorId;
    if (query.from || query.to || query.month) {
      const range: { gte?: Date; lte?: Date } = {};
      if (query.month) {
        const [year, month] = query.month.split('-').map(Number);
        range.gte = new Date(Date.UTC(year, month - 1, 1));
        range.lte = new Date(Date.UTC(year, month, 0));
      }
      if (query.from) range.gte = parseDateOnly(query.from);
      if (query.to) range.lte = parseDateOnly(query.to);
      where.transactionDate = range;
    }
    if (query.q) {
      where.OR = [
        { publicId: { contains: query.q } },
        { transactionReference: { contains: query.q } },
        { remarks: { contains: query.q } },
      ];
    }

    const items = await prisma.deposit.findMany({
      where,
      include: { depositor: true, receipts: true },
      orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });
    res.json({ items: items.map(serialize) });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    res.json(serialize(await loadDeposit(req.params.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/', upload.single('receipt'), async (req, res, next) => {
  try {
    const current = authed(req);
    const body = createSchema.parse(req.body);
    const account = await getJointAccount();
    const depositor = await prisma.user.findFirst({ where: { id: body.depositorId, isActive: true } });
    if (!depositor) throw new AppError(400, 'Depositor must be Zy or Icy');

    const reference = body.transactionReference?.trim() || null;
    if (reference) {
      const duplicate = await prisma.deposit.findFirst({
        where: {
          jointAccountId: account.id,
          transactionReference: reference,
          status: { not: 'REVERSED' },
        },
      });
      if (duplicate) throw new AppError(409, 'A deposit with this transaction reference already exists');
    }

    const deposit = await prisma.deposit.create({
      data: {
        publicId: publicId('DEP'),
        jointAccountId: account.id,
        depositorId: depositor.id,
        createdById: current.user.id,
        transactionDate: parseDateOnly(body.transactionDate),
        amount: prismaDecimal(body.amount),
        method: body.method,
        transactionReference: reference,
        remarks: body.remarks?.trim() || null,
        status: 'PENDING_VERIFICATION',
      },
    });

    if (req.file) {
      await prisma.receipt.create({
        data: {
          jointAccountId: account.id,
          uploadedById: current.user.id,
          depositId: deposit.id,
          originalName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
        },
      });
    }

    await writeAudit({
      userId: current.user.id,
      action: 'DEPOSIT_CREATE',
      entityType: 'Deposit',
      entityId: deposit.id,
      newValue: { amount: body.amount, depositorId: depositor.id, status: deposit.status },
      ipAddress: clientIp(req),
    });
    await notifyOtherParty(current.user.id, {
      type: 'DEPOSIT_AWAITING_VERIFICATION',
      title: 'Deposit awaiting verification',
      body: `${current.user.displayName} recorded a deposit that needs your review.`,
      linkPath: `/deposits/${deposit.id}`,
    });
    await notifyUsers({
      userIds: [current.user.id],
      type: 'DEPOSIT_RECORDED',
      title: 'Deposit recorded',
      body: 'Your deposit was saved and is pending verification.',
      linkPath: `/deposits/${deposit.id}`,
    });

    res.status(201).json(serialize(await loadDeposit(deposit.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/:id/verify', async (req, res, next) => {
  try {
    const current = authed(req);
    const notes = z.object({ notes: z.string().max(500).optional() }).parse(req.body ?? {});
    const deposit = await loadDeposit(req.params.id);
    if (deposit.status !== 'PENDING_VERIFICATION') throw new AppError(400, 'Only pending deposits can be verified');
    if (deposit.createdById === current.user.id) {
      throw new AppError(403, 'The other account holder must verify this deposit');
    }

    await prisma.$transaction(async (tx) => {
      await tx.deposit.update({
        where: { id: deposit.id },
        data: {
          status: 'VERIFIED',
          reviewedById: current.user.id,
          verifiedAt: new Date(),
          reviewNotes: notes.notes,
        },
      });
      await addLedgerEntry(tx, {
        jointAccountId: deposit.jointAccountId,
        entryType: 'DEPOSIT',
        amount: moneyString(deposit.amount),
        occurredOn: deposit.transactionDate,
        description: `Verified deposit ${deposit.publicId}`,
        createdById: current.user.id,
        depositId: deposit.id,
        credit: true,
      });
    });

    await writeAudit({
      userId: current.user.id,
      action: 'DEPOSIT_VERIFY',
      entityType: 'Deposit',
      entityId: deposit.id,
      previousValue: { status: deposit.status },
      newValue: { status: 'VERIFIED' },
      ipAddress: clientIp(req),
    });
    await notifyUsers({
      userIds: [deposit.createdById, deposit.depositorId].filter((id, index, arr) => arr.indexOf(id) === index),
      type: 'DEPOSIT_VERIFIED',
      title: 'Deposit verified',
      body: `${current.user.displayName} verified a deposit.`,
      linkPath: `/deposits/${deposit.id}`,
    });
    res.json(serialize(await loadDeposit(deposit.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/:id/reject', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z.object({ notes: z.string().min(3).max(500) }).parse(req.body);
    const deposit = await loadDeposit(req.params.id);
    if (deposit.status !== 'PENDING_VERIFICATION') throw new AppError(400, 'Only pending deposits can be disputed');
    if (deposit.createdById === current.user.id) {
      throw new AppError(403, 'The other account holder must review this deposit');
    }
    await prisma.deposit.update({
      where: { id: deposit.id },
      data: {
        status: 'REJECTED',
        reviewedById: current.user.id,
        reviewNotes: body.notes,
      },
    });
    await writeAudit({
      userId: current.user.id,
      action: 'DEPOSIT_REJECT',
      entityType: 'Deposit',
      entityId: deposit.id,
      previousValue: { status: deposit.status },
      newValue: { status: 'REJECTED', notes: body.notes },
      ipAddress: clientIp(req),
    });
    await notifyUsers({
      userIds: [deposit.createdById],
      type: 'DEPOSIT_DISPUTED',
      title: 'Deposit disputed',
      body: `${current.user.displayName} disputed a deposit record.`,
      linkPath: `/deposits/${deposit.id}`,
    });
    res.json(serialize(await loadDeposit(deposit.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/:id/reverse', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z.object({ reason: z.string().min(5).max(500) }).parse(req.body);
    const deposit = await loadDeposit(req.params.id);
    if (deposit.status !== 'VERIFIED') throw new AppError(400, 'Only verified deposits can be reversed');

    const reversal = await prisma.$transaction(async (tx) => {
      await tx.deposit.update({
        where: { id: deposit.id },
        data: { status: 'REVERSED', reversedAt: new Date(), reviewNotes: body.reason },
      });
      const created = await tx.deposit.create({
        data: {
          publicId: publicId('REV'),
          jointAccountId: deposit.jointAccountId,
          depositorId: deposit.depositorId,
          createdById: current.user.id,
          reviewedById: current.user.id,
          transactionDate: deposit.transactionDate,
          amount: deposit.amount,
          method: deposit.method,
          transactionReference: deposit.transactionReference
            ? `${deposit.transactionReference}-REV`
            : null,
          remarks: `Reversal of ${deposit.publicId}: ${body.reason}`,
          status: 'REVERSED',
          reversalOfId: deposit.id,
          reversedAt: new Date(),
        },
      });
      await addLedgerEntry(tx, {
        jointAccountId: deposit.jointAccountId,
        entryType: 'REVERSAL',
        amount: moneyString(deposit.amount),
        occurredOn: new Date(),
        description: `Reversal of deposit ${deposit.publicId}`,
        createdById: current.user.id,
        depositId: created.id,
        credit: false,
      });
      return created;
    });

    await writeAudit({
      userId: current.user.id,
      action: 'DEPOSIT_REVERSE',
      entityType: 'Deposit',
      entityId: deposit.id,
      previousValue: { status: 'VERIFIED' },
      newValue: { status: 'REVERSED', reversalId: reversal.id, reason: body.reason },
      ipAddress: clientIp(req),
    });
    res.json(serialize(await loadDeposit(deposit.id)));
  } catch (error) {
    next(error);
  }
});

export default router;
