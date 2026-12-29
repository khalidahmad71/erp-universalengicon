'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface LedgerEntry {
  voucher_no: string;
  entry_date: string;
  project_name: string;
  account_head: string;
  debit_amount: number;
  credit_amount: number;
  division?: string;
}

interface PnLSummary {
  totalRevenue: number;
  directWipCost: number;
  grossProfit: number;
  hoOverheads: number;
  netProfit: number;
}

interface AgingRow {
  party: string;
  type: 'DEBTOR' | 'CREDITOR';
  netBalance: number;
  lastEntryDate: string;
  ageDays: number;
  bucket: '0-30 Days' | '31-60 Days' | '61-90 Days' | '90+ Days';
}

function computePnL(rows: LedgerEntry[]): PnLSummary {
  let totalRevenue = 0;
  let directWipCost = 0;
  let hoOverheads = 0;

  for (const r of rows) {
    const h = (r.account_head || '').toLowerCase();
    const dr = Number(r.debit_amount || 0);
    const cr = Number(r.credit_amount || 0);

    if (h.includes('revenue') || h.includes('income')) {
      totalRevenue += cr - dr;
    } else if (
      h.includes('wip') ||
      h.includes('sub-contractor direct') ||
      h.includes('site daily')
    ) {
      directWipCost += dr - cr;
    } else if (
      h.includes('ho overhead') ||
      h.includes('head office') ||
      h.includes('onerous contract loss')
    ) {
      hoOverheads += dr - cr;
    }
  }

  const grossProfit = Number((totalRevenue - directWipCost).toFixed(2));
  const netProfit = Number((grossProfit - hoOverheads).toFixed(2));

  return {
    totalRevenue: Number(totalRevenue.toFixed(2)),
    directWipCost: Number(directWipCost.toFixed(2)),
    grossProfit,
    hoOverheads: Number(hoOverheads.toFixed(2)),
    netProfit,
  };
}

