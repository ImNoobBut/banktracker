import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { labelize, php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { BackLink, PageError, PageLoading } from '../components/PageState';

export function WithdrawalDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [item, setItem] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [completedDate, setCompletedDate] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setError('');
    return api.get(`/api/withdrawals/${id}`).then(setItem).catch((err) => setError(err.message));
  };
  useEffect(() => { void load(); }, [id]);

  const run = async (action: () => Promise<void>) => {
    setActionError('');
    setSaving(true);
    try {
      await action();
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update this withdrawal');
    } finally {
      setSaving(false);
    }
  };

  if (error) return <PageError message={error} onRetry={load} />;
  if (!item) return <PageLoading label="Loading withdrawal..." />;

  const canDecide = item.kind === 'NORMAL' && item.status === 'PENDING' && item.requestedById !== user?.id;

  return (
    <div className="card space-y-3">
      <BackLink to="/withdrawals" label="Back to withdrawals" />
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="page-title">{item.publicId}</h2><StatusBadge value={item.status} /></div>
      <p>Requested by {item.requestedBy.displayName} on {shortDate(item.requestDate)}</p>
      <p>Amount {php(item.amount)}</p>
      <p>Purpose: {item.purpose}</p>
      <p>Category: {item.category ? labelize(item.category) : '—'}</p>
      {item.description ? <p>{item.description}</p> : null}
      {item.kind === 'EMERGENCY' ? (
        <p>Other party notified within 24 hours: {item.notifiedWithin24Hours ? 'Yes' : 'No / not recorded'}</p>
      ) : null}
      {item.receipts[0] ? <a className="link inline-flex min-h-11 items-center" href={`/api/files/${item.receipts[0].id}`} target="_blank" rel="noreferrer">Open supporting document</a> : null}
      {actionError ? <PageError message={actionError} /> : null}
      {canDecide ? (
        <div className="space-y-2">
          <label className="label" htmlFor="wd-notes">Decision notes</label>
          <textarea id="wd-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="btn-primary btn-block-mobile" disabled={saving} onClick={() => run(async () => { await api.post(`/api/withdrawals/${id}/decide`, { approved: true, notes }); })}>Approve</button>
            <button className="btn-secondary btn-block-mobile" disabled={saving} onClick={() => run(async () => { await api.post(`/api/withdrawals/${id}/decide`, { approved: false, notes }); })}>Reject</button>
          </div>
        </div>
      ) : null}
      {item.status === 'APPROVED' ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex-1">
            <label className="label" htmlFor="wd-completed">Completed date</label>
            <input id="wd-completed" className="input" type="date" value={completedDate} onChange={(e) => setCompletedDate(e.target.value)} />
          </div>
          <button className="btn-primary btn-block-mobile sm:self-end" disabled={saving || !completedDate} onClick={() => run(async () => { await api.post(`/api/withdrawals/${id}/complete`, { completedDate }); })}>Record completed withdrawal</button>
        </div>
      ) : null}
      {item.kind === 'EMERGENCY' ? (
        <div className="space-y-2">
          <label className="label" htmlFor="wd-follow">Follow-up review</label>
          <textarea id="wd-follow" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <button className="btn-secondary btn-block-mobile" disabled={saving} onClick={() => run(async () => { await api.post(`/api/withdrawals/${id}/follow-up`, { followUpReview: notes }); })}>Save follow-up review</button>
        </div>
      ) : null}
    </div>
  );
}
