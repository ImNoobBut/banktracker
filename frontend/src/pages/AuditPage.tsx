import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { labelize, shortDateTime } from '../utils/format';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { BackLink, EmptyState, PageError, PageLoading } from '../components/PageState';

export function AuditPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = () => {
    setError('');
    return api.get<{ items: any[] }>('/api/audit').then((data) => setItems(data.items)).catch((err) => setError(err.message)).finally(() => setLoading(false));
  };
  useEffect(() => { void load(); }, []);
  return (
    <div className="space-y-4">
      <BackLink to="/settings" label="Back to settings" />
      <h2 className="page-title">Audit trail</h2>
      <p className="muted">Audit records are append-only. They cannot be edited or deleted from this application.</p>
      {error ? <PageError message={error} onRetry={load} /> : null}
      {loading ? <PageLoading label="Loading audit trail..." /> : null}
      {!loading && !error && items.length === 0 ? <EmptyState title="No audit records yet." /> : null}
      {!loading && items.length > 0 ? (
        <>
          <MobileRecordList>
            {items.map((item) => (
              <RecordCard
                key={item.id}
                title={labelize(item.action)}
                subtitle={`${shortDateTime(item.createdAt)} · ${item.user?.displayName || 'System'}`}
                meta={labelize(item.entityType)}
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
            <table className="min-w-full text-sm">
              <thead><tr className="text-left text-slate-500 dark:text-slate-400"><th>When</th><th>User</th><th>Action</th><th>Entity</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2">{shortDateTime(item.createdAt)}</td>
                    <td>{item.user?.displayName || 'System'}</td>
                    <td>{labelize(item.action)}</td>
                    <td>{labelize(item.entityType)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DesktopTable>
        </>
      ) : null}
    </div>
  );
}
