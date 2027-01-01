import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { shortDate } from '../utils/format';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageLoading } from '../components/PageState';

export function AuditPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get<{ items: any[] }>('/api/audit').then((data) => setItems(data.items)).finally(() => setLoading(false));
  }, []);
  return (
    <div className="space-y-4">
      <h2 className="page-title">Audit trail</h2>
      <p className="muted">Audit records are append-only. They cannot be edited or deleted from this application.</p>
      {loading ? <PageLoading label="Loading audit trail..." /> : null}
      {!loading && items.length === 0 ? <EmptyState title="No audit records yet." /> : null}
      {!loading && items.length > 0 ? (
        <>
          <MobileRecordList>
            {items.map((item) => (
              <RecordCard
                key={item.id}
                title={item.action}
                subtitle={`${shortDate(item.createdAt)} · ${item.user?.displayName || 'System'}`}
                meta={`${item.entityType} ${item.entityId}`}
              />
            ))}
          </MobileRecordList>
          <DesktopTable>
            <table className="min-w-full text-sm">
              <thead><tr className="text-left text-slate-500"><th>When</th><th>User</th><th>Action</th><th>Entity</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2">{shortDate(item.createdAt)}</td>
                    <td>{item.user?.displayName || 'System'}</td>
                    <td>{item.action}</td>
                    <td>{item.entityType} {item.entityId}</td>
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
