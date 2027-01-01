import { config } from '../config.js';

export function manilaNow(date = new Date()): Date {
  return new Date(date.toLocaleString('en-US', { timeZone: config.timezone }));
}

export function manilaDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: config.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(lookup.year),
    month: Number(lookup.month),
    day: Number(lookup.day),
    isoDate: `${lookup.year}-${lookup.month}-${lookup.day}`,
  };
}

export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error('Date must use YYYY-MM-DD');
  return new Date(`${value}T00:00:00.000Z`);
}

export function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function monthDeadline(year: number, month: number, deadlineDay: number): Date {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(deadlineDay, lastDay);
  return new Date(Date.UTC(year, month - 1, day));
}

export function isAfterDeadline(year: number, month: number, deadlineDay: number, now = new Date()): boolean {
  const today = manilaDateParts(now);
  if (today.year > year) return true;
  if (today.year < year) return false;
  if (today.month > month) return true;
  if (today.month < month) return false;
  return today.day > deadlineDay;
}

export function daysUntilDeadline(year: number, month: number, deadlineDay: number, now = new Date()): number {
  const today = manilaDateParts(now);
  const deadline = monthDeadline(year, month, deadlineDay);
  const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
  return Math.round((deadline.getTime() - todayUtc) / 86_400_000);
}

export function quarterOfMonth(month: number): number {
  return Math.ceil(month / 3);
}

export function quarterRange(year: number, quarter: number) {
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  return {
    start: `${year}-${String(startMonth).padStart(2, '0')}-01`,
    endMonth,
    end: `${year}-${String(endMonth).padStart(2, '0')}-${String(new Date(Date.UTC(year, endMonth, 0)).getUTCDate()).padStart(2, '0')}`,
  };
}

export function publicId(prefix: string): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}${rand}`;
}
