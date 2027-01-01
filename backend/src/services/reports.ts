import { prisma } from '../prisma.js';
import { getJointAccount } from './account.js';
import {
  contributionCalendar,
  estimatedBalance,
  latestActualBalance,
  monthlyContribution,
  ownershipSnapshot,
  verifiedContributionTotals,
} from './finance.js';
import { moneyString, addMoney } from '../utils/money.js';
import { quarterRange } from '../utils/dates.js';
import { serializeGoal } from '../routes/goals.js';

export async function monthlyReport(year: number, month: number) {
  const monthData = await monthlyContribution(year, month);
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0));
  const withdrawals = await prisma.withdrawal.aggregate({
    where: { status: 'COMPLETED', completedDate: { gte: start, lte: end } },
    _sum: { amount: true },
  });
  return {
    type: 'monthly',
    year,
    month,
    deposits: {
      zy: monthData.parties.find((party) => party.role === 'PARTY_A')?.actual ?? '0.00',
      icy: monthData.parties.find((party) => party.role === 'PARTY_B')?.actual ?? '0.00',
      combined: monthData.combinedActual,
    },
    withdrawals: moneyString(withdrawals._sum.amount ?? 0),
    savingsProgress: monthData,
    estimatedBalance: await estimatedBalance(),
    actualBankBalance: await latestActualBalance(),
  };
}

export async function quarterlyReport(year: number, quarter: number) {
  const range = quarterRange(year, quarter);
  const start = new Date(`${range.start}T00:00:00.000Z`);
  const end = new Date(`${range.end}T00:00:00.000Z`);
  const deposits = await prisma.deposit.findMany({
    where: { status: 'VERIFIED', transactionDate: { gte: start, lte: end } },
    include: { depositor: true },
  });
  const zy = moneyString(
    addMoney(...deposits.filter((item) => item.depositor.role === 'PARTY_A').map((item) => moneyString(item.amount))),
  );
  const icy = moneyString(
    addMoney(...deposits.filter((item) => item.depositor.role === 'PARTY_B').map((item) => moneyString(item.amount))),
  );
  const combined = moneyString(addMoney(zy, icy));
  const withdrawals = await prisma.withdrawal.aggregate({
    where: { status: 'COMPLETED', completedDate: { gte: start, lte: end } },
    _sum: { amount: true },
  });
  const ownership = await ownershipSnapshot();
  const reconciliations = await prisma.bankReconciliation.findMany({
    where: { statementDate: { gte: start, lte: end } },
  });
  const account = await getJointAccount();
  const review = await prisma.quarterlyReview.findUnique({
    where: { jointAccountId_year_quarter: { jointAccountId: account.id, year, quarter } },
  });
  return {
    type: 'quarterly',
    year,
    quarter,
    contributions: { zy, icy, combined },
    contributionPercentages: {
      zy: ownership.zyPercent,
      icy: ownership.icyPercent,
    },
    withdrawals: moneyString(withdrawals._sum.amount ?? 0),
    actualBankBalance: await latestActualBalance(),
    estimatedBalance: await estimatedBalance(),
    reconciliationDifferences: reconciliations.map((item) => ({
      statementDate: item.statementDate,
      difference: moneyString(item.difference),
      status: item.status,
    })),
    reviewNotes: review?.notes ?? null,
  };
}

export async function annualReport(year: number) {
  const months = await contributionCalendar(year);
  const totals = await verifiedContributionTotals();
  const ownership = await ownershipSnapshot();
  const withdrawals = await prisma.withdrawal.aggregate({
    where: {
      status: 'COMPLETED',
      completedDate: {
        gte: new Date(Date.UTC(year, 0, 1)),
        lte: new Date(Date.UTC(year, 11, 31)),
      },
    },
    _sum: { amount: true },
  });
  const goals = await prisma.savingsGoal.findMany();
  const yearDeposits = moneyString(addMoney(...months.map((month) => month.combinedActual)));
  return {
    type: 'annual',
    year,
    annualContributions: yearDeposits,
    contributionComparison: months.map((month) => ({
      month: month.month,
      zy: month.parties.find((party) => party.role === 'PARTY_A')?.actual ?? '0.00',
      icy: month.parties.find((party) => party.role === 'PARTY_B')?.actual ?? '0.00',
      combined: month.combinedActual,
    })),
    withdrawals: moneyString(withdrawals._sum.amount ?? 0),
    lifetimeContributions: totals.combined,
    estimatedBalance: await estimatedBalance(),
    ownership,
    goals: await Promise.all(goals.map((goal) => serializeGoal(goal.id))),
  };
}

function flattenReport(report: Record<string, unknown>) {
  return JSON.stringify(report, null, 2);
}

export async function exportReport(report: Record<string, unknown>, format: 'csv' | 'xlsx' | 'pdf') {
  if (format === 'csv') {
    const rows = [['field', 'value']];
    const walk = (prefix: string, value: unknown) => {
      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
          walk(prefix ? `${prefix}.${key}` : key, nested);
        }
      } else {
        rows.push([prefix, Array.isArray(value) ? JSON.stringify(value) : String(value ?? '')]);
      }
    };
    walk('', report);
    return {
      contentType: 'text/csv',
      filename: `report.${format}`,
      buffer: Buffer.from(rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n')),
    };
  }

  if (format === 'xlsx') {
    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Report');
    sheet.columns = [
      { header: 'Field', key: 'field', width: 40 },
      { header: 'Value', key: 'value', width: 80 },
    ];
    const walk = (prefix: string, value: unknown) => {
      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
          walk(prefix ? `${prefix}.${key}` : key, nested);
        }
      } else {
        sheet.addRow({
          field: prefix,
          value: Array.isArray(value) ? JSON.stringify(value) : String(value ?? ''),
        });
      }
    };
    walk('', report);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return {
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: 'report.xlsx',
      buffer,
    };
  }

  const { default: PDFDocument } = await import('pdfkit');
  const doc = new PDFDocument({ margin: 50 });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk) => chunks.push(chunk as Buffer));
  const done = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
  doc.fontSize(16).text('ZY & ICY Joint Savings Report');
  doc.moveDown();
  doc.fontSize(10).text(flattenReport(report), { width: 500 });
  doc.end();
  return {
    contentType: 'application/pdf',
    filename: 'report.pdf',
    buffer: await done,
  };
}
