import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { shortDate } from '../utils/format';

export function AuditPage() {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    api.get<{ items: any[] }>('/api/audit').then((data) => setItems(data.items));
  }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Audit trail</h2>
      <p className="text-sm text-slate-500">Audit records are append-only. They cannot be edited or deleted from this application.</p>
      <div className="card overflow-x-auto">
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
      </div>
    </div>
  );
}
