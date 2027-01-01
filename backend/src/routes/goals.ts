import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { authed, requireAuth } from '../middleware/auth.js';
import { dateOnly, money } from '../validators/common.js';
import { AppError, clientIp } from '../utils/http.js';
import { parseDateOnly } from '../utils/dates.js';
import { addMoney, moneyString, percentOf, prismaDecimal, toDecimal } from '../utils/money.js';
import { getJointAccount } from '../services/account.js';
import { writeAudit } from '../services/audit.js';
import { notifyOtherParty } from '../services/notify.js';

const router = Router();
router.use(requireAuth);

const goalSchema = z.object({
  name: z.string().min(3).max(120),
  description: z.string().max(500).optional().or(z.literal('')),
  category: z.enum([
    'REUNION_TRAVEL',
    'RELOCATION_SETTLEMENT',
    'WEDDING_FAMILY',
    'HOUSEHOLD_EMERGENCY',
    'EMERGENCY_USE',
    'OTHER',
  ]),
  targetAmount: money,
  targetDate: dateOnly.optional().or(z.literal('')),
});

async function serializeGoal(id: string) {
  const goal = await prisma.savingsGoal.findUnique({
    where: { id },
    include: { allocations: { include: { createdBy: true } }, createdBy: true },
  });
  if (!goal) throw new AppError(404, 'Goal not found');
  const allocated = moneyString(addMoney(...goal.allocations.map((item) => moneyString(item.amount))));
  const remaining = moneyString(
    toDecimal(goal.targetAmount).minus(allocated).lt(0) ? 0 : toDecimal(goal.targetAmount).minus(allocated),
  );
  return {
    ...goal,
    targetAmount: moneyString(goal.targetAmount),
    allocatedAmount: allocated,
    remainingAmount: remaining,
    progressPercent: percentOf(allocated, goal.targetAmount).toFixed(2),
    allocations: goal.allocations.map((item) => ({ ...item, amount: moneyString(item.amount) })),
  };
}

router.get('/', async (_req, res, next) => {
  try {
    const goals = await prisma.savingsGoal.findMany({ orderBy: { createdAt: 'asc' } });
    res.json({ items: await Promise.all(goals.map((goal) => serializeGoal(goal.id))) });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = goalSchema.parse(req.body);
    const request = await prisma.approvalRequest.create({
      data: {
        type: 'GOAL_CREATE',
        requestedById: current.user.id,
        payload: body,
      },
    });
    await notifyOtherParty(current.user.id, {
      type: 'APPROVAL_REQUESTED',
      title: 'Savings goal change needs approval',
      body: `${current.user.displayName} proposed a new savings goal.`,
      linkPath: '/goals',
    });
    await writeAudit({
      userId: current.user.id,
      action: 'GOAL_CREATE_REQUEST',
      entityType: 'ApprovalRequest',
      entityId: request.id,
      newValue: body,
      ipAddress: clientIp(req),
    });
    res.status(202).json({ request, message: 'Goal creation is waiting for the other account holder to approve.' });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = goalSchema.partial().extend({ status: z.enum(['ACTIVE', 'COMPLETED', 'PAUSED', 'ARCHIVED']).optional() }).parse(req.body);
    const existing = await prisma.savingsGoal.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Goal not found');
    const request = await prisma.approvalRequest.create({
      data: {
        type: body.status === 'ARCHIVED' ? 'GOAL_ARCHIVE' : 'GOAL_UPDATE',
        requestedById: current.user.id,
        payload: { goalId: existing.id, changes: body },
      },
    });
    await notifyOtherParty(current.user.id, {
      type: 'APPROVAL_REQUESTED',
      title: 'Savings goal change needs approval',
      body: `${current.user.displayName} proposed a savings goal change.`,
      linkPath: '/goals',
    });
    res.status(202).json({ request, message: 'Goal change is waiting for approval.' });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/allocations', async (req, res, next) => {
  try {
    const current = authed(req);
    const body = z
      .object({
        amount: money,
        notes: z.string().max(300).optional().or(z.literal('')),
        allocatedOn: dateOnly,
      })
      .parse(req.body);
    const goal = await prisma.savingsGoal.findUnique({ where: { id: req.params.id } });
    if (!goal) throw new AppError(404, 'Goal not found');
    const account = await getJointAccount();
    const allocation = await prisma.goalAllocation.create({
      data: {
        jointAccountId: account.id,
        goalId: goal.id,
        createdById: current.user.id,
        amount: prismaDecimal(body.amount),
        notes: body.notes || null,
        allocatedOn: parseDateOnly(body.allocatedOn),
      },
    });
    await writeAudit({
      userId: current.user.id,
      action: 'GOAL_ALLOCATION',
      entityType: 'GoalAllocation',
      entityId: allocation.id,
      newValue: { goalId: goal.id, amount: body.amount },
      ipAddress: clientIp(req),
    });
    res.status(201).json(await serializeGoal(goal.id));
  } catch (error) {
    next(error);
  }
});

export default router;
export { serializeGoal, goalSchema };
