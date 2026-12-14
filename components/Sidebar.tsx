'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  ShieldCheck,
  FileSpreadsheet,
  ClipboardCheck,
  FilePlus2,
  ShoppingCart,
  Warehouse,
  Boxes,
  HardHat,
  Receipt,
  Wallet,
  Landmark,
  Users,
  UserPlus,
  IdCard,
  UsersRound,
  FileSignature,
  Banknote,
  KeyRound,
  FileSearch,
  LogOut,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

type RoleKey =
  | 'MD'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'MATERIAL_ENGINEER'
  | 'SITE_ENGINEER'
  | 'FINANCE_HEAD'
  | 'ACCOUNTANT'
  | 'HR_MANAGER'
  | 'IT_ADMIN'
  | 'IT_HEAD';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: RoleKey[];
}

const ALL_ROLES: RoleKey[] = [
  'MD',
  'VP_PROCUREMENT',
  'PURCHASE_MANAGER',
  'PURCHASE_OFFICER',
  'MATERIAL_ENGINEER',
  'SITE_ENGINEER',
  'FINANCE_HEAD',
  'ACCOUNTANT',
  'HR_MANAGER',
  'IT_ADMIN',
  'IT_HEAD',
];

const CORE_OPERATIONS_NAV: NavItem[] = [
  {
    label: 'Command Center',
    href: '/',
    icon: LayoutDashboard,
    roles: ALL_ROLES,
  },
  {
    label: 'Projects & Sites',
    href: '/projects',
    icon: Building2,
    roles: ['MD', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'SITE_ENGINEER', 'FINANCE_HEAD'],
  },
  {
    label: 'MD Approval Center',
    href: '/md-approvals',
    icon: ShieldCheck,
    roles: ['MD'],
  },
  {
    label: 'BOQ & Estimates',
    href: '/boq',
    icon: FileSpreadsheet,
    roles: ['MD', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'SITE_ENGINEER'],
  },
  {
    label: 'Daily Progress (DPR)',
    href: '/dpr',
    icon: ClipboardCheck,
    roles: ['MD', 'SITE_ENGINEER'],
  },
  {
    label: 'Material Request (MR)',
    href: '/mr',
    icon: FilePlus2,
    roles: ['MD', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER', 'MATERIAL_ENGINEER', 'SITE_ENGINEER'],
  },
  {
    label: 'Purchase Orders (PO)',
    href: '/po',
    icon: ShoppingCart,
    roles: ['MD', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER', 'MATERIAL_ENGINEER'],
  },
  {
    label: 'Central Store & GRN',
    href: '/grn',
    icon: Warehouse,
    roles: ['MD', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'SITE_ENGINEER', 'ACCOUNTANT'],
  },
  {
    label: 'Inventory Stock',
    href: '/inventory',
    icon: Boxes,
    roles: ['MD', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'SITE_ENGINEER'],
  },
  {
    label: 'Contractor RA Billing',
    href: '/contractor-billing',
    icon: HardHat,
    roles: ['MD', 'SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Client RA Invoicing',
    href: '/client-billing',
    icon: Receipt,
    roles: ['MD', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Site Daily Payments',
    href: '/site-payments',
    icon: Wallet,
    roles: ['MD', 'SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Real Estate & Finance',
    href: '/finance',
    icon: Landmark,
    roles: ['MD', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
];

// HR & Payroll items: Strictly hidden for IT_ADMIN / IT_HEAD
const HR_SUB_ITEMS: NavItem[] = [
  {
    label: 'Staff Onboarding & Code',
    href: '/hr?tab=onboarding',
    icon: UserPlus,
    roles: ['MD', 'HR_MANAGER'],
  },
  {
    label: 'Employee Master Data',
    href: '/hr?tab=employees',
    icon: IdCard,
    roles: ['MD', 'HR_MANAGER'],
  },
  {
    label: 'Labor Muster Roll',
    href: '/hr?tab=muster',
    icon: UsersRound,
    roles: ['MD', 'HR_MANAGER', 'SITE_ENGINEER'],
  },
  {
    label: 'Offer & Appointment Letters',
    href: '/hr?tab=letters',
    icon: FileSignature,
    roles: ['MD', 'HR_MANAGER'],
  },
  {
    label: 'Monthly Payroll & Statutory',
    href: '/hr?tab=payroll',
    icon: Banknote,
    roles: ['MD', 'HR_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
];

// IT Governance & Audit items: Dedicated top-level access for IT_ADMIN
const IT_AND_AUDIT_ITEMS: NavItem[] = [
  {
    label: 'IT Governance & Login Provisioning',
    href: '/hr-provisioning',
    icon: KeyRound,
    roles: ['MD', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD'],
  },
  {
    label: 'System Audit Logs',
    href: '/audit-logs',
    icon: FileSearch,
    roles: ['MD', 'IT_ADMIN', 'IT_HEAD', 'FINANCE_HEAD'],
  },
];

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : null;
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<RoleKey>('MD');
  const [hrOpen, setHrOpen] = useState<boolean>(true);

  useEffect(() => {
    const cookieRole = getCookie('erp_role') as RoleKey | null;
    const storedRole =
      typeof window !== 'undefined'
        ? (localStorage.getItem('erp_role') as RoleKey | null)
        : null;
    const resolvedRole = cookieRole || storedRole || 'MD';
    setRole(resolvedRole);
  }, [pathname]);

  const isItRole = role === 'IT_ADMIN' || role === 'IT_HEAD';

  const visibleCoreNav = CORE_OPERATIONS_NAV.filter((item) =>
    item.roles.includes(role)
  );

  // For IT_ADMIN / IT_HEAD, HR sub-items are completely hidden
  const visibleHrItems = isItRole
    ? []
    : HR_SUB_ITEMS.filter((item) => item.roles.includes(role));

  const visibleItAuditItems = IT_AND_AUDIT_ITEMS.filter((item) =>
    item.roles.includes(role)
  );

  const handleSignOut = () => {
    if (typeof document !== 'undefined') {
      document.cookie =
        'erp_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('erp_role');
      localStorage.removeItem('erp_user_email');
    }
    router.push('/login');
  };

  return (
    <aside className="flex h-screen w-72 flex-col border-r border-slate-300 bg-slate-100 text-slate-900 select-none">
      {/* Corporate Brand Header */}
      <div className="border-b border-slate-300 bg-white px-4 py-4">
        <p className="text-[11px] font-bold tracking-wider text-amber-700 uppercase">
          Enterprise ERP Portal
        </p>
        <h1 className="mt-0.5 text-sm font-extrabold tracking-tight text-slate-950">
          UNIVERSAL ENGICON PVT. LTD.
        </h1>

        <div className="mt-3 flex items-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
          <Users className="h-3.5 w-3.5 text-amber-600" />
          <span>Role: {role}</span>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {/* Core Operations */}
        {visibleCoreNav.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(item.href + '/');

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-all duration-150 ${
                isActive
                  ? 'border-slate-900 bg-slate-900 text-amber-400 shadow-sm'
                  : 'border-slate-300 bg-white text-slate-800 hover:-translate-y-0.5 hover:border-amber-500 hover:bg-slate-900 hover:text-amber-300 hover:shadow'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive
                    ? 'text-amber-400'
                    : 'text-slate-600 group-hover:text-amber-400'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        {/* HR & Payroll Dropdown (Strictly Hidden for IT_ADMIN) */}
        {visibleHrItems.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setHrOpen((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-amber-400 shadow-sm transition hover:bg-slate-800"
            >
              <span className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-amber-400" />
                <span>HR &amp; Payroll</span>
              </span>
              {hrOpen ? (
                <ChevronDown className="h-4 w-4 text-amber-400" />
              ) : (
                <ChevronRight className="h-4 w-4 text-amber-400" />
              )}
            </button>

            {hrOpen && (
              <div className="mt-1.5 space-y-1.5 pl-2">
                {visibleHrItems.map((sub) => {
                  const SubIcon = sub.icon;
                  const isSubActive = pathname === '/hr';
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      className={`group flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all duration-150 ${
                        isSubActive
                          ? 'border-amber-500 bg-amber-50 text-slate-950'
                          : 'border-slate-300 bg-white text-slate-800 hover:border-amber-500 hover:bg-slate-900 hover:text-amber-300'
                      }`}
                    >
                      <SubIcon className="h-3.5 w-3.5 shrink-0 text-slate-600 group-hover:text-amber-400" />
                      <span className="truncate">{sub.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* IT Governance & Audit Logs (Clean Top-Level Section for IT_ADMIN) */}
        {visibleItAuditItems.length > 0 && (
          <div className="space-y-2 pt-1">
            {isItRole && (
              <div className="px-1 pt-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                IT Administration
              </div>
            )}
            {visibleItAuditItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href === '/hr-provisioning' &&
                  pathname === '/it-provisioning');

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-all duration-150 ${
                    isActive
                      ? 'border-slate-900 bg-slate-900 text-amber-400 shadow-sm'
                      : 'border-slate-300 bg-white text-slate-800 hover:-translate-y-0.5 hover:border-amber-500 hover:bg-slate-900 hover:text-amber-300 hover:shadow'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? 'text-amber-400'
                        : 'text-slate-600 group-hover:text-amber-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      {/* Bottom Role Switch / Sign Out */}
      <div className="border-t border-slate-300 bg-white p-3">
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-xs font-extrabold tracking-wide text-red-700 uppercase transition hover:border-red-600 hover:bg-red-600 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          <span>Switch Role / Sign Out</span>
        </button>
      </div>
    </aside>
  );
}