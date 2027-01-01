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

const categoryEnum = z.enum([
  'REUNION_TRAVEL',
  'RELOCATION_SETTLEMENT',
  'WEDDING_FAMILY',
  'HOUSEHOLD_EMERGENCY',
  'EMERGENCY_USE',
  'OTHER',
]);

async function loadWithdrawal(id: string) {
  const item = await prisma.withdrawal.findUnique({
    where: { id },
    include: {
      requestedBy: true,
      completedBy: true,
      approvals: { include: { decidedBy: true } },
      receipts: true,
    },
  });
  if (!item) throw new AppError(404, 'Withdrawal not found');
  return item;
}

function serialize(item: Awaited<ReturnType<typeof loadWithdrawal>>) {
  return {
    ...item,
    amount: moneyString(item.amount),
    receipts: item.receipts.map((receipt) => ({
      id: receipt.id,
      originalName: receipt.originalName,
      mimeType: receipt.mimeType,
      sizeBytes: receipt.sizeBytes,
    })),
  };
}

router.get('/', async (req, res, next) => {
  try {
    const query = z
      .object({
        status: z.string().optional(),
        kind: z.string().optional(),
      })
      .parse(req.query);
    const items = await prisma.withdrawal.findMany({
      where: {
        status: query.status as never,
        kind: query.kind as never,
      },
      include: {
        requestedBy: true,
        completedBy: true,
        approvals: { include: { decidedBy: true } },
        receipts: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ items: items.map(serialize) });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    res.json(serialize(await loadWithdrawal(req.params.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/', upload.single('document'), async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        requestDate: dateOnly,
        requestedWithdrawalDate: dateOnly.optional().or(z.literal('')),
        amount: money,
        purpose: z.string().min(3).max(200),
        category: categoryEnum,
        description: z.string().max(1000).optional().or(z.literal('')),
      })
      .parse(req.body);
    const account = await getJointAccount();
    const withdrawal = await prisma.withdrawal.create({
      data: {
        publicId: publicId('WDR'),
        jointAccountId: account.id,
        kind: 'NORMAL',
        requestedById: current.user.id,
        requestDate: parseDateOnly(body.requestDate),
        requestedWithdrawalDate: body.requestedWithdrawalDate
          ? parseDateOnly(body.requestedWithdrawalDate)
          : null,
        amount: prismaDecimal(body.amount),
        purpose: body.purpose,
        category: body.category,
        description: body.description || null,
        status: 'PENDING',
      },
    });
    if (req.file) {
      await prisma.receipt.create({
        data: {
          jointAccountId: account.id,
          uploadedById: current.user.id,
          withdrawalId: withdrawal.id,
          originalName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
        },
      });
    }
    await writeAudit({
      userId: current.user.id,
      action: 'WITHDRAWAL_REQUEST',
      entityType: 'Withdrawal',
      entityId: withdrawal.id,
      newValue: { amount: body.amount, purpose: body.purpose },
      ipAddress: clientIp(req),
    });
    await notifyOtherParty(current.user.id, {
      type: 'WITHDRAWAL_REQUESTED',
      title: 'Withdrawal request received',
      body: `${current.user.displayName} submitted a withdrawal request for your review.`,
      linkPath: `/withdrawals/${withdrawal.id}`,
    });
    res.status(201).json(serialize(await loadWithdrawal(withdrawal.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/emergency', upload.single('document'), async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        requestDate: dateOnly,
        amount: money,
        emergencyCategory: z.string().min(3).max(120),
        emergencyReason: z.string().min(5).max(1000),
        otherPartyNotifiedAt: z.string().optional().or(z.literal('')),
        followUpReview: z.string().max(1000).optional().or(z.literal('')),
      })
      .parse(req.body);
    const account = await getJointAccount();
    const notifiedAt = body.otherPartyNotifiedAt ? new Date(body.otherPartyNotifiedAt) : null;
    const requestDate = parseDateOnly(body.requestDate);
    const notifiedWithin24Hours = notifiedAt
      ? notifiedAt.getTime() - requestDate.getTime() <= 24 * 60 * 60 * 1000
      : false;

    const withdrawal = await prisma.withdrawal.create({
      data: {
        publicId: publicId('EMG'),
        jointAccountId: account.id,
        kind: 'EMERGENCY',
        requestedById: current.user.id,
        requestDate,
        amount: prismaDecimal(body.amount),
        purpose: body.emergencyCategory,
        category: 'EMERGENCY_USE',
        description: body.emergencyReason,
        emergencyCategory: body.emergencyCategory,
        emergencyReason: body.emergencyReason,
        otherPartyNotifiedAt: notifiedAt,
        notifiedWithin24Hours,
        followUpReview: body.followUpReview || null,
        status: 'APPROVED',
      },
    });
    if (req.file) {
      await prisma.receipt.create({
        data: {
          jointAccountId: account.id,
          uploadedById: current.user.id,
          withdrawalId: withdrawal.id,
          originalName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
        },
      });
    }
    await writeAudit({
      userId: current.user.id,
      action: 'EMERGENCY_WITHDRAWAL_RECORD',
      entityType: 'Withdrawal',
      entityId: withdrawal.id,
      newValue: { amount: body.amount, notifiedWithin24Hours },
      ipAddress: clientIp(req),
    });
    await notifyOtherParty(current.user.id, {
      type: 'EMERGENCY_WITHDRAWAL',
      title: 'Emergency withdrawal recorded',
      body: `${current.user.displayName} recorded an emergency withdrawal. This is not a normal mutual-approval transaction.`,
      linkPath: `/withdrawals/${withdrawal.id}`,
    });
    res.status(201).json(serialize(await loadWithdrawal(withdrawal.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/:id/decide', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z.object({ approved: z.boolean(), notes: z.string().max(500).optional() }).parse(req.body);
    const withdrawal = await loadWithdrawal(req.params.id);
    if (withdrawal.kind !== 'NORMAL') throw new AppError(400, 'Emergency withdrawals do not use mutual approval');
    if (withdrawal.status !== 'PENDING') throw new AppError(400, 'This request is no longer pending');
    if (withdrawal.requestedById === current.user.id) {
      throw new AppError(403, 'You cannot approve your own withdrawal request');
    }
    await prisma.$transaction([
      prisma.withdrawalApproval.create({
        data: {
          withdrawalId: withdrawal.id,
          decidedById: current.user.id,
          approved: body.approved,
          notes: body.notes,
        },
      }),
      prisma.withdrawal.update({
        where: { id: withdrawal.id },
        data: { status: body.approved ? 'APPROVED' : 'REJECTED' },
      }),
    ]);
    await writeAudit({
      userId: current.user.id,
      action: body.approved ? 'WITHDRAWAL_APPROVE' : 'WITHDRAWAL_REJECT',
      entityType: 'Withdrawal',
      entityId: withdrawal.id,
      previousValue: { status: 'PENDING' },
      newValue: { status: body.approved ? 'APPROVED' : 'REJECTED' },
      ipAddress: clientIp(req),
    });
    await notifyUsers({
      userIds: [withdrawal.requestedById],
      type: body.approved ? 'WITHDRAWAL_APPROVED' : 'WITHDRAWAL_REJECTED',
      title: body.approved ? 'Withdrawal approved' : 'Withdrawal rejected',
      body: `${current.user.displayName} ${body.approved ? 'approved' : 'rejected'} your withdrawal request. Approval does not mean the money has already been withdrawn.`,
      linkPath: `/withdrawals/${withdrawal.id}`,
    });
    res.json(serialize(await loadWithdrawal(withdrawal.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/:id/complete', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z.object({ completedDate: dateOnly }).parse(req.body);
    const withdrawal = await loadWithdrawal(req.params.id);
    if (!['APPROVED'].includes(withdrawal.status)) {
      throw new AppError(400, 'Only approved withdrawals can be marked completed');
    }
    await prisma.$transaction(async (tx) => {
      await tx.withdrawal.update({
        where: { id: withdrawal.id },
        data: {
          status: 'COMPLETED',
          completedById: current.user.id,
          completedDate: parseDateOnly(body.completedDate),
        },
      });
      await addLedgerEntry(tx, {
        jointAccountId: withdrawal.jointAccountId,
        entryType: 'WITHDRAWAL',
        amount: moneyString(withdrawal.amount),
        occurredOn: parseDateOnly(body.completedDate),
        description: `Completed withdrawal ${withdrawal.publicId}`,
        createdById: current.user.id,
        withdrawalId: withdrawal.id,
        credit: false,
      });
    });
    await writeAudit({
      userId: current.user.id,
      action: 'WITHDRAWAL_COMPLETE',
      entityType: 'Withdrawal',
      entityId: withdrawal.id,
      previousValue: { status: withdrawal.status },
      newValue: { status: 'COMPLETED' },
      ipAddress: clientIp(req),
    });
    await notifyUsers({
      userIds: [withdrawal.requestedById],
      type: 'WITHDRAWAL_COMPLETED',
      title: 'Withdrawal completed',
      body: 'A completed withdrawal was recorded in the ledger.',
      linkPath: `/withdrawals/${withdrawal.id}`,
    });
    res.json(serialize(await loadWithdrawal(withdrawal.id)));
  } catch (error) {
    next(error);
  }
});

router.post('/:id/follow-up', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z.object({ followUpReview: z.string().min(3).max(1000) }).parse(req.body);
    const withdrawal = await loadWithdrawal(req.params.id);
    if (withdrawal.kind !== 'EMERGENCY') throw new AppError(400, 'Follow-up review is for emergency withdrawals');
    await prisma.withdrawal.update({
      where: { id: withdrawal.id },
      data: { followUpReview: body.followUpReview, followUpReviewedAt: new Date() },
    });
    await writeAudit({
      userId: current.user.id,
      action: 'EMERGENCY_FOLLOW_UP',
      entityType: 'Withdrawal',
      entityId: withdrawal.id,
      newValue: { followUpReview: body.followUpReview },
      ipAddress: clientIp(req),
    });
    res.json(serialize(await loadWithdrawal(withdrawal.id)));
  } catch (error) {
    next(error);
  }
});

export default router;
