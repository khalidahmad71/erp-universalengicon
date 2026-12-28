'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  Activity,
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
  Calculator,
  Laptop,
  Server,
  UserCheck,
  Database,
  FolderTree,
  FileCheck2,
  CalendarCheck,
  Award,
  Wrench,
  GitBranch,
  Undo2,
  Camera,
  FileDiff,
  ShieldAlert,
  FileText,
  Search,
  X,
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

interface NavSection {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: 'indigo' | 'teal';
  headerStyle: 'dark' | 'teal';
  items: NavItem[];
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
  { label: 'Command Center', href: '/', icon: LayoutDashboard, roles: ALL_ROLES },
  { label: 'MD Executive Brief', href: '/executive-brief', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'EPC_PROJECT_MANAGER'] },
  { label: 'MD Approval Center', href: '/md-approvals', icon: ShieldCheck, roles: ['MD', 'ADMIN'] },
];

const EPC_PROJECTS_NAV: NavItem[] = [
  { label: 'Tenders & Bid Pipeline', href: '/tenders', icon: Trophy, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'EPC_PROJECT_MANAGER', 'FINANCE_HEAD'] },
  { label: 'BG & Tender EMD Register', href: '/bank-guarantees', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'EPC Projects & Packages', href: '/projects', icon: Building2, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'FINANCE_HEAD'] },
  { label: 'WBS & Budget (PS)', href: '/wbs', icon: FolderTree, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Drawing & GFC Register', href: '/drawings', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'BOQ & Tender Estimates', href: '/boq', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Material Estimator', href: '/estimation', icon: Calculator, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Variations & EOT Claims', href: '/variations', icon: FileDiff, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Price Variation (PVC)', href: '/pvc-calculator', icon: Calculator, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
];

