import type { PartyRole } from '@prisma/client';
import { prisma } from '../prisma.js';
import { getJointAccount } from './account.js';
import {
  addMoney,
  distribute,
  moneyString,
  percentOf,
  subMoney,
  toDecimal,
} from '../utils/money.js';
import {
  daysUntilDeadline,
  isAfterDeadline,
  manilaDateParts,
  quarterOfMonth,
} from '../utils/dates.js';

export type ContributionStatus =
  | 'NOT_YET_DEPOSITED'
  | 'PARTIALLY_DEPOSITED'
  | 'COMPLETED'
  | 'OVER_TARGET'
  | 'OVERDUE';

export function contributionStatus(actual: string, target: string, overdue: boolean): ContributionStatus {
  const actualAmount = toDecimal(actual);
  const targetAmount = toDecimal(target);
  if (actualAmount.eq(0)) return overdue ? 'OVERDUE' : 'NOT_YET_DEPOSITED';
  if (actualAmount.lt(targetAmount)) return overdue ? 'OVERDUE' : 'PARTIALLY_DEPOSITED';
  if (actualAmount.eq(targetAmount)) return 'COMPLETED';
  return 'OVER_TARGET';
}

export async function verifiedContributionTotals() {
  const deposits = await prisma.deposit.groupBy({
    by: ['depositorId'],
    where: { status: 'VERIFIED' },
    _sum: { amount: true },
  });
  const users = await prisma.user.findMany({ where: { isActive: true } });
  const byUser = new Map(deposits.map((row) => [row.depositorId, moneyString(row._sum.amount ?? 0)]));
  const zy = users.find((user) => user.role === 'PARTY_A');
  const icy = users.find((user) => user.role === 'PARTY_B');
  const zyTotal = zy ? byUser.get(zy.id) ?? '0.00' : '0.00';
  const icyTotal = icy ? byUser.get(icy.id) ?? '0.00' : '0.00';
  return {
    zy,
    icy,
    zyTotal,
    icyTotal,
    combined: moneyString(addMoney(zyTotal, icyTotal)),
  };
}

export async function estimatedBalance() {
  const account = await getJointAccount();
  const ledger = await prisma.accountLedgerEntry.aggregate({
    _sum: { signedAmount: true },
  });
  return moneyString(addMoney(account.openingBalance, ledger._sum.signedAmount ?? 0));
}

export async function latestActualBalance() {
  const latest = await prisma.bankReconciliation.findFirst({
    orderBy: [{ statementDate: 'desc' }, { createdAt: 'desc' }],
  });
  return latest ? moneyString(latest.statementBalance) : null;
}

export async function completedWithdrawalsTotal() {
  const result = await prisma.withdrawal.aggregate({
    where: { status: 'COMPLETED' },
    _sum: { amount: true },
  });
  return moneyString(result._sum.amount ?? 0);
}

export async function ownershipSnapshot() {
  const totals = await verifiedContributionTotals();
  const remaining = await estimatedBalance();
  const zyPercent = percentOf(totals.zyTotal, totals.combined);
  const icyPercent = percentOf(totals.icyTotal, totals.combined);
  return {
    zyContributions: totals.zyTotal,
    icyContributions: totals.icyTotal,
    combinedContributions: totals.combined,
    zyPercent: zyPercent.toFixed(2),
    icyPercent: icyPercent.toFixed(2),
    remainingBalance: remaining,
    zyDistribution: moneyString(distribute(remaining, zyPercent)),
    icyDistribution: moneyString(distribute(remaining, icyPercent)),
    contributionDifference: moneyString(subMoney(totals.zyTotal, totals.icyTotal)),
    note: 'These figures are recordkeeping calculations based on confirmed contributions and the remaining recorded balance. They do not independently determine legal ownership.',
  };
}

export async function monthlyContribution(year: number, month: number) {
  const account = await getJointAccount();
  const settings = account.settings!;
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0));
  const overdue = isAfterDeadline(year, month, settings.monthlyDeadlineDay);
  const users = await prisma.user.findMany({ where: { isActive: true } });
  const deposits = await prisma.deposit.groupBy({
    by: ['depositorId'],
    where: {
      status: 'VERIFIED',
      transactionDate: { gte: start, lte: end },
    },
    _sum: { amount: true },
  });
  const sums = new Map(deposits.map((row) => [row.depositorId, moneyString(row._sum.amount ?? 0)]));

  const parties = users.map((user) => {
    const membership = account.memberships.find((item) => item.userId === user.id);
    const target = moneyString(
      membership?.monthlyTarget ?? (user.role === 'PARTY_A' ? settings.zyMonthlyTarget : settings.icyMonthlyTarget),
    );
    const actual = sums.get(user.id) ?? '0.00';
    const remaining = moneyString(toDecimal(target).minus(actual).lt(0) ? 0 : toDecimal(target).minus(actual));
    return {
      userId: user.id,
      displayName: user.displayName,
      role: user.role as PartyRole,
      target,
      actual,
      remaining,
      status: contributionStatus(actual, target, overdue),
    };
  });

  const combinedActual = moneyString(addMoney(...parties.map((party) => party.actual)));
  const combinedTarget = moneyString(settings.combinedMonthlyTarget);
  return {
    year,
    month,
    deadlineDay: settings.monthlyDeadlineDay,
    overdue,
    daysUntilDeadline: daysUntilDeadline(year, month, settings.monthlyDeadlineDay),
    parties,
    combinedTarget,
    combinedActual,
    combinedRemaining: moneyString(
      toDecimal(combinedTarget).minus(combinedActual).lt(0) ? 0 : toDecimal(combinedTarget).minus(combinedActual),
    ),
    combinedStatus: contributionStatus(combinedActual, combinedTarget, overdue),
  };
}

