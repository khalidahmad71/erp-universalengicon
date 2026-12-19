'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  AlertTriangle,
  ShieldAlert,
  Clock,
  Scale,
  ShoppingCart,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';

interface AlertItem {
  id: string;
  category: 'BG_EXPIRY' | 'WO_APPROVAL' | 'WASTAGE' | 'PO_PENDING';
  severity: 'HIGH' | 'MEDIUM';
  title: string;
  subtitle: string;
  href: string;
  meta: string;
}

export default function MdAlertsRadar() {
  const supabase = createClient();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAlerts = async () => {
    setLoading(true);
    const collected: AlertItem[] = [];

    try {
      const today = new Date();
      const in60Days = new Date();
      in60Days.setDate(today.getDate() + 60);
      const in60Iso = in60Days.toISOString().slice(0, 10);

      const [bgRes, woRes, reconRes, poRes] = await Promise.all([
        supabase
          .from('bank_guarantees')
          .select('id, bg_number, bank_name, amount, expiry_date, status')
          .lte('expiry_date', in60Iso)
          .neq('status', 'RELEASED')
          .limit(5),
        supabase
          .from('epc_subcontracts')
          .select('id, wo_number, subcontractor_name, project_name, contract_value, status')
          .eq('status', 'PENDING_MD_APPROVAL')
          .limit(5),
        supabase
          .from('epc_material_reconciliation')
          .select('id, project_name, material_name, wastage_pct, permissible_wastage_pct, status')
          .in('status', ['EXCESS_ALERT', 'UNDER_INVESTIGATION'])
          .limit(5),
        supabase
          .from('purchase_orders')
          .select('id, po_number, vendor_name, total_amount, status')
          .in('status', ['PENDING', 'PENDING_APPROVAL', 'SUBMITTED'])
          .limit(5),
      ]);

      // 1. BG / EMD Expiry
      if (Array.isArray(bgRes.data)) {
        bgRes.data.forEach((bg: { id: string | number; bg_number?: string; bank_name?: string; expiry_date?: string }) => {
          const isExpired = bg.expiry_date && bg.expiry_date < today.toISOString().slice(0, 10);
          collected.push({
            id: `bg-${bg.id}`,
            category: 'BG_EXPIRY',
            severity: isExpired ? 'HIGH' : 'MEDIUM',
            title: `BG/EMD ${isExpired ? 'Expired' : 'Expiring Soon'}: ${bg.bg_number || bg.id}`,
            subtitle: bg.bank_name || 'Bank Guarantee Register',
            href: '/bank-guarantees',
            meta: bg.expiry_date ? `Expiry: ${bg.expiry_date}` : 'Check Date',
          });
        });
      }

      // 2. Sub-Contract WOs Pending MD Approval
      if (Array.isArray(woRes.data)) {
        woRes.data.forEach((wo: { id: string; wo_number?: string; subcontractor_name?: string; project_name?: string; contract_value?: number }) => {
          collected.push({
            id: `wo-${wo.id}`,
            category: 'WO_APPROVAL',
            severity: 'MEDIUM',
            title: `WO Pending Approval: ${wo.wo_number}`,
            subtitle: `${wo.subcontractor_name || 'Contractor'} • ${wo.project_name || ''}`,
            href: '/subcontracts',
            meta: `₹${Number(wo.contract_value || 0).toLocaleString('en-IN')}`,
          });
        });
      }

      // 3. Material Wastage Alerts
      if (Array.isArray(reconRes.data)) {
        reconRes.data.forEach((r: { id: string; project_name?: string; material_name?: string; wastage_pct?: number; permissible_wastage_pct?: number }) => {
          collected.push({
            id: `recon-${r.id}`,
            category: 'WASTAGE',
            severity: 'HIGH',
            title: `Excess Wastage: ${r.material_name}`,
            subtitle: r.project_name || 'EPC Site Audit',
            href: '/reconciliation',
            meta: `${r.wastage_pct}% (Norm: ${r.permissible_wastage_pct}%)`,
          });
        });
      }

      // 4. Pending POs
      if (Array.isArray(poRes.data)) {
        poRes.data.forEach((po: { id: string | number; po_number?: string; vendor_name?: string; total_amount?: number }) => {
          collected.push({
            id: `po-${po.id}`,
            category: 'PO_PENDING',
            severity: Number(po.total_amount || 0) >= 500000 ? 'HIGH' : 'MEDIUM',
            title: `PO Pending Approval: ${po.po_number || po.id}`,
            subtitle: po.vendor_name || 'Vendor Purchase Order',
            href: '/po',
            meta: `₹${Number(po.total_amount || 0).toLocaleString('en-IN')}`,
          });
        });
      }
    } catch {
      // Gracefully keep collected alerts
    } finally {
      setAlerts(collected);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const getIcon = (cat: AlertItem['category']) => {
    switch (cat) {
      case 'BG_EXPIRY':
        return <Clock className="h-4 w-4 text-amber-600" />;
      case 'WO_APPROVAL':
        return <ShieldAlert className="h-4 w-4 text-indigo-600" />;
      case 'WASTAGE':
        return <Scale className="h-4 w-4 text-rose-600" />;
      case 'PO_PENDING':
        return <ShoppingCart className="h-4 w-4 text-sky-600" />;
    }
  };

  const highCount = alerts.filter((a) => a.severity === 'HIGH').length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight text-slate-900">
              Executive Alerts &amp; Exception Radar
            </h2>
            <p className="text-[11px] font-medium text-slate-500">
              Live red-flags: BG/EMD expiry, pending approvals &amp; wastage norms
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {highCount > 0 && (
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
              {highCount} Critical
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
            {alerts.length} Total
          </span>
          <button
            type="button"
            onClick={loadAlerts}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            Scan
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-6 text-center text-xs font-semibold text-slate-400">
          Scanning ERP modules for exceptions...
        </div>
      ) : alerts.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 py-5 text-xs font-bold text-teal-800">
          <CheckCircle2 className="h-4 w-4" />
          All clear! No pending approvals, expiring BGs, or excess wastage alerts right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {alerts.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={`group flex items-center justify-between gap-3 rounded-xl border p-3.5 transition hover:shadow-sm ${
                item.severity === 'HIGH'
                  ? 'border-rose-200 bg-rose-50/50 hover:border-rose-400'
                  : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/40'
              }`}
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 shrink-0">{getIcon(item.category)}</div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900 group-hover:text-indigo-700">
                    {item.title}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    item.severity === 'HIGH'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-white text-slate-700 ring-1 ring-slate-200'
                  }`}
                >
                  {item.meta}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}