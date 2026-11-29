'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  Search,
  ArrowRight,
  LayoutDashboard,
  FolderKanban,
  ShoppingCart,
  Users,
  Landmark,
  HardHat,
  Building2,
  ShieldCheck,
  X,
} from 'lucide-react';

interface SearchEntry {
  id: string;
  category: 'MODULE' | 'PROJECT' | 'PURCHASE ORDER' | 'EMPLOYEE';
  title: string;
  subtitle: string;
  href: string;
}

const STATIC_MODULES: SearchEntry[] = [
  { id: 'm-1', category: 'MODULE', title: 'Executive Command Center', subtitle: 'MD Dashboard & Margin Radar', href: '/' },
  { id: 'm-2', category: 'MODULE', title: 'MD Approval Center', subtitle: 'High-Value PO & Bill Sign-Off Queue', href: '/md-approvals' },
  { id: 'm-3', category: 'MODULE', title: 'Projects & Sites Master', subtitle: 'Active Construction & Real Estate Sites', href: '/projects' },
  { id: 'm-4', category: 'MODULE', title: 'BOQ & Estimates', subtitle: 'Sanctioned Quantities & Rates', href: '/boq' },
  { id: 'm-5', category: 'MODULE', title: 'Material Requests (MR)', subtitle: 'Site Indents & Approvals', href: '/mr' },
  { id: 'm-6', category: 'MODULE', title: 'Purchase Orders (PO)', subtitle: 'Vendor POs & GST Calculations', href: '/po' },
  { id: 'm-7', category: 'MODULE', title: 'Central Store & GRN', subtitle: 'Goods Receipt & Stock Sync', href: '/grn' },
  { id: 'm-8', category: 'MODULE', title: 'Inventory Stock', subtitle: 'Warehouse & Site Material Balance', href: '/inventory' },
  { id: 'm-9', category: 'MODULE', title: 'Contractor RA Billing', subtitle: 'Measurement Book & TDS/Retention', href: '/mb-bills' },
  { id: 'm-10', category: 'MODULE', title: 'Real Estate Sales Matrix', subtitle: 'Unit Bookings, Receipts & CLP', href: '/sales' },
  { id: 'm-11', category: 'MODULE', title: 'Finance & GST Ledger', subtitle: 'Vendor Payments & Tax Ledger', href: '/finance' },
  { id: 'm-12', category: 'MODULE', title: 'Bank & Treasury', subtitle: 'Corporate Bank Balances & Cashflow', href: '/bank' },
  { id: 'm-13', category: 'MODULE', title: 'HR & Payroll Master', subtitle: 'Staff Onboarding, Payroll & Muster', href: '/hr' },
  { id: 'm-14', category: 'MODULE', title: 'IT Provisioning Desk', subtitle: 'Employee Credentials & Access', href: '/it-provisioning' },
];

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [liveEntries, setLiveEntries] = useState<SearchEntry[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function fetchLiveRecords() {
      try {
        const [projRes, poRes, empRes] = await Promise.all([
          supabase.from('projects').select('id, name, location, status').limit(20),
          supabase.from('purchase_orders').select('id, po_number, vendor_name, total_amount').limit(25),
          supabase.from('employees').select('id, emp_code, full_name, assigned_site').limit(25),
        ]);

        if (!active) return;
        const dynamic: SearchEntry[] = [];

        if (!projRes.error && Array.isArray(projRes.data)) {
          projRes.data.forEach((p: Record<string, unknown>) => {
            dynamic.push({
              id: `proj-${String(p.id)}`,
              category: 'PROJECT',
              title: String(p.name || 'Project'),
              subtitle: `${String(p.location || 'Site')} • ${String(p.status || 'ACTIVE')}`,
              href: '/projects',
            });
          });
        }

        if (!poRes.error && Array.isArray(poRes.data)) {
          poRes.data.forEach((po: Record<string, unknown>) => {
            dynamic.push({
              id: `po-${String(po.id)}`,
              category: 'PURCHASE ORDER',
              title: `${String(po.po_number || 'PO')} — ${String(po.vendor_name || 'Vendor')}`,
              subtitle: `Amount: ₹${Number(po.total_amount || 0).toLocaleString('en-IN')}`,
              href: '/po',
            });
          });
        }

        if (!empRes.error && Array.isArray(empRes.data)) {
          empRes.data.forEach((emp: Record<string, unknown>) => {
            dynamic.push({
              id: `emp-${String(emp.id)}`,
              category: 'EMPLOYEE',
              title: `${String(emp.full_name || 'Staff')} (${String(emp.emp_code || '')})`,
              subtitle: `Posted at ${String(emp.assigned_site || 'Head Office')}`,
              href: '/hr?tab=MASTER',
            });
          });
        }

        setLiveEntries(dynamic);
      } catch {
        setLiveEntries([]);
      }
    }

    fetchLiveRecords();
    return () => {
      active = false;
    };
  }, [open]);

  const results = useMemo(() => {
    const all = [...STATIC_MODULES, ...liveEntries];
    if (!query.trim()) return all.slice(0, 12);
    const q = query.toLowerCase();
    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [liveEntries, query]);

  const getIcon = (cat: SearchEntry['category']) => {
    switch (cat) {
      case 'PROJECT':
        return <FolderKanban className="h-4 w-4 text-sky-600" />;
      case 'PURCHASE ORDER':
        return <ShoppingCart className="h-4 w-4 text-amber-600" />;
      case 'EMPLOYEE':
        return <Users className="h-4 w-4 text-emerald-600" />;
      default:
        return <LayoutDashboard className="h-4 w-4 text-slate-600" />;
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Global Spotlight Search (Ctrl + K)"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border border-sky-700 bg-sky-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_4px_0_#0369a1] transition hover:bg-sky-700 print:hidden"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Quick Search</span>
        <kbd className="rounded bg-sky-800 px-1.5 py-0.5 font-mono text-[10px]">Ctrl+K</kbd>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 backdrop-blur-xs print:hidden">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          <Search className="h-5 w-5 text-sky-600 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search PO number, Project, Staff, or ERP Module..."
            className="w-full text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">
              Koi matching record nahi mila.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  setQuery('');
                  router.push(item.href);
                }}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-sky-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                    {getIcon(item.category)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-500">{item.subtitle}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-600">
                    {item.category}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </div>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] font-semibold text-slate-500">
          <span className="flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-600" />
            UNIVERSAL ENGICON PVT LTD • Spotlight Navigator
          </span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}