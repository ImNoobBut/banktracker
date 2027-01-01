import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { labelize, php, shortDate } from '../utils/format';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

export function BalancePage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const load = () => {
    setError('');
    return api.get('/api/balance').then(setData).catch((err) => setError(err.message));
  };
  useEffect(() => { void load(); }, []);
  if (error && !data) return <PageError message={error} onRetry={load} />;
  if (!data) return <PageLoading label="Loading balance..." />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await api.post('/api/adjustments', Object.fromEntries(form.entries()));
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save adjustment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="page-title">Account balance</h2>
      {error ? <PageError message={error} onRetry={load} /> : null}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card"><p>Opening balance</p><p className="text-2xl font-semibold">{php(data.openingBalance)}</p></div>
        <div className="card"><p>Estimated balance</p><p className="text-2xl font-semibold">{php(data.estimatedBalance)}</p></div>
        <div className="card"><p>Actual bank balance</p><p className="text-2xl font-semibold">{data.actualBankBalance ? php(data.actualBankBalance) : 'Not reconciled'}</p></div>
      </div>
      <form onSubmit={submit} className="card grid gap-3 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">Record interest, fee, credit, or debit</h3>
        <div>
          <label className="label" htmlFor="adj-type">Type</label>
          <select id="adj-type" className="input" name="type">
            <option value="INTEREST">Bank interest</option>
            <option value="FEE">Bank fee</option>
            <option value="CREDIT">Other credit</option>
            <option value="DEBIT">Other debit</option>
            <option value="OPENING_BALANCE">Set opening balance</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="adj-amount">Amount</label>
          <input id="adj-amount" className="input" name="amount" inputMode="decimal" required />
        </div>
        <div>
          <label className="label" htmlFor="adj-date">Date</label>
          <input id="adj-date" className="input" type="date" name="occurredOn" required />
        </div>
        <div>
          <label className="label" htmlFor="adj-description">Description</label>
          <input id="adj-description" className="input" name="description" required />
        </div>
        <button className="btn-primary btn-block-mobile" disabled={saving}>{saving ? 'Saving...' : 'Save adjustment'}</button>
      </form>
      {data.ledger.length === 0 ? <EmptyState title="No ledger entries yet." /> : (
        <>
          <MobileRecordList>
            {data.ledger.map((entry: any) => (
              <RecordCard
                key={entry.id}
                title={labelize(entry.entryType)}
                subtitle={shortDate(entry.occurredOn)}
                amount={php(entry.signedAmount)}
                meta={entry.description}
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
            <h3 className="mb-3 font-semibold">Ledger</h3>
            <table className="min-w-full text-sm">
              <thead><tr className="text-left text-slate-500 dark:text-slate-400"><th>Date</th><th>Type</th><th>Description</th><th>Amount</th></tr></thead>
              <tbody>
                {data.ledger.map((entry: any) => (
                  <tr key={entry.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2">{shortDate(entry.occurredOn)}</td>
                    <td>{labelize(entry.entryType)}</td>
                    <td>{entry.description}</td>
                    <td>{php(entry.signedAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DesktopTable>
        </>
      )}
    </div>
  );
}
