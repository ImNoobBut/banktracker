import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

export function AddDepositPage() {
  const navigate = useNavigate();
  const [members, setMembers] = useState<Array<{ id: string; displayName: string }>>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<{ items: Array<{ id: string; displayName: string }> }>('/api/members').then((data) => setMembers(data.items));
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const created = await api.post<{ id: string }>('/api/deposits', form);
      navigate(`/deposits/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save deposit');
    }
  };

  return (
    <form onSubmit={onSubmit} className="card mx-auto max-w-2xl space-y-4">
      <h2 className="text-2xl font-semibold">Add deposit</h2>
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
        <input className="input" name="amount" placeholder="5000.00" required />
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
        <label className="label">Receipt attachment</label>
        <input className="input" type="file" name="receipt" accept=".pdf,image/*" />
      </div>
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      <button className="btn-primary">Save deposit</button>
    </form>
  );
}
