import { labelize } from '../utils/format';

const tones: Record<string, string> = {
  VERIFIED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  COMPLETED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  MATCHED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  PENDING_VERIFICATION: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  PENDING_REVIEW: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  APPROVED: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
  REJECTED: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200',
  OVERDUE: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200',
  DIFFERENCE_FOUND: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200',
  REVERSED: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
};

export function StatusBadge({ value }: { value: string }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tones[value] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
      {labelize(value)}
    </span>
  );
}
