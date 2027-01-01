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
  const [deposits, users] = await Promise.all([
    prisma.deposit.groupBy({
      by: ['depositorId'],
      where: { status: 'VERIFIED' },
      _sum: { amount: true },
    }),
    prisma.user.findMany({ where: { isActive: true } }),
  ]);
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
  const [account, ledger] = await Promise.all([
    getJointAccount(),
    prisma.accountLedgerEntry.aggregate({
      _sum: { signedAmount: true },
    }),
  ]);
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

function ownershipFrom(totals: Awaited<ReturnType<typeof verifiedContributionTotals>>, remaining: string) {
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

export async function ownershipSnapshot() {
  const [totals, remaining] = await Promise.all([verifiedContributionTotals(), estimatedBalance()]);
  return ownershipFrom(totals, remaining);
}

type ContributionUser = { id: string; displayName: string; role: string };
type JointAccount = Awaited<ReturnType<typeof getJointAccount>>;

function buildMonthlyContribution(
  year: number,
  month: number,
  account: JointAccount,
  users: ContributionUser[],
  sums: Map<string, string>,
) {
  const settings = account.settings!;
  const overdue = isAfterDeadline(year, month, settings.monthlyDeadlineDay);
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

export async function monthlyContribution(year: number, month: number) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0));
  const [account, users, deposits] = await Promise.all([
    getJointAccount(),
    prisma.user.findMany({ where: { isActive: true } }),
    prisma.deposit.groupBy({
      by: ['depositorId'],
      where: {
        status: 'VERIFIED',
        transactionDate: { gte: start, lte: end },
      },
      _sum: { amount: true },
    }),
  ]);
  const sums = new Map(deposits.map((row) => [row.depositorId, moneyString(row._sum.amount ?? 0)]));
  return buildMonthlyContribution(year, month, account, users, sums);
}

export async function contributionCalendar(year: number) {
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year, 11, 31));
  const [account, users, deposits] = await Promise.all([
    getJointAccount(),
    prisma.user.findMany({ where: { isActive: true } }),
    prisma.deposit.findMany({
      where: {
        status: 'VERIFIED',
        transactionDate: { gte: start, lte: end },
      },
      select: { depositorId: true, transactionDate: true, amount: true },
    }),
  ]);

  const monthlySums = Array.from({ length: 12 }, () => new Map<string, ReturnType<typeof toDecimal>>());
  for (const deposit of deposits) {
    const monthIndex = deposit.transactionDate.getUTCMonth();
    const current = monthlySums[monthIndex].get(deposit.depositorId) ?? toDecimal(0);
    monthlySums[monthIndex].set(deposit.depositorId, current.plus(toDecimal(deposit.amount)));
  }

  return monthlySums.map((sums, index) => {
    const serialized = new Map([...sums.entries()].map(([userId, amount]) => [userId, moneyString(amount)]));
    return buildMonthlyContribution(year, index + 1, account, users, serialized);
  });
}

export async function dashboardSummary() {
  const today = manilaDateParts();
  const monthStart = new Date(Date.UTC(today.year, today.month - 1, 1));
  const monthEnd = new Date(Date.UTC(today.year, today.month, 0));
  const currentQuarter = quarterOfMonth(today.month);
  const account = await getJointAccount();
  const [
    totals,
    ledger,
    actual,
    withdrawals,
    users,
    monthDeposits,
    recentDeposits,
    recentWithdrawals,
    pendingDeposits,
    pendingWithdrawals,
    pendingReconciliation,
    review,
  ] = await Promise.all([
    verifiedContributionTotals(),
    prisma.accountLedgerEntry.aggregate({ _sum: { signedAmount: true } }),
    latestActualBalance(),
    completedWithdrawalsTotal(),
    prisma.user.findMany({ where: { isActive: true } }),
    prisma.deposit.groupBy({
      by: ['depositorId'],
      where: {
        status: 'VERIFIED',
        transactionDate: { gte: monthStart, lte: monthEnd },
      },
      _sum: { amount: true },
    }),
    prisma.deposit.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: { depositor: true },
    }),
    prisma.withdrawal.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: { requestedBy: true },
    }),
    prisma.deposit.count({ where: { status: 'PENDING_VERIFICATION' } }),
    prisma.withdrawal.count({
      where: { kind: 'NORMAL', status: 'PENDING' },
    }),
    prisma.bankReconciliation.count({
      where: { status: { in: ['PENDING_REVIEW', 'DIFFERENCE_FOUND'] } },
    }),
    prisma.quarterlyReview.findUnique({
      where: {
        jointAccountId_year_quarter: {
          jointAccountId: account.id,
          year: today.year,
          quarter: currentQuarter,
        },
      },
    }),
  ]);

  const estimated = moneyString(addMoney(account.openingBalance, ledger._sum.signedAmount ?? 0));
  const monthSums = new Map(monthDeposits.map((row) => [row.depositorId, moneyString(row._sum.amount ?? 0)]));
  const month = buildMonthlyContribution(today.year, today.month, account, users, monthSums);
  const ownership = ownershipFrom(totals, estimated);
  const missing = month.parties.filter((party) => toDecimal(party.actual).lt(party.target));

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
