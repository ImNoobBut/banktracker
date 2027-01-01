import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { labelize, php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { BackLink, PageError, PageLoading } from '../components/PageState';

export function DepositDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [deposit, setDeposit] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setError('');
    return api.get(`/api/deposits/${id}`).then(setDeposit).catch((err) => setError(err.message));
  };

  useEffect(() => {
    load();
  }, [id]);

  const run = async (action: () => Promise<void>) => {
    setActionError('');
    setSaving(true);
    try {
      await action();
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update this deposit');
    } finally {
      setSaving(false);
    }
  };

  if (error) return <PageError message={error} onRetry={load} />;
  if (!deposit) return <PageLoading label="Loading deposit..." />;

  const canReview = deposit.status === 'PENDING_VERIFICATION' && deposit.createdById !== user?.id;

  return (
    <div className="card space-y-3">
      <BackLink to="/deposits" label="Back to deposits" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="page-title">{deposit.publicId}</h2>
        <StatusBadge value={deposit.status} />
      </div>
      <p>Date: {shortDate(deposit.transactionDate)}</p>
      <p>Depositor: {deposit.depositor.displayName}</p>
      <p>Amount: {php(deposit.amount)}</p>
      <p>Method: {labelize(deposit.method)}</p>
      <p>Reference: {deposit.transactionReference || '—'}</p>
      <p>Remarks: {deposit.remarks || '—'}</p>
      <p>Recorded by: {deposit.createdBy.displayName}</p>
      {deposit.receipts[0] ? <a className="link inline-flex min-h-11 items-center" href={`/api/files/${deposit.receipts[0].id}`} target="_blank" rel="noreferrer">Open receipt</a> : null}
      {actionError ? <PageError message={actionError} /> : null}
      {canReview ? (
        <div className="space-y-3 border-t pt-4 dark:border-slate-800">
          <label className="label" htmlFor="deposit-review-notes">Review notes</label>
          <textarea id="deposit-review-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="btn-primary btn-block-mobile" disabled={saving} onClick={() => run(async () => { await api.post(`/api/deposits/${id}/verify`, { notes }); })}>Verify</button>
            <button className="btn-secondary btn-block-mobile" disabled={saving} onClick={() => run(async () => { await api.post(`/api/deposits/${id}/reject`, { notes: notes || 'Disputed' }); })}>Dispute</button>
          </div>
        </div>
      ) : null}
      {deposit.status === 'VERIFIED' ? (
        <button
          className="btn-secondary btn-block-mobile"
          disabled={saving}
          onClick={() => {
            if (!window.confirm('Record a reversal for this verified deposit?')) return;
            void run(async () => {
              await api.post(`/api/deposits/${id}/reverse`, { reason: notes || 'Documented reversal' });
            });
          }}
        >
          Record reversal
        </button>
      ) : null}
    </div>
  );
}
