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
  Users,
  ChevronDown,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

export default function CommandCenterPage() {
  const supabase = createClient();
  const [role, setRole] = useState<string>('');
  const [showUserDirectory, setShowUserDirectory] = useState(false);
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

  const kpiCards = [
    {
      label: 'Active Projects',
      value: stats.projects,
      icon: Building2,
      borderBottom: 'border-b-indigo-500',
      hoverBorder: 'hover:border-indigo-400',
      iconBg: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white',
      glow: 'hover:shadow-[0_12px_24px_-6px_rgba(79,70,229,0.28)]',
      tag: 'EPC & Real Estate',
    },
    {
      label: 'Purchase Orders',
      value: stats.purchaseOrders,
      icon: ShoppingCart,
      borderBottom: 'border-b-emerald-500',
      hoverBorder: 'hover:border-emerald-400',
      iconBg: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white',
      glow: 'hover:shadow-[0_12px_24px_-6px_rgba(16,185,129,0.28)]',
      tag: 'Procurement',
    },
    {
      label: 'Registered Vendors',
      value: stats.vendors,
      icon: HardHat,
      borderBottom: 'border-b-amber-500',
      hoverBorder: 'hover:border-amber-400',
      iconBg: 'bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white',
      glow: 'hover:shadow-[0_12px_24px_-6px_rgba(245,158,11,0.28)]',
      tag: 'Suppliers & Sub-Con',
    },
    {
      label: 'Variation Orders',
      value: stats.variations,
      icon: FileDiff,
      borderBottom: 'border-b-teal-500',
      hoverBorder: 'hover:border-teal-400',
      iconBg: 'bg-teal-50 text-teal-600 group-hover:bg-teal-600 group-hover:text-white',
      glow: 'hover:shadow-[0_12px_24px_-6px_rgba(20,184,166,0.28)]',
      tag: 'EOT & Claims',
    },
  ];

  const quickModules = [
    {
      title: 'Purchase Orders (PO)',
      desc: 'HSN/Freight split, 3-Way Match, Short-Close & A4 Print',
      href: '/po',
      icon: ShoppingCart,
      iconStyle: 'bg-indigo-600 text-white group-hover:bg-indigo-700',
      hoverStyle: 'hover:border-indigo-400 hover:border-b-indigo-700 hover:shadow-[0_12px_24px_-8px_rgba(79,70,229,0.3)]',
      ctaColor: 'text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white',
    },
    {
      title: 'Store GRN & Issues',
      desc: 'PO receipts (101), RTV Debit Notes (122) & Issues (201/221)',
      href: '/store',
      icon: Warehouse,
      iconStyle: 'bg-emerald-600 text-white group-hover:bg-emerald-700',
      hoverStyle: 'hover:border-emerald-400 hover:border-b-emerald-700 hover:shadow-[0_12px_24px_-8px_rgba(16,185,129,0.3)]',
      ctaColor: 'text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white',
    },
    {
      title: 'Variation Orders / EOT',
      desc: 'Extra items, qty variations & Extension of Time claims',
      href: '/variations',
      icon: FileDiff,
      iconStyle: 'bg-teal-600 text-white group-hover:bg-teal-700',
      hoverStyle: 'hover:border-teal-400 hover:border-b-teal-700 hover:shadow-[0_12px_24px_-8px_rgba(20,184,166,0.3)]',
      ctaColor: 'text-teal-700 group-hover:bg-teal-600 group-hover:text-white',
    },
    {
      title: 'Quality & Lab Tests (QM)',
      desc: 'Concrete cube tests, steel tensile & QC Hold gate',
      href: '/qm',
      icon: FlaskConical,
      iconStyle: 'bg-violet-600 text-white group-hover:bg-violet-700',
      hoverStyle: 'hover:border-violet-400 hover:border-b-violet-700 hover:shadow-[0_12px_24px_-8px_rgba(124,58,237,0.3)]',
      ctaColor: 'text-violet-700 group-hover:bg-violet-600 group-hover:text-white',
    },
    {
      title: 'Preventive Maintenance (PM)',
      desc: 'Machinery service schedules & breakdown logs',
      href: '/maintenance',
      icon: Wrench,
      iconStyle: 'bg-amber-600 text-white group-hover:bg-amber-700',
      hoverStyle: 'hover:border-amber-400 hover:border-b-amber-700 hover:shadow-[0_12px_24px_-8px_rgba(217,119,6,0.3)]',
      ctaColor: 'text-amber-700 group-hover:bg-amber-600 group-hover:text-white',
    },
    {
      title: 'Cash Flow Forecast',
      desc: 'Inflows, outflows & delayed payment monitoring',
      href: '/cash-flow',
      icon: Banknote,
      iconStyle: 'bg-sky-600 text-white group-hover:bg-sky-700',
      hoverStyle: 'hover:border-sky-400 hover:border-b-sky-700 hover:shadow-[0_12px_24px_-8px_rgba(2,132,199,0.3)]',
      ctaColor: 'text-sky-700 group-hover:bg-sky-600 group-hover:text-white',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/40 p-4 md:p-6">
      {/* 1. Modern Hero Banner */}
      <div className="relative mb-6 overflow-hidden rounded-2xl border border-indigo-500/30 border-b-[4px] border-b-indigo-950 bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 p-6 text-white shadow-[0_14px_30px_-10px_rgba(30,27,75,0.55)]">
        {/* Ambient Glow Orbs */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-violet-500/20 blur-3xl" />

        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Universal Engicon Pvt. Ltd. • Command Center
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight text-white md:text-3xl">
              Enterprise ERP Dashboard
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-semibold text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                Active Role: {role || 'EXECUTIVE'}
              </span>
              <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-medium text-indigo-200">
                Live Operations Sync
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ResumeWorkButton />
            <button
              onClick={loadSummary}
              className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-white/25 border-b-[3px] border-b-black/40 bg-white/10 px-4 py-2.5 text-sm font-bold text-white shadow-md backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-600 hover:border-indigo-400 hover:shadow-indigo-600/40 active:translate-y-[1px]"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh Stats
            </button>
          </div>
        </div>
      </div>

      {/* 2. Live Executive Alert Cards */}
      <DashboardAlerts />

      {/* 3. High-Level 3D KPI Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`group rounded-2xl border border-slate-200/90 border-b-[4px] ${card.borderBottom} bg-white p-5 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-1 ${card.hoverBorder} ${card.glow}`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    {card.label}
                  </span>
                  <p className="mt-2 text-3xl font-black tracking-tight text-slate-900">
                    {card.value}
                  </p>
                </div>
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-sm transition-all duration-200 group-hover:scale-110 ${card.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                <span className="text-[11px] font-semibold text-slate-400">
                  {card.tag}
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Collapsible Sub-Menu: Active ERP Users Directory */}
      <div className="mb-7">
        <button
          type="button"
          onClick={() => setShowUserDirectory((prev) => !prev)}
          className={`group flex w-full cursor-pointer items-center justify-between rounded-2xl border px-5 py-4 text-left transition-all duration-200 ${
            showUserDirectory
              ? 'border-indigo-400 border-b-[3px] border-b-indigo-900 bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white shadow-[0_10px_22px_-6px_rgba(79,70,229,0.45)]'
              : 'border-slate-200 border-b-[3px] border-b-slate-300 bg-white text-slate-800 shadow-[0_4px_10px_-2px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:border-indigo-400 hover:border-b-indigo-800 hover:bg-gradient-to-r hover:from-indigo-600 hover:to-violet-600 hover:text-white hover:shadow-[0_10px_22px_-6px_rgba(79,70,229,0.4)] active:translate-y-[1px]'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ${
                showUserDirectory
                  ? 'bg-white/20 text-white shadow-inner'
                  : 'bg-indigo-50 text-indigo-600 group-hover:bg-white/20 group-hover:text-white group-hover:scale-105'
              }`}
            >
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold tracking-wide">
                Active ERP Users Directory
              </h2>
              <p
                className={`text-xs transition-colors ${
                  showUserDirectory
                    ? 'text-indigo-100'
                    : 'text-slate-500 group-hover:text-indigo-100'
                }`}
              >
                Click to {showUserDirectory ? 'hide' : 'view'} User ID, Phone, Department &amp; Designation
              </p>
            </div>
          </div>

          <span className="flex items-center gap-2 rounded-lg bg-black/5 px-3 py-1.5 text-xs font-bold group-hover:bg-white/15">
            <span>{showUserDirectory ? 'Hide List' : 'Open List'}</span>
            {showUserDirectory ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            )}
          </span>
        </button>

        {showUserDirectory && (
          <div className="mt-3 rounded-2xl border border-indigo-200/80 border-l-4 border-l-indigo-600 bg-white p-2 shadow-md">
            <DashboardUserDirectory />
          </div>
        )}
      </div>

      {/* 5. Quick Access 3D Module Grid */}
      <div>
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-500">
            Quick Module Access
          </h2>
          <span className="text-[11px] font-semibold text-slate-400">
            {quickModules.length} Core Modules
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className={`group flex flex-col justify-between rounded-2xl border border-slate-200/90 border-b-[3px] border-b-slate-300 bg-white p-5 shadow-[0_4px_10px_-2px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-1 active:translate-y-[1px] ${mod.hoverStyle}`}
              >
                <div>
                  <div
                    className={`mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl shadow-md transition-transform duration-200 group-hover:scale-110 ${mod.iconStyle}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {mod.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {mod.desc}
                  </p>
                </div>

                <div className="mt-4 pt-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold transition-all duration-200 ${mod.ctaColor}`}
                  >
                    Open Module
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
