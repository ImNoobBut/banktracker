import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { php } from '../utils/format';
import { EmptyState, PageLoading } from '../components/PageState';

export function GoalsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const goals = await api.get<{ items: any[] }>('/api/goals');
    const pending = await api.get<{ items: any[] }>('/api/approvals');
    setItems(goals.items);
    setApprovals(pending.items.filter((item) => item.status === 'PENDING'));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const createGoal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await api.post<{ message: string }>('/api/goals', Object.fromEntries(form.entries()));
    setMessage(result.message);
    event.currentTarget.reset();
    await load();
  };

  if (loading) return <PageLoading label="Loading goals..." />;

  return (
    <div className="space-y-6">
      <h2 className="page-title">Shared savings goals</h2>
      <p className="muted">Goal allocations are planning records. They are not withdrawals and do not move the bank balance.</p>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {items.length === 0 ? <EmptyState title="No goals yet." /> : null}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((goal) => (
          <div key={goal.id} className="card space-y-2">
            <h3 className="font-semibold">{goal.name}</h3>
            <p className="muted">{goal.description}</p>
            <p>Target {php(goal.targetAmount)} · Allocated {php(goal.allocatedAmount)} · Remaining {php(goal.remainingAmount)}</p>
            <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="h-full bg-gold-500" style={{ width: `${Math.min(Number(goal.progressPercent), 100)}%` }} />
            </div>
            <form
              className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                await api.post(`/api/goals/${goal.id}/allocations`, Object.fromEntries(form.entries()));
                await load();
              }}
            >
              <div>
                <label className="label">Amount</label>
                <input className="input" name="amount" inputMode="decimal" required />
              </div>
              <div>
                <label className="label">Allocated on</label>
                <input className="input" type="date" name="allocatedOn" required />
              </div>
              <button className="btn-secondary btn-block-mobile sm:self-end">Allocate</button>
            </form>
          </div>
        ))}
      </div>
      <form onSubmit={createGoal} className="card grid gap-3 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">Propose a goal</h3>
        <div>
          <label className="label">Goal name</label>
          <input className="input" name="name" required />
        </div>
        <div>
          <label className="label">Target amount</label>
          <input className="input" name="targetAmount" inputMode="decimal" required />
        </div>
        <div>
          <label className="label">Category</label>
          <select className="input" name="category">
            <option value="REUNION_TRAVEL">Reunion and Travel</option>
            <option value="RELOCATION_SETTLEMENT">Relocation and Settlement</option>
            <option value="WEDDING_FAMILY">Wedding and Family</option>
            <option value="HOUSEHOLD_EMERGENCY">Household Emergency Reserve</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <div>
          <label className="label">Target date</label>
          <input className="input" type="date" name="targetDate" />
        </div>
        <div className="md:col-span-2">
          <label className="label">Description</label>
          <textarea className="input" name="description" />
        </div>
        <button className="btn-primary btn-block-mobile">Submit for mutual approval</button>
      </form>
      <div className="card space-y-3">
        <h3 className="font-semibold">Pending mutual approvals</h3>
        {approvals.length === 0 ? <p className="muted">No pending approvals.</p> : null}
        {approvals.map((item) => (
          <div key={item.id} className="flex flex-col gap-2 border-t py-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{item.type} requested by {item.requestedBy.displayName}</p>
            <div className="flex gap-2">
              <button className="btn-primary" onClick={async () => { await api.post(`/api/approvals/${item.id}/decide`, { approved: true }); await load(); }}>Approve</button>
              <button className="btn-secondary" onClick={async () => { await api.post(`/api/approvals/${item.id}/decide`, { approved: false }); await load(); }}>Reject</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
