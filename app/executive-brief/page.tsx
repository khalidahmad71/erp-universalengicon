'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  ShieldCheck,
  RefreshCw,
  Printer,
  ShoppingCart,
  FlaskConical,
  Wrench,
  Banknote,
  FileDiff,
  Building2,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val || 0);

interface BriefData {
  activeProjects: number;
  pendingPos: number;
  pendingPoValue: number;
  qcHoldGrns: number;
  failedQm: number;
  openPm: number;
  delayedCash: number;
  delayedCashValue: number;
  pendingVo: number;
  pendingVoValue: number;
  recentPendingPos: { id: string; po_no: string; vendor_name: string; total_amount: number }[];
  recentFailedQm: { id: string; test_no: string; project_site: string; material_or_element: string }[];
}

export default function ExecutiveBriefPage() {
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<BriefData>({
    activeProjects: 0,
    pendingPos: 0,
    pendingPoValue: 0,
    qcHoldGrns: 0,
    failedQm: 0,
    openPm: 0,
    delayedCash: 0,
    delayedCashValue: 0,
    pendingVo: 0,
    pendingVoValue: 0,
    recentPendingPos: [],
    recentFailedQm: [],
  });

  const loadBrief = async () => {
    setLoading(true);
    try {
      const [projRes, poRes, grnRes, qmRes, pmRes, cashRes, voRes] = await Promise.all([
        supabase.from('projects').select('id', { count: 'exact', head: true }),
        supabase
          .from('purchase_orders')
          .select('id, po_no, vendor_name, total_amount')
          .eq('status', 'PENDING_APPROVAL')
          .order('created_at', { ascending: false }),
        supabase
          .from('grn_entries')
          .select('id', { count: 'exact', head: true })
          .eq('qc_status', 'QC_HOLD'),
        supabase
          .from('qm_lab_tests')
          .select('id, test_no, project_site, material_or_element')
          .eq('result_status', 'FAIL_NCR')
          .order('test_date', { ascending: false }),
        supabase
          .from('pm_maintenance_logs')
          .select('id', { count: 'exact', head: true })
          .neq('status', 'COMPLETED'),
        supabase
          .from('cash_flow_entries')
          .select('id, amount')
          .eq('status', 'DELAYED'),
        supabase
          .from('variation_orders')
          .select('id, cost_impact')
          .eq('status', 'PENDING_APPROVAL'),
      ]);

      const pos = (poRes.data as { id: string; po_no: string; vendor_name: string; total_amount: number }[]) || [];
      const qms = (qmRes.data as { id: string; test_no: string; project_site: string; material_or_element: string }[]) || [];
      const cash = (cashRes.data as { id: string; amount: number }[]) || [];
      const vos = (voRes.data as { id: string; cost_impact: number }[]) || [];

      setData({
        activeProjects: projRes.count ?? 0,
        pendingPos: pos.length,
        pendingPoValue: pos.reduce((s, p) => s + Number(p.total_amount || 0), 0),
        qcHoldGrns: grnRes.count ?? 0,
        failedQm: qms.length,
        openPm: pmRes.count ?? 0,
        delayedCash: cash.length,
        delayedCashValue: cash.reduce((s, c) => s + Number(c.amount || 0), 0),
        pendingVo: vos.length,
        pendingVoValue: vos.reduce((s, v) => s + Number(v.cost_impact || 0), 0),
        recentPendingPos: pos.slice(0, 5),
        recentFailedQm: qms.slice(0, 5),
      });
    } catch {
      // ignore missing tables gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrief();
  }, []);

  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-indigo-300">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-[11px] font-bold uppercase tracking-[0.18em]">
              Universal Engicon Pvt. Ltd. • MD Executive Brief
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Daily Operations &amp; Risk Snapshot
          </h1>
          <p className="mt-1 text-xs text-slate-300">{todayStr}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
          >
            <Printer className="h-4 w-4" />
            Print Brief
          </button>
          <button
            onClick={loadBrief}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Top KPI Grid */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase">Active Projects</span>
            <Building2 className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-black text-slate-900">{data.activeProjects}</p>
        </div>

        <Link
          href="/po"
          className="rounded-xl border border-amber-200 bg-amber-50 p-5 shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-bold uppercase">Pending PO Approvals</span>
            <ShoppingCart className="h-5 w-5" />
          </div>
          <p className="mt-2 text-3xl font-black text-amber-950">{data.pendingPos}</p>
          <p className="mt-1 text-xs font-semibold text-amber-800">
            Value: {formatINR(data.pendingPoValue)}
          </p>
        </Link>

        <Link
          href="/cash-flow"
          className="rounded-xl border border-rose-200 bg-rose-50 p-5 shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-center justify-between text-rose-800">
            <span className="text-xs font-bold uppercase">Delayed Cash Flows</span>
            <Banknote className="h-5 w-5" />
          </div>
          <p className="mt-2 text-3xl font-black text-rose-950">{data.delayedCash}</p>
          <p className="mt-1 text-xs font-semibold text-rose-800">
            At Risk: {formatINR(data.delayedCashValue)}
          </p>
        </Link>

        <Link
          href="/grn"
          className="rounded-xl border border-orange-200 bg-orange-50 p-5 shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-center justify-between text-orange-800">
            <span className="text-xs font-bold uppercase">GRNs on QC Hold</span>
            <AlertTriangle className="h-5 w-5" />
          </div>
          <p className="mt-2 text-3xl font-black text-orange-950">{data.qcHoldGrns}</p>
          <p className="mt-1 text-xs text-orange-800">Awaiting QM Lab Pass</p>
        </Link>

        <Link
          href="/qm"
          className="rounded-xl border border-red-200 bg-red-50 p-5 shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-center justify-between text-red-800">
            <span className="text-xs font-bold uppercase">Failed QM / NCR Tests</span>
            <FlaskConical className="h-5 w-5" />
          </div>
          <p className="mt-2 text-3xl font-black text-red-950">{data.failedQm}</p>
          <p className="mt-1 text-xs text-red-800">Payment Hold Recommended</p>
        </Link>

        <Link
          href="/variations"
          className="rounded-xl border border-teal-200 bg-teal-50 p-5 shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-center justify-between text-teal-800">
            <span className="text-xs font-bold uppercase">Pending VO / EOT Claims</span>
            <FileDiff className="h-5 w-5" />
          </div>
          <p className="mt-2 text-3xl font-black text-teal-950">{data.pendingVo}</p>
          <p className="mt-1 text-xs font-semibold text-teal-800">
            Impact: {formatINR(data.pendingVoValue)}
          </p>
        </Link>
      </div>

      {/* Action Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending POs List */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
              Top Pending PO Approvals
            </h2>
            <Link href="/po" className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data.recentPendingPos.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">All Purchase Orders are cleared.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {data.recentPendingPos.map((po) => (
                <div key={po.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono text-xs font-bold text-slate-900">{po.po_no}</p>
                    <p className="text-xs text-slate-500">{po.vendor_name}</p>
                  </div>
                  <p className="font-bold text-slate-900">{formatINR(po.total_amount)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Failed QM / NCR List */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
              Critical Quality Alerts (NCR)
            </h2>
            <Link href="/qm" className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data.recentFailedQm.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No failed lab tests on record.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {data.recentFailedQm.map((qm) => (
                <div key={qm.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono text-xs font-bold text-red-700">{qm.test_no}</p>
                    <p className="text-xs text-slate-600">{qm.material_or_element}</p>
                  </div>
                  <span className="rounded bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                    {qm.project_site}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Note for Print */}
      <div className="mt-6 flex items-center justify-between text-xs text-slate-500">
        <span>Open Maintenance Logs (PM): <strong>{data.openPm}</strong></span>
        <span className="inline-flex items-center gap-1">
          <Wrench className="h-3.5 w-3.5" /> Auto-generated from live Supabase records
        </span>
      </div>
    </div>
  );
}