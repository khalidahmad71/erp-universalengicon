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
  Calculator,
  RefreshCw,
  ArrowUpRight,
  Clock,
  Sparkles,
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

type ModuleCategory = 'all' | 'epc' | 'finance' | 'executive';

export default function CommandCenterPage() {
  const [role, setRole] = useState<ErpRole | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [lastSynced, setLastSynced] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ModuleCategory>('all');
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
        (sum: number, r: { amount?: number | null }) =>
          sum + Number(r.amount || 0),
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

      setLastSynced(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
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

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const quickModules = [
    {
      title: 'Projects & Sites Master',
      desc: 'Add & manage active construction and real estate projects',
      href: '/projects',
      badge: `${stats.projectsCount} Active`,
      icon: FolderKanban,
      tone: 'indigo',
      category: 'epc' as const,
    },
    {
      title: 'Material Estimator',
      desc: 'Element-wise RCC, brickwork & plaster quantity calculator',
      href: '/estimation',
      badge: 'New Tool',
      icon: Calculator,
      tone: 'indigo',
      category: 'epc' as const,
    },
    {
      title: 'Material Requests (MR)',
      desc: 'Raise site material indents linked to projects',
      href: '/mr',
      badge: `${stats.mrCount} Indents`,
      icon: ClipboardList,
      tone: 'amber',
      category: 'epc' as const,
    },
    {
      title: 'Purchase Orders (PO)',
      desc: 'Convert approved MRs into GST purchase orders',
      href: '/po',
      badge: `${stats.poCount} Orders`,
      icon: ShoppingCart,
      tone: 'indigo',
      category: 'epc' as const,
    },
    {
      title: 'BOQ & Estimates',
      desc: 'Project bill of quantities, rates & cost tracking',
      href: '/boq',
      badge: 'Engineering',
      icon: FileSpreadsheet,
      tone: 'indigo',
      category: 'epc' as const,
    },
    {
      title: 'Daily Progress (DPR)',
      desc: 'Track daily site execution, manpower & work logs',
      href: '/dpr',
      badge: 'Site Logs',
      icon: ClipboardCheck,
      tone: 'teal',
      category: 'epc' as const,
    },
    {
      title: 'Inventory & Store',
      desc: 'Central warehouse stock, GRN & site issue register',
      href: '/inventory',
      badge: 'Warehouse',
      icon: Warehouse,
      tone: 'slate',
      category: 'epc' as const,
    },
    {
      title: 'Contractor RA Billing',
      desc: 'Measurement book bills, retention & TDS deductions',
      href: '/mb-bills',
      badge: 'Billing',
      icon: HardHat,
      tone: 'amber',
      category: 'epc' as const,
    },
    {
      title: 'Real Estate Unit Matrix',
      desc: 'Floor-wise builder/landowner inventory, bookings & receipts',
      href: '/sales?view=inventory',
      badge: `${stats.unitsBooked}/${stats.unitsTotal} Booked`,
      icon: Building2,
      tone: 'teal',
      category: 'finance' as const,
    },
    {
      title: 'Site Daily Payments',
      desc: 'Log daily labor, staff, vendor & petty cash payouts',
      href: '/site-payments',
      badge: formatINR(stats.sitePaymentsTotal),
      icon: Wallet,
      tone: 'sky',
      category: 'finance' as const,
    },
    {
      title: 'Finance & GST Ledger',
      desc: 'Company ledger, GST input/output & bank reconciliation',
      href: '/finance',
      badge: 'Accounts',
      icon: Landmark,
      tone: 'teal',
      category: 'finance' as const,
    },
    {
      title: 'MD Approval Center',
      desc: 'Executive sign-off queue for high-value POs & bills',
      href: '/md-approvals',
      badge: 'MD Queue',
      icon: ShieldCheck,
      tone: 'slate',
      category: 'executive' as const,
    },
  ];

  const filteredModules =
    activeTab === 'all'
      ? quickModules
      : quickModules.filter((m) => m.category === activeTab);

  const toneIconClass = (tone: string) => {
    switch (tone) {
      case 'teal':
        return 'bg-teal-50/90 border-teal-200/70 text-teal-700 group-hover:bg-teal-600 group-hover:text-white group-hover:border-teal-600';
      case 'amber':
        return 'bg-amber-50/90 border-amber-200/70 text-amber-700 group-hover:bg-amber-600 group-hover:text-white group-hover:border-amber-600';
      case 'sky':
        return 'bg-sky-50/90 border-sky-200/70 text-sky-700 group-hover:bg-sky-600 group-hover:text-white group-hover:border-sky-600';
      case 'slate':
        return 'bg-slate-100 border-slate-200 text-slate-700 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900';
      default:
        return 'bg-indigo-50/90 border-indigo-200/70 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600';
    }
  };

  const toneBorderHover = (tone: string) => {
    switch (tone) {
      case 'teal':
        return 'hover:border-teal-300 hover:shadow-[0_14px_32px_rgba(13,148,136,0.10)]';
      case 'amber':
        return 'hover:border-amber-300 hover:shadow-[0_14px_32px_rgba(217,119,6,0.10)]';
      case 'sky':
        return 'hover:border-sky-300 hover:shadow-[0_14px_32px_rgba(2,132,199,0.10)]';
      case 'slate':
        return 'hover:border-slate-400 hover:shadow-[0_14px_32px_rgba(15,23,42,0.10)]';
      default:
        return 'hover:border-indigo-300 hover:shadow-[0_14px_32px_rgba(79,70,229,0.10)]';
    }
  };

  const tabs: { id: ModuleCategory; label: string }[] = [
    { id: 'all', label: `All (${quickModules.length})` },
    { id: 'epc', label: 'EPC & Site' },
    { id: 'finance', label: 'Real Estate & Finance' },
    { id: 'executive', label: 'Executive' },
  ];

  return (
    <div className="min-h-screen bg-[#f4f6fb] p-4 text-slate-900 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Executive Hero Header */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-br from-[#0b1120] via-[#172042] to-[#0f172a] px-6 py-7 text-white shadow-xl shadow-slate-900/15 sm:px-8 sm:py-8">
          <div className="pointer-events-none absolute -top-28 -right-20 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-teal-400/15 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:20px_20px] opacity-40" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-bold tracking-[0.14em] text-indigo-300 uppercase">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  Live
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Executive Command Center
                </span>
                <span className="h-1 w-1 rounded-full bg-indigo-400/60" />
                <span className="rounded-full border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-indigo-100">
                  {role ?? 'MD'}
                </span>
              </div>

              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  UNIVERSAL ENGICON PVT LTD
                </h1>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300/90 sm:text-sm">
                  <span>Civil Construction, Infrastructure &amp; Real Estate ERP</span>
                  <span className="hidden text-slate-500 sm:inline">•</span>
                  <span className="inline-flex items-center gap-1 text-slate-300/80">
                    <Clock className="h-3.5 w-3.5 text-indigo-300" />
                    {todayLabel}
                    {lastSynced ? ` · Synced ${lastSynced}` : ''}
                  </span>
                </p>
              </div>
            </div>

            {/* Hero Quick Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/estimation"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/20 px-3.5 py-2.5 text-xs font-semibold text-indigo-100 backdrop-blur-sm transition-all hover:border-indigo-300/50 hover:bg-indigo-500/30"
              >
                <Calculator className="h-3.5 w-3.5" />
                Material Estimator
              </Link>
              <Link
                href="/md-approvals"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-all hover:border-white/25 hover:bg-white/20"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                MD Approvals
              </Link>
              <button
                type="button"
                onClick={loadCommandCenterData}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-sm transition-all hover:bg-indigo-50 active:scale-[0.98]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-indigo-600 ${
                    loading ? 'animate-spin' : ''
                  }`}
                />
                Sync Data
              </button>
            </div>
          </div>
        </div>

        {/* Modern KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Active Projects */}
          <Link
            href="/projects"
            className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
          >
            <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-indigo-500 to-indigo-600" />
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Active Projects
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
                <FolderKanban className="h-4.5 w-4.5" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {stats.projectsCount}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs font-medium text-indigo-600">
              <span>Registered in Project Master</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
          </Link>

          {/* Material Indents */}
          <Link
            href="/mr"
            className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
          >
            <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-amber-400 to-amber-600" />
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Material Indents (MR)
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100 transition-colors group-hover:bg-amber-500 group-hover:text-white">
                <ClipboardList className="h-4.5 w-4.5" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {stats.mrCount}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>
                <span className="font-bold text-slate-800">{stats.poCount}</span>{' '}
                Purchase Orders Issued
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-amber-600 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
          </Link>

          {/* Real Estate Inventory */}
          <Link
            href="/sales?view=inventory"
            className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
          >
            <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-teal-400 to-emerald-600" />
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Real Estate Inventory
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100 transition-colors group-hover:bg-teal-600 group-hover:text-white">
                <Building2 className="h-4.5 w-4.5" />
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
          </Link>

          {/* Site Daily Payments */}
          <Link
            href="/site-payments"
            className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md"
          >
            <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-sky-400 to-blue-600" />
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Site Daily Payments
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100 transition-colors group-hover:bg-sky-600 group-hover:text-white">
                <Wallet className="h-4.5 w-4.5" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-[26px]">
              {formatINR(stats.sitePaymentsTotal)}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Logged Site Disbursements</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-sky-600 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
          </Link>
        </div>

        {/* Executive Alerts & Cash Flow Radars */}
        <div className="grid grid-cols-1 gap-6">
          <MdAlertsRadar />
          <ProjectCashFlowRadar />
        </div>

        {/* Modern Module Launcher Grid */}
        <div className="rounded-3xl border border-slate-200/80 bg-white/70 p-5 shadow-sm backdrop-blur-sm sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h2 className="text-xs font-bold tracking-[0.14em] text-slate-700 uppercase">
                ERP Modules &amp; Quick Navigation
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100/90 p-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all ${
                    activeTab === tab.id
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className={`group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 ${toneBorderHover(
                    mod.tone
                  )}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-all duration-200 ${toneIconClass(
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