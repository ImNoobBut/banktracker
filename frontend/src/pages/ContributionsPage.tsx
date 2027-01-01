import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { manilaNow, php } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

export function ContributionsPage() {
  const [year, setYear] = useState(manilaNow().year);
  const [months, setMonths] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    if (months.length === 0) setLoading(true);
    api
      .get<{ months: any[] }>(`/api/contributions?year=${year}`)
      .then((data) => setMonths(data.months))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [year]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="page-title">Monthly contribution monitor</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div>
            <label className="label" htmlFor="contrib-year">Year</label>
            <input id="contrib-year" className="input w-28" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
          </div>
          <Link className="btn-secondary sm:self-end" to="/contributions/summary">Summary</Link>
        </div>
      </div>
      {error ? <PageError message={error} onRetry={load} /> : null}
      {loading && months.length === 0 ? <PageLoading label="Loading contributions..." /> : null}
      {!loading && !error && months.length === 0 ? <EmptyState title="No contribution data for this year." /> : null}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {months.map((month) => (
          <div key={month.month} className="card space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">{new Date(year, month.month - 1).toLocaleString('en-PH', { month: 'long' })}</h3>
              <StatusBadge value={month.combinedStatus} />
            </div>
            {month.parties.map((party: any) => (
              <div key={party.userId} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-navy-950">
                <div className="flex justify-between gap-2"><span>{party.displayName}</span><StatusBadge value={party.status} /></div>
                <p>Target {php(party.target)}</p>
                <p>Actual {php(party.actual)}</p>
                <p>Remaining {php(party.remaining)}</p>
              </div>
            ))}
            <p className="text-sm">Combined {php(month.combinedActual)} / {php(month.combinedTarget)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
