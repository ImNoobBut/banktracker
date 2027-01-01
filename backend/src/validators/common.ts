import { z } from 'zod';

export const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const money = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a positive number with up to 2 decimals')
  .refine((value) => Number(value) > 0, 'Amount must be greater than zero');

export const optionalMoney = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a number with up to 2 decimals')
  .optional();
