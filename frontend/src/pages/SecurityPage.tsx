import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { shortDate } from '../utils/format';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageLoading } from '../components/PageState';

export function SecurityPage() {
  const [items, setItems] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get<{ items: any[] }>('/api/auth/login-activity').then((data) => setItems(data.items)).finally(() => setLoading(false));
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api.post('/api/auth/change-password', {
      currentPassword: String(form.get('currentPassword')),
      newPassword: String(form.get('newPassword')),
    });
    setMessage('Password updated.');
    event.currentTarget.reset();
  };

  return (
    <div className="space-y-4">
      <h2 className="page-title">Security settings</h2>
      <form onSubmit={submit} className="card space-y-3">
        <div>
          <label className="label">Current password</label>
          <input className="input" type="password" name="currentPassword" autoComplete="current-password" required />
        </div>
        <div>
          <label className="label">New password</label>
          <input className="input" type="password" name="newPassword" autoComplete="new-password" required />
        </div>
        <button className="btn-primary btn-block-mobile">Change password</button>
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      </form>
      <h3 className="font-semibold">Login activity</h3>
      {loading ? <PageLoading label="Loading login activity..." /> : null}
      {!loading && items.length === 0 ? <EmptyState title="No login activity yet." /> : null}
      {!loading && items.length > 0 ? (
        <>
          <MobileRecordList>
            {items.map((item) => (
              <RecordCard
                key={item.id}
                title={item.success ? 'Successful sign-in' : 'Failed sign-in'}
                subtitle={shortDate(item.createdAt)}
                meta={`${item.ipAddress || 'Unknown IP'} · ${item.reason || 'No extra reason'}`}
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
            <table className="min-w-full text-sm">
              <thead><tr className="text-left text-slate-500"><th>When</th><th>Result</th><th>IP</th><th>Reason</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2">{shortDate(item.createdAt)}</td>
                    <td>{item.success ? 'Success' : 'Failed'}</td>
                    <td>{item.ipAddress}</td>
                    <td>{item.reason || '—'}</td>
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
