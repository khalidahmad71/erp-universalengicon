
import ProjectMarginRadar from '@/components/ProjectMarginRadar';'use client';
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
      icon: <FolderKanban className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'Material Requests (MR)',
      desc: 'Raise site material indents linked to projects',
      href: '/mr',
      badge: `${stats.mrCount} Indents`,
      icon: <ClipboardList className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'Purchase Orders (PO)',
      desc: 'Convert approved MRs into GST purchase orders',
      href: '/po',
      badge: `${stats.poCount} Orders`,
      icon: <ShoppingCart className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'Real Estate Unit Matrix',
      desc: 'Floor-wise builder/landowner inventory, bookings & receipts',
      href: '/sales?view=inventory',
      badge: `${stats.unitsBooked}/${stats.unitsTotal} Booked`,
      icon: <Building2 className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'Site Daily Payments',
      desc: 'Log daily labor, staff, vendor & petty cash payouts',
      href: '/site-payments',
      badge: formatINR(stats.sitePaymentsTotal),
      icon: <Wallet className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'MD Approval Center',
      desc: 'Executive sign-off queue for high-value POs & bills',
      href: '/md-approvals',
      badge: 'MD Queue',
      icon: <ShieldCheck className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'BOQ & Estimates',
      desc: 'Project bill of quantities, rates & cost tracking',
      href: '/boq',
      badge: 'Engineering',
      icon: <FileSpreadsheet className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'Daily Progress (DPR)',
      desc: 'Track daily site execution, manpower & work logs',
      href: '/dpr',
      badge: 'Site Logs',
      icon: <ClipboardCheck className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'Inventory & Store',
      desc: 'Central warehouse stock, GRN & site issue register',
      href: '/inventory',
      badge: 'Warehouse',
      icon: <Warehouse className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'Contractor RA Billing',
      desc: 'Measurement book bills, retention & TDS deductions',
      href: '/mb-bills',
      badge: 'Billing',
      icon: <HardHat className="w-5 h-5 text-amber-700" />,
    },
    {
      title: 'Finance & GST Ledger',
      desc: 'Company ledger, GST input/output & bank reconciliation',
      href: '/finance',
      badge: 'Accounts',
      icon: <Landmark className="w-5 h-5 text-amber-700" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#faf7f2] text-stone-900 p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Command Header */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-amber-700 text-xs font-extrabold uppercase tracking-widest">
              <LayoutDashboard className="w-4 h-4" />
              Executive Command Center
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight mt-1">
              UNIVERSAL ENGICON PVT LTD — Enterprise ERP
            </h1>
            <p className="text-xs text-stone-600 mt-1">
              Civil Construction, Infrastructure &amp; Real Estate Operations • Signed in as{' '}
              <span className="font-extrabold text-stone-900">{role ?? 'MD'}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={loadCommandCenterData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-[#faf7f2] text-xs font-extrabold uppercase shadow-[0_3px_0_#44403c] transition-all cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Live Metrics
          </button>
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_4px_0_#e7e2d8]">
            <div className="text-xs font-bold uppercase text-stone-500">Active Projects</div>
            <div className="text-3xl font-extrabold text-stone-900 mt-1.5">
              {stats.projectsCount}
            </div>
            <div className="text-xs text-amber-700 font-semibold mt-1">
              Registered in Project Master
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_4px_0_#e7e2d8]">
            <div className="text-xs font-bold uppercase text-stone-500">Material Indents (MR)</div>
            <div className="text-3xl font-extrabold text-stone-900 mt-1.5">{stats.mrCount}</div>
            <div className="text-xs text-stone-600 font-semibold mt-1">
              {stats.poCount} Purchase Orders Issued
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_4px_0_#e7e2d8]">
            <div className="text-xs font-bold uppercase text-stone-500">Real Estate Inventory</div>
            <div className="text-3xl font-extrabold text-stone-900 mt-1.5">
              {stats.unitsBooked}{' '}
              <span className="text-base font-semibold text-stone-400">/ {stats.unitsTotal}</span>
            </div>
            <div className="text-xs text-emerald-700 font-semibold mt-1">
              Units Booked Across Projects
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_4px_0_#e7e2d8]">
            <div className="text-xs font-bold uppercase text-stone-500">Site Daily Payments</div>
            <div className="text-2xl font-extrabold text-stone-900 mt-2">
              {formatINR(stats.sitePaymentsTotal)}
            </div>
            <div className="text-xs text-stone-600 font-semibold mt-1">
              Total Logged Site Disbursements
            </div>
          </div>
        </div>

        {/* High-Contrast Embossed Module Launcher Cards */}
        <div>
          <h2 className="text-xs font-extrabold uppercase tracking-widest text-stone-600 mb-3">
            ERP Modules &amp; Quick Navigation
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {quickModules.map((mod) => (
              <Link
                key={mod.href}
                href={mod.href}
                className="group bg-white hover:bg-[#fdfbf7] border-2 border-stone-200 hover:border-amber-600 rounded-2xl p-5 shadow-[0_4px_0_#d6cfc2] hover:shadow-[0_6px_0_#b45309] hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-[#f4efe6] group-hover:bg-amber-100 border border-stone-200 flex items-center justify-center transition-colors">
                      {mod.icon}
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#f4efe6] group-hover:bg-stone-900 group-hover:text-[#faf7f2] text-stone-800 text-[11px] font-extrabold transition-colors">
                      {mod.badge}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-stone-900 group-hover:text-amber-800 mt-4 flex items-center justify-between">
                    <span>{mod.title}</span>
                    <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-amber-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </h3>
                  <p className="text-xs text-stone-600 mt-1 leading-relaxed">{mod.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}