import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function WithdrawalsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');

  const load = () => api.get<{ items: any[] }>('/api/withdrawals').then((data) => setItems(data.items));
  useEffect(() => { load(); }, []);

  const submit = async (event: FormEvent<HTMLFormElement>, emergency = false) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await api.post(emergency ? '/api/withdrawals/emergency' : '/api/withdrawals', form);
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Withdrawal management</h2>
      <p className="text-sm text-slate-500">A request or approval does not reduce the account balance. Only a completed withdrawal is posted to the ledger.</p>
      <form onSubmit={(e) => submit(e)} className="card grid gap-3 md:grid-cols-2">
        <h3 className="md:col-span-2 font-semibold">Normal withdrawal request</h3>
        <input className="input" type="date" name="requestDate" required />
        <input className="input" name="amount" placeholder="Amount" required />
        <input className="input" name="purpose" placeholder="Purpose" required />
        <select className="input" name="category">
          <option value="REUNION_TRAVEL">Reunion and Travel</option>
          <option value="RELOCATION_SETTLEMENT">Relocation and Settlement</option>
          <option value="WEDDING_FAMILY">Wedding and Family Expenses</option>
          <option value="HOUSEHOLD_EMERGENCY">Household Emergency Reserve</option>
          <option value="EMERGENCY_USE">Emergency Use</option>
          <option value="OTHER">Other Mutually Approved Expenses</option>
        </select>
        <input className="input" type="date" name="requestedWithdrawalDate" />
        <input className="input" type="file" name="document" />
        <textarea className="input md:col-span-2" name="description" placeholder="Description" />
        <button className="btn-primary">Submit request</button>
      </form>
      <form onSubmit={(e) => submit(e, true)} className="card grid gap-3 md:grid-cols-2">
        <h3 className="md:col-span-2 font-semibold">Emergency withdrawal record</h3>
        <input className="input" type="date" name="requestDate" required />
        <input className="input" name="amount" placeholder="Amount" required />
        <input className="input" name="emergencyCategory" placeholder="Emergency category" required />
        <input className="input" type="datetime-local" name="otherPartyNotifiedAt" />
        <textarea className="input md:col-span-2" name="emergencyReason" placeholder="Reason" required />
        <textarea className="input md:col-span-2" name="followUpReview" placeholder="Follow-up review notes" />
        <input className="input" type="file" name="document" />
        <button className="btn-secondary">Record emergency withdrawal</button>
      </form>
      {error ? <p className="text-rose-600">{error}</p> : null}
      <div className="card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th>ID</th><th>Date</th><th>By</th><th>Amount</th><th>Kind</th><th>Status</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-2"><Link className="text-emerald-700" to={`/withdrawals/${item.id}`}>{item.publicId}</Link></td>
                <td>{shortDate(item.requestDate)}</td>
                <td>{item.requestedBy.displayName}</td>
                <td>{php(item.amount)}</td>
                <td>{item.kind}</td>
                <td><StatusBadge value={item.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
