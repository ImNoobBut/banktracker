import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { shortDateTime } from '../utils/format';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

export function SecurityPage() {
  const [items, setItems] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const load = () => {
    setError('');
    return api.get<{ items: any[] }>('/api/auth/login-activity').then((data) => setItems(data.items)).catch((err) => setError(err.message)).finally(() => setLoading(false));
  };
  useEffect(() => { void load(); }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await api.post('/api/auth/change-password', {
        currentPassword: String(data.get('currentPassword')),
        newPassword: String(data.get('newPassword')),
      });
      setMessage('Password updated.');
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="page-title">Security settings</h2>
      <form onSubmit={submit} className="card space-y-3">
        <div>
          <label className="label" htmlFor="sec-current">Current password</label>
          <input id="sec-current" className="input" type="password" name="currentPassword" autoComplete="current-password" required />
        </div>
        <div>
          <label className="label" htmlFor="sec-new">New password</label>
          <input id="sec-new" className="input" type="password" name="newPassword" autoComplete="new-password" required />
        </div>
        <button className="btn-primary btn-block-mobile" disabled={saving}>{saving ? 'Saving...' : 'Change password'}</button>
        {message ? <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p> : null}
        {error ? <PageError message={error} /> : null}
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
                subtitle={shortDateTime(item.createdAt)}
                meta={`${item.ipAddress || 'Unknown IP'} · ${item.reason || 'No extra reason'}`}
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
            <table className="min-w-full text-sm">
              <thead><tr className="text-left text-slate-500 dark:text-slate-400"><th>When</th><th>Result</th><th>IP</th><th>Reason</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2">{shortDateTime(item.createdAt)}</td>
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
