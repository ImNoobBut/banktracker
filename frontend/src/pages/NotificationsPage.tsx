import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { shortDate } from '../utils/format';
import { EmptyState, PageLoading } from '../components/PageState';

export function NotificationsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const load = () => api.get<{ items: any[] }>('/api/notifications').then((data) => setItems(data.items)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="page-title">Notifications</h2>
        <button className="btn-secondary btn-block-mobile" onClick={async () => { await api.post('/api/notifications/read-all'); await load(); }}>Mark all read</button>
      </div>
      {loading ? <PageLoading label="Loading notifications..." /> : null}
      {!loading && items.length === 0 ? <EmptyState title="No notifications yet." /> : null}
      {items.map((item) => (
        <div key={item.id} className={`card ${item.readAt ? 'opacity-70' : ''}`}>
          <p className="font-semibold">{item.title}</p>
          <p className="text-sm">{item.body}</p>
          <p className="text-xs text-slate-500">{shortDate(item.createdAt)}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            {item.linkPath ? <Link className="text-emerald-700" to={item.linkPath}>Open</Link> : null}
            {!item.readAt ? <button className="text-sm" onClick={async () => { await api.post(`/api/notifications/${item.id}/read`); await load(); }}>Mark read</button> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
