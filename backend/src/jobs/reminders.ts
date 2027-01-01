import { prisma } from '../prisma.js';
import { manilaDateParts, quarterOfMonth } from '../utils/dates.js';
import { monthlyContribution } from '../services/finance.js';
import { notifyAllActive } from '../services/notify.js';
import { getJointAccount } from '../services/account.js';
import { toDecimal } from '../utils/money.js';

async function alreadySent(type: string, title: string) {
  const since = new Date(Date.now() - 20 * 60 * 60 * 1000);
  const existing = await prisma.notification.findFirst({
    where: { type: type as never, title, createdAt: { gte: since } },
  });
  return Boolean(existing);
}

export async function runReminderJobs() {
  const users = await prisma.user.count({ where: { isActive: true } });
  if (users < 2) return;
  const account = await getJointAccount();
  const today = manilaDateParts();
  const month = await monthlyContribution(today.year, today.month);

  if (month.daysUntilDeadline >= 0 && month.daysUntilDeadline <= 3) {
    const title = 'Monthly contribution deadline approaching';
    if (!(await alreadySent('CONTRIBUTION_DEADLINE_APPROACHING', title))) {
      await notifyAllActive({
        type: 'CONTRIBUTION_DEADLINE_APPROACHING',
        title,
        body: `The monthly contribution deadline is day ${account.settings!.monthlyDeadlineDay}.`,
        linkPath: '/contributions',
      });
    }
  }

  if (month.overdue && month.parties.some((party) => toDecimal(party.actual).lt(party.target))) {
    const title = 'Monthly contribution overdue';
    if (!(await alreadySent('CONTRIBUTION_OVERDUE', title))) {
      await notifyAllActive({
        type: 'CONTRIBUTION_OVERDUE',
        title,
        body: 'One or more monthly contributions are overdue.',
        linkPath: '/contributions',
      });
    }
  }

  const quarter = quarterOfMonth(today.month);
  const review = await prisma.quarterlyReview.findUnique({
    where: {
      jointAccountId_year_quarter: {
        jointAccountId: account.id,
        year: today.year,
        quarter,
      },
    },
  });
  const quarterEndMonth = quarter * 3;
  if (!review && today.month === quarterEndMonth && today.day >= 20) {
    const title = 'Quarterly review due';
    if (!(await alreadySent('QUARTERLY_REVIEW_DUE', title))) {
      await notifyAllActive({
        type: 'QUARTERLY_REVIEW_DUE',
        title,
        body: `Please complete the Q${quarter} ${today.year} review.`,
        linkPath: '/reviews',
      });
    }
  }
}

export function startReminderJobs() {
  runReminderJobs().catch((error) => console.error('Reminder job failed', error));
  setInterval(() => {
    runReminderJobs().catch((error) => console.error('Reminder job failed', error));
  }, 60 * 60 * 1000);
}
