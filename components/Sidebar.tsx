'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { parseErpRole } from '@/lib/rbac';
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
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';

type RoleKey =
  | 'MD'
  | 'ADMIN'
  | 'CFO'
  | 'FINANCE_HEAD'
  | 'ACCOUNTS_MANAGER'
  | 'ACCOUNT_ANALYST'
  | 'ACCOUNTANT'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'MATERIAL_ENGINEER'
  | 'SITE_ENGINEER'
  | 'EPC_PROJECT_MANAGER'
  | 'EPC_SITE_ENGINEER'
  | 'BILLING_ENGINEER'
  | 'QC_ENGINEER'
  | 'SAFETY_OFFICER'
  | 'RE_SALES_MANAGER'
  | 'RE_SALES_EXECUTIVE'
  | 'LEGAL_LIAISON'
  | 'RE_SITE_ENGINEER'
  | 'STORE_MANAGER'
  | 'HR_MANAGER'
  | 'HR_EXECUTIVE'
  | 'IT_ADMIN'
  | 'IT_HEAD'
  | 'STORE_KEEPER'
  | 'PM_MANAGER'
  | 'PLANNING_ENGINEER'
  | 'RE_CRM_EXECUTIVE'
  | 'SITE_CASHIER'
  | 'INTERNAL_AUDITOR';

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
  'CFO',
  'FINANCE_HEAD',
  'ACCOUNTS_MANAGER',
  'ACCOUNT_ANALYST',
  'ACCOUNTANT',
  'VP_PROCUREMENT',
  'PURCHASE_MANAGER',
  'PURCHASE_OFFICER',
  'MATERIAL_ENGINEER',
  'SITE_ENGINEER',
  'EPC_PROJECT_MANAGER',
  'EPC_SITE_ENGINEER',
  'BILLING_ENGINEER',
  'QC_ENGINEER',
  'SAFETY_OFFICER',
  'RE_SALES_MANAGER',
  'RE_SALES_EXECUTIVE',
  'LEGAL_LIAISON',
  'RE_SITE_ENGINEER',
  'STORE_MANAGER',
  'HR_MANAGER',
  'HR_EXECUTIVE',
  'IT_ADMIN',
  'IT_HEAD',
  'STORE_KEEPER',
  'PM_MANAGER',
  'PLANNING_ENGINEER',
  'RE_CRM_EXECUTIVE',
  'SITE_CASHIER',
  'INTERNAL_AUDITOR',
];

const ALL_ROLES: RoleKey[] = [...VALID_ROLES];

const EXECUTIVE_NAV: NavItem[] = [
  { label: 'Command Center', href: '/', icon: LayoutDashboard, roles: ALL_ROLES },
  { label: 'MD Executive Brief', href: '/executive-brief', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'CFO', 'FINANCE_HEAD', 'EPC_PROJECT_MANAGER'] },
  { label: 'MD Approval Center', href: '/md-approvals', icon: ShieldCheck, roles: ['MD', 'ADMIN'] },
];

const EPC_PROJECTS_NAV: NavItem[] = [
  { label: 'Tenders & Bid Pipeline', href: '/tenders', icon: Trophy, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'VP_PROCUREMENT', 'EPC_PROJECT_MANAGER', 'CFO', 'FINANCE_HEAD'] },
  { label: 'BG & Tender EMD Register', href: '/bank-guarantees', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'EPC Projects & Packages', href: '/projects', icon: Building2, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'PM_MANAGER', 'RE_CRM_EXECUTIVE', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'QC_ENGINEER', 'SAFETY_OFFICER', 'RE_SALES_MANAGER', 'RE_SALES_EXECUTIVE', 'LEGAL_LIAISON', 'RE_SITE_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST'] },
  { label: 'WBS & Budget (PS)', href: '/wbs', icon: FolderTree, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Drawing & GFC Register', href: '/drawings', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'VP_PROCUREMENT', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'QC_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'BOQ & Tender Estimates', href: '/boq', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'ACCOUNT_ANALYST'] },
  { label: 'Material Estimator', href: '/estimation', icon: Calculator, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'RE_SITE_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Variations & EOT Claims', href: '/variations', icon: FileDiff, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'VP_PROCUREMENT', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Price Variation (PVC)', href: '/pvc-calculator', icon: Calculator, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'BILLING_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
];

