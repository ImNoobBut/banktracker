import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { shortDate } from '../utils/format';

export function SecurityPage() {
  const [items, setItems] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    api.get<{ items: any[] }>('/api/auth/login-activity').then((data) => setItems(data.items));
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
      <h2 className="text-2xl font-semibold">Security settings</h2>
      <form onSubmit={submit} className="card space-y-3">
        <input className="input" type="password" name="currentPassword" placeholder="Current password" required />
        <input className="input" type="password" name="newPassword" placeholder="New password" required />
        <button className="btn-primary">Change password</button>
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      </form>
      <div className="card overflow-x-auto">
        <h3 className="mb-3 font-semibold">Login activity</h3>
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
      </div>
    </div>
  );
}
