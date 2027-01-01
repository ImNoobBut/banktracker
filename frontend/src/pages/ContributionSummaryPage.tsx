import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { php } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function ContributionSummaryPage() {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get('/api/contributions/summary').then(setData);
  }, []);
  if (!data) return <p>Loading...</p>;
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Contribution summary</h2>
      <div className="card">
        <p>Combined progress {php(data.current.combinedActual)} of {php(data.current.combinedTarget)}</p>
        <StatusBadge value={data.current.combinedStatus} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {data.current.parties.map((party: any) => (
          <div key={party.userId} className="card">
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
