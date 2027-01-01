import type { LedgerEntryType, Prisma } from '@prisma/client';
import { prismaDecimal, toDecimal } from '../utils/money.js';

export async function addLedgerEntry(
  tx: Prisma.TransactionClient,
  input: {
    jointAccountId: string;
    entryType: LedgerEntryType;
    amount: string;
    occurredOn: Date;
    description: string;
    createdById: string;
    depositId?: string;
    withdrawalId?: string;
    adjustmentId?: string;
    credit: boolean;
  },
) {
  const amount = prismaDecimal(input.amount);
  const signed = input.credit ? amount : prismaDecimal(toDecimal(input.amount).negated());
  return tx.accountLedgerEntry.create({
    data: {
      jointAccountId: input.jointAccountId,
      entryType: input.entryType,
      amount,
      signedAmount: signed,
      occurredOn: input.occurredOn,
      description: input.description,
      createdById: input.createdById,
      depositId: input.depositId,
      withdrawalId: input.withdrawalId,
      adjustmentId: input.adjustmentId,
    },
  });
}
