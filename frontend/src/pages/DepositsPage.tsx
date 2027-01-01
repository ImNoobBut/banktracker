import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

type Deposit = {
  id: string;
  publicId: string;
  transactionDate: string;
  amount: string;
  transactionReference: string | null;
  status: string;
  createdAt: string;
  depositor: { displayName: string };
  receipts: Array<{ id: string }>;
};

export function DepositsPage() {
  const [items, setItems] = useState<Deposit[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [month, setMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const firstLoad = useRef(true);

  const load = () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (month) params.set('month', month);
    if (items.length === 0) setLoading(true);
    else setRefreshing(true);
    api
      .get<{ items: Deposit[] }>(`/api/deposits?${params}`)
      .then((data) => {
        setItems(data.items);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      load();
      return;
    }
    const handle = window.setTimeout(() => load(), 250);
    return () => window.clearTimeout(handle);
  }, [q, status, month]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="page-title">Deposit management</h2>
        <Link className="btn-primary btn-block-mobile" to="/deposits/new">Add deposit</Link>
      </div>
      <div className="card grid gap-3 md:grid-cols-3">
        <div>
          <label className="label" htmlFor="deposit-search">Search</label>
          <input id="deposit-search" className="input" placeholder="ID, reference, remarks" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="deposit-status">Status</label>
          <select id="deposit-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="PENDING_VERIFICATION">Pending verification</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
            <option value="REVERSED">Reversed</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="deposit-month">Month</label>
          <input id="deposit-month" className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      {error ? <PageError message={error} onRetry={load} /> : null}
      {loading ? <PageLoading label="Loading deposits..." /> : null}
      {refreshing ? <p className="muted">Updating results...</p> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="No deposits found." detail="Try another filter or add a new deposit." /> : null}
      {!loading && items.length > 0 ? (
        <>
          <MobileRecordList>
            {items.map((item) => (
              <RecordCard
                key={item.id}
                to={`/deposits/${item.id}`}
                title={item.publicId}
                subtitle={`${shortDate(item.transactionDate)} · ${item.depositor.displayName}`}
                amount={php(item.amount)}
                status={<StatusBadge value={item.status} />}
                meta={item.transactionReference || 'No reference'}
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2">ID</th>
                  <th>Date</th>
                  <th>Depositor</th>
                  <th>Amount</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th>Receipt</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2"><Link className="link" to={`/deposits/${item.id}`}>{item.publicId}</Link></td>
                    <td>{shortDate(item.transactionDate)}</td>
                    <td>{item.depositor.displayName}</td>
                    <td>{php(item.amount)}</td>
                    <td>{item.transactionReference || '—'}</td>
                    <td><StatusBadge value={item.status} /></td>
                    <td>{item.receipts[0] ? <a className="link" href={`/api/files/${item.receipts[0].id}`} target="_blank" rel="noreferrer">View</a> : '—'}</td>
                    <td>{shortDate(item.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DesktopTable>
        </>
      ) : null}
    </div>
  );
}
