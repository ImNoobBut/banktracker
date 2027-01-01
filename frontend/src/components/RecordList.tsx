import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function DesktopTable({ children }: { children: ReactNode }) {
  return <div className="card hidden overflow-x-auto md:block">{children}</div>;
}

export function MobileRecordList({ children }: { children: ReactNode }) {
  return <div className="space-y-3 md:hidden">{children}</div>;
}

export function RecordCard({
  to,
  title,
  subtitle,
  amount,
  status,
  meta,
  action,
}: {
  to?: string;
  title: string;
  subtitle?: string;
  amount?: string;
  status?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          {subtitle ? <p className="muted mt-1">{subtitle}</p> : null}
        </div>
        {status}
      </div>
      {amount ? <p className="mt-3 text-xl font-semibold">{amount}</p> : null}
      {meta ? <div className="muted mt-2">{meta}</div> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </>
  );

  if (to) {
    return (
      <Link to={to} className="card block">
        {body}
      </Link>
    );
  }

  return <div className="card">{body}</div>;
}
