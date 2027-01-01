import { describe, expect, it } from 'vitest';
import { addMoney, distribute, moneyString, percentOf } from './money.js';
import { contributionStatus } from '../services/finance.js';
import { isAfterDeadline } from './dates.js';

describe('financial calculations', () => {
  it('computes ownership from the documented sample', () => {
    const zy = '30000.00';
    const icy = '20000.00';
    const combined = moneyString(addMoney(zy, icy));
    expect(combined).toBe('50000.00');
    expect(percentOf(zy, combined).toFixed(2)).toBe('60.00');
    expect(percentOf(icy, combined).toFixed(2)).toBe('40.00');
    expect(moneyString(distribute('45000.00', '60'))).toBe('27000.00');
    expect(moneyString(distribute('45000.00', '40'))).toBe('18000.00');
  });

  it('handles zero contributions without division errors', () => {
    expect(percentOf('0', '0').toFixed(2)).toBe('0.00');
    expect(moneyString(distribute('0', '0'))).toBe('0.00');
  });

  it('classifies contribution status and overdue rules', () => {
    expect(contributionStatus('0.00', '5000.00', false)).toBe('NOT_YET_DEPOSITED');
    expect(contributionStatus('2000.00', '5000.00', false)).toBe('PARTIALLY_DEPOSITED');
    expect(contributionStatus('5000.00', '5000.00', false)).toBe('COMPLETED');
    expect(contributionStatus('6000.00', '5000.00', false)).toBe('OVER_TARGET');
    expect(contributionStatus('2000.00', '5000.00', true)).toBe('OVERDUE');
  });

  it('does not mark a contribution overdue on the deadline day', () => {
    const deadlineDay = new Date('2027-01-16T15:59:00.000Z');
    const afterDeadline = new Date('2027-01-16T16:00:00.000Z');
    expect(isAfterDeadline(2027, 1, 16, deadlineDay)).toBe(false);
    expect(isAfterDeadline(2027, 1, 16, afterDeadline)).toBe(true);
  });
});
