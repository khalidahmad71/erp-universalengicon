'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ROLE_ALLOWED_ROUTES, type ErpRole } from '@/lib/rbac';
import { ShieldCheck, Database, RefreshCw, Users, Laptop, LifeBuoy } from 'lucide-react';

export default function SystemHealthPage() {
  const [counts, setCounts] = useState({
    profiles: 0,
    itAssets: 0,
    itTicketsOpen: 0,
    projects: 0,
    receipts: 0,
    ledger: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadHealth = async () => {
    setLoading(true);
    const [p, a, t, pr, rc, lg] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('it_assets').select('id', { count: 'exact', head: true }),
      supabase.from('it_support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'OPEN'),
      supabase.from('projects').select('id', { count: 'exact', head: true }),
      supabase.from('customer_receipts').select('id', { count: 'exact', head: true }),
      supabase.from('finance_ledger').select('id', { count: 'exact', head: true }),
    ]);

    setCounts({
      profiles: p.count || 0,
      itAssets: a.count || 0,
      itTicketsOpen: t.count || 0,
      projects: pr.count || 0,
      receipts: rc.count || 0,
      ledger: lg.count || 0,
    });
    setLoading(false);
  };

  useEffect(() => {
    loadHealth();
  }, []);

  const roles = Object.keys(ROLE_ALLOWED_ROUTES) as ErpRole[];

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-slate-900 text-white rounded-xl shadow-sm">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
                System Health &amp; RBAC Permission Matrix
              </h1>
              <p className="text-xs md:text-sm text-slate-500">
                UNIVERSAL ENGICON PVT LTD • Live Supabase Table Counts &amp; Role Access Audit (`lib/rbac.ts`)
              </p>
            </div>
          </div>
          <button onClick={loadHealth} className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500"><Users className="w-3.5 h-3.5" /> Active Users</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{counts.profiles}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500"><Laptop className="w-3.5 h-3.5" /> IT Assets</div>
            <div className="text-2xl font-extrabold text-indigo-700 mt-1">{counts.itAssets}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500"><LifeBuoy className="w-3.5 h-3.5" /> Open Tickets</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{counts.itTicketsOpen}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">Projects</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{counts.projects}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">Receipts</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{counts.receipts}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">Ledger Rows</div>
            <div className="text-2xl font-extrabold text-sky-700 mt-1">{counts.ledger}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-700" />
            <h2 className="text-sm font-extrabold uppercase text-slate-900">
              Live RBAC Role-Permission Matrix (Read-Only)
            </h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 border-b font-bold uppercase text-slate-600">
              <tr>
                <th className="py-3 px-4 w-56">ERP Role</th>
                <th className="py-3 px-4">Allowed Routes / Modules</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {roles.map((r) => (
                <tr key={r} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">{r}</td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(ROLE_ALLOWED_ROUTES[r] || []).length === 0 ? (
                        <span className="text-slate-400 italic">No access (Pending)</span>
                      ) : (
                        (ROLE_ALLOWED_ROUTES[r] || []).map((route) => (
                          <span key={route} className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] font-semibold text-slate-700">
                            {route === '*' ? 'ALL ROUTES (*)' : route}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}