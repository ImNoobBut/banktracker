import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { labelize, php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

export function WithdrawalsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForms, setShowForms] = useState(false);

  const load = () => {
    setLoadError('');
    if (items.length === 0) setLoading(true);
    return api
      .get<{ items: any[] }>('/api/withdrawals')
      .then((data) => setItems(data.items))
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { void load(); }, []);

  const submit = async (event: FormEvent<HTMLFormElement>, emergency = false) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      await api.post(emergency ? '/api/withdrawals/emergency' : '/api/withdrawals', form);
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="page-title">Withdrawal management</h2>
        <button className="btn-primary btn-block-mobile" type="button" onClick={() => setShowForms((value) => !value)}>
          {showForms ? 'Hide request forms' : 'New withdrawal request'}
        </button>
      </div>
      <p className="muted">A request or approval does not reduce the account balance. Only a completed withdrawal is posted to the ledger.</p>
      {loadError ? <PageError message={loadError} onRetry={load} /> : null}
      {loading ? <PageLoading label="Loading withdrawals..." /> : null}
      {!loading && !loadError && items.length === 0 ? <EmptyState title="No withdrawal requests yet." /> : null}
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
                meta={labelize(item.kind)}
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
            <table className="min-w-full text-sm">
              <thead><tr className="text-left text-slate-500 dark:text-slate-400"><th>ID</th><th>Date</th><th>By</th><th>Amount</th><th>Kind</th><th>Status</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2"><Link className="link" to={`/withdrawals/${item.id}`}>{item.publicId}</Link></td>
                    <td>{shortDate(item.requestDate)}</td>
                    <td>{item.requestedBy.displayName}</td>
                    <td>{php(item.amount)}</td>
                    <td>{labelize(item.kind)}</td>
                    <td><StatusBadge value={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DesktopTable>
        </>
      ) : null}
      {showForms ? (
        <>
          <form onSubmit={(e) => submit(e)} className="card grid gap-3 md:grid-cols-2">
            <h3 className="font-semibold md:col-span-2">Normal withdrawal request</h3>
            <div>
              <label className="label" htmlFor="wd-date">Request date</label>
              <input id="wd-date" className="input" type="date" name="requestDate" required />
            </div>
            <div>
              <label className="label" htmlFor="wd-amount">Amount</label>
              <input id="wd-amount" className="input" name="amount" inputMode="decimal" placeholder="1000.00" required />
            </div>
            <div>
              <label className="label" htmlFor="wd-purpose">Purpose</label>
              <input id="wd-purpose" className="input" name="purpose" required />
            </div>
            <div>
              <label className="label" htmlFor="wd-category">Category</label>
              <select id="wd-category" className="input" name="category">
                <option value="REUNION_TRAVEL">Reunion and Travel</option>
                <option value="RELOCATION_SETTLEMENT">Relocation and Settlement</option>
                <option value="WEDDING_FAMILY">Wedding and Family Expenses</option>
                <option value="HOUSEHOLD_EMERGENCY">Household Emergency Reserve</option>
                <option value="EMERGENCY_USE">Emergency Use</option>
                <option value="OTHER">Other Mutually Approved Expenses</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="wd-needed">Requested withdrawal date</label>
              <input id="wd-needed" className="input" type="date" name="requestedWithdrawalDate" />
            </div>
            <div>
              <label className="label" htmlFor="wd-doc">Supporting document</label>
              <input id="wd-doc" className="input" type="file" name="document" accept=".pdf,image/*" />
            </div>
            <div className="md:col-span-2">
              <label className="label" htmlFor="wd-description">Description</label>
              <textarea id="wd-description" className="input" name="description" />
            </div>
            <button className="btn-primary btn-block-mobile" disabled={saving}>{saving ? 'Saving...' : 'Submit request'}</button>
          </form>
          <form onSubmit={(e) => submit(e, true)} className="card grid gap-3 md:grid-cols-2">
            <h3 className="font-semibold md:col-span-2">Emergency withdrawal record</h3>
            <div>
              <label className="label" htmlFor="em-date">Request date</label>
              <input id="em-date" className="input" type="date" name="requestDate" required />
            </div>
            <div>
              <label className="label" htmlFor="em-amount">Amount</label>
              <input id="em-amount" className="input" name="amount" inputMode="decimal" placeholder="1000.00" required />
            </div>
            <div>
              <label className="label" htmlFor="em-category">Emergency category</label>
              <input id="em-category" className="input" name="emergencyCategory" required />
            </div>
            <div>
              <label className="label" htmlFor="em-notified">Other party notified at</label>
              <input id="em-notified" className="input" type="datetime-local" name="otherPartyNotifiedAt" />
            </div>
            <div className="md:col-span-2">
              <label className="label" htmlFor="em-reason">Reason</label>
              <textarea id="em-reason" className="input" name="emergencyReason" required />
            </div>
            <div className="md:col-span-2">
              <label className="label" htmlFor="em-follow">Follow-up review notes</label>
              <textarea id="em-follow" className="input" name="followUpReview" />
            </div>
            <div>
              <label className="label" htmlFor="em-doc">Supporting document</label>
              <input id="em-doc" className="input" type="file" name="document" accept=".pdf,image/*" />
            </div>
            <button className="btn-secondary btn-block-mobile" disabled={saving}>{saving ? 'Saving...' : 'Record emergency withdrawal'}</button>
          </form>
        </>
      ) : null}
      {error ? <PageError message={error} /> : null}
    </div>
  );
}
