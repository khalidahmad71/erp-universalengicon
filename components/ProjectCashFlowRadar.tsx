'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Lock,
  RefreshCw,
  IndianRupee,
} from 'lucide-react';

interface ProjectRow {
  name: string;
  inflow: number;
  poOutflow: number;
  woOutflow: number;
  siteOutflow: number;
  totalOutflow: number;
  netPosition: number;
}

interface Summary {
  totalInflow: number;
  totalOutflow: number;
  netCashFlow: number;
  bgLocked: number;
}

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val || 0);

export default function ProjectCashFlowRadar() {
  const supabase = createClient();
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalInflow: 0,
    totalOutflow: 0,
    netCashFlow: 0,
    bgLocked: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadCashFlow = async () => {
    setLoading(true);
    try {
      const [projRes, recRes, poRes, woRes, payRes, bgRes] = await Promise.all([
        supabase.from('projects').select('id, name'),
        supabase.from('customer_receipts').select('project_name, amount'),
        supabase.from('purchase_orders').select('project_name, total_amount, status'),
        supabase.from('epc_subcontracts').select('project_name, contract_value, status'),
        supabase.from('site_daily_payments').select('project_name, amount'),
        supabase.from('bank_guarantees').select('amount, status'),
      ]);

      const map = new Map<string, ProjectRow>();
      const ensure = (rawName?: string | null) => {
        const clean = (rawName || 'Unassigned / HO').trim();
        if (!map.has(clean)) {
          map.set(clean, {
            name: clean,
            inflow: 0,
            poOutflow: 0,
            woOutflow: 0,
            siteOutflow: 0,
            totalOutflow: 0,
            netPosition: 0,
          });
        }
        return map.get(clean)!;
      };

      // Initialize active projects
      if (Array.isArray(projRes.data)) {
        projRes.data.forEach((p: { name?: string | null }) => {
          if (p.name && !p.name.toLowerCase().includes('godrej zen')) {
            ensure(p.name);
          }
        });
      }

      // 1. Inflow: Customer Receipts
      if (Array.isArray(recRes.data)) {
        recRes.data.forEach((r: { project_name?: string | null; amount?: number | null }) => {
          if ((r.project_name || '').toLowerCase().includes('godrej zen')) return;
          ensure(r.project_name).inflow += Number(r.amount || 0);
        });
      }

      // 2. Outflow: Purchase Orders
      if (Array.isArray(poRes.data)) {
        poRes.data.forEach(
          (po: { project_name?: string | null; total_amount?: number | null; status?: string | null }) => {
            if (po.status === 'CANCELLED' || po.status === 'REJECTED') return;
            ensure(po.project_name).poOutflow += Number(po.total_amount || 0);
          }
        );
      }

      // 3. Outflow: Active Sub-Contract Work Orders
      if (Array.isArray(woRes.data)) {
        woRes.data.forEach(
          (wo: { project_name?: string | null; contract_value?: number | null; status?: string | null }) => {
            if (wo.status === 'TERMINATED' || wo.status === 'DRAFT') return;
            ensure(wo.project_name).woOutflow += Number(wo.contract_value || 0);
          }
        );
      }

      // 4. Outflow: Site Daily Payments
      if (Array.isArray(payRes.data)) {
        payRes.data.forEach((pay: { project_name?: string | null; amount?: number | null }) => {
          if ((pay.project_name || '').toLowerCase().includes('godrej zen')) return;
          ensure(pay.project_name).siteOutflow += Number(pay.amount || 0);
        });
      }

      // 5. Working Capital Lock: Active BGs/EMDs
      const bgLocked = Array.isArray(bgRes.data)
        ? bgRes.data
            .filter((b: { status?: string | null }) => b.status !== 'RELEASED')
            .reduce((sum: number, b: { amount?: number | null }) => sum + Number(b.amount || 0), 0)
        : 0;

      const list: ProjectRow[] = [];
      let totalInflow = 0;
      let totalOutflow = 0;

      map.forEach((row) => {
        row.totalOutflow = row.poOutflow + row.woOutflow + row.siteOutflow;
        row.netPosition = row.inflow - row.totalOutflow;
        if (row.inflow > 0 || row.totalOutflow > 0 || map.size <= 8) {
          list.push(row);
        }
        totalInflow += row.inflow;
        totalOutflow += row.totalOutflow;
      });

      list.sort((a, b) => b.totalOutflow + b.inflow - (a.totalOutflow + a.inflow));

      setRows(list);
      setSummary({
        totalInflow,
        totalOutflow,
        netCashFlow: totalInflow - totalOutflow,
        bgLocked,
      });
    } catch {
      // Gracefully keep defaults
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCashFlow();
  }, []);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <IndianRupee className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight text-slate-900">
              Project Cash Flow &amp; Profitability Radar
            </h2>
            <p className="text-[11px] font-medium text-slate-500">
              Live inflow vs. committed outflow (POs + Work Orders + Site Payments)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadCashFlow}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary Strip */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-teal-700 uppercase">
            <TrendingUp className="h-3.5 w-3.5" />
            Total Inflow
          </div>
          <div className="mt-1 text-lg font-extrabold text-teal-900">
            {formatINR(summary.totalInflow)}
          </div>
          <div className="text-[10px] font-medium text-teal-700/80">Customer Receipts</div>
        </div>

        <div className="rounded-xl border border-rose-200/80 bg-rose-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-rose-700 uppercase">
            <TrendingDown className="h-3.5 w-3.5" />
            Total Outflow
          </div>
          <div className="mt-1 text-lg font-extrabold text-rose-900">
            {formatINR(summary.totalOutflow)}
          </div>
          <div className="text-[10px] font-medium text-rose-700/80">PO + WO + Site Cash</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-600 uppercase">
            <Wallet className="h-3.5 w-3.5" />
            Net Cash Position
          </div>
          <div
            className={`mt-1 text-lg font-extrabold ${
              summary.netCashFlow >= 0 ? 'text-teal-700' : 'text-rose-700'
            }`}
          >
            {formatINR(summary.netCashFlow)}
          </div>
          <div className="text-[10px] font-medium text-slate-500">Inflow minus Outflow</div>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-amber-800 uppercase">
            <Lock className="h-3.5 w-3.5" />
            Working Capital Lock
          </div>
          <div className="mt-1 text-lg font-extrabold text-amber-950">
            {formatINR(summary.bgLocked)}
          </div>
          <div className="text-[10px] font-medium text-amber-800/80">Active BGs &amp; EMDs</div>
        </div>
      </div>

      {/* Project-wise Breakdown Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-900 text-left text-[10px] font-bold tracking-wider text-white uppercase">
            <tr>
              <th className="px-4 py-2.5">Project / Site</th>
              <th className="px-4 py-2.5 text-right">Inflow (Receipts)</th>
              <th className="px-4 py-2.5 text-right">POs</th>
              <th className="px-4 py-2.5 text-right">Sub-Contracts</th>
              <th className="px-4 py-2.5 text-right">Site Payments</th>
              <th className="px-4 py-2.5 text-right">Net Position</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  Calculating project cash flows...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  No project cash flow transactions found yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.name} className="hover:bg-slate-50/80">
                  <td className="px-4 py-2.5 font-bold text-slate-900">{r.name}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-teal-700">
                    {formatINR(r.inflow)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-slate-600">
                    {formatINR(r.poOutflow)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-slate-600">
                    {formatINR(r.woOutflow)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-slate-600">
                    {formatINR(r.siteOutflow)}
                  </td>
                  <td
                    className={`whitespace-nowrap px-4 py-2.5 text-right font-extrabold ${
                      r.netPosition >= 0 ? 'text-teal-700' : 'text-rose-700'
                    }`}
                  >
                    {formatINR(r.netPosition)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}