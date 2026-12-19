'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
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
  Home,
  BadgeIndianRupee,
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
  Trophy,
  Briefcase,
  Scale,
  Coins,
} from 'lucide-react';

type RoleKey =
  | 'MD'
  | 'ADMIN'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'MATERIAL_ENGINEER'
  | 'SITE_ENGINEER'
  | 'EPC_PROJECT_MANAGER'
  | 'EPC_SITE_ENGINEER'
  | 'RE_SALES_MANAGER'
  | 'RE_SITE_ENGINEER'
  | 'STORE_MANAGER'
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

const VALID_ROLES: RoleKey[] = [
  'MD',
  'ADMIN',
  'VP_PROCUREMENT',
  'PURCHASE_MANAGER',
  'PURCHASE_OFFICER',
  'MATERIAL_ENGINEER',
  'SITE_ENGINEER',
  'EPC_PROJECT_MANAGER',
  'EPC_SITE_ENGINEER',
  'RE_SALES_MANAGER',
  'RE_SITE_ENGINEER',
  'STORE_MANAGER',
  'FINANCE_HEAD',
  'ACCOUNTANT',
  'HR_MANAGER',
  'IT_ADMIN',
  'IT_HEAD',
];

const ALL_ROLES: RoleKey[] = [...VALID_ROLES];

const EXECUTIVE_NAV: NavItem[] = [
  {
    label: 'Command Center',
    href: '/',
    icon: LayoutDashboard,
    roles: ALL_ROLES,
  },
  {
    label: 'MD Approval Center',
    href: '/md-approvals',
    icon: ShieldCheck,
    roles: ['MD', 'ADMIN'],
  },
];