export async function contributionCalendar(year: number) {
  const months = [];
  for (let month = 1; month <= 12; month += 1) {
    months.push(await monthlyContribution(year, month));
  }
  return months;
}

export async function dashboardSummary() {
  const today = manilaDateParts();
  const totals = await verifiedContributionTotals();
  const estimated = await estimatedBalance();
  const actual = await latestActualBalance();
  const withdrawals = await completedWithdrawalsTotal();
  const month = await monthlyContribution(today.year, today.month);
  const ownership = await ownershipSnapshot();
  const recentDeposits = await prisma.deposit.findMany({
    take: 8,
    orderBy: { createdAt: 'desc' },
    include: { depositor: true },
  });
  const recentWithdrawals = await prisma.withdrawal.findMany({
    take: 8,
    orderBy: { createdAt: 'desc' },
    include: { requestedBy: true },
  });
  const pendingDeposits = await prisma.deposit.count({ where: { status: 'PENDING_VERIFICATION' } });
  const pendingWithdrawals = await prisma.withdrawal.count({
    where: { kind: 'NORMAL', status: 'PENDING' },
  });
  const pendingReconciliation = await prisma.bankReconciliation.count({
    where: { status: { in: ['PENDING_REVIEW', 'DIFFERENCE_FOUND'] } },
  });
  const account = await getJointAccount();
  const missing = month.parties.filter((party) => toDecimal(party.actual).lt(party.target));
  const currentQuarter = quarterOfMonth(today.month);
  const review = await prisma.quarterlyReview.findUnique({
    where: {
      jointAccountId_year_quarter: {
        jointAccountId: account.id,
        year: today.year,
        quarter: currentQuarter,
      },
    },
  });

  const recent = [
    ...recentDeposits.map((deposit) => ({
      id: deposit.id,
      publicId: deposit.publicId,
      date: deposit.transactionDate,
      type: 'DEPOSIT' as const,
      person: deposit.depositor.displayName,
      amount: moneyString(deposit.amount),
      status: deposit.status,
    })),
    ...recentWithdrawals.map((withdrawal) => ({
      id: withdrawal.id,
      publicId: withdrawal.publicId,
      date: withdrawal.requestDate,
      type: withdrawal.kind === 'EMERGENCY' ? ('EMERGENCY_WITHDRAWAL' as const) : ('WITHDRAWAL' as const),
      person: withdrawal.requestedBy.displayName,
      amount: moneyString(withdrawal.amount),
      status: withdrawal.status,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);

  return {
    totals: {
      combined: totals.combined,
      zy: totals.zyTotal,
      icy: totals.icyTotal,
    },
    estimatedBalance: estimated,
    actualBankBalance: actual,
    totalWithdrawals: withdrawals,
    monthlyTarget: month.combinedTarget,
    monthlyProgress: month,
    contributionComparison: {
      zyPercent: ownership.zyPercent,
      icyPercent: ownership.icyPercent,
      zyTotal: totals.zyTotal,
      icyTotal: totals.icyTotal,
      difference: ownership.contributionDifference,
    },
    savingsProgress: {
      currentAmount: estimated,
      monthlyTarget: month.combinedTarget,
      annualTarget: moneyString(account.settings!.annualSavingsTarget),
      monthlyPercent: percentOf(month.combinedActual, month.combinedTarget).toFixed(2),
      annualPercent: percentOf(totals.combined, account.settings!.annualSavingsTarget).toFixed(2),
    },
    recentTransactions: recent,
    reminders: {
      deadlineDay: account.settings!.monthlyDeadlineDay,
      daysUntilDeadline: month.daysUntilDeadline,
      missingContributions: missing.map((party) => ({
        displayName: party.displayName,
        remaining: party.remaining,
        status: party.status,
      })),
      pendingDepositVerifications: pendingDeposits,
      pendingWithdrawalApprovals: pendingWithdrawals,
      pendingReconciliations: pendingReconciliation,
      quarterlyReviewDue: !review,
      currentQuarter,
      year: today.year,
    },
    account: {
      bankName: account.bankName,
      currency: account.currency,
      openingDate: account.openingDate,
      accountNumberMasked: account.accountNumberLast4 ? `****${account.accountNumberLast4}` : null,
    },
  };
}
