import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { php } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function ContributionsPage() {
  const [year, setYear] = useState(2027);
  const [months, setMonths] = useState<any[]>([]);

  useEffect(() => {
    api.get<{ months: any[] }>(`/api/contributions?year=${year}`).then((data) => setMonths(data.months));
  }, [year]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Monthly contribution monitor</h2>
        <div className="flex gap-2">
          <input className="input w-28" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
          <Link className="btn-secondary" to="/contributions/summary">Summary</Link>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {months.map((month) => (
          <div key={month.month} className="card space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{new Date(year, month.month - 1).toLocaleString('en-PH', { month: 'long' })}</h3>
              <StatusBadge value={month.combinedStatus} />
            </div>
            {month.parties.map((party: any) => (
              <div key={party.userId} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-navy-950">
                <div className="flex justify-between"><span>{party.displayName}</span><StatusBadge value={party.status} /></div>
                <p>Target {php(party.target)} · Actual {php(party.actual)} · Remaining {php(party.remaining)}</p>
              </div>
            ))}
            <p className="text-sm">Combined {php(month.combinedActual)} / {php(month.combinedTarget)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
