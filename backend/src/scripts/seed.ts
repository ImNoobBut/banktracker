import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { PrismaClient, GoalCategory, PartyRole } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '..', '..', '..', '.env') });
dotenv.config({ path: path.resolve(here, '..', '..', '.env') });
dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.jointAccount.findFirst();
  if (existing) {
    console.log('Joint account already seeded.');
    return;
  }

  const account = await prisma.jointAccount.create({
    data: {
      bankName: 'MariBank',
      currency: 'PHP',
      openingDate: new Date('2027-01-01'),
      openingBalance: new Decimal('0.00'),
      monthlyDeadlineDay: 16,
    },
  });

  await prisma.applicationSettings.create({
    data: {
      jointAccountId: account.id,
      zyMonthlyTarget: new Decimal('5000.00'),
      icyMonthlyTarget: new Decimal('5000.00'),
      combinedMonthlyTarget: new Decimal('10000.00'),
      monthlyDeadlineDay: 16,
      annualSavingsTarget: new Decimal('120000.00'),
    },
  });

  const goals: Array<{ name: string; description: string; category: GoalCategory; targetAmount: string }> = [
    {
      name: 'Reunion and Travel Fund',
      description: 'Shared fund for reunion and travel plans.',
      category: 'REUNION_TRAVEL',
      targetAmount: '0.00',
    },
    {
      name: 'Relocation and Settlement',
      description: 'Shared fund for relocation and settlement expenses.',
      category: 'RELOCATION_SETTLEMENT',
      targetAmount: '0.00',
    },
    {
      name: 'Wedding and Family Starting Expenses',
      description: 'Shared fund for wedding and family starting expenses.',
      category: 'WEDDING_FAMILY',
      targetAmount: '0.00',
    },
    {
      name: 'Household Emergency Reserve',
      description: 'Reserve for household emergencies.',
      category: 'HOUSEHOLD_EMERGENCY',
      targetAmount: '0.00',
    },
  ];

  // Goals require a creator. Seed only configuration that does not need users.
  // Default goals are created during setup after the two users exist.
  console.log('Seeded joint account', account.id, 'with', goals.length, 'default goal templates pending setup.');
  void PartyRole;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
