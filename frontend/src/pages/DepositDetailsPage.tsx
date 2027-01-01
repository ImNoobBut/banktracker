import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { PageError, PageLoading } from '../components/PageState';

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

  if (error) return <PageError message={error} />;
  if (!deposit) return <PageLoading label="Loading deposit..." />;

  const canReview = deposit.status === 'PENDING_VERIFICATION' && deposit.createdById !== user?.id;

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="page-title">{deposit.publicId}</h2>
        <StatusBadge value={deposit.status} />
      </div>
      <p>Date: {shortDate(deposit.transactionDate)}</p>
      <p>Depositor: {deposit.depositor.displayName}</p>
      <p>Amount: {php(deposit.amount)}</p>
      <p>Method: {deposit.method}</p>
      <p>Reference: {deposit.transactionReference || '—'}</p>
      <p>Remarks: {deposit.remarks || '—'}</p>
      <p>Recorded by: {deposit.createdBy.displayName}</p>
      {deposit.receipts[0] ? <a className="inline-flex min-h-11 items-center text-emerald-700" href={`/api/files/${deposit.receipts[0].id}`} target="_blank" rel="noreferrer">Open receipt</a> : null}
      {canReview ? (
        <div className="space-y-3 border-t pt-4">
          <label className="label">Review notes</label>
          <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="btn-primary btn-block-mobile" onClick={async () => { await api.post(`/api/deposits/${id}/verify`, { notes }); await load(); }}>Verify</button>
            <button className="btn-secondary btn-block-mobile" onClick={async () => { await api.post(`/api/deposits/${id}/reject`, { notes: notes || 'Disputed' }); await load(); }}>Dispute</button>
          </div>
        </div>
      ) : null}
      {deposit.status === 'VERIFIED' ? (
        <button className="btn-secondary btn-block-mobile" onClick={async () => { await api.post(`/api/deposits/${id}/reverse`, { reason: notes || 'Documented reversal' }); await load(); }}>
          Record reversal
        </button>
      ) : null}
    </div>
  );
}
