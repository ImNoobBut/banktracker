import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageLoading } from '../components/PageState';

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

  if (!data) return <PageLoading label="Loading reconciliation..." />;

  return (
    <div className="space-y-4">
      <h2 className="page-title">Bank reconciliation</h2>
      <p className="muted">Uploaded statements are stored for recordkeeping. They are not auto-posted as verified transactions.</p>
      <div className="card"><p>Current estimated application balance</p><p className="text-2xl font-semibold">{php(data.estimatedBalance)}</p></div>
      <form onSubmit={submit} className="card grid gap-3 md:grid-cols-2">
        <div>
          <label className="label">Statement date</label>
          <input className="input" type="date" name="statementDate" required />
        </div>
        <div>
          <label className="label">Statement balance</label>
          <input className="input" name="statementBalance" inputMode="decimal" required />
        </div>
        <div className="md:col-span-2">
          <label className="label">Notes</label>
          <textarea className="input" name="notes" />
        </div>
        <div>
          <label className="label">Statement file</label>
          <input className="input" type="file" name="statement" accept=".pdf,image/*" />
        </div>
        <button className="btn-primary btn-block-mobile">Save statement balance</button>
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
                  <button className="btn-secondary btn-block-mobile" onClick={async () => { await api.post(`/api/reconciliations/${item.id}/review`, { status: item.difference === '0.00' ? 'MATCHED' : 'DIFFERENCE_FOUND', notes: item.notes }); await load(); }}>
                    Mark reviewed
                  </button>
                }
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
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
          </DesktopTable>
        </>
      )}
    </div>
  );
}
