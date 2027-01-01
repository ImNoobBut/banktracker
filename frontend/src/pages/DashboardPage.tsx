import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { php, shortDate } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { DesktopTable, MobileRecordList, RecordCard } from '../components/RecordList';
import { EmptyState, PageError, PageLoading } from '../components/PageState';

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

  if (error) return <PageError message={error} />;
  if (!data) return <PageLoading label="Loading dashboard..." />;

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
        <h2 className="page-title">Financial overview</h2>
        <p className="muted">Figures come from confirmed ledger records. Pending requests do not change the balance.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <div key={label} className="card">
            <p className="muted">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h3 className="font-semibold">Contribution comparison</h3>
          <p className="mt-2 text-sm">Zy {data.contributionComparison.zyPercent}% · Icy {data.contributionComparison.icyPercent}%</p>
          <p className="muted">Difference: {php(data.contributionComparison.difference)}</p>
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
          <p className="muted mt-2">{data.savingsProgress.annualPercent}% of the annual contribution target</p>
          <h3 className="mt-6 font-semibold">Upcoming reminders</h3>
          <ul className="mt-2 space-y-2 text-sm">
            <li>
              <Link className="text-emerald-700" to="/contributions">Deposit deadline in {data.reminders.daysUntilDeadline} day(s)</Link>
            </li>
            <li>
              <Link className="text-emerald-700" to="/contributions">
                Missing contributions: {data.reminders.missingContributions.map((item) => `${item.displayName} ${php(item.remaining)}`).join(', ') || 'None'}
              </Link>
            </li>
            <li>
              <Link className="text-emerald-700" to="/deposits">Pending deposit verifications: {data.reminders.pendingDepositVerifications}</Link>
            </li>
            <li>
              <Link className="text-emerald-700" to="/withdrawals">Pending withdrawal approvals: {data.reminders.pendingWithdrawalApprovals}</Link>
            </li>
            <li>
              <Link className="text-emerald-700" to="/reviews">
                Quarterly review Q{data.reminders.currentQuarter}: {data.reminders.quarterlyReviewDue ? 'Due' : 'Recorded'}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="space-y-3">
        <h3 className="font-semibold">Recent transactions</h3>
        {data.recentTransactions.length === 0 ? (
          <EmptyState title="No transactions recorded yet." detail="Add a deposit to start the ledger." />
        ) : (
          <>
            <MobileRecordList>
              {data.recentTransactions.map((row) => (
                <RecordCard
                  key={`${row.type}-${row.id}`}
                  title={row.publicId}
                  subtitle={`${shortDate(row.date)} · ${row.person}`}
                  amount={php(row.amount)}
                  status={<StatusBadge value={row.status} />}
                  meta={row.type}
                />
              ))}
            </MobileRecordList>
            <DesktopTable>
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
            </DesktopTable>
          </>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link className="btn-primary btn-block-mobile" to="/deposits/new">Add deposit</Link>
          <Link className="btn-secondary btn-block-mobile" to="/ownership">Ownership calculator</Link>
        </div>
      </div>
    </div>
  );
}
