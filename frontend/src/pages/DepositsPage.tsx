import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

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

  const load = () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (month) params.set('month', month);
    api.get<{ items: Deposit[] }>(`/api/deposits?${params}`).then((data) => setItems(data.items));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Deposit management</h2>
        <Link className="btn-primary" to="/deposits/new">Add deposit</Link>
      </div>
      <div className="card grid gap-3 md:grid-cols-4">
        <input className="input" placeholder="Search ID, reference, remarks" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="PENDING_VERIFICATION">Pending verification</option>
          <option value="VERIFIED">Verified</option>
          <option value="REJECTED">Rejected</option>
          <option value="REVERSED">Reversed</option>
        </select>
        <input className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        <button className="btn-secondary" onClick={load}>Apply filters</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500">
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
                <td className="py-2"><Link className="text-emerald-700" to={`/deposits/${item.id}`}>{item.publicId}</Link></td>
                <td>{shortDate(item.transactionDate)}</td>
                <td>{item.depositor.displayName}</td>
                <td>{php(item.amount)}</td>
                <td>{item.transactionReference || '—'}</td>
                <td><StatusBadge value={item.status} /></td>
                <td>{item.receipts[0] ? <a href={`/api/files/${item.receipts[0].id}`} target="_blank" rel="noreferrer">View</a> : '—'}</td>
                <td>{shortDate(item.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
