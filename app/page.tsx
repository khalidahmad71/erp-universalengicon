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
      accent: 'blue',
    },
    {
      title: 'Material Requests (MR)',
      desc: 'Raise site material indents linked to projects',
      href: '/mr',
      badge: `${stats.mrCount} Indents`,
      icon: ClipboardList,
      accent: 'blue',
    },
    {
      title: 'Purchase Orders (PO)',
      desc: 'Convert approved MRs into GST purchase orders',
      href: '/po',
      badge: `${stats.poCount} Orders`,
      icon: ShoppingCart,
      accent: 'blue',
    },
    {
      title: 'Real Estate Unit Matrix',
      desc: 'Floor-wise builder/landowner inventory, bookings & receipts',
      href: '/sales?view=inventory',
      badge: `${stats.unitsBooked}/${stats.unitsTotal} Booked`,
      icon: Building2,
      accent: 'emerald',
    },
    {
      title: 'Site Daily Payments',
      desc: 'Log daily labor, staff, vendor & petty cash payouts',
      href: '/site-payments',
      badge: formatINR(stats.sitePaymentsTotal),
      icon: Wallet,
      accent: 'blue',
    },
    {
      title: 'MD Approval Center',
      desc: 'Executive sign-off queue for high-value POs & bills',
      href: '/md-approvals',
      badge: 'MD Queue',
      icon: ShieldCheck,
      accent: 'slate',
    },
    {
      title: 'BOQ & Estimates',
      desc: 'Project bill of quantities, rates & cost tracking',
      href: '/boq',
      badge: 'Engineering',
      icon: FileSpreadsheet,
      accent: 'blue',
    },
    {
      title: 'Daily Progress (DPR)',
      desc: 'Track daily site execution, manpower & work logs',
      href: '/dpr',
      badge: 'Site Logs',
      icon: ClipboardCheck,
      accent: 'blue',
    },
    {
      title: 'Inventory & Store',
      desc: 'Central warehouse stock, GRN & site issue register',
      href: '/inventory',
      badge: 'Warehouse',
      icon: Warehouse,
      accent: 'slate',
    },
    {
      title: 'Contractor RA Billing',
      desc: 'Measurement book bills, retention & TDS deductions',
      href: '/mb-bills',
      badge: 'Billing',
      icon: HardHat,
      accent: 'blue',
    },
    {
      title: 'Finance & GST Ledger',
      desc: 'Company ledger, GST input/output & bank reconciliation',
      href: '/finance',
      badge: 'Accounts',
      icon: Landmark,
      accent: 'emerald',
    },
  ];

  const getIconStyles = (accent: string) => {
    if (accent === 'emerald') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/70 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600';
    }
    if (accent === 'slate') {
      return 'bg-slate-100 text-slate-700 border-slate-200 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900';
    }
    return 'bg-[#eef6ff] text-[#0a6ed1] border-[#cde4fb] group-hover:bg-[#0a6ed1] group-hover:text-white group-hover:border-[#0a6ed1]';
  };

  return (
    <div className="min-h-screen bg-[#f5f6f8] text-[#1d2d3e] p-5 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* SAP Fiori Shell Command Header */}
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0a6ed1]">
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Executive Command Center</span>
            </div>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Universal Engicon Pvt. Ltd. — Enterprise ERP
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Civil Construction, Infrastructure &amp; Real Estate Operations • Role:{' '}
              <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-800">
                {role ?? 'MD'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={loadCommandCenterData}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0a6ed1] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0854a0] active:scale-[0.99] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Live Metrics</span>
          </button>
        </div>

        {/* SAP Data-Dense KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-sm">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-[#0a6ed1]" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Projects
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {stats.projectsCount}
            </p>
            <p className="mt-1 text-xs font-medium text-[#0a6ed1]">
              Registered in Project Master
            </p>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-sm">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-slate-700" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Material Indents (MR)
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {stats.mrCount}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500">
              {stats.poCount} Purchase Orders Issued
            </p>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-sm">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-emerald-600" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Real Estate Inventory
            </p>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-3xl font-bold tracking-tight text-slate-900">
                {stats.unitsBooked}
              </span>
              <span className="text-sm font-medium text-slate-400">
                / {stats.unitsTotal}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${bookedPct}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-emerald-700">
                {bookedPct}%
              </span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-sm">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-amber-500" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Site Daily Payments
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              {formatINR(stats.sitePaymentsTotal)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500">
              Total Logged Site Disbursements
            </p>
          </div>
        </div>

        {/* SAP Fiori Launchpad Tile Grid */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
              ERP Applications &amp; Quick Launch
            </h2>
            <span className="text-[11px] font-medium text-slate-400">
              {quickModules.length} Modules Active
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quickModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#0a6ed1]/50 hover:shadow-[0_6px_16px_rgba(15,23,42,0.07)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${getIconStyles(
                          mod.accent
                        )}`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 transition-colors group-hover:bg-[#eef6ff] group-hover:text-[#0a6ed1]">
                        {mod.badge}
                      </span>
                    </div>

                    <h3 className="mt-4 flex items-center justify-between text-sm font-bold text-slate-900 group-hover:text-[#0a6ed1]">
                      <span className="truncate">{mod.title}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0a6ed1]" />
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