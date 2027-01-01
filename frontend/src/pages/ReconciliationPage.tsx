import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function ReconciliationPage() {
  const [data, setData] = useState<any>(null);
  const load = () => api.get('/api/reconciliations').then(setData);
  useEffect(() => { load(); }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await api.post('/api/reconciliations', new FormData(event.currentTarget));
    event.currentTarget.reset();
    await load();
  };

  if (!data) return <p>Loading...</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Bank reconciliation</h2>
      <p className="text-sm text-slate-500">Uploaded statements are stored for recordkeeping. They are not auto-posted as verified transactions.</p>
      <div className="card"><p>Current estimated application balance</p><p className="text-2xl font-semibold">{php(data.estimatedBalance)}</p></div>
      <form onSubmit={submit} className="card grid gap-3 md:grid-cols-2">
        <input className="input" type="date" name="statementDate" required />
        <input className="input" name="statementBalance" placeholder="Statement balance" required />
        <textarea className="input md:col-span-2" name="notes" placeholder="Reconciliation notes" />
        <input className="input" type="file" name="statement" />
        <button className="btn-primary">Save statement balance</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th>Date</th><th>Statement</th><th>Estimated</th><th>Difference</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {data.items.map((item: any) => (
              <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-2">{shortDate(item.statementDate)}</td>
                <td>{php(item.statementBalance)}</td>
                <td>{php(item.estimatedBalance)}</td>
                <td>{php(item.difference)}</td>
                <td><StatusBadge value={item.status} /></td>
                <td>
                  <button className="btn-secondary" onClick={async () => { await api.post(`/api/reconciliations/${item.id}/review`, { status: item.difference === '0.00' ? 'MATCHED' : 'DIFFERENCE_FOUND', notes: item.notes }); await load(); }}>
                    Mark reviewed
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
