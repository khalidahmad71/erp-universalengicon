'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import {
  LayoutDashboard,
  FolderKanban,
  FileSpreadsheet,
  ClipboardCheck,
  ShoppingCart,
  PackageCheck,
  Warehouse,
  HardHat,
  FileText,
  Building2,
  Building,
  Landmark,
  Wallet,
  ShieldCheck,
  History,
  Users,
  Truck,
  ChevronDown,
  ChevronRight,
  LogOut,
  UserCheck,
  Scale,
} from 'lucide-react';
import { canAccessRoute, clearErpRoleCookieClient, type ErpRole } from '@/lib/rbac';
import { clearErpRoleSession, getClientErpRole } from '@/lib/erp-session';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface NavSubItem {
  label: string;
  href: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  children?: NavSubItem[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Command Center',
    href: '/',
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    label: 'Projects & Sites',
    href: '/projects',
    icon: <FolderKanban className="w-4 h-4" />,
  },
  {
    label: 'MD Approval Center',
    href: '/md-approvals',
    icon: <ShieldCheck className="w-4 h-4" />,
  },
  {
    label: 'BOQ & Estimates',
    href: '/boq',
    icon: <FileSpreadsheet className="w-4 h-4" />,
  },
  {
    label: 'Daily Progress (DPR)',
    href: '/dpr',
    icon: <ClipboardCheck className="w-4 h-4" />,
  },
  {
    label: 'Material Requests (MR)',
    href: '/mr',
    icon: <ClipboardCheck className="w-4 h-4" />,
  },
  {
    label: 'Purchase Orders (PO)',
    href: '/po',
    icon: <ShoppingCart className="w-4 h-4" />,
  },
  {
    label: 'Central Store & GRN',
    href: '/grn',
    icon: <PackageCheck className="w-4 h-4" />,
  },
  {
    label: 'Inventory Stock',
    href: '/inventory',
    icon: <Warehouse className="w-4 h-4" />,
  },
  {
    label: 'Contractor RA Billing',
    href: '/billing',
    icon: <HardHat className="w-4 h-4" />,
  },
  {
    label: 'Client RA Invoicing',
    href: '/ra',
    icon: <FileText className="w-4 h-4" />,
  },
  {
    label: 'Site Daily Payments',
    href: '/site-payments',
    icon: <Wallet className="w-4 h-4" />,
  },
  {
    label: 'Real Estate Sales',
    href: '/sales',
    icon: <Building2 className="w-4 h-4" />,
    children: [
      { label: 'Unit Matrix & Receipts', href: '/sales' },
      { label: 'CLP Milestones', href: '/milestones' },
      { label: 'Ind AS 115 & RERA Gate', href: '/revenue-recognition' },
      { label: 'Land Register & EPC BG', href: '/contracts-epc' },
    ],
  },
  {
    label: 'Bank & Treasury',
    href: '/bank',
    icon: <Building className="w-4 h-4" />,
  },
  {
    label: 'Finance & GST Ledger',
    href: '/finance',
    icon: <Landmark className="w-4 h-4" />,
  },
  {
    label: 'Accounting Rules Master',
    href: '/accounting-rules',
    icon: <Scale className="w-4 h-4" />,
  },
  {
    label: 'Plant & Machinery',
    href: '/machinery',
    icon: <Truck className="w-4 h-4" />,
  },
  {
    label: 'HR & Payroll',
    href: '/hr',
    icon: <Users className="w-4 h-4" />,
    children: [
      { label: 'Staff Onboarding & Code', href: '/hr?tab=onboarding' },
      { label: 'Employee Master Data', href: '/hr?tab=master' },
      { label: 'Labor Muster Roll', href: '/hr?tab=muster' },
      { label: 'Offer & Appointment Letters', href: '/hr?tab=letters' },
      { label: 'Monthly Payroll & Statutory', href: '/hr?tab=payroll' },
      { label: 'HR & IT Provisioning Gate', href: '/hr-provisioning' },
    ],
  },
  {
    label: 'System Audit Logs',
    href: '/audit-logs',
    icon: <History className="w-4 h-4" />,
  },
];

