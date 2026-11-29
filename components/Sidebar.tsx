'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FolderKanban,
  FileSpreadsheet,
  ClipboardCheck,
  ShoppingCart,
  PackageCheck,
  Warehouse,
  HardHat,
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
} from 'lucide-react';
import { canAccessRoute, type ErpRole } from '@/lib/rbac';
import { clearErpRoleSession, getClientErpRole } from '@/lib/erp-session';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  children?: { label: string; href: string; tab?: string }[];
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
    href: '/mb-bills',
    icon: <HardHat className="w-4 h-4" />,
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
    label: 'Plant & Machinery',
    href: '/machinery',
    icon: <Truck className="w-4 h-4" />,
  },
  {
    label: 'HR & Payroll',
    href: '/hr',
    icon: <Users className="w-4 h-4" />,
    children: [
      { label: 'Employee Master & Letters', href: '/hr?tab=MASTER', tab: 'MASTER' },
      { label: 'Staff Onboarding & IT', href: '/hr?tab=ONBOARDING', tab: 'ONBOARDING' },
      { label: 'Corporate Payroll', href: '/hr?tab=PAYROLL', tab: 'PAYROLL' },
      { label: 'Salary Advance Ledger', href: '/hr?tab=ADVANCE', tab: 'ADVANCE' },
      { label: 'Attendance & Leaves', href: '/hr?tab=ATTENDANCE', tab: 'ATTENDANCE' },
      { label: 'Contractor Labour Muster', href: '/hr?tab=MUSTER', tab: 'MUSTER' },
      { label: 'IT Provisioning Desk', href: '/it-provisioning' },
    ],
  },
  {
    label: 'System Audit Logs',
    href: '/audit-logs',
    icon: <History className="w-4 h-4" />,
  },
];

function checkRouteAllowed(role: ErpRole | null, href: string): boolean {
  if (!role) return true;
  const baseHref = href.split('?')[0];
  if (baseHref === '/projects' || baseHref === '/site-payments') {
    const allowed = canAccessRoute(role, baseHref);
    return allowed || canAccessRoute(role, '/mr') || canAccessRoute(role, '/');
  }
  return canAccessRoute(role, baseHref);
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<ErpRole | null>(null);
  const [salesOpen, setSalesOpen] = useState(true);
  const [hrOpen, setHrOpen] = useState(true);
  const [activeHrTab, setActiveHrTab] = useState<string>('MASTER');

  useEffect(() => {
    setRole(getClientErpRole());
    if (pathname === '/hr') {
      setHrOpen(true);
    }
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('tab');
      if (t) setActiveHrTab(t.toUpperCase());
    }
  }, [pathname]);

  const handleLogout = () => {
    clearErpRoleSession();
    router.push('/login');
    router.refresh();
  };

  const visibleItems = NAV_ITEMS.filter((item) => checkRouteAllowed(role, item.href));

  return (
    <aside className="w-72 h-screen sticky top-0 shrink-0 bg-slate-950 text-slate-100 border-r border-slate-800 flex flex-col justify-between overflow-hidden select-none shadow-2xl">
      <div className="p-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/30 shrink-0">
        <div className="text-[11px] font-bold tracking-widest text-amber-400 uppercase">
          Enterprise ERP Portal
        </div>
        <div className="text-base font-extrabold text-white tracking-tight mt-0.5">
          UNIVERSAL ENGICON PVT. LTD.
        </div>
        <div className="mt-3 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <UserCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-200 truncate">
            Role: {role ?? 'Not Authenticated'}
          </span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {visibleItems.map((item) => {
          const isHrGroup = item.label === 'HR & Payroll';
          const isOpen = isHrGroup ? hrOpen : salesOpen;
          const toggleOpen = () => {
            if (isHrGroup) {
              setHrOpen((prev) => !prev);
            } else {
              setSalesOpen((prev) => !prev);
            }
          };

          const isActive =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`) ||
            (item.children &&
              item.children.some((c) => pathname === c.href.split('?')[0]));

          if (item.children) {
            return (
              <div key={item.label} className="space-y-1">
                <button
                  type="button"
                  onClick={toggleOpen}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold border transition-all duration-150 ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_3px_0_#92400e]'
                      : 'bg-slate-900 text-slate-200 border-slate-800 shadow-[0_2px_0_#020617] hover:bg-amber-500/15 hover:border-amber-400/60 hover:text-amber-300'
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
                  <div className="pl-5 space-y-1 border-l-2 border-slate-800 ml-3">
                    {item.children.map((sub) => {
                      const subBase = sub.href.split('?')[0];
                      const subActive = isHrGroup
                        ? pathname === '/hr' &&
                          (sub.tab ? activeHrTab === sub.tab : pathname === subBase)
                        : pathname === subBase;
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          onClick={(e) => {
                            if (isHrGroup && sub.tab) {
                              e.preventDefault();
                              setHrOpen(true);
                              setActiveHrTab(sub.tab);
                              if (typeof window !== 'undefined') {
                                window.history.pushState(null, '', sub.href);
                                window.dispatchEvent(
                                  new CustomEvent('hr-tab-change', { detail: sub.tab })
                                );
                              }
                              router.push(sub.href);
                            }
                          }}
                          className={`block px-3 py-2 rounded-lg text-xs font-semibold border transition-all duration-150 ${
                            subActive
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                              : 'bg-slate-900/60 text-slate-300 border-transparent hover:bg-slate-800 hover:border-amber-500/30 hover:text-amber-200'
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
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold border transition-all duration-150 ${
                isActive
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_3px_0_#92400e]'
                  : 'bg-slate-900 text-slate-200 border-slate-800 shadow-[0_2px_0_#020617] hover:bg-amber-500/15 hover:border-amber-400/60 hover:text-amber-300'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 bg-slate-900/60 shrink-0">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-950/60 hover:bg-red-600 text-red-200 hover:text-white border border-red-800/70 shadow-[0_3px_0_#450a0a] font-bold text-xs uppercase tracking-wider transition-all"
        >
          <LogOut className="w-4 h-4" />
          Switch Role / Sign Out
        </button>
      </div>
    </aside>
  );
}