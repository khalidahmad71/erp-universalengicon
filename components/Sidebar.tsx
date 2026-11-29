"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Banknote,
  Building2,
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  HardHat,
  IndianRupee,
  Landmark,
  LayoutDashboard,
  MonitorCheck,
  PackageCheck,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Truck,
  UserCheck,
  UserPlus,
  Users,
  WalletCards,
  Warehouse,
} from "lucide-react";

const HR_SUB_ITEMS = [
  { label: "3-Step Staff Onboarding", tab: "ONBOARDING", icon: UserPlus },
  { label: "Employee Directory & Transfers", tab: "EMPLOYEES", icon: UserCheck },
  { label: "Corporate Payroll", tab: "PAYROLL", icon: Banknote },
  { label: "Salary Advance Ledger", tab: "ADVANCES", icon: WalletCards },
  { label: "Attendance & Leaves (CL/SL/EL)", tab: "ATTENDANCE", icon: CalendarCheck },
  { label: "Contractor Labour Muster", tab: "MUSTER_ROLL", icon: HardHat },
  { label: "Employee Records & Letters", tab: "DOCUMENTS", icon: FileText },
];

const MAIN_NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "MD Approval Desk", href: "/md-approvals", icon: Sparkles },
  { label: "Projects & BOQ", href: "/boq", icon: FileSpreadsheet },
  { label: "Daily Progress (DPR)", href: "/dpr", icon: ClipboardCheck },
  { label: "Material Requests (MR)", href: "/mr", icon: ShoppingCart },
  { label: "Purchase Orders (PO)", href: "/po", icon: Receipt },
  { label: "Central Store GRN", href: "/grn", icon: PackageCheck },
  { label: "Store & Site Issue", href: "/inventory", icon: Warehouse },
  { label: "Contractor RA Billing", href: "/billings", icon: HardHat },
  { label: "Finance & Treasury", href: "/finance", icon: Landmark },
  { label: "Real Estate Sales & CLP", href: "/sales", icon: Building2 },
  { label: "Vendors Master", href: "/vendors", icon: Truck },
  { label: "GST & Compliance", href: "/compliance", icon: ShieldCheck },
  { label: "Bank & Ledger", href: "/bank", icon: IndianRupee },
];

function SidebarContent() {
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const currentTab = (searchParams?.get("tab") || "EMPLOYEES").toUpperCase();

  const isHrRoute = pathname === "/hr" || pathname.startsWith("/hr/");
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [hrOpen, setHrOpen] = useState<boolean>(true);
  const [roleLabel, setRoleLabel] = useState<string>("MD");

  useEffect(() => {
    if (typeof document !== "undefined") {
      const match = document.cookie
        .split("; ")
        .find((row) => row.startsWith("erp_role="));
      if (match) {
        setRoleLabel(decodeURIComponent(match.split("=")[1]).toUpperCase());
      }
    }
  }, []);

  useEffect(() => {
    if (isHrRoute) {
      setHrOpen(true);
    }
  }, [isHrRoute]);

  const handleToggleHr = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isCollapsed) {
      setIsCollapsed(false);
      setHrOpen(true);
      return;
    }
    setHrOpen((prev) => !prev);
  };

  return (
    <aside
      className={`flex min-h-screen shrink-0 flex-col border-r border-slate-200 bg-white text-slate-800 transition-all duration-200 ${
        isCollapsed ? "w-20" : "w-72"
      }`}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
        {!isCollapsed ? (
          <div className="overflow-hidden">
            <div className="truncate text-sm font-black tracking-tight text-slate-900">
              UNIVERSAL ENGICON
            </div>
            <div className="truncate text-[11px] font-semibold uppercase tracking-wider text-amber-700">
              PVT LTD • ERP PORTAL
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-xs font-black text-white">
            UE
          </div>
        )}

        <button
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Scrollable Menu List */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {MAIN_NAV_ITEMS.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-700 hover:bg-amber-50 hover:text-amber-900"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}

        {/* HR & PAYROLL COLLAPSIBLE DROPDOWN */}
        <div className="pt-1">
          <button
            type="button"
            onClick={handleToggleHr}
            aria-expanded={hrOpen}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-bold transition ${
              isHrRoute
                ? "bg-amber-600 text-white shadow-xs"
                : "text-slate-800 hover:bg-amber-50 hover:text-amber-900"
            }`}
          >
            <span className="flex items-center gap-3">
              <Users className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>HR &amp; Payroll</span>}
            </span>

            {!isCollapsed &&
              (hrOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0" />
              ))}
          </button>

          {!isCollapsed && hrOpen && (
            <div className="mt-1 ml-3 space-y-1 border-l-2 border-amber-300 pl-2.5">
              {HR_SUB_ITEMS.map((sub) => {
                const SubIcon = sub.icon;
                const isSubActive = isHrRoute && currentTab === sub.tab;
                return (
                  <Link
                    key={sub.tab}
                    href={`/hr?tab=${sub.tab}`}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-semibold transition ${
                      isSubActive
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <SubIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{sub.label}</span>
                  </Link>
                );
              })}

              <Link
                href="/it-provisioning"
                className={`flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-semibold transition ${
                  pathname === "/it-provisioning"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <MonitorCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">IT Provisioning Queue</span>
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-1 pt-1">
          {MAIN_NAV_ITEMS.slice(2).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-700 hover:bg-amber-50 hover:text-amber-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer Role Badge */}
      {!isCollapsed && (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <div className="font-bold text-slate-800">Role: {roleLabel}</div>
          <div className="text-[11px] text-slate-500">Patna Head Office</div>
        </div>
      )}
    </aside>
  );
}

export default function Sidebar() {
  return (
    <Suspense
      fallback={
        <aside className="min-h-screen w-72 shrink-0 border-r border-slate-200 bg-white" />
      }
    >
      <SidebarContent />
    </Suspense>
  );
}