import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { manilaNow } from '../utils/format';
import { EmptyState, PageLoading } from '../components/PageState';

export function ReviewsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const load = () => api.get<{ items: any[] }>('/api/reviews').then((data) => setItems(data.items)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api.post('/api/reviews', {
      year: Number(form.get('year')),
      quarter: Number(form.get('quarter')),
      notes: String(form.get('notes')),
    });
    await load();
  };

  return (
    <div className="space-y-4">
      <h2 className="page-title">Quarterly reviews</h2>
      <form onSubmit={submit} className="card grid gap-3 md:grid-cols-2">
        <div>
          <label className="label">Year</label>
          <input className="input" type="number" name="year" defaultValue={manilaNow().year} />
        </div>
        <div>
          <label className="label">Quarter</label>
          <select className="input" name="quarter">
            <option value="1">Q1 January–March</option>
            <option value="2">Q2 April–June</option>
            <option value="3">Q3 July–September</option>
            <option value="4">Q4 October–December</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="label">Review notes</label>
          <textarea className="input" name="notes" required />
        </div>
        <button className="btn-primary btn-block-mobile">Save review</button>
      </form>
      {loading ? <PageLoading label="Loading reviews..." /> : null}
      {!loading && items.length === 0 ? <EmptyState title="No quarterly reviews recorded yet." /> : null}
      {items.map((item) => (
        <div key={item.id} className="card">
          <p className="font-semibold">Q{item.quarter} {item.year}</p>
          <p className="muted">Recorded by {item.createdBy.displayName}</p>
          <p className="mt-2">{item.notes}</p>
        </div>
      ))}
    </div>
  );
}
