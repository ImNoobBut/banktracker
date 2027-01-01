import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { php } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { PageLoading } from '../components/PageState';

export function ContributionSummaryPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get('/api/contributions/summary').then(setData);
  }, []);
  if (!data) return <PageLoading label="Loading contribution summary..." />;
  return (
    <div className="space-y-4">
      <h2 className="page-title">Contribution summary</h2>
      <div className="card">
        <p>Combined progress {php(data.current.combinedActual)} of {php(data.current.combinedTarget)}</p>
        <div className="mt-2"><StatusBadge value={data.current.combinedStatus} /></div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {data.current.parties.map((party: any) => (
          <div key={party.userId} className="card space-y-1">
            <h3 className="font-semibold">{party.displayName}</h3>
            <p>Target {php(party.target)}</p>
            <p>Actual {php(party.actual)}</p>
            <p>Remaining {php(party.remaining)}</p>
            <StatusBadge value={party.status} />
          </div>
        ))}
      </div>
    </div>
  );
}
