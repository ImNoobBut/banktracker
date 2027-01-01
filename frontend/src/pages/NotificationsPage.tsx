import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { notifyUnreadChanged, shortDateTime } from '../utils/format';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

export function NotificationsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = () => {
    setError('');
    return api
      .get<{ items: any[] }>('/api/notifications')
      .then((data) => setItems(data.items))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { void load(); }, []);

  const mark = async (path: string) => {
    try {
      await api.post(path);
      notifyUnreadChanged();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update notifications');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="page-title">Notifications</h2>
        <button className="btn-secondary btn-block-mobile" onClick={() => mark('/api/notifications/read-all')}>Mark all read</button>
      </div>
      {error ? <PageError message={error} onRetry={load} /> : null}
      {loading ? <PageLoading label="Loading notifications..." /> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="No notifications yet." /> : null}
      {items.map((item) => (
        <div key={item.id} className={`card ${item.readAt ? 'opacity-80' : 'border-emerald-300 dark:border-emerald-800'}`}>
          <p className="font-semibold">{item.title}</p>
          <p className="text-sm">{item.body}</p>
          <p className="muted mt-1">{shortDateTime(item.createdAt)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.linkPath ? <Link className="btn-secondary" to={item.linkPath}>Open</Link> : null}
            {!item.readAt ? <button className="btn-secondary" onClick={() => mark(`/api/notifications/${item.id}/read`)}>Mark read</button> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
