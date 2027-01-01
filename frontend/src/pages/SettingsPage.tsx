import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { php } from '../utils/format';

export function SettingsPage() {
  const [data, setData] = useState<any>(null);
  const [message, setMessage] = useState('');
  const load = () => api.get('/api/settings').then(setData);
  useEffect(() => { load(); }, []);
  if (!data) return <p>Loading...</p>;

  const submitTargets = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api.post('/api/settings/targets', {
      zyMonthlyTarget: String(form.get('zyMonthlyTarget')),
      icyMonthlyTarget: String(form.get('icyMonthlyTarget')),
      monthlyDeadlineDay: Number(form.get('monthlyDeadlineDay')),
      annualSavingsTarget: String(form.get('annualSavingsTarget')),
    });
    setMessage('Target change submitted for mutual approval.');
  };

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Profile and account settings</h2>
      <div className="card">
        <p>{data.bankName} · {data.currency}</p>
        <p>Account reference: {data.accountNumberMasked || 'Not stored'}</p>
        <p>Zy target {php(data.settings.zyMonthlyTarget)} · Icy target {php(data.settings.icyMonthlyTarget)}</p>
        <p>Deadline day: {data.settings.monthlyDeadlineDay}</p>
      </div>
      <form onSubmit={submitTargets} className="card grid gap-3 md:grid-cols-2">
        <h3 className="md:col-span-2 font-semibold">Propose contribution target change</h3>
        <input className="input" name="zyMonthlyTarget" defaultValue={data.settings.zyMonthlyTarget} />
        <input className="input" name="icyMonthlyTarget" defaultValue={data.settings.icyMonthlyTarget} />
        <input className="input" name="monthlyDeadlineDay" type="number" defaultValue={data.settings.monthlyDeadlineDay} />
        <input className="input" name="annualSavingsTarget" defaultValue={data.settings.annualSavingsTarget} />
        <button className="btn-primary">Submit for approval</button>
      </form>
      <form
        className="card space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await api.post<{ accountNumberMasked: string }>('/api/settings/account-number', {
            accountNumber: String(form.get('accountNumber')),
          });
          setMessage(`Stored masked account reference ${result.accountNumberMasked}`);
          await load();
        }}
      >
        <h3 className="font-semibold">Store masked bank account reference</h3>
        <input className="input" name="accountNumber" placeholder="Full number is encrypted and never shown on the dashboard" />
        <button className="btn-secondary">Save reference</button>
      </form>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      <Link className="text-emerald-700" to="/audit">View audit log</Link>
    </div>
  );
}
