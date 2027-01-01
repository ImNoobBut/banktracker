import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageLoading } from '../components/PageState';

export function WithdrawalsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () =>
    api
      .get<{ items: any[] }>('/api/withdrawals')
      .then((data) => setItems(data.items))
      .finally(() => setLoading(false));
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
      <h2 className="page-title">Withdrawal management</h2>
      <p className="muted">A request or approval does not reduce the account balance. Only a completed withdrawal is posted to the ledger.</p>
      <form onSubmit={(e) => submit(e)} className="card grid gap-3 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">Normal withdrawal request</h3>
        <div>
          <label className="label">Request date</label>
          <input className="input" type="date" name="requestDate" required />
        </div>
        <div>
          <label className="label">Amount</label>
          <input className="input" name="amount" inputMode="decimal" placeholder="1000.00" required />
        </div>
        <div>
          <label className="label">Purpose</label>
          <input className="input" name="purpose" required />
        </div>
        <div>
          <label className="label">Category</label>
          <select className="input" name="category">
            <option value="REUNION_TRAVEL">Reunion and Travel</option>
            <option value="RELOCATION_SETTLEMENT">Relocation and Settlement</option>
            <option value="WEDDING_FAMILY">Wedding and Family Expenses</option>
            <option value="HOUSEHOLD_EMERGENCY">Household Emergency Reserve</option>
            <option value="EMERGENCY_USE">Emergency Use</option>
            <option value="OTHER">Other Mutually Approved Expenses</option>
          </select>
        </div>
        <div>
          <label className="label">Requested withdrawal date</label>
          <input className="input" type="date" name="requestedWithdrawalDate" />
        </div>
        <div>
          <label className="label">Supporting document</label>
          <input className="input" type="file" name="document" accept=".pdf,image/*" />
        </div>
        <div className="md:col-span-2">
          <label className="label">Description</label>
          <textarea className="input" name="description" />
        </div>
        <button className="btn-primary btn-block-mobile">Submit request</button>
      </form>
      <form onSubmit={(e) => submit(e, true)} className="card grid gap-3 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">Emergency withdrawal record</h3>
        <div>
          <label className="label">Request date</label>
          <input className="input" type="date" name="requestDate" required />
        </div>
        <div>
          <label className="label">Amount</label>
          <input className="input" name="amount" inputMode="decimal" placeholder="1000.00" required />
        </div>
        <div>
          <label className="label">Emergency category</label>
          <input className="input" name="emergencyCategory" required />
        </div>
        <div>
          <label className="label">Other party notified at</label>
          <input className="input" type="datetime-local" name="otherPartyNotifiedAt" />
        </div>
        <div className="md:col-span-2">
          <label className="label">Reason</label>
          <textarea className="input" name="emergencyReason" required />
        </div>
        <div className="md:col-span-2">
          <label className="label">Follow-up review notes</label>
          <textarea className="input" name="followUpReview" />
        </div>
        <div>
          <label className="label">Supporting document</label>
          <input className="input" type="file" name="document" accept=".pdf,image/*" />
        </div>
        <button className="btn-secondary btn-block-mobile">Record emergency withdrawal</button>
      </form>
      {error ? <p className="text-rose-600">{error}</p> : null}
      {loading ? <PageLoading label="Loading withdrawals..." /> : null}
      {!loading && items.length === 0 ? <EmptyState title="No withdrawal requests yet." /> : null}
      {!loading && items.length > 0 ? (
        <>
          <MobileRecordList>
            {items.map((item) => (
              <RecordCard
                key={item.id}
                to={`/withdrawals/${item.id}`}
                title={item.publicId}
                subtitle={`${shortDate(item.requestDate)} · ${item.requestedBy.displayName}`}
                amount={php(item.amount)}
                status={<StatusBadge value={item.status} />}
                meta={item.kind}
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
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
          </DesktopTable>
        </>
      ) : null}
    </div>
  );
}
