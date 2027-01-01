import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { BackLink, PageError } from '../components/PageState';

export function AddDepositPage() {
  const navigate = useNavigate();
  const [members, setMembers] = useState<Array<{ id: string; displayName: string }>>([]);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadMembers = () => {
    setLoadError('');
    api
      .get<{ items: Array<{ id: string; displayName: string }> }>('/api/members')
      .then((data) => setMembers(data.items))
      .catch((err) => setLoadError(err.message));
  };

  useEffect(() => {
    loadMembers();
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
      <BackLink to="/deposits" label="Back to deposits" />
      <h2 className="page-title">Add deposit</h2>
      {loadError ? <PageError message={loadError} onRetry={loadMembers} /> : null}
      <div>
        <label className="label" htmlFor="deposit-date">Transaction date</label>
        <input id="deposit-date" className="input" type="date" name="transactionDate" required />
      </div>
      <div>
        <label className="label" htmlFor="deposit-depositor">Depositor</label>
        <select id="deposit-depositor" className="input" name="depositorId" required defaultValue="">
          <option value="" disabled>Select Zy or Icy</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>{member.displayName}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="deposit-amount">Amount</label>
        <input id="deposit-amount" className="input" name="amount" inputMode="decimal" placeholder="5000.00" required />
      </div>
      <div>
        <label className="label" htmlFor="deposit-method">Deposit method</label>
        <select id="deposit-method" className="input" name="method">
          <option value="BANK_TRANSFER">Bank Transfer</option>
          <option value="CASH_DEPOSIT">Cash Deposit</option>
          <option value="OTHER">Other</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="deposit-reference">Transaction reference</label>
        <input id="deposit-reference" className="input" name="transactionReference" />
      </div>
      <div>
        <label className="label" htmlFor="deposit-remarks">Remarks</label>
        <textarea id="deposit-remarks" className="input" name="remarks" />
      </div>
      <div>
        <label className="label" htmlFor="deposit-receipt">Receipt photo or PDF</label>
        <input id="deposit-receipt" className="input" type="file" name="receipt" accept="image/*,.pdf,application/pdf" />
        <p className="muted mt-1">On a phone, you can take a photo of the receipt.</p>
      </div>
      {error ? <PageError message={error} /> : null}
      <button className="btn-primary w-full sm:w-auto" disabled={saving || members.length === 0}>{saving ? 'Saving...' : 'Save deposit'}</button>
    </form>
  );
}
