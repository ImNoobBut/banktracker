import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api';

export function ReviewsPage() {
  const [items, setItems] = useState<any[]>([]);
  const load = () => api.get<{ items: any[] }>('/api/reviews').then((data) => setItems(data.items));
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
      <h2 className="text-2xl font-semibold">Quarterly reviews</h2>
      <form onSubmit={submit} className="card grid gap-3 md:grid-cols-2">
        <input className="input" type="number" name="year" defaultValue={2027} />
        <select className="input" name="quarter">
          <option value="1">Q1 January–March</option>
          <option value="2">Q2 April–June</option>
          <option value="3">Q3 July–September</option>
          <option value="4">Q4 October–December</option>
        </select>
        <textarea className="input md:col-span-2" name="notes" placeholder="Review notes" required />
        <button className="btn-primary">Save review</button>
      </form>
      {items.map((item) => (
        <div key={item.id} className="card">
          <p className="font-semibold">Q{item.quarter} {item.year}</p>
          <p className="text-sm text-slate-500">Recorded by {item.createdBy.displayName}</p>
          <p className="mt-2">{item.notes}</p>
        </div>
      ))}
    </div>
  );
}
