import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { shortDate } from '../utils/format';

export function NotificationsPage() {
  const [items, setItems] = useState<any[]>([]);
  const load = () => api.get<{ items: any[] }>('/api/notifications').then((data) => setItems(data.items));
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Notifications</h2>
        <button className="btn-secondary" onClick={async () => { await api.post('/api/notifications/read-all'); await load(); }}>Mark all read</button>
      </div>
      {items.map((item) => (
        <div key={item.id} className={`card ${item.readAt ? 'opacity-70' : ''}`}>
          <p className="font-semibold">{item.title}</p>
          <p className="text-sm">{item.body}</p>
          <p className="text-xs text-slate-500">{shortDate(item.createdAt)}</p>
          <div className="mt-2 flex gap-2">
            {item.linkPath ? <Link className="text-emerald-700" to={item.linkPath}>Open</Link> : null}
            {!item.readAt ? <button className="text-sm" onClick={async () => { await api.post(`/api/notifications/${item.id}/read`); await load(); }}>Mark read</button> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