const PROCUREMENT_NAV: NavItem[] = [
  { label: 'Material Request (MR)', href: '/mr', icon: FilePlus2, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER'] },
  { label: 'RFQ & Comparative Statement', href: '/rfq', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER'] },
  { label: 'Purchase Orders (PO)', href: '/po', icon: ShoppingCart, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER'] },
  { label: 'Sub-Contractor Work Orders', href: '/subcontracts', icon: Briefcase, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Service Entry Sheet (SES)', href: '/ses', icon: FileCheck2, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Vendor Master', href: '/vendors', icon: Users, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER'] },
  { label: 'Vendor Performance Rating', href: '/vendor-rating', icon: Award, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER'] },
];

const STORE_INVENTORY_NAV: NavItem[] = [
  { label: 'Central Store GRN (against PO)', href: '/store', icon: Warehouse, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER', 'ACCOUNTANT'] },
  { label: 'Advanced Store & Inventory', href: '/store-advanced', icon: Warehouse, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'STORE_MANAGER', 'EPC_PROJECT_MANAGER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'SITE_ENGINEER', 'FINANCE_HEAD'] },
  { label: 'Delivery Challan (Print)', href: '/grn', icon: Receipt, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER', 'ACCOUNTANT'] },
  { label: 'Return to Vendor / DN (122)', href: '/grn-returns', icon: Undo2, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Material Issue (201/221)', href: '/material-issue', icon: Boxes, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER'] },
  { label: 'Inventory Stock', href: '/inventory', icon: Boxes, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER'] },
  { label: 'Gate Entry & Weighbridge', href: '/gate-entry', icon: Warehouse, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Stock Transfer (STN 301)', href: '/stock-transfer', icon: Boxes, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER'] },
  { label: 'Batch / Heat No & FIFO', href: '/batch-tracking', icon: ClipboardCheck, roles: ['MD', 'ADMIN', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'SITE_ENGINEER'] },
  { label: 'Tools & Shuttering (RGP)', href: '/tools-rgp', icon: Wrench, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Reorder / Low-Stock Alerts', href: '/reorder-alerts', icon: ShieldAlert, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'STORE_MANAGER', 'EPC_PROJECT_MANAGER'] },
  { label: 'Physical Stock Audit', href: '/stock-audit', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'ACCOUNTANT'] },
  { label: 'Bin Location & Scrap', href: '/scrap-register', icon: Boxes, roles: ['MD', 'ADMIN', 'STORE_MANAGER', 'EPC_PROJECT_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Material Valuation (MAP)', href: '/valuation', icon: Scale, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Material Reconciliation & Wastage', href: '/reconciliation', icon: Scale, roles: ['MD', 'ADMIN', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'BOQ vs Store Wastage Recon', href: '/material-reconciliation', icon: Scale, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'SITE_ENGINEER', 'STORE_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
];

const SITE_BILLING_HSE_NAV: NavItem[] = [
  { label: 'Site Daily Progress (DPR)', href: '/dpr', icon: ClipboardCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Site Photo Gallery', href: '/site-gallery', icon: Camera, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Measurement Book (MB)', href: '/mb-bills', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Contractor RA Billing', href: '/contractor-billing', icon: HardHat, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'DLP & Retention Tracker', href: '/dlp-retention', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Client / Govt EPC RA Invoicing', href: '/client-billing', icon: Receipt, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Site Daily Payments', href: '/site-payments', icon: Wallet, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Site Petty Cash & Imprest', href: '/petty-cash', icon: Coins, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Plant, Machinery & Diesel', href: '/machinery', icon: HardHat, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER'] },
  { label: 'Preventive Maintenance (PM)', href: '/maintenance', icon: Wrench, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Quality & Lab Tests (QM)', href: '/qm', icon: ClipboardCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Permit to Work (PTW)', href: '/ptw', icon: ShieldAlert, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Safety & HSE Register', href: '/safety', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'QC & Site Compliance', href: '/compliance', icon: ClipboardCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
];

const REAL_ESTATE_NAV: NavItem[] = [
  { label: 'Leads & CRM', href: '/leads', icon: Users, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER'] },
  { label: 'Unit Matrix & CLP Sales', href: '/sales', icon: Home, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Broker Commission (194H)', href: '/broker-commission', icon: BadgeIndianRupee, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Cost Sheet Generator', href: '/cost-sheet', icon: Calculator, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'RERA Escrow & Finance Ledger', href: '/finance', icon: BadgeIndianRupee, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Customer Receipts (70/30)', href: '/customer-payments', icon: Receipt, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Customer Ledger', href: '/customer-ledger', icon: FileSearch, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Demand Notes, Snag & Brokers', href: '/re-handover', icon: Home, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'RE_SITE_ENGINEER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Society & CAM Billing', href: '/facility-billing', icon: Building2, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Land Bank & PBG / EMD', href: '/contracts-epc', icon: Scale, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Ind AS 115 & RERA Gate', href: '/revenue-recognition', icon: BadgeIndianRupee, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'RERA Compliance Calendar', href: '/compliance-calendar', icon: CalendarCheck, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT', 'EPC_PROJECT_MANAGER'] },
];

const CORPORATE_FINANCE_NAV: NavItem[] = [
  { label: 'Master Accounts & Ledger', href: '/finance', icon: Landmark, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: '3-Way Invoice Matching', href: '/vendor-bills', icon: FileCheck2, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT', 'VP_PROCUREMENT', 'PURCHASE_MANAGER'] },
  { label: 'Cost & Profit Centers (FI/CO)', href: '/cost-centers', icon: Landmark, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Cash Flow Forecast (FI-TR)', href: '/cash-flow', icon: Banknote, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'TDS & GST Reconciliation', href: '/tax-compliance', icon: Scale, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Fixed Assets & Depreciation', href: '/fixed-assets', icon: Landmark, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT', 'EPC_PROJECT_MANAGER'] },
  { label: 'Insurance & CAR/WC Register', href: '/insurance-register', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT', 'EPC_PROJECT_MANAGER'] },
  { label: 'Legal & RERA Cases', href: '/legal-cases', icon: Scale, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'EPC_PROJECT_MANAGER', 'RE_SALES_MANAGER'] },
  { label: 'Accounting Approval Hub', href: '/finance/approvals', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Bank & Treasury', href: '/bank', icon: Banknote, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Loans, EMI & Credit Limits', href: '/loan-tracker', icon: Landmark, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Project Cost & Budget Matrix', href: '/analytics', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'FINANCE_HEAD'] },
  { label: 'MIS Reports', href: '/reports', icon: FileSearch, roles: ['MD', 'ADMIN', 'FINANCE_HEAD'] },
  { label: 'Accounting Rules Master', href: '/accounting-rules', icon: Scale, roles: ['MD', 'ADMIN', 'FINANCE_HEAD'] },
];

const HR_SUB_ITEMS: NavItem[] = [
  { label: 'Staff Onboarding & Code', href: '/hr?tab=onboarding', icon: UserPlus, roles: ['MD', 'ADMIN', 'HR_MANAGER'] },
  { label: 'Employee Master Data', href: '/hr?tab=employees', icon: IdCard, roles: ['MD', 'ADMIN', 'HR_MANAGER'] },
  { label: 'Leave & Attendance', href: '/hr-attendance', icon: CalendarCheck, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Site Deployment Roster', href: '/hr-roster', icon: UsersRound, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'EPC_PROJECT_MANAGER'] },
  { label: 'Labor Muster Roll', href: '/hr?tab=muster', icon: UsersRound, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Offer & Appointment Letters', href: '/hr?tab=letters', icon: FileSignature, roles: ['MD', 'ADMIN', 'HR_MANAGER'] },
  { label: 'Monthly Payroll & Statutory', href: '/hr?tab=payroll', icon: Banknote, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Expense Claims', href: '/hr-claims', icon: Receipt, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Statutory (PF/ESIC/PT)', href: '/hr-statutory', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'FINANCE_HEAD', 'ACCOUNTANT'] },
  { label: 'Appraisals & Increments', href: '/hr-appraisal', icon: Award, roles: ['MD', 'ADMIN', 'HR_MANAGER'] },
  { label: 'Exit & F&F Clearance', href: '/hr-exit', icon: UserCheck, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD', 'FINANCE_HEAD'] },
];

const IT_AND_AUDIT_ITEMS: NavItem[] = [
  { label: 'ERP Dev & QA Tracker', href: '/dev-tracker', icon: Activity, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'Document Center (PO/WO/Rcpt)', href: '/documents', icon: FileText, roles: ALL_ROLES },
  { label: 'DMS & Compliance Vault', href: '/dms', icon: FileCheck2, roles: ['MD', 'ADMIN', 'FINANCE_HEAD', 'EPC_PROJECT_MANAGER', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'IT Governance & Login Provisioning', href: '/hr-provisioning', icon: KeyRound, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'IT Assets & Support Helpdesk', href: '/it-desk', icon: Laptop, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'Licenses & Subscriptions', href: '/it-licenses', icon: KeyRound, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD', 'FINANCE_HEAD'] },
  { label: 'Backup & Security Checks', href: '/it-security', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'Vendor AMC & SLA', href: '/it-amc', icon: Wrench, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD', 'FINANCE_HEAD'] },
  { label: 'Change & Deployment Log', href: '/it-changes', icon: GitBranch, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'System Health & RBAC Matrix', href: '/system-health', icon: Database, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'System Audit Logs', href: '/audit-logs', icon: FileSearch, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD', 'FINANCE_HEAD'] },
];

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : null;
}

function isRouteMatch(pathname: string, href: string): boolean {
  const baseHref = href.split('?')[0];
  if (baseHref === '/') return pathname === '/';
  return pathname === baseHref || pathname.startsWith(baseHref + '/');
}

export default function Sidebar() {
  const pathname = usePathname();
  const [role, setRole] = useState<RoleKey | null>(null);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const cookieRole = getCookie('erp_role');
    const storedRole = typeof window !== 'undefined' ? localStorage.getItem('erp_role') : null;
    const raw = (cookieRole || storedRole || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    setRole(VALID_ROLES.includes(raw as RoleKey) ? (raw as RoleKey) : null);
  }, []);

  const isItRole = role === 'IT_ADMIN' || role === 'IT_HEAD';
  const has = (item: NavItem) => (role ? item.roles.includes(role) : false);

  const visibleExecNav = useMemo(() => EXECUTIVE_NAV.filter(has), [role]);

  const sections: NavSection[] = useMemo(() => {
    const rawSections: NavSection[] = [
      {
        id: 'epc-projects',
        title: '1. EPC Projects & Engg',
        icon: Building2,
        accent: 'indigo',
        headerStyle: 'dark',
        items: EPC_PROJECTS_NAV.filter(has),
      },
      {
        id: 'procurement',
        title: '2. Procurement & Contracts',
        icon: ShoppingCart,
        accent: 'indigo',
        headerStyle: 'dark',
        items: PROCUREMENT_NAV.filter(has),
      },
      {
        id: 'store',
        title: '3. Central Store & Inventory',
        icon: Warehouse,
        accent: 'indigo',
        headerStyle: 'dark',
        items: STORE_INVENTORY_NAV.filter(has),
      },
      {
        id: 'site-ops',
        title: '4. Site Ops, Billing & HSE',
        icon: HardHat,
        accent: 'indigo',
        headerStyle: 'dark',
        items: SITE_BILLING_HSE_NAV.filter(has),
      },
      {
        id: 'real-estate',
        title: '5. Real Estate & RERA',
        icon: Home,
        accent: 'teal',
        headerStyle: 'teal',
        items: REAL_ESTATE_NAV.filter(has),
      },
      {
        id: 'finance',
        title: '6. Corporate Finance & Tax',
        icon: Landmark,
        accent: 'indigo',
        headerStyle: 'dark',
        items: CORPORATE_FINANCE_NAV.filter(has),
      },
      {
        id: 'hr',
        title: '7. HR & Payroll',
        icon: Users,
        accent: 'indigo',
        headerStyle: 'dark',
        items: isItRole
          ? HR_SUB_ITEMS.filter((i) => i.href === '/hr-exit' && has(i))
          : HR_SUB_ITEMS.filter(has),
      },
      {
        id: 'it-audit',
        title: '8. IT & Audit Governance',
        icon: Server,
        accent: 'indigo',
        headerStyle: 'dark',
        items: IT_AND_AUDIT_ITEMS.filter(has),
      },
    ];

    return rawSections.filter((s) => s.items.length > 0);
  }, [role, isItRole]);

  useEffect(() => {
    const matched = sections.find((sec) =>
      sec.items.some((item) => isRouteMatch(pathname, item.href))
    );
    if (matched) {
      setOpenSection(matched.id);
    }
  }, [pathname, sections]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const allItems: Array<{ item: NavItem; sectionTitle: string; accent: 'indigo' | 'teal' }> = [];

    visibleExecNav.forEach((item) => {
      if (item.label.toLowerCase().includes(q) || item.href.toLowerCase().includes(q)) {
        allItems.push({ item, sectionTitle: 'Executive', accent: 'indigo' });
      }
    });

    sections.forEach((sec) => {
      sec.items.forEach((item) => {
        if (item.label.toLowerCase().includes(q) || item.href.toLowerCase().includes(q)) {
          allItems.push({ item, sectionTitle: sec.title, accent: sec.accent });
        }
      });
    });

    return allItems;
  }, [searchQuery, visibleExecNav, sections]);

  const handleSignOut = async () => {
    try { await supabase.auth.signOut(); } catch { /* ignore */ }
    try { await fetch('/api/auth/session', { method: 'DELETE' }); } catch { /* ignore */ }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('erp_role');
      localStorage.removeItem('erp_user_email');
    }
    window.location.href = '/login';
  };

  const renderNavLink = (item: NavItem, accent: 'indigo' | 'teal' = 'indigo', subtitle?: string) => {
    const Icon = item.icon;
    const isActive = isRouteMatch(pathname, item.href);

    const activeClasses =
      accent === 'teal'
        ? 'bg-gradient-to-b from-teal-500 to-teal-700 text-white border border-teal-400/60 shadow-[0_4px_10px_rgba(13,148,136,0.35),inset_0_1px_0_rgba(255,255,255,0.35)]'
        : 'bg-gradient-to-b from-indigo-500 to-indigo-700 text-white border border-indigo-400/60 shadow-[0_4px_10px_rgba(79,70,229,0.35),inset_0_1px_0_rgba(255,255,255,0.35)]';

    const inactiveClasses =
      accent === 'teal'
        ? 'bg-gradient-to-b from-white to-slate-50/90 text-slate-700 border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-teal-300 hover:from-teal-50/60 hover:to-white hover:text-teal-800 hover:shadow-[0_3px_8px_rgba(13,148,136,0.12)] active:translate-y-px'
        : 'bg-gradient-to-b from-white to-slate-50/90 text-slate-700 border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-indigo-300 hover:from-indigo-50/60 hover:to-white hover:text-indigo-800 hover:shadow-[0_3px_8px_rgba(79,70,229,0.12)] active:translate-y-px';

    return (
      <Link
        key={`${item.label}-${item.href}`}
        href={item.href}
        onClick={() => setSearchQuery('')}
        className={`group flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-150 ${
          isActive ? activeClasses : inactiveClasses
        }`}
      >
        <Icon
          className={`h-4 w-4 shrink-0 transition-colors ${
            isActive
              ? 'text-white drop-shadow-sm'
              : accent === 'teal'
              ? 'text-teal-600/80 group-hover:text-teal-700'
              : 'text-slate-400 group-hover:text-indigo-600'
          }`}
        />
        <div className="min-w-0 flex-1">
          <div className="truncate">{item.label}</div>
          {subtitle && (
            <div className={`truncate text-[10px] font-medium ${isActive ? 'text-indigo-100' : 'text-slate-400'}`}>
              {subtitle}
            </div>
          )}
        </div>
      </Link>
    );
  };

  return (
    <aside className="flex h-screen w-72 shrink-0 flex-col border-r border-slate-200/90 bg-slate-50/60 text-slate-900 select-none">
      {/* Executive Dark Brand Header */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-4 py-3.5 text-white shadow-[0_4px_12px_rgba(15,23,42,0.2)]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-white/20 to-white/5 text-xs font-black tracking-tight text-white ring-1 ring-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-sm">
            UE
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-indigo-300 uppercase">
              Enterprise ERP Portal
            </p>
            <h1 className="truncate text-xs font-bold tracking-tight text-white">
              UNIVERSAL ENGICON PVT. LTD.
            </h1>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] backdrop-blur-sm">
          <span className="flex items-center gap-1.5 truncate">
            <Users className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
            <span className="truncate">{role || '-'}</span>
          </span>
          <span className="rounded-md bg-indigo-500/25 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-indigo-200 ring-1 ring-indigo-400/30">
            {role?.startsWith('RE_')
              ? 'REAL ESTATE'
              : role?.startsWith('EPC_')
              ? 'EPC INFRA'
              : 'CORPORATE'}
          </span>
        </div>

        {/* Quick Module Search */}
        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Quick search module..."
            className="w-full rounded-lg border border-white/15 bg-white/10 py-1.5 pl-8 pr-7 text-xs text-white placeholder-slate-300/80 focus:border-indigo-400 focus:bg-white/15 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1.5 rounded p-0.5 text-slate-300 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
        {searchQuery.trim() ? (
          <div className="space-y-1.5">
            <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Search Results ({searchResults.length})
            </p>
            {searchResults.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-500">
                No matching module found.
              </div>
            ) : (
              searchResults.map(({ item, sectionTitle, accent }) =>
                renderNavLink(item, accent, sectionTitle)
              )
            )}
          </div>
        ) : (
          <>
            {/* Executive Pinned Links */}
            <div className="space-y-1.5 pb-1">
              {visibleExecNav.map((item) => renderNavLink(item, 'indigo'))}
            </div>

            {/* Single-Open Collapsible Divisions */}
            {sections.map((section) => {
              const SectionIcon = section.icon;
              const isOpen = openSection === section.id;
              const hasActiveChild = section.items.some((i) => isRouteMatch(pathname, i.href));

              const headerClasses =
                section.headerStyle === 'teal'
                  ? hasActiveChild
                    ? 'border-teal-500/80 bg-gradient-to-b from-teal-600 to-teal-800 text-white'
                    : 'border-teal-700/80 bg-gradient-to-b from-teal-800 to-teal-950 text-teal-50 hover:from-teal-700 hover:to-teal-900'
                  : hasActiveChild
                  ? 'border-indigo-500/80 bg-gradient-to-b from-indigo-600 to-indigo-800 text-white'
                  : 'border-slate-700/80 bg-gradient-to-b from-slate-800 to-slate-950 text-white hover:from-slate-700 hover:to-slate-900';

              return (
                <div key={section.id} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setOpenSection(isOpen ? null : section.id)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-bold tracking-wide uppercase shadow-[0_3px_8px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.15)] transition active:translate-y-px ${headerClasses}`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <SectionIcon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          section.headerStyle === 'teal' ? 'text-teal-300' : 'text-indigo-300'
                        }`}
                      />
                      <span className="truncate">{section.title}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold">
                        {section.items.length}
                      </span>
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-200" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-slate-200" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div
                      className={`ml-2 space-y-1.5 border-l-2 pl-2 ${
                        section.accent === 'teal' ? 'border-teal-200' : 'border-slate-200'
                      }`}
                    >
                      {section.items.map((item) => renderNavLink(item, section.accent))}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </nav>

      {/* Bottom Sign Out */}
      <div className="border-t border-slate-200/80 bg-white/80 p-3">
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-gradient-to-b from-white to-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 shadow-[0_2px_4px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:border-rose-300 hover:from-rose-50 hover:to-rose-100/60 hover:text-rose-700 active:translate-y-px"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Switch Role / Sign Out</span>
        </button>
      </div>
    </aside>
  );
}