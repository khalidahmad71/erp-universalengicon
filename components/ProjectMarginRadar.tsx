'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';

interface RadarMetrics {
  boqBudget: number;
  committedPo: number;
  actualSpend: number;
  salesBookedValue: number;
  projectCount: number;
}

const formatCrLakhs = (amount: number): string => {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

export default function ProjectMarginRadar() {
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<RadarMetrics>({
    boqBudget: 0,
    committedPo: 0,
    actualSpend: 0,
    salesBookedValue: 0,
    projectCount: 0,
  });

  const loadRadar = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, boqRes, poRes, finRes, salesRes] = await Promise.all([
        supabase.from('projects').select('id, budget'),
        supabase.from('boq_items').select('total_amount, quantity, rate'),
        supabase.from('purchase_orders').select('total_amount, status'),
        supabase.from('finance_ledger').select('amount, entry_type'),
        supabase.from('sales_units').select('total_price, status'),
      ]);

      const projects = Array.isArray(projRes.data) ? projRes.data : [];
      const boqItems = Array.isArray(boqRes.data) ? boqRes.data : [];
      const pos = Array.isArray(poRes.data) ? poRes.data : [];
      const ledger = Array.isArray(finRes.data) ? finRes.data : [];
      const units = Array.isArray(salesRes.data) ? salesRes.data : [];

      const boqSum = boqItems.reduce((acc: number, item: Record<string, unknown>) => {
        const line = Number(item.total_amount ?? Number(item.quantity || 0) * Number(item.rate || 0));
        return acc + (Number.isFinite(line) ? line : 0);
      }, 0);

      const projBudgetSum = projects.reduce(
        (acc: number, p: Record<string, unknown>) => acc + Number(p.budget || 0),
        0
      );

      const effectiveBudget = boqSum > 0 ? boqSum : projBudgetSum;

      const committedPo = pos.reduce((acc: number, po: Record<string, unknown>) => {
        const st = String(po.status || '').toUpperCase();
        if (st === 'REJECTED' || st === 'CANCELLED') return acc;
        return acc + Number(po.total_amount || 0);
      }, 0);

      const actualSpend = ledger.reduce((acc: number, row: Record<string, unknown>) => {
        const typ = String(row.entry_type || '').toUpperCase();
        if (typ === 'DEBIT' || typ === 'EXPENSE' || typ === 'PAYMENT') {
          return acc + Number(row.amount || 0);
        }
        return acc;
      }, 0);

      const salesBookedValue = units.reduce((acc: number, u: Record<string, unknown>) => {
        const st = String(u.status || '').toUpperCase();
        if (st === 'BOOKED' || st === 'SOLD') {
          return acc + Number(u.total_price || 0);
        }
        return acc;
      }, 0);

      setMetrics({
        boqBudget: effectiveBudget,
        committedPo,
        actualSpend,
        salesBookedValue,
        projectCount: projects.length,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRadar();
  }, [loadRadar]);

  const burnRatio =
    metrics.boqBudget > 0
      ? Math.min(Math.round((metrics.committedPo / metrics.boqBudget) * 100), 100)
      : 0;

  const isOver85 = metrics.boqBudget > 0 && metrics.committedPo / metrics.boqBudget >= 0.85;

  return (
    <div className="mb-6 rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-700">
            <Activity className="h-4 w-4" />
            Live Project Cost &amp; Margin Radar
          </div>
          <h2 className="mt-0.5 text-base font-black text-slate-900">
            Sanctioned BOQ Budget vs. Committed PO &amp; Actual Spend ({metrics.projectCount} Active Sites)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {isOver85 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              85%+ BOQ Utilization Alert
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Cost Within Sanctioned BOQ
            </span>
          )}
          <button
            type="button"
            onClick={loadRadar}
            className="rounded-lg border border-slate-300 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-200"
            title="Refresh Radar"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 4 KPI Bars */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="text-[11px] font-bold uppercase text-slate-500">
            Sanctioned BOQ Budget
          </div>
          <div className="mt-1 text-xl font-black text-slate-900">
            {formatCrLakhs(metrics.boqBudget)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Approved Project Estimate</div>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5">
          <div className="text-[11px] font-bold uppercase text-sky-700">
            Committed PO Value
          </div>
          <div className="mt-1 text-xl font-black text-sky-900">
            {formatCrLakhs(metrics.committedPo)}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-sky-700">
            {burnRatio}% of Sanctioned BOQ
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
          <div className="text-[11px] font-bold uppercase text-amber-800">
            Actual Disbursed Cost
          </div>
          <div className="mt-1 text-xl font-black text-amber-950">
            {formatCrLakhs(metrics.actualSpend)}
          </div>
          <div className="mt-1 text-[11px] text-amber-800">Verified Ledger Payouts</div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-emerald-800">
            <span>Booked Real Estate Sales</span>
            <TrendingUp className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1 text-xl font-black text-emerald-950">
            {formatCrLakhs(metrics.salesBookedValue)}
          </div>
          <div className="mt-1 text-[11px] text-emerald-800">Gross Customer Receivables</div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-4">
        <div className="mb-1 flex justify-between text-xs font-bold text-slate-600">
          <span>BOQ Budget Commitment Meter</span>
          <span>{burnRatio}% Utilized</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isOver85 ? 'bg-amber-500' : 'bg-sky-600'
            }`}
            style={{ width: `${burnRatio}%` }}
          />
        </div>
      </div>
    </div>
  );
}