import { Decimal } from '@prisma/client/runtime/library';

Decimal.set({ precision: 30, rounding: Decimal.ROUND_HALF_UP });

export type MoneyInput = Decimal | string | number;

export function toDecimal(value: MoneyInput | null | undefined): Decimal {
  if (value === null || value === undefined || value === '') return new Decimal(0);
  return new Decimal(value.toString());
}

export function moneyString(value: MoneyInput | null | undefined): string {
  return toDecimal(value).toFixed(2);
}

export function addMoney(...values: MoneyInput[]): Decimal {
  return values.reduce<Decimal>((sum, value) => sum.plus(toDecimal(value)), new Decimal(0));
}

export function subMoney(left: MoneyInput, right: MoneyInput): Decimal {
  return toDecimal(left).minus(toDecimal(right));
}

export function prismaDecimal(value: MoneyInput): Decimal {
  return new Decimal(moneyString(value));
}

export function percentOf(part: MoneyInput, whole: MoneyInput): Decimal {
  const total = toDecimal(whole);
  if (total.isZero()) return new Decimal(0);
  return toDecimal(part).div(total).times(100);
}

export function distribute(balance: MoneyInput, sharePercent: MoneyInput): Decimal {
  return toDecimal(balance).times(toDecimal(sharePercent)).div(100);
}

export function assertPositiveAmount(value: MoneyInput, field = 'amount'): Decimal {
  const amount = toDecimal(value);
  if (!amount.isFinite() || amount.lte(0)) {
    throw new Error(`${field} must be greater than zero`);
  }
  if (amount.decimalPlaces() > 2) {
    throw new Error(`${field} cannot have more than 2 decimal places`);
  }
  return amount;
}
