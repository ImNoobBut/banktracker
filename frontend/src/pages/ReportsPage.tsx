import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { php } from '../utils/format';

export function ReportsPage() {
  const [type, setType] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(1);
  const [quarter, setQuarter] = useState(1);
  const [report, setReport] = useState<any>(null);

  const load = () => {
    const params = new URLSearchParams({ year: String(year), month: String(month), quarter: String(quarter) });
    api.get(`/api/reports/${type}?${params}`).then(setReport);
  };

  useEffect(() => { load(); }, [type, year, month, quarter]);

  const download = (format: 'pdf' | 'xlsx' | 'csv') => {
    const params = new URLSearchParams({ type, format, year: String(year), month: String(month), quarter: String(quarter) });
    api.download(`/api/reports/export?${params}`, `${type}-report.${format === 'xlsx' ? 'xlsx' : format}`);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Financial reports</h2>
      <div className="card flex flex-wrap gap-3">
        <select className="input w-40" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
          <option value="annual">Annual</option>
        </select>
        <input className="input w-28" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
        {type === 'monthly' ? <input className="input w-24" type="number" min={1} max={12} value={month} onChange={(e) => setMonth(Number(e.target.value))} /> : null}
        {type === 'quarterly' ? <input className="input w-24" type="number" min={1} max={4} value={quarter} onChange={(e) => setQuarter(Number(e.target.value))} /> : null}
        <button className="btn-secondary" onClick={() => download('pdf')}>PDF</button>
        <button className="btn-secondary" onClick={() => download('xlsx')}>Excel</button>
        <button className="btn-secondary" onClick={() => download('csv')}>CSV</button>
      </div>
      {report ? (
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
