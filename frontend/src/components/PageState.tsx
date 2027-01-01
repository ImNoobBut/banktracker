import type { ReactNode } from 'react';

export function PageLoading({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="card animate-pulse space-y-3" role="status" aria-live="polite">
      <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="h-8 w-48 rounded bg-slate-200 dark:bg-slate-700" />
      <p className="muted">{label}</p>
    </div>
  );
}

export function PageError({ message }: { message: string }) {
  return <p className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">{message}</p>;
}

export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
      <p className="font-medium">{title}</p>
      {detail ? <p className="muted mt-1">{detail}</p> : null}
    </div>
  );
}

export function PageSection({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}