function computeAging(rows: LedgerEntry[]): AgingRow[] {
  const map = new Map<
    string,
    { type: 'DEBTOR' | 'CREDITOR'; net: number; lastDate: string }
  >();
  const today = Date.now();

  for (const r of rows) {
    const head = r.account_head || '';
    const lower = head.toLowerCase();
    let type: 'DEBTOR' | 'CREDITOR' | null = null;
    if (lower.startsWith('sundry debtors')) type = 'DEBTOR';
    else if (
      lower.startsWith('sundry creditors') ||
      lower.includes('retention money payable')
    )
      type = 'CREDITOR';
    if (!type) continue;

    const existing = map.get(head) || { type, net: 0, lastDate: r.entry_date };
    existing.net +=
      type === 'DEBTOR'
        ? Number(r.debit_amount || 0) - Number(r.credit_amount || 0)
        : Number(r.credit_amount || 0) - Number(r.debit_amount || 0);
    if (r.entry_date > existing.lastDate) existing.lastDate = r.entry_date;
    map.set(head, existing);
  }

  return Array.from(map.entries())
    .filter(([, v]) => Math.abs(v.net) > 0.01)
    .map(([party, v]) => {
      const days = Math.max(
        0,
        Math.floor(
          (today - new Date(v.lastDate).getTime()) / (1000 * 60 * 60 * 24)
        )
      );
      const bucket: AgingRow['bucket'] =
        days <= 30
          ? '0-30 Days'
          : days <= 60
          ? '31-60 Days'
          : days <= 90
          ? '61-90 Days'
          : '90+ Days';
      return {
        party,
        type: v.type,
        netBalance: Number(v.net.toFixed(2)),
        lastEntryDate: v.lastDate,
        ageDays: days,
        bucket,
      };
    })
    .sort((a, b) => b.ageDays - a.ageDays);
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function StoreAdvancedPage() {
  const [rows, setRows] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedProject, setSelectedProject] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'DEBTOR' | 'CREDITOR'>('ALL');
  const [search, setSearch] = useState('');

  async function fetchLedger() {
    setLoading(true);
    setError(null);
    const { data, error: dbError } = await supabase
      .from('ledger_entries')
      .select(
        'voucher_no, entry_date, project_name, account_head, debit_amount, credit_amount, division'
      )
      .order('entry_date', { ascending: false });

    if (dbError) {
      setError(dbError.message);
      setRows([]);
    } else {
      setRows((data as LedgerEntry[]) || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchLedger();
  }, []);

  const projects = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.project_name) set.add(r.project_name);
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (selectedProject === 'ALL') return rows;
    return rows.filter((r) => r.project_name === selectedProject);
  }, [rows, selectedProject]);

  const pnl = useMemo(() => computePnL(filteredRows), [filteredRows]);
  const allAging = useMemo(() => computeAging(filteredRows), [filteredRows]);

  const filteredAging = useMemo(() => {
    return allAging.filter((item) => {
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
      if (
        search.trim() &&
        !item.party.toLowerCase().includes(search.trim().toLowerCase())
      )
        return false;
      return true;
    });
  }, [allAging, typeFilter, search]);

  const bucketTotals = useMemo(() => {
    const totals = {
      '0-30 Days': 0,
      '31-60 Days': 0,
      '61-90 Days': 0,
      '90+ Days': 0,
    };
    for (const a of filteredAging) {
      totals[a.bucket] += a.netBalance;
    }
    return totals;
  }, [filteredAging]);

  function exportAgingCSV() {
    const headers = [
      'Party',
      'Type',
      'Net Balance (INR)',
      'Last Entry Date',
      'Age (Days)',
      'Bucket',
    ];
    const csvRows = [
      headers.join(','),
      ...filteredAging.map((r) =>
        [
          `"${r.party.replace(/"/g, '""')}"`,
          r.type,
          r.netBalance,
          r.lastEntryDate,
          r.ageDays,
          r.bucket,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aging-report-${selectedProject.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Financial Analytics — P&amp;L &amp; Aging
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Project-wise Profit &amp; Loss summary aur Sundry Debtors / Creditors aging breakdown
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            {projects.map((p) => (
              <option key={p} value={p}>
                {p === 'ALL' ? 'All Projects' : p}
              </option>
            ))}
          </select>

          <button
            onClick={fetchLedger}
            className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 bg-white hover:bg-gray-50"
          >
            Refresh
          </button>

          <button
            onClick={exportAgingCSV}
            disabled={filteredAging.length === 0}
            className="px-3 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          <strong>Database Error:</strong> {error}. Check karein ki Supabase mein{' '}
          <code className="font-mono bg-red-100 px-1 rounded">ledger_entries</code> table exist
          karta hai aur columns match karte hain.
        </div>
      )}

      {/* P&L KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase">Total Revenue</p>
          <p className="text-xl font-bold text-emerald-700 mt-1">
            {formatINR(pnl.totalRevenue)}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase">Direct WIP Cost</p>
          <p className="text-xl font-bold text-amber-700 mt-1">
            {formatINR(pnl.directWipCost)}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase">Gross Profit</p>
          <p
            className={`text-xl font-bold mt-1 ${
              pnl.grossProfit >= 0 ? 'text-blue-700' : 'text-red-600'
            }`}
          >
            {formatINR(pnl.grossProfit)}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase">HO Overheads</p>
          <p className="text-xl font-bold text-gray-800 mt-1">
            {formatINR(pnl.hoOverheads)}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-gray-200 bg-slate-900 text-white shadow-sm">
          <p className="text-xs font-medium text-slate-300 uppercase">Net Profit</p>
          <p
            className={`text-xl font-bold mt-1 ${
              pnl.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatINR(pnl.netProfit)}
          </p>
        </div>
      </div>

      {/* Aging Bucket Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(['0-30 Days', '31-60 Days', '61-90 Days', '90+ Days'] as const).map((b) => (
          <div
            key={b}
            className={`p-4 rounded-xl border ${
              b === '90+ Days'
                ? 'border-red-200 bg-red-50'
                : 'border-gray-200 bg-gray-50'
            }`}
          >
            <p className="text-xs font-semibold text-gray-600">{b}</p>
            <p
              className={`text-lg font-bold mt-1 ${
                b === '90+ Days' ? 'text-red-700' : 'text-gray-900'
              }`}
            >
              {formatINR(bucketTotals[b])}
            </p>
          </div>
        ))}
      </div>

      {/* Aging Table */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-gray-900">
            Debtor &amp; Creditor Aging ({filteredAging.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search party..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
            />

            {(['ALL', 'DEBTOR', 'CREDITOR'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  typeFilter === t
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-600 uppercase text-xs border-b border-gray-200">
              <tr>
                <th className="px-4 py-3">Party / Account Head</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Net Balance</th>
                <th className="px-4 py-3">Last Entry</th>
                <th className="px-4 py-3 text-right">Age (Days)</th>
                <th className="px-4 py-3">Bucket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                    Loading ledger data...
                  </td>
                </tr>
              ) : filteredAging.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                    Koi outstanding Debtor/Creditor entry nahi mili.
                  </td>
                </tr>
              ) : (
                filteredAging.map((row) => (
                  <tr key={row.party} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{row.party}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-full ${
                          row.type === 'DEBTOR'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {row.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900">
                      {formatINR(row.netBalance)}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{row.lastEntryDate}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-700">
                      {row.ageDays}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-full ${
                          row.bucket === '90+ Days'
                            ? 'bg-red-100 text-red-700'
                            : row.bucket === '61-90 Days'
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {row.bucket}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}