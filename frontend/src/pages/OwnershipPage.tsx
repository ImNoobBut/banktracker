import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { php } from '../utils/format';
import { PageLoading } from '../components/PageState';

export function OwnershipPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get('/api/ownership').then(setData);
  }, []);
  if (!data) return <PageLoading label="Loading ownership calculator..." />;
  return (
    <div className="space-y-4">
      <h2 className="page-title">Contribution ownership calculator</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card"><p>Zy contributions</p><p className="text-2xl font-semibold">{php(data.zyContributions)}</p><p>{data.zyPercent}%</p></div>
        <div className="card"><p>Icy contributions</p><p className="text-2xl font-semibold">{php(data.icyContributions)}</p><p>{data.icyPercent}%</p></div>
        <div className="card"><p>Total confirmed contributions</p><p className="text-2xl font-semibold">{php(data.combinedContributions)}</p></div>
        <div className="card"><p>Current remaining balance</p><p className="text-2xl font-semibold">{php(data.remainingBalance)}</p></div>
        <div className="card"><p>Zy estimated distribution</p><p className="text-2xl font-semibold">{php(data.zyDistribution)}</p></div>
        <div className="card"><p>Icy estimated distribution</p><p className="text-2xl font-semibold">{php(data.icyDistribution)}</p></div>
      </div>
      <p className="text-sm text-slate-500">{data.note}</p>
    </div>
  );
}