function checkRouteAllowed(role: ErpRole | null, href: string): boolean {
  if (!role) return false;
  const baseHref = href.split('?')[0];

  if (role === 'MD' || role === 'ADMIN') return true;

  if (baseHref === '/hr' || baseHref === '/hr-provisioning' || baseHref === '/it-provisioning') {
    return canAccessRoute(role, '/hr') || canAccessRoute(role, '/hr-provisioning');
  }
  if (baseHref === '/accounting-rules' || baseHref === '/revenue-recognition') {
    return canAccessRoute(role, '/finance');
  }
  if (baseHref === '/milestones' || baseHref === '/contracts-epc') {
    return canAccessRoute(role, '/sales') || canAccessRoute(role, '/contracts-epc');
  }
  if (baseHref === '/billing' || baseHref === '/mb-bills' || baseHref === '/ra') {
    return canAccessRoute(role, '/ra') || canAccessRoute(role, '/contractor-bills');
  }
  if (baseHref === '/bank') {
    return canAccessRoute(role, '/finance');
  }

  return canAccessRoute(role, baseHref);
}

export default function Sidebar() {
  const pathname = usePathname();
  const [role, setRole] = useState<ErpRole | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Real Estate Sales': true,
    'HR & Payroll': true,
  });

  useEffect(() => {
    setRole(getClientErpRole());
  }, [pathname]);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore signOut network errors
    }
    clearErpRoleSession();
    clearErpRoleCookieClient();
    setRole(null);
    window.location.href = '/login';
  };

  const visibleItems = NAV_ITEMS.filter((item) => {
    const parentAllowed = checkRouteAllowed(role, item.href);
    const anyChildAllowed = item.children
      ? item.children.some((c) => checkRouteAllowed(role, c.href))
      : false;
    return parentAllowed || anyChildAllowed;
  });

  return (
    <aside className="w-72 h-screen sticky top-0 shrink-0 bg-slate-100 text-slate-800 border-r border-slate-300 flex flex-col justify-between overflow-hidden select-none shadow-lg">
      {/* Header */}
      <div className="p-5 border-b border-slate-300 bg-gradient-to-r from-slate-200 via-sky-50 to-slate-100 shrink-0">
        <div className="text-[11px] font-extrabold tracking-widest text-sky-700 uppercase">
          Enterprise ERP Portal
        </div>
        <div className="text-base font-black text-slate-900 tracking-tight mt-0.5">
          UNIVERSAL ENGICON PVT. LTD.
        </div>
        <div className="mt-3 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-sky-200 shadow-[0_2px_0_#cbd5e1]">
          <UserCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span className="text-xs font-bold text-slate-700 truncate">
            Role: {role ?? 'Authenticating...'}
          </span>
        </div>
      </div>

      {/* Navigation Buttons */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-2">
        {visibleItems.map((item) => {
          const isOpen = !!openGroups[item.label];

          const visibleChildren = item.children
            ? item.children.filter((sub) => checkRouteAllowed(role, sub.href))
            : undefined;

          const isActive =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`) ||
            (visibleChildren &&
              visibleChildren.some((c) => pathname === c.href.split('?')[0]));

          if (visibleChildren && visibleChildren.length > 0) {
            return (
              <div key={item.label} className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(item.label)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold border transition-all duration-150 ${
                    isActive
                      ? 'bg-sky-600 text-white border-sky-700 shadow-[0_3px_0_#0369a1]'
                      : 'bg-white text-slate-700 border-slate-300 shadow-[0_3px_0_#cbd5e1] hover:bg-sky-100 hover:border-sky-400 hover:text-sky-900 active:translate-y-0.5'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>

                {isOpen && (
                  <div className="pl-4 space-y-1.5 border-l-2 border-sky-300 ml-3">
                    {visibleChildren.map((sub) => {
                      const subBase = sub.href.split('?')[0];
                      const subActive = pathname === subBase && !sub.href.includes('?');
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          className={`block px-3 py-2 rounded-lg text-xs font-bold border transition-all duration-150 ${
                            subActive
                              ? 'bg-sky-600 text-white border-sky-700 shadow-[0_2px_0_#0369a1]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 shadow-[0_2px_0_#cbd5e1] hover:bg-sky-100 hover:border-sky-400 hover:text-sky-900'
                          }`}
                        >
                          {sub.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <Link
              key={`${item.label}-${item.href}`}
              href={item.href}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold border transition-all duration-150 ${
                isActive
                  ? 'bg-sky-600 text-white border-sky-700 shadow-[0_3px_0_#0369a1]'
                  : 'bg-white text-slate-700 border-slate-300 shadow-[0_3px_0_#cbd5e1] hover:bg-sky-100 hover:border-sky-400 hover:text-sky-900 active:translate-y-0.5'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sign Out Button */}
      <div className="p-4 border-t border-slate-300 bg-slate-200/70 shrink-0">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 shadow-[0_3px_0_#fda4af] font-extrabold text-xs uppercase tracking-wider transition-all"
        >
          <LogOut className="w-4 h-4" />
          Switch Role / Sign Out
        </button>
      </div>
    </aside>
  );
}