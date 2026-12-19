'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  FolderKanban,
  ClipboardList,
  ShoppingCart,
  Building2,
  Wallet,
  ShieldCheck,
  FileSpreadsheet,
  ClipboardCheck,
  Warehouse,
  HardHat,
  Landmark,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getClientErpRole } from '@/lib/erp-session';
import type { ErpRole } from '@/lib/rbac';
import MdAlertsRadar from '@/components/MdAlertsRadar';import ProjectCashFlowRadar from '@/components/ProjectCashFlowRadar';
<ProjectCashFlowRadar />
interface DashboardStats {
  projectsCount: number;
  mrCount: number;
  poCount: number;
  unitsTotal: number;
  unitsBooked: number;
  sitePaymentsTotal: number;
}

export default function CommandCenterPage() {
  const [role, setRole] = useState<ErpRole | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [stats, setStats] = useState<DashboardStats>({
    projectsCount: 0,
    mrCount: 0,
    poCount: 0,
    unitsTotal: 0,
    unitsBooked: 0,
    sitePaymentsTotal: 0,
  });

  const loadCommandCenterData = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, mrRes, poRes, unitsRes, payRes] = await Promise.all([
        supabase.from('projects').select('id, name'),
        supabase.from('material_requests').select('id'),
        supabase.from('purchase_orders').select('id'),
        supabase.from('real_estate_units').select('id, status, project_name'),
        supabase.from('site_daily_payments').select('amount, project_name'),
      ]);

      const validProjects = Array.isArray(projRes.data)
        ? projRes.data.filter(
            (p: { name?: string | null }) =>
              !(p.name || '').toLowerCase().includes('godrej zen')
          )
        : [];

      const validUnits = Array.isArray(unitsRes.data)
        ? unitsRes.data.filter(
            (u: { project_name?: string | null }) =>
              !(u.project_name || '').toLowerCase().includes('godrej zen')
          )
        : [];

      const validPayments = Array.isArray(payRes.data)
        ? payRes.data.filter(
            (r: { project_name?: string | null }) =>
              !(r.project_name || '').toLowerCase().includes('godrej zen')
          )
        : [];

      const totalPaid = validPayments.reduce(
        (sum: number, r: { amount?: number | null }) => sum + Number(r.amount || 0),
        0
      );

      setStats({
        projectsCount: validProjects.length,
        mrCount: Array.isArray(mrRes.data) ? mrRes.data.length : 0,
        poCount: Array.isArray(poRes.data) ? poRes.data.length : 0,
        unitsTotal: validUnits.length,
        unitsBooked: validUnits.filter(
          (u: { status?: string | null }) => u.status === 'Booked'
        ).length,
        sitePaymentsTotal: totalPaid,
      });
    } catch {
      // Keep zero defaults if any table is empty
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setRole(getClientErpRole());
    loadCommandCenterData();
  }, [loadCommandCenterData]);

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);

  const bookedPct =
    stats.unitsTotal > 0
      ? Math.round((stats.unitsBooked / stats.unitsTotal) * 100)
      : 0;

  const quickModules = [
    {
      title: 'Projects & Sites Master',
      desc: 'Add & manage active construction and real estate projects',
      href: '/projects',
      badge: `${stats.projectsCount} Active`,
      icon: FolderKanban,
      tone: 'indigo',
    },
    {
      title: 'Material Requests (MR)',
      desc: 'Raise site material indents linked to projects',
      href: '/mr',
      badge: `${stats.mrCount} Indents`,
      icon: ClipboardList,
      tone: 'indigo',
    },
    {
      title: 'Purchase Orders (PO)',
      desc: 'Convert approved MRs into GST purchase orders',
      href: '/po',
      badge: `${stats.poCount} Orders`,
      icon: ShoppingCart,
      tone: 'indigo',
    },
    {
      title: 'Real Estate Unit Matrix',
      desc: 'Floor-wise builder/landowner inventory, bookings & receipts',
      href: '/sales?view=inventory',
      badge: `${stats.unitsBooked}/${stats.unitsTotal} Booked`,
      icon: Building2,
      tone: 'teal',
    },
    {
      title: 'Site Daily Payments',
      desc: 'Log daily labor, staff, vendor & petty cash payouts',
      href: '/site-payments',
      badge: formatINR(stats.sitePaymentsTotal),
      icon: Wallet,
      tone: 'indigo',
    },
    {
      title: 'MD Approval Center',
      desc: 'Executive sign-off queue for high-value POs & bills',
      href: '/md-approvals',
      badge: 'MD Queue',
      icon: ShieldCheck,
      tone: 'slate',
    },
    {
      title: 'BOQ & Estimates',
      desc: 'Project bill of quantities, rates & cost tracking',
      href: '/boq',
      badge: 'Engineering',
      icon: FileSpreadsheet,
      tone: 'indigo',
    },
    {
      title: 'Daily Progress (DPR)',
      desc: 'Track daily site execution, manpower & work logs',
      href: '/dpr',
      badge: 'Site Logs',
      icon: ClipboardCheck,
      tone: 'indigo',
    },
    {
      title: 'Inventory & Store',
      desc: 'Central warehouse stock, GRN & site issue register',
      href: '/inventory',
      badge: 'Warehouse',
      icon: Warehouse,
      tone: 'slate',
    },
    {
      title: 'Contractor RA Billing',
      desc: 'Measurement book bills, retention & TDS deductions',
      href: '/mb-bills',
      badge: 'Billing',
      icon: HardHat,
      tone: 'indigo',
    },
    {
      title: 'Finance & GST Ledger',
      desc: 'Company ledger, GST input/output & bank reconciliation',
      href: '/finance',
      badge: 'Accounts',
      icon: Landmark,
      tone: 'teal',
    },
  ];

  const toneIconClass = (tone: string) => {
    if (tone === 'teal') {
      return 'bg-teal-50 border-teal-200/80 text-teal-700 group-hover:bg-teal-700 group-hover:text-white group-hover:border-teal-700';
    }
    if (tone === 'slate') {
      return 'bg-slate-100 border-slate-200 text-slate-700 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900';
    }
    return 'bg-indigo-50 border-indigo-200/80 text-indigo-700 group-hover:bg-indigo-700 group-hover:text-white group-hover:border-indigo-700';
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] p-6 text-slate-900 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Executive Header Card */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-indigo-600 uppercase">
              <LayoutDashboard className="h-3.5 w-3.5" />
              Executive Command Center
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              UNIVERSAL ENGICON PVT LTD — Enterprise ERP
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Civil Construction, Infrastructure &amp; Real Estate Operations • Signed in as{' '}
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700 ring-1 ring-indigo-200/80">
                {role ?? 'MD'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={loadCommandCenterData}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 px-4 py-2.5 text-xs font-bold tracking-wide text-white uppercase shadow-sm transition-all hover:from-indigo-700 hover:to-slate-900 active:scale-[0.98] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Live Metrics
          </button>
        </div>

        {/* Modern KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1 bg-indigo-600" />
            <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Active Projects
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {stats.projectsCount}
            </div>
            <div className="mt-1 text-xs font-semibold text-indigo-600">
              Registered in Project Master
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1 bg-slate-800" />
            <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Material Indents (MR)
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {stats.mrCount}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-500">
              {stats.poCount} Purchase Orders Issued
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1 bg-teal-600" />
            <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Real Estate Inventory
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-slate-900">
                {stats.unitsBooked}
              </span>
              <span className="text-base font-semibold text-slate-400">
                / {stats.unitsTotal}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300"
                  style={{ width: `${bookedPct}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-teal-700">
                {bookedPct}%
              </span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1 bg-sky-600" />
            <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Site Daily Payments
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">
              {formatINR(stats.sitePaymentsTotal)}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-500">
              Total Logged Site Disbursements
            </div>
          </div>
        </div>

        {/* Executive Alerts & Exception Radar */}
        <MdAlertsRadar />

        {/* Modern Module Launcher Cards */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-extrabold tracking-[0.14em] text-slate-500 uppercase">
              ERP Modules &amp; Quick Navigation
            </h2>
            <span className="text-[11px] font-semibold text-slate-400">
              {quickModules.length} Modules
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quickModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-[0_10px_24px_rgba(67,56,202,0.08)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${toneIconClass(
                          mod.tone
                        )}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors group-hover:bg-indigo-50 group-hover:text-indigo-700">
                        {mod.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 flex items-center justify-between text-base font-bold text-slate-900 group-hover:text-indigo-700">
                      <span>{mod.title}</span>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600" />
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {mod.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}