const PROCUREMENT_NAV: NavItem[] = [
  { label: 'Material Request (MR)', href: '/mr', icon: FilePlus2, roles: ['MD', 'ADMIN', 'STORE_KEEPER', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER'] },
  { label: 'RFQ & Comparative Statement', href: '/rfq', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER'] },
  { label: 'Purchase Orders (PO)', href: '/po', icon: ShoppingCart, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Sub-Contractor Work Orders', href: '/subcontracts', icon: Briefcase, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'BILLING_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Service Entry Sheet (SES)', href: '/ses', icon: FileCheck2, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Vendor Master', href: '/vendors', icon: Users, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER'] },
  { label: 'Vendor Performance Rating', href: '/vendor-rating', icon: Award, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER'] },
];

const STORE_INVENTORY_NAV: NavItem[] = [
  { label: 'Central Store GRN (against PO)', href: '/store', icon: Warehouse, roles: ['MD', 'ADMIN', 'STORE_KEEPER', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Advanced Store & Inventory', href: '/store-advanced', icon: Warehouse, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'STORE_MANAGER', 'EPC_PROJECT_MANAGER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'SITE_ENGINEER', 'CFO', 'FINANCE_HEAD'] },
  { label: 'Delivery Challan (Print)', href: '/grn', icon: Receipt, roles: ['MD', 'ADMIN', 'STORE_KEEPER', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'QC_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Return to Vendor / DN (122)', href: '/grn-returns', icon: Undo2, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Material Issue (201/221)', href: '/material-issue', icon: Boxes, roles: ['MD', 'ADMIN', 'STORE_KEEPER', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER'] },
  { label: 'Inventory Stock', href: '/inventory', icon: Boxes, roles: ['MD', 'ADMIN', 'STORE_KEEPER', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'STORE_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Gate Entry & Weighbridge', href: '/gate-entry', icon: Warehouse, roles: ['MD', 'ADMIN', 'STORE_KEEPER', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Stock Transfer (STN 301)', href: '/stock-transfer', icon: Boxes, roles: ['MD', 'ADMIN', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER'] },
  { label: 'Batch / Heat No & FIFO', href: '/batch-tracking', icon: ClipboardCheck, roles: ['MD', 'ADMIN', 'STORE_KEEPER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'SITE_ENGINEER', 'QC_ENGINEER'] },
  { label: 'Tools & Shuttering (RGP)', href: '/tools-rgp', icon: Wrench, roles: ['MD', 'ADMIN', 'STORE_KEEPER', 'PM_MANAGER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Reorder / Low-Stock Alerts', href: '/reorder-alerts', icon: ShieldAlert, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'STORE_MANAGER', 'EPC_PROJECT_MANAGER'] },
  { label: 'Physical Stock Audit', href: '/stock-audit', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'ACCOUNTANT'] },
  { label: 'Bin Location & Scrap', href: '/scrap-register', icon: Boxes, roles: ['MD', 'ADMIN', 'STORE_MANAGER', 'EPC_PROJECT_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Material Valuation (MAP)', href: '/valuation', icon: Scale, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'STORE_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Material Reconciliation & Wastage', href: '/reconciliation', icon: Scale, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'INTERNAL_AUDITOR', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'BILLING_ENGINEER', 'QC_ENGINEER', 'STORE_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'BOQ vs Store Wastage Recon', href: '/material-reconciliation', icon: Scale, roles: ['MD', 'ADMIN', 'PLANNING_ENGINEER', 'INTERNAL_AUDITOR', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'MATERIAL_ENGINEER', 'EPC_PROJECT_MANAGER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'QC_ENGINEER', 'RE_SITE_ENGINEER', 'SITE_ENGINEER', 'STORE_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
];

const SITE_BILLING_HSE_NAV: NavItem[] = [
  { label: 'Site Daily Progress (DPR)', href: '/dpr', icon: ClipboardCheck, roles: ['MD', 'ADMIN', 'PM_MANAGER', 'PLANNING_ENGINEER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'QC_ENGINEER', 'SAFETY_OFFICER', 'RE_SITE_ENGINEER'] },
  { label: 'Site Photo Gallery', href: '/site-gallery', icon: Camera, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'QC_ENGINEER', 'SAFETY_OFFICER', 'RE_SITE_ENGINEER'] },
  { label: 'Measurement Book (MB)', href: '/mb-bills', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Contractor RA Billing', href: '/contractor-billing', icon: HardHat, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'DLP & Retention Tracker', href: '/dlp-retention', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'BILLING_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Client / Govt EPC RA Invoicing', href: '/client-billing', icon: Receipt, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'BILLING_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Site Daily Payments', href: '/site-payments', icon: Wallet, roles: ['MD', 'ADMIN', 'SITE_CASHIER', 'PM_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Site Petty Cash & Imprest', href: '/petty-cash', icon: Coins, roles: ['MD', 'ADMIN', 'SITE_CASHIER', 'PM_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Plant, Machinery & Diesel', href: '/machinery', icon: HardHat, roles: ['MD', 'ADMIN', 'PM_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Preventive Maintenance (PM)', href: '/maintenance', icon: Wrench, roles: ['MD', 'ADMIN', 'PM_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'] },
  { label: 'Quality & Lab Tests (QM)', href: '/qm', icon: ClipboardCheck, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'QC_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Permit to Work (PTW)', href: '/ptw', icon: ShieldAlert, roles: ['MD', 'ADMIN', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'SAFETY_OFFICER', 'RE_SITE_ENGINEER'] },
  { label: 'Safety & HSE Register', href: '/safety', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'PM_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'SAFETY_OFFICER', 'RE_SITE_ENGINEER'] },
  { label: 'QC & Site Compliance', href: '/compliance', icon: ClipboardCheck, roles: ['MD', 'ADMIN', 'PM_MANAGER', 'EPC_PROJECT_MANAGER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'QC_ENGINEER', 'SAFETY_OFFICER', 'RE_SITE_ENGINEER'] },
];

const REAL_ESTATE_NAV: NavItem[] = [
  { label: 'Leads & CRM', href: '/leads', icon: Users, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'RE_SALES_EXECUTIVE'] },
  { label: 'Unit Matrix & CLP Sales', href: '/sales', icon: Home, roles: ['MD', 'ADMIN', 'RE_CRM_EXECUTIVE', 'RE_SALES_MANAGER', 'RE_SALES_EXECUTIVE', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Broker Commission (194H)', href: '/broker-commission', icon: BadgeIndianRupee, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Cost Sheet Generator', href: '/cost-sheet', icon: Calculator, roles: ['MD', 'ADMIN', 'RE_CRM_EXECUTIVE', 'RE_SALES_MANAGER', 'RE_SALES_EXECUTIVE', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'RERA Escrow & Finance Ledger', href: '/finance', icon: BadgeIndianRupee, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'RE_SALES_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Customer Receipts (70/30)', href: '/customer-payments', icon: Receipt, roles: ['MD', 'ADMIN', 'RE_CRM_EXECUTIVE', 'RE_SALES_MANAGER', 'RE_SALES_EXECUTIVE', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Customer Ledger', href: '/customer-ledger', icon: FileSearch, roles: ['MD', 'ADMIN', 'RE_CRM_EXECUTIVE', 'RE_SALES_MANAGER', 'RE_SALES_EXECUTIVE', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Demand Notes, Snag & Brokers', href: '/re-handover', icon: Home, roles: ['MD', 'ADMIN', 'RE_CRM_EXECUTIVE', 'RE_SALES_MANAGER', 'RE_SALES_EXECUTIVE', 'RE_SITE_ENGINEER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Society & CAM Billing', href: '/facility-billing', icon: Building2, roles: ['MD', 'ADMIN', 'RE_CRM_EXECUTIVE', 'RE_SALES_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Land Bank & PBG / EMD', href: '/contracts-epc', icon: Scale, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'LEGAL_LIAISON', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Ind AS 115 & RERA Gate', href: '/revenue-recognition', icon: BadgeIndianRupee, roles: ['MD', 'ADMIN', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'RERA Compliance Calendar', href: '/compliance-calendar', icon: CalendarCheck, roles: ['MD', 'ADMIN', 'RE_SALES_MANAGER', 'LEGAL_LIAISON', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT', 'EPC_PROJECT_MANAGER'] },
];

const CORPORATE_FINANCE_NAV: NavItem[] = [
  { label: 'Master Accounts & Ledger', href: '/finance', icon: Landmark, roles: ['MD', 'ADMIN', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: '3-Way Invoice Matching', href: '/vendor-bills', icon: FileCheck2, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT', 'VP_PROCUREMENT', 'PURCHASE_MANAGER'] },
  { label: 'Cost & Profit Centers (FI/CO)', href: '/cost-centers', icon: Landmark, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Cash Flow Forecast (FI-TR)', href: '/cash-flow', icon: Banknote, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'TDS & GST Reconciliation', href: '/tax-compliance', icon: Scale, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Fixed Assets & Depreciation', href: '/fixed-assets', icon: Landmark, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT', 'EPC_PROJECT_MANAGER'] },
  { label: 'Insurance & CAR/WC Register', href: '/insurance-register', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT', 'EPC_PROJECT_MANAGER'] },
  { label: 'Legal & RERA Cases', href: '/legal-cases', icon: Scale, roles: ['MD', 'ADMIN', 'CFO', 'FINANCE_HEAD', 'EPC_PROJECT_MANAGER', 'RE_SALES_MANAGER', 'LEGAL_LIAISON'] },
  { label: 'Accounting Approval Hub', href: '/finance/approvals', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Bank & Treasury', href: '/bank', icon: Banknote, roles: ['MD', 'ADMIN', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Loans, EMI & Credit Limits', href: '/loan-tracker', icon: Landmark, roles: ['MD', 'ADMIN', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST', 'ACCOUNTANT'] },
  { label: 'Project Cost & Budget Matrix', href: '/analytics', icon: FileSpreadsheet, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNT_ANALYST'] },
  { label: 'MIS Reports', href: '/reports', icon: FileSearch, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST'] },
  { label: 'Accounting Rules Master', href: '/accounting-rules', icon: Scale, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNT_ANALYST'] },
];

const HR_SUB_ITEMS: NavItem[] = [
  { label: 'Staff Onboarding & Code', href: '/hr?tab=onboarding', icon: UserPlus, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'] },
  { label: 'Employee Master Data', href: '/hr?tab=master', icon: IdCard, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'] },
  { label: 'Leave & Attendance', href: '/hr-attendance', icon: CalendarCheck, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'SAFETY_OFFICER', 'RE_SITE_ENGINEER'] },
  { label: 'Site Deployment Roster', href: '/hr-roster', icon: UsersRound, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'EPC_PROJECT_MANAGER'] },
  { label: 'Labor Muster Roll', href: '/hr?tab=muster', icon: UsersRound, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'RE_SITE_ENGINEER'] },
  { label: 'Offer & Appointment Letters', href: '/hr?tab=letters', icon: FileSignature, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'] },
  { label: 'Monthly Payroll & Statutory', href: '/hr?tab=payroll', icon: Banknote, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Expense Claims', href: '/hr-claims', icon: Receipt, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Statutory (PF/ESIC/PT)', href: '/hr-statutory', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'ACCOUNTANT'] },
  { label: 'Appraisals & Increments', href: '/hr-appraisal', icon: Award, roles: ['MD', 'ADMIN', 'HR_MANAGER'] },
  { label: 'Exit & F&F Clearance', href: '/hr-exit', icon: UserCheck, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD', 'CFO', 'FINANCE_HEAD'] },
];

const IT_AND_AUDIT_ITEMS: NavItem[] = [
  { label: 'ERP Dev & QA Tracker', href: '/dev-tracker', icon: Activity, roles: ['MD', 'ADMIN', 'VP_PROCUREMENT', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'Document Center (PO/WO/Rcpt)', href: '/documents', icon: FileText, roles: ALL_ROLES },
  { label: 'DMS & Compliance Vault', href: '/dms', icon: FileCheck2, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'CFO', 'FINANCE_HEAD', 'ACCOUNTS_MANAGER', 'EPC_PROJECT_MANAGER', 'LEGAL_LIAISON', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'IT Governance & Login Provisioning', href: '/hr-provisioning', icon: KeyRound, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'Role & Module Access Form', href: '/role-management', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'IT Assets & Support Helpdesk', href: '/it-desk', icon: Laptop, roles: ['MD', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'Licenses & Subscriptions', href: '/it-licenses', icon: KeyRound, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD', 'CFO', 'FINANCE_HEAD'] },
  { label: 'Backup & Security Checks', href: '/it-security', icon: ShieldCheck, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'Vendor AMC & SLA', href: '/it-amc', icon: Wrench, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD', 'CFO', 'FINANCE_HEAD'] },
  { label: 'Change & Deployment Log', href: '/it-changes', icon: GitBranch, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'System Health & RBAC Matrix', href: '/system-health', icon: Database, roles: ['MD', 'ADMIN', 'IT_ADMIN', 'IT_HEAD'] },
  { label: 'System Audit Logs', href: '/audit-logs', icon: FileSearch, roles: ['MD', 'ADMIN', 'INTERNAL_AUDITOR', 'IT_ADMIN', 'IT_HEAD', 'CFO', 'FINANCE_HEAD', 'ACCOUNT_ANALYST'] },
];

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : null;
}

function isRouteMatch(
  pathname: string,
  currentTab: string | null,
  href: string
): boolean {
  const [baseHref, queryString] = href.split('?');

  if (queryString) {
    if (pathname !== baseHref) return false;
    const linkParams = new URLSearchParams(queryString);
    const expectedTab = (linkParams.get('tab') || '').toLowerCase();
    const activeTab = (currentTab || '').toLowerCase();

    if (!activeTab) {
      return expectedTab === 'master';
    }
    if (activeTab === 'employees' && expectedTab === 'master') {
      return true;
    }
    if (activeTab === 'add_staff' && expectedTab === 'onboarding') {
      return true;
    }
    return activeTab === expectedTab;
  }

  if (baseHref === '/' || baseHref === '/finance') {
    return pathname === baseHref;
  }

  return pathname === baseHref || pathname.startsWith(baseHref + '/');
}

function SidebarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get('tab');

  const [role, setRole] = useState<RoleKey | null>(null);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const cookieRole = getCookie('erp_role');
    const storedRole = typeof window !== 'undefined' ? localStorage.getItem('erp_role') : null;
    const parsed = parseErpRole(cookieRole || storedRole);
    setRole(parsed && VALID_ROLES.includes(parsed as RoleKey) ? (parsed as RoleKey) : null);
  }, []);

  const isItRole = role === 'IT_ADMIN' || role === 'IT_HEAD';
  const has = (item: NavItem) => (role ? item.roles.includes(role) : false);

  const visibleExecNav = useMemo(() => EXECUTIVE_NAV.filter(has), [role]);

  const sections: NavSection[] = useMemo(() => {
    const rawSections: NavSection[] = [
      { id: 'epc-projects', title: '1. EPC Projects & Engg', icon: Building2, accent: 'indigo', headerStyle: 'dark', items: EPC_PROJECTS_NAV.filter(has) },
      { id: 'procurement', title: '2. Procurement & Contracts', icon: ShoppingCart, accent: 'indigo', headerStyle: 'dark', items: PROCUREMENT_NAV.filter(has) },
      { id: 'store', title: '3. Central Store & Inventory', icon: Warehouse, accent: 'indigo', headerStyle: 'dark', items: STORE_INVENTORY_NAV.filter(has) },
      { id: 'site-ops', title: '4. Site Ops, Billing & HSE', icon: HardHat, accent: 'indigo', headerStyle: 'dark', items: SITE_BILLING_HSE_NAV.filter(has) },
      { id: 'real-estate', title: '5. Real Estate & RERA', icon: Home, accent: 'teal', headerStyle: 'teal', items: REAL_ESTATE_NAV.filter(has) },
      { id: 'finance', title: '6. Corporate Finance & Tax', icon: Landmark, accent: 'indigo', headerStyle: 'dark', items: CORPORATE_FINANCE_NAV.filter(has) },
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
      { id: 'it-audit', title: '8. IT & Audit Governance', icon: Server, accent: 'indigo', headerStyle: 'dark', items: IT_AND_AUDIT_ITEMS.filter(has) },
    ];

    return rawSections.filter((s) => s.items.length > 0);
  }, [role, isItRole]);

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

  const renderNavLink = (
    item: NavItem,
    accent: 'indigo' | 'teal' = 'indigo',
    subtitle?: string,
    isPinned = false
  ) => {
    const Icon = item.icon;
    const isActive = isRouteMatch(pathname, currentTab, item.href);

    const activeClasses =
      accent === 'teal'
        ? 'bg-gradient-to-r from-teal-500 via-emerald-600 to-teal-600 text-white border border-teal-400/80 border-b-[3px] border-b-teal-800 shadow-[0_6px_16px_-3px_rgba(13,148,136,0.45)] -translate-y-[1px]'
        : 'bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white border border-indigo-400/80 border-b-[3px] border-b-indigo-900 shadow-[0_6px_16px_-3px_rgba(79,70,229,0.45)] -translate-y-[1px]';

    const inactiveClasses = isPinned
      ? 'bg-white text-slate-700 border border-slate-200/90 border-b-[3px] border-b-slate-300 shadow-[0_3px_8px_-2px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-indigo-600 hover:to-violet-600 hover:text-white hover:border-indigo-500 hover:border-b-indigo-800 hover:shadow-[0_8px_18px_-4px_rgba(79,70,229,0.45)] active:translate-y-[1px] active:border-b-[1px]'
      : accent === 'teal'
      ? 'bg-white/90 text-slate-700 border border-slate-200/80 border-b-[2px] border-b-slate-300/80 shadow-[0_2px_5px_-1px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-teal-500 hover:to-emerald-600 hover:text-white hover:border-teal-400 hover:border-b-teal-800 hover:shadow-[0_6px_14px_-3px_rgba(13,148,136,0.4)] active:translate-y-[1px] active:border-b-[1px]'
      : 'bg-white/90 text-slate-700 border border-slate-200/80 border-b-[2px] border-b-slate-300/80 shadow-[0_2px_5px_-1px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-indigo-600 hover:to-violet-600 hover:text-white hover:border-indigo-400 hover:border-b-indigo-800 hover:shadow-[0_6px_14px_-3px_rgba(79,70,229,0.4)] active:translate-y-[1px] active:border-b-[1px]';

    return (
      <Link
        key={`${item.label}-${item.href}`}
        href={item.href}
        onClick={() => setSearchQuery('')}
        title={item.label}
        className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200 ease-out ${
          isActive ? activeClasses : inactiveClasses
        }`}
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-200 ${
            isActive
              ? 'bg-white/20 text-white shadow-inner'
              : accent === 'teal'
              ? 'bg-teal-50 text-teal-600 group-hover:bg-white/20 group-hover:text-white group-hover:scale-105'
              : 'bg-indigo-50 text-indigo-600 group-hover:bg-white/20 group-hover:text-white group-hover:scale-105'
          }`}
        >
          <Icon className="h-[16px] w-[16px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className={`truncate ${isActive ? 'font-bold tracking-wide' : 'font-semibold'}`}>
            {item.label}
          </div>
          {subtitle && (
            <div
              className={`truncate text-[11px] font-medium transition-colors ${
                isActive ? 'text-white/80' : 'text-slate-400 group-hover:text-white/80'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      </Link>
    );
  };

  const divisionBadge =
    role?.startsWith('RE_') || role === 'LEGAL_LIAISON'
      ? 'REAL ESTATE'
      : role?.startsWith('EPC_') ||
        role === 'BILLING_ENGINEER' ||
        role === 'QC_ENGINEER' ||
        role === 'SAFETY_OFFICER' ||
        role === 'SITE_ENGINEER' || role === 'PM_MANAGER' || role === 'PLANNING_ENGINEER'
      ? 'EPC'
      : 'CORP';

  // Slim Collapsed Sidebar Mode
  if (collapsed) {
    return (
      <aside className="flex h-screen w-[76px] shrink-0 flex-col items-center border-r border-slate-800 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 py-4 text-white shadow-xl select-none">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Sidebar"
          className="mb-5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 border-b-[3px] border-b-black/50 bg-white/10 text-indigo-200 shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-600 hover:text-white hover:shadow-indigo-600/40 active:translate-y-[1px]"
        >
          <PanelLeftOpen className="h-5 w-5" />
        </button>

        <nav className="flex flex-1 flex-col items-center gap-2.5 overflow-y-auto px-1">
          {visibleExecNav.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteMatch(pathname, currentTab, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={`flex h-10 w-10 items-center justify-center rounded-xl border border-b-[3px] transition-all duration-200 ${
                  isActive
                    ? 'border-indigo-400 border-b-indigo-900 bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-600/40'
                    : 'border-white/10 border-b-black/40 bg-white/5 text-slate-300 hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-indigo-600 hover:text-white hover:shadow-md hover:shadow-indigo-500/40'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </Link>
            );
          })}

          <div className="my-2 h-px w-8 bg-white/15" />

          {sections.map((section) => {
            const SectionIcon = section.icon;
            const hasActiveChild = section.items.some((i) =>
              isRouteMatch(pathname, currentTab, i.href)
            );
            return (
              <button
                key={section.id}
                type="button"
                title={section.title}
                onClick={() => {
                  setCollapsed(false);
                  setOpenSection(section.id);
                }}
                className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-b-[3px] transition-all duration-200 ${
                  hasActiveChild
                    ? section.headerStyle === 'teal'
                      ? 'border-teal-400 border-b-teal-900 bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-600/40'
                      : 'border-indigo-400 border-b-indigo-900 bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-600/40'
                    : section.headerStyle === 'teal'
                    ? 'border-white/10 border-b-black/40 bg-white/5 text-slate-300 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-teal-600 hover:text-white hover:shadow-md hover:shadow-teal-500/40'
                    : 'border-white/10 border-b-black/40 bg-white/5 text-slate-300 hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-indigo-600 hover:text-white hover:shadow-md hover:shadow-indigo-500/40'
                }`}
              >
                <SectionIcon className="h-[18px] w-[18px]" />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={handleSignOut}
          title="Sign Out"
          className="mt-3 flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-rose-500/30 border-b-[3px] border-b-rose-950 bg-rose-500/10 text-rose-300 transition-all duration-200 hover:-translate-y-0.5 hover:bg-rose-600 hover:text-white hover:shadow-lg hover:shadow-rose-600/40 active:translate-y-[1px]"
        >
          <LogOut className="h-[18px] w-[18px]" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="flex h-screen w-72 shrink-0 flex-col border-r border-slate-200/90 bg-gradient-to-b from-slate-100 via-slate-50 to-indigo-50/40 text-slate-900 shadow-lg select-none">
      {/* Modern Corporate Brand Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 px-4 py-4 text-white shadow-md">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-indigo-500/20 blur-2xl" />
        <div className="relative flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-400/50 border-b-[3px] border-b-indigo-900 bg-gradient-to-br from-indigo-500 via-violet-600 to-purple-600 text-sm font-black tracking-tight text-white shadow-lg shadow-indigo-600/40">
              UE
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-[0.18em] text-indigo-300 uppercase">
                Enterprise ERP
              </p>
              <h1 className="truncate text-[13px] font-extrabold tracking-wide text-white">
                UNIVERSAL ENGICON
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Minimize Sidebar"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/15 border-b-2 border-b-black/40 bg-white/10 text-slate-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-600 hover:text-white active:translate-y-[1px]"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        {/* Active Role Pill */}
        <div className="relative mt-3 flex items-center justify-between rounded-xl border border-white/15 bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-slate-100 shadow-inner backdrop-blur-md">
          <span className="flex items-center gap-2 truncate">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]" />
            <span className="truncate font-bold tracking-wide">{role || 'Guest'}</span>
          </span>
          <span className="rounded-lg border border-indigo-400/30 bg-indigo-500/30 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-indigo-100 shadow-sm">
            {divisionBadge}
          </span>
        </div>

        {/* Quick Module Search */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search module..."
            className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 pl-9 pr-8 text-[13px] text-white placeholder-slate-300/80 shadow-inner transition focus:border-indigo-400 focus:bg-white/15 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-300 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 space-y-2.5 overflow-y-auto px-3 py-4">
        {searchQuery.trim() ? (
          <div className="space-y-2">
            <p className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Results ({searchResults.length})
            </p>
            {searchResults.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-500 shadow-sm">
                No module found.
              </div>
            ) : (
              searchResults.map(({ item, sectionTitle, accent }) =>
                renderNavLink(item, accent, sectionTitle, true)
              )
            )}
          </div>
        ) : (
          <>
            {/* Executive Pinned Links */}
            <div className="space-y-2 pb-1.5">
              {visibleExecNav.map((item) => renderNavLink(item, 'indigo', undefined, true))}
            </div>

            <div className="flex items-center justify-between px-1.5 pt-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Modules &amp; Divisions
              </span>
              {openSection && (
                <button
                  type="button"
                  onClick={() => setOpenSection(null)}
                  className="cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-bold text-indigo-600 transition hover:bg-indigo-100 hover:text-indigo-800"
                >
                  Collapse All
                </button>
              )}
            </div>

            {/* Collapsible Divisions - 3D Protruding Buttons */}
            <div className="space-y-2.5">
              {sections.map((section) => {
                const SectionIcon = section.icon;
                const isOpen = openSection === section.id;
                const hasActiveChild = section.items.some((i) =>
                  isRouteMatch(pathname, currentTab, i.href)
                );
                const isHighlighted = hasActiveChild || isOpen;
                const isTeal = section.headerStyle === 'teal';

                const headerClasses = isTeal
                  ? isHighlighted
                    ? 'border-teal-400 border-b-[3px] border-b-teal-800 bg-gradient-to-r from-teal-500 via-emerald-600 to-teal-600 text-white shadow-[0_7px_16px_-3px_rgba(13,148,136,0.45)] -translate-y-[1px]'
                    : 'border-slate-200/90 border-b-[3px] border-b-slate-300 bg-white text-slate-800 shadow-[0_3px_8px_-2px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 hover:border-teal-400 hover:border-b-teal-800 hover:bg-gradient-to-r hover:from-teal-500 hover:to-emerald-600 hover:text-white hover:shadow-[0_8px_18px_-4px_rgba(13,148,136,0.45)] active:translate-y-[1px] active:border-b-[1px]'
                  : isHighlighted
                  ? 'border-indigo-400 border-b-[3px] border-b-indigo-900 bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white shadow-[0_7px_16px_-3px_rgba(79,70,229,0.45)] -translate-y-[1px]'
                  : 'border-slate-200/90 border-b-[3px] border-b-slate-300 bg-white text-slate-800 shadow-[0_3px_8px_-2px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 hover:border-indigo-400 hover:border-b-indigo-800 hover:bg-gradient-to-r hover:from-indigo-600 hover:to-violet-600 hover:text-white hover:shadow-[0_8px_18px_-4px_rgba(79,70,229,0.45)] active:translate-y-[1px] active:border-b-[1px]';

                const iconBadgeClasses = isHighlighted
                  ? 'bg-white/20 text-white shadow-inner'
                  : isTeal
                  ? 'bg-teal-50 text-teal-600 group-hover:bg-white/20 group-hover:text-white group-hover:scale-105'
                  : 'bg-indigo-50 text-indigo-600 group-hover:bg-white/20 group-hover:text-white group-hover:scale-105';

                const countBadgeClasses = isHighlighted
                  ? 'bg-white/20 text-white'
                  : isTeal
                  ? 'bg-teal-50 text-teal-700 group-hover:bg-white/20 group-hover:text-white'
                  : 'bg-slate-100 text-slate-600 group-hover:bg-white/20 group-hover:text-white';

                return (
                  <div key={section.id} className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setOpenSection(isOpen ? null : section.id)}
                      className={`group flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-[13px] font-semibold transition-all duration-200 ease-out ${headerClasses}`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-200 ${iconBadgeClasses}`}
                        >
                          <SectionIcon className="h-4 w-4" />
                        </span>
                        <span className="truncate">{section.title}</span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors duration-200 ${countBadgeClasses}`}
                        >
                          {section.items.length}
                        </span>
                        {isOpen ? (
                          <ChevronDown
                            className={`h-4 w-4 transition-transform duration-200 ${
                              isHighlighted ? 'text-white' : 'text-slate-400 group-hover:text-white'
                            }`}
                          />
                        ) : (
                          <ChevronRight
                            className={`h-4 w-4 transition-all duration-200 group-hover:translate-x-0.5 ${
                              isHighlighted ? 'text-white' : 'text-slate-400 group-hover:text-white'
                            }`}
                          />
                        )}
                      </span>
                    </button>

                    {isOpen && (
                      <div
                        className={`ml-3 space-y-1.5 border-l-2 py-1 pl-2.5 ${
                          section.accent === 'teal' ? 'border-teal-300' : 'border-indigo-300'
                        }`}
                      >
                        {section.items.map((item) => renderNavLink(item, section.accent))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </nav>

      {/* Bottom Sign Out - 3D Protruding Button */}
      <div className="border-t border-slate-200/90 bg-white/90 p-3 backdrop-blur-sm">
        <button
          type="button"
          onClick={handleSignOut}
          className="group flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 border-b-[3px] border-b-slate-300 bg-slate-50 px-4 py-2.5 text-[13px] font-bold text-slate-700 shadow-[0_3px_8px_-2px_rgba(15,23,42,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-500 hover:border-b-rose-800 hover:bg-gradient-to-r hover:from-rose-600 hover:to-red-600 hover:text-white hover:shadow-[0_8px_18px_-4px_rgba(225,29,72,0.45)] active:translate-y-[1px] active:border-b-[1px]"
        >
          <LogOut className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

export default function Sidebar() {
  return (
    <Suspense
      fallback={
        <aside className="h-screen w-72 shrink-0 border-r border-slate-200/90 bg-slate-100" />
      }
    >
      <SidebarContent />
    </Suspense>
  );
}

