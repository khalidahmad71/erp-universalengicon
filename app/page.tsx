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

  const quickModules = [
    {
      title: 'Projects & Sites Master',
      desc: 'Add & manage active construction and real estate projects',
      href: '/projects',
      badge: `${stats.projectsCount} Active`,
      icon: FolderKanban,
    },
    {
      title: 'Material Requests (MR)',
      desc: 'Raise site material indents linked to projects',
      href: '/mr',
      badge: `${stats.mrCount} Indents`,
      icon: ClipboardList,
    },
    {
      title: 'Purchase Orders (PO)',
      desc: 'Convert approved MRs into GST purchase orders',
      href: '/po',
      badge: `${stats.poCount} Orders`,
      icon: ShoppingCart,
    },
    {
      title: 'Real Estate Unit Matrix',
      desc: 'Floor-wise builder/landowner inventory, bookings & receipts',
      href: '/sales?view=inventory',
      badge: `${stats.unitsBooked}/${stats.unitsTotal} Booked`,
      icon: Building2,
    },
    {
      title: 'Site Daily Payments',
      desc: 'Log daily labor, staff, vendor & petty cash payouts',
      href: '/site-payments',
      badge: formatINR(stats.sitePaymentsTotal),
      icon: Wallet,
    },
    {
      title: 'MD Approval Center',
      desc: 'Executive sign-off queue for high-value POs & bills',
      href: '/md-approvals',
      badge: 'MD Queue',
      icon: ShieldCheck,
    },
    {
      title: 'BOQ & Estimates',
      desc: 'Project bill of quantities, rates & cost tracking',
      href: '/boq',
      badge: 'Engineering',
      icon: FileSpreadsheet,
    },
    {
      title: 'Daily Progress (DPR)',
      desc: 'Track daily site execution, manpower & work logs',
      href: '/dpr',
      badge: 'Site Logs',
      icon: ClipboardCheck,
    },
    {
      title: 'Inventory & Store',
      desc: 'Central warehouse stock, GRN & site issue register',
      href: '/inventory',
      badge: 'Warehouse',
      icon: Warehouse,
    },
    {
      title: 'Contractor RA Billing',
      desc: 'Measurement book bills, retention & TDS deductions',
      href: '/mb-bills',
      badge: 'Billing',
      icon: HardHat,
    },
    {
      title: 'Finance & GST Ledger',
      desc: 'Company ledger, GST input/output & bank reconciliation',
      href: '/finance',
      badge: 'Accounts',
      icon: Landmark,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8f6f2] p-6 text-slate-900 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Top Command Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_2px_0_#e2ddd3,0_8px_20px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] text-amber-600 uppercase">
              <LayoutDashboard className="h-4 w-4" />
              Executive Command Center
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              UNIVERSAL ENGICON PVT LTD — Enterprise ERP
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Civil Construction, Infrastructure &amp; Real Estate Operations • Signed in as{' '}
              <span className="rounded bg-amber-50 px-1.5 py-0.5 font-bold text-amber-800 ring-1 ring-amber-200/80">
                {role ?? 'MD'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={loadCommandCenterData}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold tracking-wide text-amber-300 uppercase shadow-[0_3px_0_#334155] transition-all hover:bg-slate-800 active:translate-y-0.5 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Live Metrics
          </button>
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_3px_0_#e2ddd3]">
            <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Active Projects
            </div>
            <div className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {stats.projectsCount}
            </div>
            <div className="mt-1 text-xs font-semibold text-amber-600">
              Registered in Project Master
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_3px_0_#e2ddd3]">
            <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Material Indents (MR)
            </div>
            <div className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {stats.mrCount}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-500">
              {stats.poCount} Purchase Orders Issued
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_3px_0_#e2ddd3]">
            <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Real Estate Inventory
            </div>
            <div className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {stats.unitsBooked}{' '}
              <span className="text-base font-semibold text-slate-400">
                / {stats.unitsTotal}
              </span>
            </div>
            <div className="mt-1 text-xs font-semibold text-emerald-700">
              Units Booked Across Projects
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_3px_0_#e2ddd3]">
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

        {/* Polished Embossed Module Launcher Cards */}
        <div>
          <h2 className="mb-3 text-xs font-extrabold tracking-[0.14em] text-slate-500 uppercase">
            ERP Modules &amp; Quick Navigation
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quickModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_3px_0_#e2ddd3] transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-500 hover:shadow-[0_5px_0_#d97706,0_10px_20px_rgba(15,23,42,0.06)]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200/70 bg-amber-50 transition-colors group-hover:bg-amber-100">
                        <Icon className="h-5 w-5 text-amber-600" />
                      </div>
                      <span className="rounded-lg bg-[#f4f2ed] px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors group-hover:bg-slate-900 group-hover:text-amber-300">
                        {mod.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 flex items-center justify-between text-base font-bold text-slate-900 group-hover:text-amber-700">
                      <span>{mod.title}</span>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-600" />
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