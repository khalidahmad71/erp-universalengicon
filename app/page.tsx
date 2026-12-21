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
import MdAlertsRadar from '@/components/MdAlertsRadar';
import ProjectCashFlowRadar from '@/components/ProjectCashFlowRadar';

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
      tone: 'amber',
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
      tone: 'sky',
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
      tone: 'teal',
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
      tone: 'amber',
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
    switch (tone) {
      case 'teal':
        return 'bg-teal-50/80 border-teal-200/70 text-teal-700 group-hover:bg-teal-600 group-hover:text-white group-hover:border-teal-600';
      case 'amber':
        return 'bg-amber-50/80 border-amber-200/70 text-amber-700 group-hover:bg-amber-600 group-hover:text-white group-hover:border-amber-600';
      case 'sky':
        return 'bg-sky-50/80 border-sky-200/70 text-sky-700 group-hover:bg-sky-600 group-hover:text-white group-hover:border-sky-600';
      case 'slate':
        return 'bg-slate-100 border-slate-200 text-slate-700 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900';
      default:
        return 'bg-indigo-50/80 border-indigo-200/70 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600';
    }
  };

  const toneBorderHover = (tone: string) => {
    switch (tone) {
      case 'teal':
        return 'hover:border-teal-300 hover:shadow-[0_12px_28px_rgba(13,148,136,0.08)]';
      case 'amber':
        return 'hover:border-amber-300 hover:shadow-[0_12px_28px_rgba(217,119,6,0.08)]';
      case 'sky':
        return 'hover:border-sky-300 hover:shadow-[0_12px_28px_rgba(2,132,199,0.08)]';
      case 'slate':
        return 'hover:border-slate-400 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]';
      default:
        return 'hover:border-indigo-300 hover:shadow-[0_12px_28px_rgba(79,70,229,0.08)]';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/80 p-4 text-slate-900 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Executive Hero Header */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-6 text-white shadow-lg shadow-slate-900/10 sm:px-8">
          <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-teal-500/10 blur-3xl" />

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-indigo-300 uppercase">
                <LayoutDashboard className="h-3.5 w-3.5" />
                Executive Command Center
                <span className="h-1 w-1 rounded-full bg-indigo-400" />
                <span className="inline-flex items-center rounded-full border border-indigo-400/30 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-indigo-200">
                  {role ?? 'MD'}
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-[28px]">
                UNIVERSAL ENGICON PVT LTD
                <span className="font-light text-slate-300"> — Enterprise ERP</span>
              </h1>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                Civil Construction, Infrastructure &amp; Real Estate Operations
              </p>
            </div>

            <button
              type="button"
              onClick={loadCommandCenterData}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold tracking-wide text-white backdrop-blur-sm transition-all hover:border-white/25 hover:bg-white/20 active:scale-[0.98]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Live Metrics
            </button>
          </div>
        </div>

        {/* Modern KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Active Projects */}
          <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50 transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Active Projects
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                <FolderKanban className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {stats.projectsCount}
            </div>
            <div className="mt-1.5 text-xs font-medium text-indigo-600">
              Registered in Project Master
            </div>
          </div>

          {/* Material Indents */}
          <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50 transition-all hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Material Indents (MR)
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
                <ClipboardList className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {stats.mrCount}
            </div>
            <div className="mt-1.5 text-xs font-medium text-slate-500">
              <span className="font-semibold text-slate-700">{stats.poCount}</span> Purchase Orders Issued
            </div>
          </div>

          {/* Real Estate Inventory */}
          <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50 transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Real Estate Inventory
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
                <Building2 className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                {stats.unitsBooked}
              </span>
              <span className="text-base font-medium text-slate-400">
                / {stats.unitsTotal}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500"
                  style={{ width: `${bookedPct}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-teal-700 tabular-nums">
                {bookedPct}%
              </span>
            </div>
          </div>

          {/* Site Daily Payments */}
          <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50 transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Site Daily Payments
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-[26px]">
              {formatINR(stats.sitePaymentsTotal)}
            </div>
            <div className="mt-1.5 text-xs font-medium text-slate-500">
              Total Logged Site Disbursements
            </div>
          </div>
        </div>

        {/* Executive Alerts & Cash Flow Radars */}
        <div className="space-y-6">
          <MdAlertsRadar />
          <ProjectCashFlowRadar />
        </div>

        {/* Modern Module Launcher Grid */}
        <div>
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-[0.14em] text-slate-500 uppercase">
              ERP Modules &amp; Quick Navigation
            </h2>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">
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
                  className={`group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 transition-all duration-200 hover:-translate-y-0.5 ${toneBorderHover(
                    mod.tone
                  )}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all duration-200 ${toneIconClass(
                          mod.tone
                        )}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 tabular-nums transition-colors group-hover:bg-slate-900 group-hover:text-white">
                        {mod.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 flex items-center justify-between text-[15px] font-bold text-slate-900 transition-colors group-hover:text-indigo-700">
                      <span>{mod.title}</span>
                      <ArrowUpRight className="h-4 w-4 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600" />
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