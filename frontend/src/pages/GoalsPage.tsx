import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { php } from '../utils/format';

export function GoalsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [message, setMessage] = useState('');

  const load = async () => {
    const goals = await api.get<{ items: any[] }>('/api/goals');
    const pending = await api.get<{ items: any[] }>('/api/approvals');
    setItems(goals.items);
    setApprovals(pending.items.filter((item) => item.status === 'PENDING'));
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

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Shared savings goals</h2>
      <p className="text-sm text-slate-500">Goal allocations are planning records. They are not withdrawals and do not move the bank balance.</p>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((goal) => (
          <div key={goal.id} className="card space-y-2">
            <h3 className="font-semibold">{goal.name}</h3>
            <p className="text-sm text-slate-500">{goal.description}</p>
            <p>Target {php(goal.targetAmount)} · Allocated {php(goal.allocatedAmount)} · Remaining {php(goal.remainingAmount)}</p>
            <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="h-full bg-gold-500" style={{ width: `${Math.min(Number(goal.progressPercent), 100)}%` }} />
            </div>
            <form
              className="flex gap-2"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                await api.post(`/api/goals/${goal.id}/allocations`, Object.fromEntries(form.entries()));
                await load();
              }}
            >
              <input className="input" name="amount" placeholder="Allocate amount" required />
              <input className="input" type="date" name="allocatedOn" required />
              <button className="btn-secondary">Allocate</button>
            </form>
          </div>
        ))}
      </div>
      <form onSubmit={createGoal} className="card grid gap-3 md:grid-cols-2">
        <h3 className="md:col-span-2 font-semibold">Propose a goal</h3>
        <input className="input" name="name" placeholder="Goal name" required />
        <input className="input" name="targetAmount" placeholder="Target amount" required />
        <select className="input" name="category">
          <option value="REUNION_TRAVEL">Reunion and Travel</option>
          <option value="RELOCATION_SETTLEMENT">Relocation and Settlement</option>
          <option value="WEDDING_FAMILY">Wedding and Family</option>
          <option value="HOUSEHOLD_EMERGENCY">Household Emergency Reserve</option>
          <option value="OTHER">Other</option>
        </select>
        <input className="input" type="date" name="targetDate" />
        <textarea className="input md:col-span-2" name="description" placeholder="Description" />
        <button className="btn-primary">Submit for mutual approval</button>
      </form>
      <div className="card space-y-3">
        <h3 className="font-semibold">Pending mutual approvals</h3>
        {approvals.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2">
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
