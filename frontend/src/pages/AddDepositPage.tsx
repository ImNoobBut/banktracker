import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

export function AddDepositPage() {
  const navigate = useNavigate();
  const [members, setMembers] = useState<Array<{ id: string; displayName: string }>>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<{ items: Array<{ id: string; displayName: string }> }>('/api/members').then((data) => setMembers(data.items));
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      const created = await api.post<{ id: string }>('/api/deposits', form);
      navigate(`/deposits/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save deposit');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card mx-auto max-w-2xl space-y-4">
      <h2 className="page-title">Add deposit</h2>
      <div>
        <label className="label">Transaction date</label>
        <input className="input" type="date" name="transactionDate" required />
      </div>
      <div>
        <label className="label">Depositor</label>
        <select className="input" name="depositorId" required>
          {members.map((member) => (
            <option key={member.id} value={member.id}>{member.displayName}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Amount</label>
        <input className="input" name="amount" inputMode="decimal" placeholder="5000.00" required />
      </div>
      <div>
        <label className="label">Deposit method</label>
        <select className="input" name="method">
          <option value="BANK_TRANSFER">Bank Transfer</option>
          <option value="CASH_DEPOSIT">Cash Deposit</option>
          <option value="OTHER">Other</option>
        </select>
      </div>
      <div>
        <label className="label">Transaction reference</label>
        <input className="input" name="transactionReference" />
      </div>
      <div>
        <label className="label">Remarks</label>
        <textarea className="input" name="remarks" />
      </div>
      <div>
        <label className="label">Receipt photo or PDF</label>
        <input className="input" type="file" name="receipt" accept="image/*,.pdf,application/pdf" />
        <p className="muted mt-1">On a phone, you can take a photo of the receipt.</p>
      </div>
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      <button className="btn-primary w-full sm:w-auto" disabled={saving}>{saving ? 'Saving...' : 'Save deposit'}</button>
    </form>
  );
}
