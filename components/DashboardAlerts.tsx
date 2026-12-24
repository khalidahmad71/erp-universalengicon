'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  ShoppingCart,
  FlaskConical,
  Wrench,
  Banknote,
  FileDiff,
} from 'lucide-react';

export default function DashboardAlerts() {
  const supabase = createClient();
  const [counts, setCounts] = useState({
    pendingPos: 0,
    failedQm: 0,
    openPm: 0,
    delayedCash: 0,
    pendingVo: 0,
  });

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const [poRes, qmRes, pmRes, cashRes, voRes] = await Promise.all([
          supabase
            .from('purchase_orders')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'PENDING_APPROVAL'),
          supabase
            .from('qm_lab_tests')
            .select('id', { count: 'exact', head: true })
            .eq('result_status', 'FAIL_NCR'),
          supabase
            .from('pm_maintenance_logs')
            .select('id', { count: 'exact', head: true })
            .neq('status', 'COMPLETED'),
          supabase
            .from('cash_flow_entries')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'DELAYED'),
          supabase
            .from('variation_orders')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'PENDING_APPROVAL'),
        ]);

        setCounts({
          pendingPos: poRes.count ?? 0,
          failedQm: qmRes.count ?? 0,
          openPm: pmRes.count ?? 0,
          delayedCash: cashRes.count ?? 0,
          pendingVo: voRes.count ?? 0,
        });
      } catch {
        // ignore if any table is missing
      }
    };

    fetchAlerts();
  }, []);

  const cards = [
    {
      label: 'Pending PO Approvals',
      value: counts.pendingPos,
      href: '/po',
      icon: ShoppingCart,
      cls: 'border-amber-200 bg-amber-50 text-amber-900',
    },
    {
      label: 'Failed QM / NCR Tests',
      value: counts.failedQm,
      href: '/qm',
      icon: FlaskConical,
      cls: 'border-red-200 bg-red-50 text-red-900',
    },
    {
      label: 'Open Maintenance (PM)',
      value: counts.openPm,
      href: '/maintenance',
      icon: Wrench,
      cls: 'border-indigo-200 bg-indigo-50 text-indigo-900',
    },
    {
      label: 'Delayed Cash Flows',
      value: counts.delayedCash,
      href: '/cash-flow',
      icon: Banknote,
      cls: 'border-rose-200 bg-rose-50 text-rose-900',
    },
    {
      label: 'Pending VO / EOT Claims',
      value: counts.pendingVo,
      href: '/variations',
      icon: FileDiff,
      cls: 'border-teal-200 bg-teal-50 text-teal-900',
    },
  ];

  return (
    <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Link
            key={c.label}
            href={c.href}
            className={`flex items-center justify-between rounded-xl border p-4 shadow-sm transition hover:shadow-md ${c.cls}`}
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                {c.label}
              </p>
              <p className="mt-1 text-2xl font-black">{c.value}</p>
            </div>
            <Icon className="h-6 w-6 opacity-70" />
          </Link>
        );
      })}
    </div>
  );
}