// DIVISION 1: EPC & INFRASTRUCTURE
const EPC_INFRA_NAV: NavItem[] = [
  {
    label: 'Tenders & Bid Pipeline',
    href: '/tenders',
    icon: Trophy,
    roles: [
      'MD',
      'ADMIN',
      'VP_PROCUREMENT',
      'EPC_PROJECT_MANAGER',
      'FINANCE_HEAD',
    ],
  },
  {
    label: 'BG & Tender EMD Register',
    href: '/bank-guarantees',
    icon: ShieldCheck,
    roles: [
      'MD',
      'ADMIN',
      'EPC_PROJECT_MANAGER',
      'FINANCE_HEAD',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'EPC Projects & Packages',
    href: '/projects',
    icon: Building2,
    roles: [
      'MD',
      'ADMIN',
      'VP_PROCUREMENT',
      'PURCHASE_MANAGER',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'FINANCE_HEAD',
    ],
  },
  {
    label: 'BOQ & Tender Estimates',
    href: '/boq',
    icon: FileSpreadsheet,
    roles: [
      'MD',
      'ADMIN',
      'VP_PROCUREMENT',
      'PURCHASE_MANAGER',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
    ],
  },
  {
    label: 'Sub-Contractor Work Orders',
    href: '/subcontracts',
    icon: Briefcase,
    roles: [
      'MD',
      'ADMIN',
      'VP_PROCUREMENT',
      'PURCHASE_MANAGER',
      'EPC_PROJECT_MANAGER',
      'FINANCE_HEAD',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'Site Daily Progress (DPR)',
    href: '/dpr',
    icon: ClipboardCheck,
    roles: [
      'MD',
      'ADMIN',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'RE_SITE_ENGINEER',
    ],
  },
  {
    label: 'Material Request (MR)',
    href: '/mr',
    icon: FilePlus2,
    roles: [
      'MD',
      'ADMIN',
      'VP_PROCUREMENT',
      'PURCHASE_MANAGER',
      'PURCHASE_OFFICER',
      'MATERIAL_ENGINEER',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'RE_SITE_ENGINEER',
      'STORE_MANAGER',
    ],
  },
  {
    label: 'Purchase Orders (PO)',
    href: '/po',
    icon: ShoppingCart,
    roles: [
      'MD',
      'ADMIN',
      'VP_PROCUREMENT',
      'PURCHASE_MANAGER',
      'PURCHASE_OFFICER',
      'MATERIAL_ENGINEER',
      'EPC_PROJECT_MANAGER',
      'STORE_MANAGER',
    ],
  },
  {
    label: 'Central Store GRN (against PO)',
    href: '/store',
    icon: Warehouse,
    roles: [
      'MD',
      'ADMIN',
      'PURCHASE_MANAGER',
      'MATERIAL_ENGINEER',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'RE_SITE_ENGINEER',
      'STORE_MANAGER',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'Delivery Challan (Print)',
    href: '/grn',
    icon: Receipt,
    roles: [
      'MD',
      'ADMIN',
      'PURCHASE_MANAGER',
      'MATERIAL_ENGINEER',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'RE_SITE_ENGINEER',
      'STORE_MANAGER',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'Inventory Stock',
    href: '/inventory',
    icon: Boxes,
    roles: [
      'MD',
      'ADMIN',
      'PURCHASE_MANAGER',
      'MATERIAL_ENGINEER',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'RE_SITE_ENGINEER',
      'STORE_MANAGER',
    ],
  },
  {
    label: 'Material Reconciliation & Wastage',
    href: '/reconciliation',
    icon: Scale,
    roles: [
      'MD',
      'ADMIN',
      'MATERIAL_ENGINEER',
      'EPC_PROJECT_MANAGER',
      'STORE_MANAGER',
      'FINANCE_HEAD',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'Contractor RA Billing',
    href: '/contractor-billing',
    icon: HardHat,
    roles: [
      'MD',
      'ADMIN',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'FINANCE_HEAD',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'Client / Govt EPC RA Invoicing',
    href: '/client-billing',
    icon: Receipt,
    roles: [
      'MD',
      'ADMIN',
      'EPC_PROJECT_MANAGER',
      'FINANCE_HEAD',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'Site Daily Payments',
    href: '/site-payments',
    icon: Wallet,
    roles: [
      'MD',
      'ADMIN',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'RE_SITE_ENGINEER',
      'FINANCE_HEAD',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'Site Petty Cash & Imprest',
    href: '/petty-cash',
    icon: Coins,
    roles: [
      'MD',
      'ADMIN',
      'EPC_PROJECT_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'RE_SITE_ENGINEER',
      'FINANCE_HEAD',
      'ACCOUNTANT',
    ],
  },
  {
    label: 'Vendor Master',
    href: '/vendors',
    icon: Users,
    roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER'],
  },
  {
    label: 'Measurement Book (MB)',
    href: '/mb-bills',
    icon: FileSpreadsheet,
    roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'],
  },
  {
    label: 'Plant, Machinery & Diesel',
    href: '/machinery',
    icon: HardHat,
    roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER'],
  },
  {
    label: 'Safety & HSE Register',
    href: '/safety',
    icon: ShieldCheck,
    roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'],
  },
  {
    label: 'QC & Site Compliance',
    href: '/compliance',
    icon: ClipboardCheck,
    roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'],
  },
];

// DIVISION 2: REAL ESTATE & RERA
const REAL_ESTATE_NAV: NavItem[] = [
  {
    label: 'Leads & CRM',
    href: '/leads',
    icon: Users,
    roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER'],
  },
  {
    label: 'Unit Matrix & CLP Sales',
    href: '/sales',
    icon: Home,
    roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'RERA Escrow & Finance Ledger',
    href: '/finance',
    icon: BadgeIndianRupee,
    roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Customer Receipts (70/30)',
    href: '/customer-payments',
    icon: Receipt,
    roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Customer Ledger',
    href: '/customer-ledger',
    icon: FileSearch,
    roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Land Bank & PBG / EMD',
    href: '/contracts-epc',
    icon: Scale,
    roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Ind AS 115 & RERA Gate',
    href: '/revenue-recognition',
    icon: BadgeIndianRupee,
    roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
];

// CORPORATE FINANCE
const CORPORATE_FINANCE_NAV: NavItem[] = [
  {
    label: 'Master Accounts & Ledger',
    href: '/finance',
    icon: Landmark,
    roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Accounting Approval Hub',
    href: '/finance/approvals',
    icon: ShieldCheck,
    roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Bank & Treasury',
    href: '/bank',
    icon: Banknote,
    roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
  {
    label: 'Project Cost & Budget Matrix',
    href: '/analytics',
    icon: FileSpreadsheet,
    roles: ['MD', 'ADMIN', 'FINANCE_HEAD'],
  },
  {
    label: 'MIS Reports',
    href: '/reports',
    icon: FileSearch,
    roles: ['MD', 'ADMIN', 'FINANCE_HEAD'],
  },
  {
    label: 'Accounting Rules Master',
    href: '/accounting-rules',
    icon: Scale,
    roles: ['MD', 'ADMIN', 'FINANCE_HEAD'],
  },
];

// HR & Payroll items: Strictly hidden for IT_ADMIN / IT_HEAD
const HR_SUB_ITEMS: NavItem[] = [
  {
    label: 'Staff Onboarding & Code',
    href: '/hr?tab=onboarding',
    icon: UserPlus,
    roles: ['MD', 'ADMIN', 'HR_MANAGER'],
  },
  {
    label: 'Employee Master Data',
    href: '/hr?tab=employees',
    icon: IdCard,
    roles: ['MD', 'ADMIN', 'HR_MANAGER'],
  },
  {
    label: 'Labor Muster Roll',
    href: '/hr?tab=muster',
    icon: UsersRound,
    roles: [
      'MD',
      'ADMIN',
      'HR_MANAGER',
      'SITE_ENGINEER',
      'EPC_SITE_ENGINEER',
      'RE_SITE_ENGINEER',
    ],
  },
  {
    label: 'Offer & Appointment Letters',
    href: '/hr?tab=letters',
    icon: FileSignature,
    roles: ['MD', 'ADMIN', 'HR_MANAGER'],
  },
  {
    label: 'Monthly Payroll & Statutory',
    href: '/hr?tab=payroll',
    icon: Banknote,
    roles: ['MD', 'ADMIN', 'HR_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'],
  },
];

// IT Governance & Audit items
const IT_AND_AUDIT_ITEMS: NavItem[] = [
  {
    label: 'IT Governance & Login Provisioning',
    href: '/hr-provisioning',
    icon: KeyRound,
    roles: ['MD', 'ADMIN', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD'],
  },
  {
    label: 'System Audit Logs',
    href: '/audit-logs',
    icon: FileSearch,
    roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD', 'FINANCE_HEAD'],
  },
];

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : null;
}

export default function Sidebar() {
  const pathname = usePathname();
  const [role, setRole] = useState<RoleKey | null>(null);
  const [epcOpen, setEpcOpen] = useState<boolean>(true);
  const [reOpen, setReOpen] = useState<boolean>(true);
  const [hrOpen, setHrOpen] = useState<boolean>(false);

  useEffect(() => {
    const cookieRole = getCookie('erp_role');
    const storedRole =
      typeof window !== 'undefined' ? localStorage.getItem('erp_role') : null;
    const raw = (cookieRole || storedRole || '')
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');

    const resolvedRole: RoleKey | null = VALID_ROLES.includes(raw as RoleKey)
      ? (raw as RoleKey)
      : null;

    setRole(resolvedRole);

    if (pathname.startsWith('/hr') && pathname !== '/hr-provisioning') {
      setHrOpen(true);
    }
  }, [pathname]);

  const isItRole = role === 'IT_ADMIN' || role === 'IT_HEAD';

  const has = (item: NavItem) => (role ? item.roles.includes(role) : false);
  const visibleExecNav = EXECUTIVE_NAV.filter(has);
  const visibleEpcNav = EPC_INFRA_NAV.filter(has);
  const visibleReNav = REAL_ESTATE_NAV.filter(has);
  const visibleFinanceNav = CORPORATE_FINANCE_NAV.filter(has);

  const visibleHrItems = isItRole
    ? []
    : HR_SUB_ITEMS.filter((item) => (role ? item.roles.includes(role) : false));

  const visibleItAuditItems = IT_AND_AUDIT_ITEMS.filter(has);

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    try {
      await fetch('/api/auth/session', { method: 'DELETE' });
    } catch {
      /* ignore */
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('erp_role');
      localStorage.removeItem('erp_user_email');
    }
    window.location.href = '/login';
  };

  const renderNavLink = (
    item: NavItem,
    accent: 'blue' | 'emerald' = 'blue'
  ) => {
    const Icon = item.icon;
    const isActive =
      item.href === '/'
        ? pathname === '/'
        : pathname === item.href || pathname.startsWith(item.href + '/');

    const activeClasses =
      accent === 'emerald'
        ? 'bg-emerald-500/15 text-emerald-300 border-l-[3px] border-emerald-400'
        : 'bg-[#0a6ed1]/20 text-white border-l-[3px] border-[#0a6ed1]';

    const iconActiveClasses =
      accent === 'emerald' ? 'text-emerald-400' : 'text-[#4ea1f3]';

    return (
      <Link
        key={`${item.label}-${item.href}`}
        href={item.href}
        className={`group flex items-center gap-2.5 rounded-r-md px-3 py-1.5 text-[12px] font-medium transition-colors duration-150 ${
          isActive
            ? activeClasses
            : 'border-l-[3px] border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white'
        }`}
      >
        <Icon
          className={`h-3.5 w-3.5 shrink-0 transition-colors ${
            isActive
              ? iconActiveClasses
              : 'text-slate-400 group-hover:text-slate-200'
          }`}
        />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  const isHrSectionActive =
    pathname === '/hr' || pathname.startsWith('/hr?');

  const divisionBadge = role?.startsWith('RE_')
    ? 'REAL ESTATE'
    : role?.startsWith('EPC_')
    ? 'EPC INFRA'
    : 'CORPORATE';

  return (
    <aside className="flex h-screen w-72 shrink-0 flex-col border-r border-slate-800/80 bg-[#0b192c] text-slate-200 select-none">
      {/* SAP Shell Brand Header */}
      <div className="border-b border-white/10 bg-[#081322] px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-[#0a6ed1] to-[#0854a0] text-sm font-black tracking-tight text-white shadow-inner ring-1 ring-white/15">
            UE
          </div>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold tracking-[0.14em] text-[#4ea1f3] uppercase">
              Enterprise ERP • S/4
            </p>
            <h1 className="truncate text-[13px] font-bold tracking-tight text-white">
              Universal Engicon Pvt. Ltd.
            </h1>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-md bg-white/[0.06] px-2.5 py-1.5 text-[11px] ring-1 ring-white/10">
          <span className="flex items-center gap-1.5 font-medium text-slate-200">
            <Users className="h-3 w-3 text-[#4ea1f3]" />
            <span className="truncate">{role || '—'}</span>
          </span>
          <span className="rounded bg-[#0a6ed1]/25 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#7ec0ff]">
            {divisionBadge}
          </span>
        </div>
      </div>

      {/* Scrollable Navigation Rail */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
        {/* Executive Top Links */}
        {visibleExecNav.length > 0 && (
          <div className="space-y-0.5">
            {visibleExecNav.map((item) => renderNavLink(item, 'blue'))}
          </div>
        )}

        {/* DIVISION 1: EPC & INFRASTRUCTURE */}
        {visibleEpcNav.length > 0 && (
          <div className="border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setEpcOpen((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase transition hover:bg-white/[0.04] hover:text-slate-200"
            >
              <span className="flex items-center gap-2">
                <HardHat className="h-3.5 w-3.5 text-[#4ea1f3]" />
                <span>EPC &amp; Infra Division</span>
              </span>
              {epcOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>

            {epcOpen && (
              <div className="mt-1 space-y-0.5">
                {visibleEpcNav.map((item) => renderNavLink(item, 'blue'))}
              </div>
            )}
          </div>
        )}

        {/* DIVISION 2: REAL ESTATE & RERA */}
        {visibleReNav.length > 0 && (
          <div className="border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setReOpen((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[10px] font-bold tracking-[0.12em] text-emerald-400/90 uppercase transition hover:bg-white/[0.04] hover:text-emerald-300"
            >
              <span className="flex items-center gap-2">
                <Home className="h-3.5 w-3.5 text-emerald-400" />
                <span>Real Estate &amp; RERA</span>
              </span>
              {reOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>

            {reOpen && (
              <div className="mt-1 space-y-0.5">
                {visibleReNav.map((item) => renderNavLink(item, 'emerald'))}
              </div>
            )}
          </div>
        )}

        {/* CORPORATE FINANCE */}
        {visibleFinanceNav.length > 0 && (
          <div className="border-t border-white/10 pt-3">
            <div className="px-2.5 pb-1.5 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">
              Corporate Accounts
            </div>
            <div className="space-y-0.5">
              {visibleFinanceNav.map((item) => renderNavLink(item, 'blue'))}
            </div>
          </div>
        )}

        {/* HR & Payroll Dropdown */}
        {visibleHrItems.length > 0 && (
          <div className="border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setHrOpen((prev) => !prev)}
              className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[10px] font-bold tracking-[0.12em] uppercase transition ${
                isHrSectionActive
                  ? 'bg-[#0a6ed1]/20 text-white'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
              }`}
            >
              <span className="flex items-center gap-2">
                <Users className="h-3.5 w-3.5 text-[#4ea1f3]" />
                <span>HR &amp; Payroll</span>
              </span>
              {hrOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>

            {hrOpen && (
              <div className="mt-1 space-y-0.5 pl-2">
                {visibleHrItems.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      className="group flex items-center gap-2.5 rounded-r-md border-l-[3px] border-transparent px-3 py-1.5 text-[12px] font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <SubIcon className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-slate-200" />
                      <span className="truncate">{sub.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* IT Governance & Audit Logs */}
        {visibleItAuditItems.length > 0 && (
          <div className="border-t border-white/10 pt-3">
            <div className="px-2.5 pb-1.5 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">
              IT &amp; Audit Governance
            </div>
            <div className="space-y-0.5">
              {visibleItAuditItems.map((item) => renderNavLink(item, 'blue'))}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom Executive Sign Out */}
      <div className="border-t border-white/10 bg-[#081322] p-3">
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-red-500/10 px-3 py-2 text-[11px] font-semibold tracking-wider text-red-300 uppercase ring-1 ring-red-500/30 transition hover:bg-red-600 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Switch Role / Sign Out</span>
        </button>
      </div>
    </aside>
  );
}