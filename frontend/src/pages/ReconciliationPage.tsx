import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

export function ReconciliationPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const load = () => {
    setError('');
    return api.get('/api/reconciliations').then(setData).catch((err) => setError(err.message));
  };
  useEffect(() => { void load(); }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/api/reconciliations', new FormData(event.currentTarget));
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save statement');
    } finally {
      setSaving(false);
    }
  };

  const review = async (item: any) => {
    setSaving(true);
    setError('');
    try {
      await api.post(`/api/reconciliations/${item.id}/review`, { status: item.difference === '0.00' ? 'MATCHED' : 'DIFFERENCE_FOUND', notes: item.notes });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark reviewed');
    } finally {
      setSaving(false);
    }
  };

  if (error && !data) return <PageError message={error} onRetry={load} />;
  if (!data) return <PageLoading label="Loading reconciliation..." />;

  return (
    <div className="space-y-4">
      <h2 className="page-title">Bank reconciliation</h2>
      <p className="muted">Uploaded statements are stored for recordkeeping. They are not auto-posted as verified transactions.</p>
      {error ? <PageError message={error} onRetry={load} /> : null}
      <div className="card"><p>Current estimated application balance</p><p className="text-2xl font-semibold">{php(data.estimatedBalance)}</p></div>
      <form onSubmit={submit} className="card grid gap-3 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="rec-date">Statement date</label>
          <input id="rec-date" className="input" type="date" name="statementDate" required />
        </div>
        <div>
          <label className="label" htmlFor="rec-balance">Statement balance</label>
          <input id="rec-balance" className="input" name="statementBalance" inputMode="decimal" required />
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="rec-notes">Notes</label>
          <textarea id="rec-notes" className="input" name="notes" />
        </div>
        <div>
          <label className="label" htmlFor="rec-file">Statement file</label>
          <input id="rec-file" className="input" type="file" name="statement" accept=".pdf,image/*" />
        </div>
        <button className="btn-primary btn-block-mobile" disabled={saving}>{saving ? 'Saving...' : 'Save statement balance'}</button>
      </form>
      {data.items.length === 0 ? <EmptyState title="No reconciliations recorded yet." /> : (
        <>
          <MobileRecordList>
            {data.items.map((item: any) => (
              <RecordCard
                key={item.id}
                title={shortDate(item.statementDate)}
                subtitle={`Statement ${php(item.statementBalance)}`}
                amount={`Difference ${php(item.difference)}`}
                status={<StatusBadge value={item.status} />}
                action={
                  item.status === 'MATCHED' || item.status === 'DIFFERENCE_FOUND' ? null : (
                    <button className="btn-secondary btn-block-mobile" disabled={saving} onClick={() => review(item)}>
                      Mark reviewed
                    </button>
                  )
                }
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
            <table className="min-w-full text-sm">
              <thead><tr className="text-left text-slate-500 dark:text-slate-400"><th>Date</th><th>Statement</th><th>Estimated</th><th>Difference</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {data.items.map((item: any) => (
                  <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2">{shortDate(item.statementDate)}</td>
                    <td>{php(item.statementBalance)}</td>
                    <td>{php(item.estimatedBalance)}</td>
                    <td>{php(item.difference)}</td>
                    <td><StatusBadge value={item.status} /></td>
                    <td>
                      {item.status === 'MATCHED' || item.status === 'DIFFERENCE_FOUND' ? 'Reviewed' : (
                        <button className="btn-secondary" disabled={saving} onClick={() => review(item)}>
                          Mark reviewed
                        </button>
                      )}
                    </td>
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
