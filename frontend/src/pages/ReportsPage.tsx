import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { manilaNow, php } from '../utils/format';
import { PageError, PageLoading } from '../components/PageState';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function ReportsPage() {
  const now = manilaNow();
  const [type, setType] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const [year, setYear] = useState(now.year);
  const [month, setMonth] = useState(now.month);
  const [quarter, setQuarter] = useState(Math.ceil(now.month / 3));
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    const params = new URLSearchParams({ year: String(year), month: String(month), quarter: String(quarter) });
    setLoading(true);
    setError('');
    api.get(`/api/reports/${type}?${params}`).then(setReport).catch((err) => {
      setReport(null);
      setError(err.message);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [type, year, month, quarter]);

  const download = (format: 'pdf' | 'xlsx' | 'csv') => {
    const params = new URLSearchParams({ type, format, year: String(year), month: String(month), quarter: String(quarter) });
    api.download(`/api/reports/export?${params}`, `${type}-report.${format === 'xlsx' ? 'xlsx' : format}`).catch((err) => setError(err.message));
  };

  return (
    <div className="space-y-4">
      <h2 className="page-title">Financial reports</h2>
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="report-type">Report type</label>
          <select id="report-type" className="input" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="annual">Annual</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="report-year">Year</label>
          <input id="report-year" className="input" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
        </div>
        {type === 'monthly' ? (
          <div>
            <label className="label" htmlFor="report-month">Month</label>
            <select id="report-month" className="input" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {MONTHS.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
            </select>
          </div>
        ) : null}
        {type === 'quarterly' ? (
          <div>
            <label className="label" htmlFor="report-quarter">Quarter</label>
            <select id="report-quarter" className="input" value={quarter} onChange={(e) => setQuarter(Number(e.target.value))}>
              <option value={1}>Q1</option>
              <option value={2}>Q2</option>
              <option value={3}>Q3</option>
              <option value={4}>Q4</option>
            </select>
          </div>
        ) : null}
        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-4">
          <button className="btn-secondary btn-block-mobile" onClick={() => download('pdf')}>PDF</button>
          <button className="btn-secondary btn-block-mobile" onClick={() => download('xlsx')}>Excel</button>
          <button className="btn-secondary btn-block-mobile" onClick={() => download('csv')}>CSV</button>
        </div>
      </div>
      {error ? <PageError message={error} onRetry={load} /> : null}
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
