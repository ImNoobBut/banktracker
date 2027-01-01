import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function PageLoading({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="card animate-pulse space-y-3" role="status" aria-live="polite">
      <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="h-8 w-48 rounded bg-slate-200 dark:bg-slate-700" />
      <p className="muted">{label}</p>
    </div>
  );
}

export function PageError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
      <p>{message}</p>
      {onRetry ? (
        <button className="btn-secondary mt-3" type="button" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  );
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

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link className="link inline-flex min-h-11 items-center text-sm" to={to}>
      {label}
    </Link>
  );
}

export function SessionLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-navy-950">
      <PageLoading label="Loading session..." />
    </div>
  );
}
