import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

type Dashboard = {
  totals: { combined: string; zy: string; icy: string };
  estimatedBalance: string;
  actualBankBalance: string | null;
  totalWithdrawals: string;
  monthlyTarget: string;
  monthlyProgress: { combinedActual: string; combinedStatus: string };
  contributionComparison: { zyPercent: string; icyPercent: string; difference: string };
  savingsProgress: { annualTarget: string; monthlyPercent: string; annualPercent: string };
  recentTransactions: Array<{ id: string; publicId: string; date: string; type: string; person: string; amount: string; status: string }>;
  reminders: {
    daysUntilDeadline: number;
    missingContributions: Array<{ displayName: string; remaining: string }>;
    pendingWithdrawalApprovals: number;
    pendingDepositVerifications: number;
    quarterlyReviewDue: boolean;
    currentQuarter: number;
  };
};

export function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<Dashboard>('/api/dashboard').then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="text-rose-600">{error}</p>;
  if (!data) return <p>Loading dashboard...</p>;

  const cards = [
    ['Total recorded contributions', php(data.totals.combined)],
    ['Zy contributions', php(data.totals.zy)],
    ['Icy contributions', php(data.totals.icy)],
    ['Estimated bank balance', php(data.estimatedBalance)],
    ['Actual bank balance', data.actualBankBalance ? php(data.actualBankBalance) : 'Not yet reconciled'],
    ['Total withdrawals', php(data.totalWithdrawals)],
    ['Monthly savings target', php(data.monthlyTarget)],
    ['Monthly savings progress', `${php(data.monthlyProgress.combinedActual)} · ${data.savingsProgress.monthlyPercent}%`],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Financial overview</h2>
        <p className="text-sm text-slate-500">Figures come from confirmed ledger records. Pending requests do not change the balance.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <div key={label} className="card">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h3 className="font-semibold">Contribution comparison</h3>
          <p className="mt-2 text-sm">Zy {data.contributionComparison.zyPercent}% · Icy {data.contributionComparison.icyPercent}%</p>
          <p className="text-sm text-slate-500">Difference: {php(data.contributionComparison.difference)}</p>
          <div className="mt-4 h-56">
            <ResponsiveContainer>
              <BarChart data={[{ name: 'Zy', amount: Number(data.totals.zy) }, { name: 'Icy', amount: Number(data.totals.icy) }]}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="amount" fill="#0f766e" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <h3 className="font-semibold">Savings progress</h3>
          <p className="mt-2">Annual target {php(data.savingsProgress.annualTarget)}</p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className="h-full bg-emerald-500" style={{ width: `${Math.min(Number(data.savingsProgress.annualPercent), 100)}%` }} />
          </div>
          <p className="mt-2 text-sm text-slate-500">{data.savingsProgress.annualPercent}% of the annual contribution target</p>
          <h3 className="mt-6 font-semibold">Upcoming reminders</h3>
          <ul className="mt-2 space-y-1 text-sm">
            <li>Deposit deadline in {data.reminders.daysUntilDeadline} day(s)</li>
            <li>Missing contributions: {data.reminders.missingContributions.map((item) => `${item.displayName} ${php(item.remaining)}`).join(', ') || 'None'}</li>
            <li>Pending deposit verifications: {data.reminders.pendingDepositVerifications}</li>
            <li>Pending withdrawal approvals: {data.reminders.pendingWithdrawalApprovals}</li>
            <li>Quarterly review Q{data.reminders.currentQuarter}: {data.reminders.quarterlyReviewDue ? 'Due' : 'Recorded'}</li>
          </ul>
        </div>
      </div>
      <div className="card overflow-x-auto">
        <h3 className="mb-4 font-semibold">Recent transactions</h3>
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-2">Date</th>
              <th>Type</th>
              <th>Person</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.recentTransactions.map((row) => (
              <tr key={`${row.type}-${row.id}`} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-2">{shortDate(row.date)}</td>
                <td>{row.type}</td>
                <td>{row.person}</td>
                <td>{php(row.amount)}</td>
                <td><StatusBadge value={row.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.recentTransactions.length === 0 ? <p className="text-sm text-slate-500">No transactions recorded yet.</p> : null}
        <div className="mt-4 flex gap-3">
          <Link className="btn-primary" to="/deposits/new">Add deposit</Link>
          <Link className="btn-secondary" to="/ownership">Ownership calculator</Link>
        </div>
      </div>
    </div>
  );
}
