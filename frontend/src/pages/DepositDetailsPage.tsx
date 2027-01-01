import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export function DepositDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [deposit, setDeposit] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get(`/api/deposits/${id}`).then(setDeposit);

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [id]);

  if (!deposit) return <p>{error || 'Loading...'}</p>;

  const canReview = deposit.status === 'PENDING_VERIFICATION' && deposit.createdById !== user?.id;

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">{deposit.publicId}</h2>
        <StatusBadge value={deposit.status} />
      </div>
      <p>Date: {shortDate(deposit.transactionDate)}</p>
      <p>Depositor: {deposit.depositor.displayName}</p>
      <p>Amount: {php(deposit.amount)}</p>
      <p>Method: {deposit.method}</p>
      <p>Reference: {deposit.transactionReference || '—'}</p>
      <p>Remarks: {deposit.remarks || '—'}</p>
      <p>Recorded by: {deposit.createdBy.displayName}</p>
      {deposit.receipts[0] ? <a className="text-emerald-700" href={`/api/files/${deposit.receipts[0].id}`} target="_blank" rel="noreferrer">Open receipt</a> : null}
      {canReview ? (
        <div className="space-y-3 border-t pt-4">
          <textarea className="input" placeholder="Review notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn-primary" onClick={async () => { await api.post(`/api/deposits/${id}/verify`, { notes }); await load(); }}>Verify</button>
            <button className="btn-secondary" onClick={async () => { await api.post(`/api/deposits/${id}/reject`, { notes: notes || 'Disputed' }); await load(); }}>Dispute</button>
          </div>
        </div>
      ) : null}
      {deposit.status === 'VERIFIED' ? (
        <button className="btn-secondary" onClick={async () => { await api.post(`/api/deposits/${id}/reverse`, { reason: notes || 'Documented reversal' }); await load(); }}>
          Record reversal
        </button>
      ) : null}
    </div>
  );
}
