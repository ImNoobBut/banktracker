import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { manilaNow, php } from '../utils/format';
import { PageLoading } from '../components/PageState';

export function ReportsPage() {
  const now = manilaNow();
  const [type, setType] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const [year, setYear] = useState(now.year);
  const [month, setMonth] = useState(now.month);
  const [quarter, setQuarter] = useState(Math.ceil(now.month / 3));
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    const params = new URLSearchParams({ year: String(year), month: String(month), quarter: String(quarter) });
    setLoading(true);
    api.get(`/api/reports/${type}?${params}`).then(setReport).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [type, year, month, quarter]);

  const download = (format: 'pdf' | 'xlsx' | 'csv') => {
    const params = new URLSearchParams({ type, format, year: String(year), month: String(month), quarter: String(quarter) });
    api.download(`/api/reports/export?${params}`, `${type}-report.${format === 'xlsx' ? 'xlsx' : format}`);
  };

  return (
    <div className="space-y-4">
      <h2 className="page-title">Financial reports</h2>
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label">Report type</label>
          <select className="input" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="annual">Annual</option>
          </select>
        </div>
        <div>
          <label className="label">Year</label>
          <input className="input" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
        </div>
        {type === 'monthly' ? (
          <div>
            <label className="label">Month</label>
            <input className="input" type="number" min={1} max={12} value={month} onChange={(e) => setMonth(Number(e.target.value))} />
          </div>
        ) : null}
        {type === 'quarterly' ? (
          <div>
            <label className="label">Quarter</label>
            <input className="input" type="number" min={1} max={4} value={quarter} onChange={(e) => setQuarter(Number(e.target.value))} />
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <button className="btn-secondary" onClick={() => download('pdf')}>PDF</button>
          <button className="btn-secondary" onClick={() => download('xlsx')}>Excel</button>
          <button className="btn-secondary" onClick={() => download('csv')}>CSV</button>
        </div>
      </div>
      {loading ? <PageLoading label="Loading report..." /> : null}
      {!loading && report ? (
        <div className="card space-y-2">
          {report.deposits ? (
            <>
              <p>Zy deposits: {php(report.deposits.zy)}</p>
              <p>Icy deposits: {php(report.deposits.icy)}</p>
              <p>Combined deposits: {php(report.deposits.combined)}</p>
              <p>Withdrawals: {php(report.withdrawals)}</p>
              <p>Estimated balance: {php(report.estimatedBalance)}</p>
            </>
          ) : null}
          {report.contributions ? (
            <>
              <p>Quarter contributions: {php(report.contributions.combined)}</p>
              <p>Zy {report.contributionPercentages.zy}% · Icy {report.contributionPercentages.icy}%</p>
              <p>Withdrawals: {php(report.withdrawals)}</p>
              <p>Review notes: {report.reviewNotes || 'None yet'}</p>
            </>
          ) : null}
          {report.annualContributions ? (
            <>
              <p>Annual contributions: {php(report.annualContributions)}</p>
              <p>Withdrawals: {php(report.withdrawals)}</p>
              <p>Ownership Zy {report.ownership.zyPercent}% · Icy {report.ownership.icyPercent}%</p>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
