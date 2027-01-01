import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { labelize, php } from '../utils/format';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

export function GoalsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setError('');
    try {
      const [goals, pending] = await Promise.all([
        api.get<{ items: any[] }>('/api/goals'),
        api.get<{ items: any[] }>('/api/approvals'),
      ]);
      setItems(goals.items);
      setApprovals(pending.items.filter((item) => item.status === 'PENDING'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load goals');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const createGoal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const result = await api.post<{ message: string }>('/api/goals', Object.fromEntries(form.entries()));
      setMessage(result.message);
      event.currentTarget.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to propose this goal');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoading label="Loading goals..." />;
  if (error && items.length === 0) return <PageError message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <h2 className="page-title">Shared savings goals</h2>
      <p className="muted">Goal allocations are planning records. They are not withdrawals and do not move the bank balance.</p>
      {message ? <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p> : null}
      {error ? <PageError message={error} onRetry={load} /> : null}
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
                setSaving(true);
                setError('');
                const form = new FormData(event.currentTarget);
                try {
                  await api.post(`/api/goals/${goal.id}/allocations`, Object.fromEntries(form.entries()));
                  await load();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Unable to allocate to this goal');
                } finally {
                  setSaving(false);
                }
              }}
            >
              <div>
                <label className="label" htmlFor={`goal-amount-${goal.id}`}>Amount</label>
                <input id={`goal-amount-${goal.id}`} className="input" name="amount" inputMode="decimal" required />
              </div>
              <div>
                <label className="label" htmlFor={`goal-date-${goal.id}`}>Allocated on</label>
                <input id={`goal-date-${goal.id}`} className="input" type="date" name="allocatedOn" required />
              </div>
              <button className="btn-secondary btn-block-mobile sm:self-end" disabled={saving}>Allocate</button>
            </form>
          </div>
        ))}
      </div>
      <form onSubmit={createGoal} className="card grid gap-3 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">Propose a goal</h3>
        <div>
          <label className="label" htmlFor="goal-name">Goal name</label>
          <input id="goal-name" className="input" name="name" required />
        </div>
        <div>
          <label className="label" htmlFor="goal-target">Target amount</label>
          <input id="goal-target" className="input" name="targetAmount" inputMode="decimal" required />
        </div>
        <div>
          <label className="label" htmlFor="goal-category">Category</label>
          <select id="goal-category" className="input" name="category">
            <option value="REUNION_TRAVEL">Reunion and Travel</option>
            <option value="RELOCATION_SETTLEMENT">Relocation and Settlement</option>
            <option value="WEDDING_FAMILY">Wedding and Family</option>
            <option value="HOUSEHOLD_EMERGENCY">Household Emergency Reserve</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="goal-target-date">Target date</label>
          <input id="goal-target-date" className="input" type="date" name="targetDate" />
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="goal-description">Description</label>
          <textarea id="goal-description" className="input" name="description" />
        </div>
        <button className="btn-primary btn-block-mobile" disabled={saving}>{saving ? 'Saving...' : 'Submit for mutual approval'}</button>
      </form>
      <div className="card space-y-3">
        <h3 className="font-semibold">Pending mutual approvals</h3>
        {approvals.length === 0 ? <p className="muted">No pending approvals.</p> : null}
        {approvals.map((item) => (
          <div key={item.id} className="flex flex-col gap-2 border-t py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <p>{labelize(item.type)} requested by {item.requestedBy.displayName}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button className="btn-primary" disabled={saving} onClick={async () => {
                setSaving(true);
                try {
                  await api.post(`/api/approvals/${item.id}/decide`, { approved: true });
                  await load();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Unable to approve');
                } finally {
                  setSaving(false);
                }
              }}>Approve</button>
              <button className="btn-secondary" disabled={saving} onClick={async () => {
                setSaving(true);
                try {
                  await api.post(`/api/approvals/${item.id}/decide`, { approved: false });
                  await load();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Unable to reject');
                } finally {
                  setSaving(false);
                }
              }}>Reject</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
