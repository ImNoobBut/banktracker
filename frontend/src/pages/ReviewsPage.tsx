import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';
import { manilaNow } from '../utils/format';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

export function ReviewsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const load = () => {
    setError('');
    return api.get<{ items: any[] }>('/api/reviews').then((data) => setItems(data.items)).catch((err) => setError(err.message)).finally(() => setLoading(false));
  };
  useEffect(() => { void load(); }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await api.post('/api/reviews', {
        year: Number(data.get('year')),
        quarter: Number(data.get('quarter')),
        notes: String(data.get('notes')),
      });
      form.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="page-title">Quarterly reviews</h2>
      <form onSubmit={submit} className="card grid gap-3 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="review-year">Year</label>
          <input id="review-year" className="input" type="number" name="year" defaultValue={manilaNow().year} />
        </div>
        <div>
          <label className="label" htmlFor="review-quarter">Quarter</label>
          <select id="review-quarter" className="input" name="quarter">
            <option value="1">Q1 January–March</option>
            <option value="2">Q2 April–June</option>
            <option value="3">Q3 July–September</option>
            <option value="4">Q4 October–December</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="review-notes">Review notes</label>
          <textarea id="review-notes" className="input" name="notes" required />
        </div>
        <button className="btn-primary btn-block-mobile" disabled={saving}>{saving ? 'Saving...' : 'Save review'}</button>
      </form>
      {error ? <PageError message={error} onRetry={load} /> : null}
      {loading ? <PageLoading label="Loading reviews..." /> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="No quarterly reviews recorded yet." /> : null}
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
