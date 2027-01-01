import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { PageLoading } from '../components/PageState';

export function WithdrawalDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [item, setItem] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [completedDate, setCompletedDate] = useState('');

  const load = () => api.get(`/api/withdrawals/${id}`).then(setItem);
  useEffect(() => { load(); }, [id]);
  if (!item) return <PageLoading label="Loading withdrawal..." />;

  const canDecide = item.kind === 'NORMAL' && item.status === 'PENDING' && item.requestedById !== user?.id;

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="page-title">{item.publicId}</h2><StatusBadge value={item.status} /></div>
      <p>Requested by {item.requestedBy.displayName} on {shortDate(item.requestDate)}</p>
      <p>Amount {php(item.amount)}</p>
      <p>Purpose: {item.purpose}</p>
      <p>Category: {item.category}</p>
      <p>{item.description}</p>
      {item.kind === 'EMERGENCY' ? (
        <p>Other party notified within 24 hours: {item.notifiedWithin24Hours ? 'Yes' : 'No / not recorded'}</p>
      ) : null}
      {item.receipts[0] ? <a className="inline-flex min-h-11 items-center text-emerald-700" href={`/api/files/${item.receipts[0].id}`} target="_blank" rel="noreferrer">Open supporting document</a> : null}
      {canDecide ? (
        <div className="space-y-2">
          <label className="label">Decision notes</label>
          <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="btn-primary btn-block-mobile" onClick={async () => { await api.post(`/api/withdrawals/${id}/decide`, { approved: true, notes }); await load(); }}>Approve</button>
            <button className="btn-secondary btn-block-mobile" onClick={async () => { await api.post(`/api/withdrawals/${id}/decide`, { approved: false, notes }); await load(); }}>Reject</button>
          </div>
        </div>
      ) : null}
      {item.status === 'APPROVED' ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="input" type="date" value={completedDate} onChange={(e) => setCompletedDate(e.target.value)} />
          <button className="btn-primary btn-block-mobile" onClick={async () => { await api.post(`/api/withdrawals/${id}/complete`, { completedDate }); await load(); }}>Record completed withdrawal</button>
        </div>
      ) : null}
      {item.kind === 'EMERGENCY' ? (
        <div className="space-y-2">
          <label className="label">Follow-up review</label>
          <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <button className="btn-secondary btn-block-mobile" onClick={async () => { await api.post(`/api/withdrawals/${id}/follow-up`, { followUpReview: notes }); await load(); }}>Save follow-up review</button>
        </div>
      ) : null}
    </div>
  );
}
