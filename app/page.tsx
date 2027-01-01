'use client';
import { ResumeWorkButton } from "@/components/ResumeWorkButton";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import DashboardAlerts from '@/components/DashboardAlerts';
import DashboardUserDirectory from '@/components/DashboardUserDirectory';
import { createClient } from '@/lib/supabase/client';
import {
  Building2,
  ShoppingCart,
  Warehouse,
  FileDiff,
  FlaskConical,
  Wrench,
  Banknote,
  HardHat,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

export default function CommandCenterPage() {
  const supabase = createClient();
  const [role, setRole] = useState<string>('');
  const [stats, setStats] = useState({
    projects: 0,
    purchaseOrders: 0,
    vendors: 0,
    variations: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadSummary = async () => {
    setLoading(true);
    try {
      const [projRes, poRes, vendRes, voRes] = await Promise.all([
        supabase.from('projects').select('id', { count: 'exact', head: true }),
        supabase.from('purchase_orders').select('id', { count: 'exact', head: true }),
        supabase.from('vendors').select('id', { count: 'exact', head: true }),
        supabase.from('variation_orders').select('id', { count: 'exact', head: true }),
      ]);

      setStats({
        projects: projRes.count ?? 0,
        purchaseOrders: poRes.count ?? 0,
        vendors: vendRes.count ?? 0,
        variations: voRes.count ?? 0,
      });
    } catch {
      // ignore if any table is missing
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedRole = localStorage.getItem('erp_role') || '';
      setRole(storedRole);
    }
    loadSummary();
  }, []);

  const quickModules = [
    {
      title: 'Purchase Orders (PO)',
      desc: 'HSN/Freight split, 3-Way Match, Short-Close & A4 Print',
      href: '/po',
      icon: ShoppingCart,
    },
    {
      title: 'Store GRN & Issues',
      desc: 'PO receipts (101), RTV Debit Notes (122) & Issues (201/221)',
      href: '/store',
      icon: Warehouse,
    },
    {
      title: 'Variation Orders / EOT',
      desc: 'Extra items, qty variations & Extension of Time claims',
      href: '/variations',
      icon: FileDiff,
    },
    {
      title: 'Quality & Lab Tests (QM)',
      desc: 'Concrete cube tests, steel tensile & QC Hold gate',
      href: '/qm',
      icon: FlaskConical,
    },
    {
      title: 'Preventive Maintenance (PM)',
      desc: 'Machinery service schedules & breakdown logs',
      href: '/maintenance',
      icon: Wrench,
    },
    {
      title: 'Cash Flow Forecast',
      desc: 'Inflows, outflows & delayed payment monitoring',
      href: '/cash-flow',
      icon: Banknote,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* 1. Header / Welcome Banner */}
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-300">
            Universal Engicon Pvt. Ltd. • Command Center
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">
            Enterprise ERP Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Active Role: <strong className="text-white">{role || 'EXECUTIVE'}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ResumeWorkButton />
          <button
            onClick={loadSummary}
            className="inline-flex w-fit items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Stats
          </button>
        </div>
      </div>

      {/* 2. Live Executive Alert Cards */}
      <DashboardAlerts />

      {/* 3. High-Level KPI Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active Projects
            </span>
            <Building2 className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-3xl font-black text-slate-900">{stats.projects}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Purchase Orders
            </span>
            <ShoppingCart className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-black text-slate-900">{stats.purchaseOrders}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Registered Vendors
            </span>
            <HardHat className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-black text-slate-900">{stats.vendors}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Variation Orders
            </span>
            <FileDiff className="h-5 w-5 text-teal-600" />
          </div>
          <p className="mt-2 text-3xl font-black text-slate-900">{stats.variations}</p>
        </div>
      </div>

      {/* 4. Active ERP Users Directory (User ID, Phone, Department & Designation) */}
      <div className="mb-6">
        <DashboardUserDirectory />
      </div>

      {/* 5. Quick Access Module Grid */}
      <div>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-600">
          Quick Module Access
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
              >
                <div>
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white group-hover:bg-indigo-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-800">
                    {mod.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{mod.desc}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-indigo-700">
                  Open Module
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
