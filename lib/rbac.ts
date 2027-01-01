export type ErpDivision = 'EPC_INFRA' | 'REAL_ESTATE' | 'CORPORATE';

export type ErpRole =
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
  | 'STORE_MANAGER'
  | 'EPC_PROJECT_MANAGER'
  | 'EPC_SITE_ENGINEER'
  | 'BILLING_ENGINEER'
  | 'QC_ENGINEER'
  | 'SAFETY_OFFICER'
  | 'SITE_ENGINEER'
  | 'RE_SALES_MANAGER'
  | 'RE_SALES_EXECUTIVE'
  | 'LEGAL_LIAISON'
  | 'RE_SITE_ENGINEER'
  | 'HR_MANAGER'
  | 'HR_EXECUTIVE'
  | 'IT_ADMIN'
  | 'IT_HEAD'
  | 'STORE_KEEPER'
  | 'PM_MANAGER'
  | 'PLANNING_ENGINEER'
  | 'RE_CRM_EXECUTIVE'
  | 'SITE_CASHIER'
  | 'INTERNAL_AUDITOR'
  | 'PENDING';

export type UserRole = ErpRole;

export const ERP_ROLE_COOKIE_NAME = 'erp_role';

export const ROLE_DIVISION_MAP: Record<ErpRole, ErpDivision> = {
  MD: 'CORPORATE',
  ADMIN: 'CORPORATE',
  CFO: 'CORPORATE',
  FINANCE_HEAD: 'CORPORATE',
  ACCOUNTS_MANAGER: 'CORPORATE',
  ACCOUNT_ANALYST: 'CORPORATE',
  ACCOUNTANT: 'CORPORATE',
  VP_PROCUREMENT: 'CORPORATE',
  PURCHASE_MANAGER: 'CORPORATE',
  PURCHASE_OFFICER: 'CORPORATE',
  MATERIAL_ENGINEER: 'CORPORATE',
  STORE_MANAGER: 'CORPORATE',
  HR_MANAGER: 'CORPORATE',
  HR_EXECUTIVE: 'CORPORATE',
  IT_ADMIN: 'CORPORATE',
  IT_HEAD: 'CORPORATE',
  EPC_PROJECT_MANAGER: 'EPC_INFRA',
  EPC_SITE_ENGINEER: 'EPC_INFRA',
  BILLING_ENGINEER: 'EPC_INFRA',
  QC_ENGINEER: 'EPC_INFRA',
  SAFETY_OFFICER: 'EPC_INFRA',
  SITE_ENGINEER: 'EPC_INFRA',
  RE_SALES_MANAGER: 'REAL_ESTATE',
  RE_SALES_EXECUTIVE: 'REAL_ESTATE',
  LEGAL_LIAISON: 'REAL_ESTATE',
  RE_SITE_ENGINEER: 'REAL_ESTATE',
  RE_CRM_EXECUTIVE: 'REAL_ESTATE',
  PM_MANAGER: 'EPC_INFRA',
  PLANNING_ENGINEER: 'EPC_INFRA',
  STORE_KEEPER: 'CORPORATE',
  SITE_CASHIER: 'CORPORATE',
  INTERNAL_AUDITOR: 'CORPORATE',
  PENDING: 'CORPORATE',
};

const FINANCE_FULL_ROUTES: string[] = [
  '/',
  '/dms',
  '/documents',
  '/executive-brief',
  '/tenders',
  '/bank-guarantees',
  '/projects',
  '/wbs',
  '/estimation',
  '/variations',
  '/pvc-calculator',
  '/subcontracts',
  '/po',
  '/grn',
  '/grn-returns',
  '/ses',
  '/store',
  '/store-advanced',
  '/inventory',
  '/stock-audit',
  '/scrap-register',
  '/valuation',
  '/reconciliation',
  '/material-reconciliation',
  '/contractor-billing',
  '/dlp-retention',
  '/billing',
  '/client-billing',
  '/ra',
  '/site-payments',
  '/petty-cash',
  '/sales',
  '/broker-commission',
  '/cost-sheet',
  '/re-handover',
  '/facility-billing',
  '/compliance-calendar',
  '/finance',
  '/finance/approvals',
  '/vendor-bills',
  '/cost-centers',
  '/cash-flow',
  '/tax-compliance',
  '/fixed-assets',
  '/insurance-register',
  '/legal-cases',
  '/hr',
  '/hr-exit',
  '/hr-claims',
  '/hr-statutory',
  '/payroll',
  '/it-licenses',
  '/it-amc',
  '/audit-logs',
  '/customer-payments',
  '/customer-ledger',
  '/contracts-epc',
  '/revenue-recognition',
  '/bank',
  '/loan-tracker',
  '/analytics',
  '/reports',
  '/accounting-rules',
];

export const ROLE_ALLOWED_ROUTES: Record<ErpRole, string[]> = {
  MD: ['*'],
  ADMIN: ['*'],
  CFO: FINANCE_FULL_ROUTES,
  FINANCE_HEAD: FINANCE_FULL_ROUTES,
  ACCOUNTS_MANAGER: [
    '/',
    '/dms',
    '/documents',
    '/bank-guarantees',
    '/projects',
    '/wbs',
    '/estimation',
    '/variations',
    '/pvc-calculator',
    '/subcontracts',
    '/po',
    '/grn',
    '/grn-returns',
    '/ses',
    '/store',
    '/inventory',
    '/stock-audit',
    '/scrap-register',
    '/valuation',
    '/reconciliation',
    '/material-reconciliation',
    '/contractor-billing',
    '/dlp-retention',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/petty-cash',
    '/sales',
    '/broker-commission',
    '/cost-sheet',
    '/re-handover',
    '/facility-billing',
    '/compliance-calendar',
    '/finance',
    '/finance/approvals',
    '/vendor-bills',
    '/cost-centers',
    '/cash-flow',
    '/tax-compliance',
    '/fixed-assets',
    '/insurance-register',
    '/hr',
    '/hr-claims',
    '/hr-statutory',
    '/payroll',
    '/customer-payments',
    '/customer-ledger',
    '/contracts-epc',
    '/revenue-recognition',
    '/bank',
    '/loan-tracker',
    '/reports',
    '/accounting-rules',
  ],
  ACCOUNT_ANALYST: [
    '/',
    '/documents',
    '/bank-guarantees',
    '/projects',
    '/wbs',
    '/boq',
    '/estimation',
    '/variations',
    '/po',
    '/grn',
    '/grn-returns',
    '/inventory',
    '/stock-audit',
    '/valuation',
    '/reconciliation',
    '/material-reconciliation',
    '/contractor-billing',
    '/dlp-retention',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/petty-cash',
    '/sales',
    '/cost-sheet',
    '/compliance-calendar',
    '/finance',
    '/finance/approvals',
    '/vendor-bills',
    '/cost-centers',
    '/cash-flow',
    '/tax-compliance',
    '/fixed-assets',
    '/customer-payments',
    '/customer-ledger',
    '/revenue-recognition',
    '/bank',
    '/loan-tracker',
    '/audit-logs',
    '/analytics',
    '/reports',
    '/accounting-rules',
  ],
  ACCOUNTANT: [
    '/',
    '/documents',
    '/bank-guarantees',
    '/projects',
    '/wbs',
    '/estimation',
    '/variations',
    '/pvc-calculator',
    '/subcontracts',
    '/po',
    '/grn',
    '/grn-returns',
    '/ses',
    '/store',
    '/inventory',
    '/stock-audit',
    '/scrap-register',
    '/valuation',
    '/reconciliation',
    '/material-reconciliation',
    '/contractor-billing',
    '/dlp-retention',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/petty-cash',
    '/sales',
    '/broker-commission',
    '/cost-sheet',
    '/re-handover',
    '/facility-billing',
    '/compliance-calendar',
    '/finance',
    '/finance/approvals',
    '/vendor-bills',
    '/cost-centers',
    '/cash-flow',
    '/tax-compliance',
    '/fixed-assets',
    '/insurance-register',
    '/hr',
    '/hr-claims',
    '/hr-statutory',
    '/payroll',
    '/customer-payments',
    '/customer-ledger',
    '/contracts-epc',
    '/revenue-recognition',
    '/bank',
    '/loan-tracker',
  ],
  VP_PROCUREMENT: [
    '/',
    '/documents',
    '/dev-tracker',
    '/tenders',
    '/projects',
    '/wbs',
    '/drawings',
    '/boq',
    '/estimation',
    '/variations',
    '/subcontracts',
    '/mr',
    '/rfq',
    '/po',
    '/vendor-bills',
    '/grn',
    '/grn-returns',
    '/ses',
    '/store',
    '/store-advanced',
    '/inventory',
    '/reorder-alerts',
    '/material-reconciliation',
    '/vendors',
    '/vendor-rating',
  ],
  PURCHASE_MANAGER: [
    '/',
    '/documents',
    '/projects',
    '/wbs',
    '/boq',
    '/estimation',
    '/subcontracts',
    '/mr',
    '/rfq',
    '/po',
    '/vendor-bills',
    '/grn',
    '/grn-returns',
    '/material-issue',
    '/ses',
    '/store',
    '/store-advanced',
    '/gate-entry',
    '/stock-transfer',
    '/reorder-alerts',
    '/inventory',
    '/valuation',
    '/material-reconciliation',
    '/vendors',
    '/vendor-rating',
  ],
  PURCHASE_OFFICER: [
    '/',
    '/documents',
    '/mr',
    '/rfq',
    '/po',
    '/vendors',
  ],
  MATERIAL_ENGINEER: [
    '/',
    '/documents',
    '/estimation',
    '/mr',
    '/rfq',
    '/po',
    '/grn',
    '/grn-returns',
    '/material-issue',
    '/store',
    '/store-advanced',
    '/gate-entry',
    '/stock-transfer',
    '/batch-tracking',
    '/reorder-alerts',
    '/inventory',
    '/valuation',
    '/reconciliation',
    '/material-reconciliation',
  ],
  STORE_MANAGER: [
    '/',
    '/documents',
    '/mr',
    '/po',
    '/grn',
    '/grn-returns',
    '/material-issue',
    '/store',
    '/store-advanced',
    '/gate-entry',
    '/stock-transfer',
    '/batch-tracking',
    '/tools-rgp',
    '/reorder-alerts',
    '/stock-audit',
    '/scrap-register',
    '/inventory',
    '/valuation',
    '/reconciliation',
    '/material-reconciliation',
  ],
  EPC_PROJECT_MANAGER: [
    '/',
    '/dms',
    '/documents',
    '/executive-brief',
    '/tenders',
    '/bank-guarantees',
    '/projects',
    '/wbs',
    '/drawings',
    '/boq',
    '/estimation',
    '/variations',
    '/pvc-calculator',
    '/subcontracts',
    '/vendor-rating',
    '/dpr',
    '/site-gallery',
    '/ptw',
    '/mr',
    '/rfq',
    '/po',
    '/grn',
    '/grn-returns',
    '/material-issue',
    '/ses',
    '/store',
    '/store-advanced',
    '/gate-entry',
    '/stock-transfer',
    '/batch-tracking',
    '/tools-rgp',
    '/reorder-alerts',
    '/stock-audit',
    '/scrap-register',
    '/inventory',
    '/valuation',
    '/reconciliation',
    '/material-reconciliation',
    '/contractor-billing',
    '/dlp-retention',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/petty-cash',
    '/hr-roster',
    '/mb-bills',
    '/machinery',
    '/maintenance',
    '/qm',
    '/safety',
    '/compliance',
    '/compliance-calendar',
    '/fixed-assets',
    '/insurance-register',
    '/legal-cases',
  ],
  EPC_SITE_ENGINEER: [
    '/',
    '/documents',
    '/projects',
    '/wbs',
    '/drawings',
    '/boq',
    '/estimation',
    '/variations',
    '/dpr',
    '/site-gallery',
    '/ptw',
    '/mr',
    '/grn',
    '/material-issue',
    '/ses',
    '/store',
    '/store-advanced',
    '/gate-entry',
    '/tools-rgp',
    '/inventory',
    '/material-reconciliation',
    '/contractor-billing',
    '/site-payments',
    '/petty-cash',
    '/hr',
    '/hr-attendance',
    '/mb-bills',
    '/machinery',
    '/maintenance',
    '/qm',
    '/safety',
    '/compliance',
  ],
  BILLING_ENGINEER: [
    '/',
    '/documents',
    '/projects',
    '/wbs',
    '/boq',
    '/estimation',
    '/variations',
    '/pvc-calculator',
    '/subcontracts',
    '/ses',
    '/mb-bills',
    '/contractor-billing',
    '/dlp-retention',
    '/billing',
    '/client-billing',
    '/ra',
    '/dpr',
    '/grn',
    '/reconciliation',
    '/material-reconciliation',
  ],
  QC_ENGINEER: [
    '/',
    '/documents',
    '/projects',
    '/drawings',
    '/dpr',
    '/site-gallery',
    '/grn',
    '/batch-tracking',
    '/qm',
    '/compliance',
    '/reconciliation',
    '/material-reconciliation',
  ],
  SAFETY_OFFICER: [
    '/',
    '/documents',
    '/projects',
    '/dpr',
    '/site-gallery',
    '/ptw',
    '/safety',
    '/compliance',
    '/hr-attendance',
  ],
  SITE_ENGINEER: [
    '/',
    '/documents',
    '/projects',
    '/wbs',
    '/drawings',
    '/boq',
    '/estimation',
    '/variations',
    '/dpr',
    '/site-gallery',
    '/ptw',
    '/mr',
    '/grn',
    '/material-issue',
    '/ses',
    '/store',
    '/store-advanced',
    '/gate-entry',
    '/batch-tracking',
    '/tools-rgp',
    '/inventory',
    '/material-reconciliation',
    '/contractor-billing',
    '/billing',
    '/site-payments',
    '/petty-cash',
    '/hr',
    '/hr-attendance',
    '/mb-bills',
    '/machinery',
    '/maintenance',
    '/qm',
    '/safety',
    '/compliance',
  ],
  RE_SALES_MANAGER: [
    '/',
    '/documents',
    '/leads',
    '/projects',
    '/sales',
    '/broker-commission',
    '/cost-sheet',
    '/re-handover',
    '/facility-billing',
    '/compliance-calendar',
    '/legal-cases',
    '/finance',
    '/customer-payments',
    '/customer-ledger',
    '/contracts-epc',
  ],
  RE_SALES_EXECUTIVE: [
    '/',
    '/documents',
    '/leads',
    '/projects',
    '/sales',
    '/cost-sheet',
    '/re-handover',
    '/customer-payments',
    '/customer-ledger',
  ],
  LEGAL_LIAISON: [
    '/',
    '/dms',
    '/documents',
    '/projects',
    '/compliance-calendar',
    '/legal-cases',
    '/contracts-epc',
  ],
  RE_SITE_ENGINEER: [
    '/',
    '/documents',
    '/projects',
    '/drawings',
    '/estimation',
    '/dpr',
    '/site-gallery',
    '/ptw',
    '/mr',
    '/grn',
    '/material-issue',
    '/store',
    '/store-advanced',
    '/inventory',
    '/material-reconciliation',
    '/mb-bills',
    '/site-payments',
    '/petty-cash',
    '/re-handover',
    '/hr',
    '/hr-attendance',
    '/qm',
    '/safety',
    '/compliance',
  ],
  HR_MANAGER: [
    '/',
    '/dms',
    '/documents',
    '/hr',
    '/hr-attendance',
    '/hr-roster',
    '/hr-claims',
    '/hr-statutory',
    '/hr-appraisal',
    '/hr-exit',
    '/payroll',
    '/letters',
    '/hr-provisioning',
    '/it-desk',
  ],
  HR_EXECUTIVE: [
    '/',
    '/documents',
    '/hr',
    '/hr-attendance',
    '/hr-roster',
    '/hr-claims',
    '/letters',
    '/it-desk',
  ],
  IT_ADMIN: [
    '/',
    '/dev-tracker',
    '/dms',
    '/documents',
    '/hr-provisioning',
    '/hr-exit',
    '/it-provisioning',
    '/role-management',
    '/it-desk',
    '/it-licenses',
    '/it-security',
    '/it-amc',
    '/it-changes',
    '/system-health',
    '/audit-logs',
  ],
  IT_HEAD: [
    '/',
    '/dev-tracker',
    '/dms',
    '/documents',
    '/hr-provisioning',
    '/hr-exit',
    '/it-provisioning',
    '/role-management',
    '/it-desk',
    '/it-licenses',
    '/it-security',
    '/it-amc',
    '/it-changes',
    '/system-health',
    '/audit-logs',
  ],
  STORE_KEEPER: ['/', '/documents', '/mr', '/grn', '/material-issue', '/store', '/gate-entry', '/batch-tracking', '/tools-rgp', '/inventory'],
  PM_MANAGER: ['/', '/documents', '/projects', '/dpr', '/machinery', '/maintenance', '/tools-rgp', '/site-payments', '/petty-cash', '/safety', '/compliance'],
  PLANNING_ENGINEER: ['/', '/documents', '/tenders', '/projects', '/wbs', '/drawings', '/boq', '/estimation', '/variations', '/dpr', '/reconciliation', '/material-reconciliation'],
  RE_CRM_EXECUTIVE: ['/', '/documents', '/projects', '/sales', '/cost-sheet', '/customer-payments', '/customer-ledger', '/re-handover', '/facility-billing'],
  SITE_CASHIER: ['/', '/documents', '/site-payments', '/petty-cash'],
  INTERNAL_AUDITOR: ['/', '/dms', '/documents', '/finance', '/vendor-bills', '/cost-centers', '/cash-flow', '/tax-compliance', '/fixed-assets', '/stock-audit', '/valuation', '/reconciliation', '/material-reconciliation', '/analytics', '/reports', '/accounting-rules', '/audit-logs'],
  STORE_KEEPER: [
    '/',
    '/documents',
    '/mr',
    '/grn',
    '/material-issue',
    '/store',
    '/gate-entry',
    '/batch-tracking',
    '/tools-rgp',
    '/inventory',
  ],
  PM_MANAGER: [
    '/',
    '/documents',
    '/projects',
    '/dpr',
    '/machinery',
    '/maintenance',
    '/tools-rgp',
    '/site-payments',
    '/petty-cash',
    '/safety',
    '/compliance',
  ],
  PLANNING_ENGINEER: [
    '/',
    '/documents',
    '/tenders',
    '/projects',
    '/wbs',
    '/drawings',
    '/boq',
    '/estimation',
    '/variations',
    '/dpr',
    '/reconciliation',
    '/material-reconciliation',
  ],
  RE_CRM_EXECUTIVE: [
    '/',
    '/documents',
    '/projects',
    '/sales',
    '/cost-sheet',
    '/customer-payments',
    '/customer-ledger',
    '/re-handover',
    '/facility-billing',
  ],
  SITE_CASHIER: [
    '/',
    '/documents',
    '/site-payments',
    '/petty-cash',
  ],
  INTERNAL_AUDITOR: [
    '/',
    '/dms',
    '/documents',
    '/finance',
    '/vendor-bills',
    '/cost-centers',
    '/cash-flow',
    '/tax-compliance',
    '/fixed-assets',
    '/stock-audit',
    '/valuation',
    '/reconciliation',
    '/material-reconciliation',
    '/analytics',
    '/reports',
    '/accounting-rules',
    '/audit-logs',
  ],
  PENDING: [],
};

// Routes that require exact match (so /finance doesn't leak /finance/approvals to RE_SALES_MANAGER)
const EXACT_MATCH_ONLY_ROUTES = new Set<string>(['/finance']);

// ============================================================================
// MAKER / CHECKER / APPROVER MATRIX & PO APPROVAL TIERS
// ============================================================================

export type WorkflowModule =
  | 'PURCHASE_ORDER'
  | 'STORE_GRN'
  | 'CONTRACTOR_RA_BILL'
  | 'RERA_ESCROW'
  | 'FINANCE_PAYMENT'
  | 'HR_PAYROLL'
  | 'IT_PROVISIONING';

export interface WorkflowRoleRule {
  makers: ErpRole[];
  checkers: ErpRole[];
  approvers: ErpRole[];
}

export const PO_APPROVAL_LIMITS = {
  PURCHASE_OFFICER: 20000,    // Up to Rs. 20,000
  PURCHASE_MANAGER: 500000,   // Rs. 20,001 to Rs. 5,00,000
  VP_PROCUREMENT: Infinity,   // Above Rs. 5,00,000
  MD: Infinity,               // Executive Override
  ADMIN: Infinity,
} as const;

export const WORKFLOW_ROLE_MATRIX: Record<WorkflowModule, WorkflowRoleRule> = {
  PURCHASE_ORDER: {
    // MD & VP_PROCUREMENT approve only (Segregation of Duties: PO creation up to Purchase Manager)
    makers: ['PURCHASE_OFFICER', 'PURCHASE_MANAGER'],
    checkers: ['PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER'],
    approvers: ['PURCHASE_OFFICER', 'PURCHASE_MANAGER', 'VP_PROCUREMENT', 'MD', 'ADMIN'],
  },
  STORE_GRN: {
    makers: ['STORE_MANAGER', 'STORE_KEEPER'],
    checkers: ['MATERIAL_ENGINEER', 'QC_ENGINEER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'],
    approvers: ['EPC_PROJECT_MANAGER', 'ACCOUNTS_MANAGER', 'CFO', 'MD', 'ADMIN'],
  },
  CONTRACTOR_RA_BILL: {
    makers: ['BILLING_ENGINEER', 'SITE_ENGINEER', 'EPC_SITE_ENGINEER'],
    checkers: ['EPC_PROJECT_MANAGER', 'ACCOUNTS_MANAGER'],
    approvers: ['FINANCE_HEAD', 'CFO', 'MD', 'ADMIN'],
  },
  RERA_ESCROW: {
    makers: ['RE_SALES_MANAGER', 'ACCOUNTANT'],
    checkers: ['ACCOUNTS_MANAGER', 'FINANCE_HEAD'],
    approvers: ['CFO', 'MD', 'ADMIN'],
  },
  FINANCE_PAYMENT: {
    makers: ['ACCOUNTANT', 'ACCOUNT_ANALYST'],
    checkers: ['ACCOUNTS_MANAGER', 'FINANCE_HEAD'],
    approvers: ['CFO', 'MD', 'ADMIN'],
  },
  HR_PAYROLL: {
    makers: ['HR_EXECUTIVE', 'HR_MANAGER'],
    checkers: ['HR_MANAGER', 'ACCOUNTS_MANAGER'],
    approvers: ['FINANCE_HEAD', 'CFO', 'MD', 'ADMIN'],
  },
  IT_PROVISIONING: {
    makers: ['HR_MANAGER', 'IT_ADMIN'],
    checkers: ['IT_HEAD'],
    approvers: ['IT_HEAD', 'MD', 'ADMIN'],
  },
};

export function canCreatePO(role: string | null | undefined): boolean {
  const normalized = normalizeErpRole(role);
  return WORKFLOW_ROLE_MATRIX.PURCHASE_ORDER.makers.includes(normalized);
}

export function canApprovePO(
  role: string | null | undefined,
  amount: number
): boolean {
  const normalized = normalizeErpRole(role);
  const safeAmount = Number.isFinite(amount) ? amount : 0;

  if (normalized === 'MD' || normalized === 'ADMIN' || normalized === 'VP_PROCUREMENT') {
    return true;
  }
  if (normalized === 'PURCHASE_MANAGER') {
    return safeAmount <= PO_APPROVAL_LIMITS.PURCHASE_MANAGER;
  }
  if (normalized === 'PURCHASE_OFFICER') {
    return safeAmount <= PO_APPROVAL_LIMITS.PURCHASE_OFFICER;
  }
  return false;
}

export function getRequiredPOApproverLabel(amount: number): string {
  if (amount <= PO_APPROVAL_LIMITS.PURCHASE_OFFICER) {
    return 'Purchase Officer (Up to ₹20,000)';
  }
  if (amount <= PO_APPROVAL_LIMITS.PURCHASE_MANAGER) {
    return 'Purchase Manager (₹20,001 – ₹5,00,000)';
  }
  return 'VP Procurement / MD (Above ₹5,00,000)';
}

export function getWorkflowPermissions(
  role: string | null | undefined,
  module: WorkflowModule
): { canCreate: boolean; canVerify: boolean; canApprove: boolean } {
  const normalized = normalizeErpRole(role);
  const rule = WORKFLOW_ROLE_MATRIX[module];
  return {
    canCreate: rule.makers.includes(normalized),
    canVerify: rule.checkers.includes(normalized),
    canApprove: rule.approvers.includes(normalized),
  };
}

// ============================================================================
// ROLE PARSING & ROUTE ACCESS
// ============================================================================

const VALID_ROLES = new Set<string>(
  Object.keys(ROLE_ALLOWED_ROUTES).filter((r) => r !== 'PENDING')
);

export const DESIGNATION_ROLE_ALIASES: Record<string, ErpRole> = {
  // 1. EXECUTIVE & MANAGEMENT
  MANAGING_DIRECTOR: 'MD',
  MANAGING_DIRECTOR_MD: 'MD',
  DIRECTOR: 'MD',
  CEO: 'MD',
  CHIEF_EXECUTIVE_OFFICER: 'MD',
  CHIEF_EXECUTIVE_OFFICER_CEO: 'MD',
  COO: 'MD',
  CHIEF_OPERATING_OFFICER: 'MD',
  CHIEF_OPERATING_OFFICER_COO: 'MD',

  // 2A. ACCOUNTS & FINANCE (TOP LEVEL -> CFO)
  CFO: 'CFO',
  CHIEF_FINANCIAL_OFFICER: 'CFO',
  CHIEF_FINANCIAL_OFFICER_CFO: 'CFO',
  VP_FINANCE: 'CFO',
  VICE_PRESIDENT_FINANCE: 'CFO',
  VICE_PRESIDENT_FINANCE_VP_FINANCE: 'CFO',
  GM_FINANCE: 'CFO',
  GENERAL_MANAGER_FINANCE_ACCOUNTS: 'CFO',

  // 2B. ACCOUNTS & FINANCE (MANAGERIAL / COMPLIANCE -> ACCOUNTS_MANAGER)
  FINANCE_CONTROLLER: 'ACCOUNTS_MANAGER',
  FINANCE_MANAGER: 'ACCOUNTS_MANAGER',
  ASST_FINANCE_MANAGER: 'ACCOUNTS_MANAGER',
  ASSISTANT_FINANCE_MANAGER: 'ACCOUNTS_MANAGER',
  ASSISTANT_FINANCE_MANAGER_AFM: 'ACCOUNTS_MANAGER',
  SR_ACCOUNTS_MANAGER: 'ACCOUNTS_MANAGER',
  SENIOR_ACCOUNTS_MANAGER: 'ACCOUNTS_MANAGER',
  ACCOUNTS_MANAGER: 'ACCOUNTS_MANAGER',
  TAX_GST_MANAGER: 'ACCOUNTS_MANAGER',
  TAX_GST_MANAGER_GST_TDS_ITR: 'ACCOUNTS_MANAGER',
  BILLING_MANAGER: 'ACCOUNTS_MANAGER',
  BILLING_COSTING_MANAGER_RA_BILLS_BOQ: 'ACCOUNTS_MANAGER',
  RERA_COMPLIANCE_OFFICER: 'ACCOUNTS_MANAGER',
  RERA_ESCROW_COMPLIANCE_OFFICER: 'ACCOUNTS_MANAGER',

  // 2C. ACCOUNTS & FINANCE (AUDIT & ANALYSIS -> ACCOUNT_ANALYST)
  INTERNAL_AUDITOR: 'INTERNAL_AUDITOR',
  INTERNAL_AUDITOR_AUDIT_OFFICER: 'INTERNAL_AUDITOR',
  ACCOUNT_ANALYST: 'ACCOUNT_ANALYST',
  ACCOUNTS_ANALYST: 'ACCOUNT_ANALYST',
  FINANCIAL_ANALYST: 'ACCOUNT_ANALYST',

  // 3. ACCOUNTS & FINANCE (EXECUTION -> ACCOUNTANT)
  SENIOR_ACCOUNTANT: 'ACCOUNTANT',
  SENIOR_GST_PROJECT_ACCOUNTANT: 'ACCOUNTANT',
  ACCOUNTS_EXECUTIVE: 'ACCOUNTANT',
  ACCOUNTS_ASSISTANT: 'ACCOUNTANT',
  JUNIOR_ACCOUNTANT_ACCOUNTS_ASSISTANT: 'ACCOUNTANT',
  GST_EXECUTIVE: 'ACCOUNTANT',
  GST_TAX_COMPLIANCE_EXECUTIVE: 'ACCOUNTANT',
  BILLING_EXECUTIVE: 'ACCOUNTANT',
  BILLING_EXECUTIVE_CONTRACTOR_CLIENT_BILLING: 'ACCOUNTANT',
  AP_EXECUTIVE: 'ACCOUNTANT',
  ACCOUNTS_PAYABLE_AP_EXECUTIVE_VENDOR_PAYMENTS: 'ACCOUNTANT',
  AR_EXECUTIVE: 'ACCOUNTANT',
  ACCOUNTS_RECEIVABLE_AR_EXECUTIVE_COLLECTIONS: 'ACCOUNTANT',
  PAYROLL_EXECUTIVE: 'ACCOUNTANT',
  PAYROLL_STATUTORY_EXECUTIVE_PF_ESIC_SALARY: 'ACCOUNTANT',
  CASHIER: 'SITE_CASHIER',
  CASHIER_SITE_PETTY_CASH_OFFICER: 'SITE_CASHIER',

  // 4. ENGINEERING, PROJECTS & SITE EXECUTION
  VP_PROJECTS: 'EPC_PROJECT_MANAGER',
  VP_PROJECTS_CONSTRUCTION: 'EPC_PROJECT_MANAGER',
  GM_PROJECTS: 'EPC_PROJECT_MANAGER',
  GENERAL_MANAGER_PROJECTS_GM_PROJECTS: 'EPC_PROJECT_MANAGER',
  PROJECT_DIRECTOR: 'EPC_PROJECT_MANAGER',
  PROJECT_DIRECTOR_HEAD_OF_ENGINEERING: 'EPC_PROJECT_MANAGER',
  SR_PROJECT_MANAGER: 'EPC_PROJECT_MANAGER',
  SENIOR_PROJECT_MANAGER_SPM: 'EPC_PROJECT_MANAGER',
  CONSTRUCTION_MANAGER: 'EPC_PROJECT_MANAGER',
  CONSTRUCTION_MANAGER_SITE_IN_CHARGE: 'EPC_PROJECT_MANAGER',
  PROJECT_MANAGER: 'EPC_PROJECT_MANAGER',
  PROJECT_MANAGER_PM: 'EPC_PROJECT_MANAGER',
  DEPUTY_PROJECT_MANAGER: 'EPC_PROJECT_MANAGER',
  ASST_PROJECT_MANAGER: 'EPC_SITE_ENGINEER',
  SR_SITE_ENGINEER: 'EPC_SITE_ENGINEER',
  SENIOR_SITE_ENGINEER_CIVIL_INFRA: 'EPC_SITE_ENGINEER',
  SENIOR_CIVIL_SITE_ENGINEER: 'EPC_SITE_ENGINEER',
  CIVIL_SITE_ENGINEER: 'EPC_SITE_ENGINEER',
  SITE_ENGINEER_CIVIL_EXECUTION: 'EPC_SITE_ENGINEER',
  JUNIOR_CIVIL_SITE_ENGINEER: 'EPC_SITE_ENGINEER',
  STRUCTURAL_ENGINEER: 'SITE_ENGINEER',
  ELECTRICAL_ENGINEER: 'SITE_ENGINEER',
  MEP_MANAGER: 'EPC_PROJECT_MANAGER',
  MEP_MANAGER_ELECTRICAL_PLUMBING_FIRE_HVAC: 'EPC_PROJECT_MANAGER',
  MEP_ENGINEER: 'SITE_ENGINEER',
  MEP_SITE_ENGINEER: 'SITE_ENGINEER',
  CHIEF_ARCHITECT: 'EPC_PROJECT_MANAGER',
  SENIOR_ARCHITECT: 'EPC_SITE_ENGINEER',
  ARCHITECT: 'EPC_SITE_ENGINEER',
  ARCHITECT_DRAFTSMAN: 'EPC_SITE_ENGINEER',
  ARCHITECT_AUTOCAD_DRAFTSMAN: 'EPC_SITE_ENGINEER',
  PLANNING_MANAGER: 'EPC_PROJECT_MANAGER',
  PLANNING_SCHEDULING_MANAGER_MSP_PRIMAVERA: 'EPC_PROJECT_MANAGER',
  PLANNING_ENGINEER: 'PLANNING_ENGINEER',
  CONTRACTS_MANAGER: 'EPC_PROJECT_MANAGER',
  CONTRACTS_TENDERING_MANAGER: 'EPC_PROJECT_MANAGER',
  QS_BILLING_ENGINEER: 'BILLING_ENGINEER',
  QS_BILLING_ENGINEER_BOQ_MB_RA_BILLS: 'BILLING_ENGINEER',
  QA_QC_MANAGER: 'EPC_PROJECT_MANAGER',
  QA_QC_MANAGER_QUALITY_CONTROL: 'EPC_PROJECT_MANAGER',
  QA_QC_ENGINEER: 'QC_ENGINEER',
  QA_QC_ENGINEER_LAB_TECHNICIAN: 'QC_ENGINEER',
  EHS_SAFETY_MANAGER: 'EPC_PROJECT_MANAGER',
  SAFETY_OFFICER: 'SAFETY_OFFICER',
  SAFETY_MANAGER_EHS_OFFICER: 'SAFETY_OFFICER',
  SITE_SUPERVISOR: 'SITE_ENGINEER',
  JUNIOR_ENGINEER_JE_SITE_SUPERVISOR: 'SITE_ENGINEER',
  FOREMAN: 'SITE_ENGINEER',
  SURVEYOR: 'SITE_ENGINEER',
  LAND_SURVEYOR: 'SITE_ENGINEER',
  PM_INCHARGE: 'PM_MANAGER',
  PLANT_MACHINERY_PM_IN_CHARGE: 'PM_MANAGER',

  // 5. PROCUREMENT, PURCHASE & CENTRAL STORE
  GM_PROCUREMENT: 'VP_PROCUREMENT',
  GENERAL_MANAGER_PROCUREMENT: 'VP_PROCUREMENT',
  VP_PROCUREMENT_CONTRACTS: 'VP_PROCUREMENT',
  ASST_PURCHASE_MANAGER: 'PURCHASE_MANAGER',
  ASSISTANT_PURCHASE_MANAGER: 'PURCHASE_MANAGER',
  PURCHASE_OFFICER_MATERIAL_ENGINEER: 'PURCHASE_OFFICER',
  PURCHASE_EXECUTIVE: 'PURCHASE_OFFICER',
  CENTRAL_STORE_MANAGER: 'STORE_MANAGER',
  CENTRAL_STORE_KEEPER: 'STORE_KEEPER',
  STORE_KEEPER: 'STORE_KEEPER',
  STOREKEEPER: 'STORE_KEEPER',
  SITE_STOREKEEPER_STORE_ASSISTANT: 'STORE_KEEPER',
  STORE_ASSISTANT: 'STORE_KEEPER',

  // 6. HR & ADMINISTRATION
  HR_HEAD: 'HR_MANAGER',
  HEAD_OF_HR_ADMINISTRATION: 'HR_MANAGER',
  ADMIN_MANAGER: 'HR_MANAGER',
  ADMIN_FACILITY_MANAGER: 'HR_MANAGER',
  HR_EXECUTIVE: 'HR_EXECUTIVE',
  HR_EXECUTIVE_ONBOARDING_ATTENDANCE: 'HR_EXECUTIVE',
  ADMIN_EXECUTIVE: 'HR_EXECUTIVE',
  ADMIN_EXECUTIVE_SITE_TIMEKEEPER: 'HR_EXECUTIVE',
  LEGAL_LIAISON: 'LEGAL_LIAISON',
  LEGAL_LIAISON_OFFICER_RERA_GOVT_APPROVALS: 'LEGAL_LIAISON',

  // 7. SALES, MARKETING & REAL ESTATE CRM
  VP_SALES: 'RE_SALES_MANAGER',
  VP_SALES_MARKETING: 'RE_SALES_MANAGER',
  SALES_HEAD: 'RE_SALES_MANAGER',
  SALES_HEAD_GM_SALES: 'RE_SALES_MANAGER',
  SALES_MANAGER: 'RE_SALES_MANAGER',
  CRM_MANAGER: 'RE_SALES_MANAGER',
  CRM_MANAGER_ALLOTMENT_DEMAND_HANDOVER: 'RE_SALES_MANAGER',
  MARKETING_MANAGER: 'RE_SALES_MANAGER',
  CHANNEL_PARTNER_MARKETING_MANAGER: 'RE_SALES_MANAGER',
  SENIOR_SALES_EXECUTIVE: 'RE_SALES_EXECUTIVE',
  SALES_EXECUTIVE: 'RE_SALES_EXECUTIVE',
  SALES_EXECUTIVE_RELATIONSHIP_MANAGER: 'RE_SALES_EXECUTIVE',
  CRM_EXECUTIVE: 'RE_CRM_EXECUTIVE',
  LAND_LIAISON_OFFICER: 'LEGAL_LIAISON',

  // 8. IT & ERP SYSTEMS
  IT_HEAD_SYSTEMS_MANAGER: 'IT_HEAD',
  IT_MANAGER: 'IT_HEAD',
  ERP_ADMIN: 'IT_ADMIN',
  ERP_ADMINISTRATOR_IT_PROVISIONING: 'IT_ADMIN',
  ERP_SYSTEMS_ADMINISTRATOR: 'IT_ADMIN',
  IT_SUPPORT: 'IT_ADMIN',
  IT_SUPPORT_EXECUTIVE: 'IT_ADMIN',
};

export function parseErpRole(rawRole: string | null | undefined): ErpRole | null {
  const cleaned = String(rawRole || '')
    .trim()
    .toUpperCase()
    .replace(/[()]/g, '')
    .replace(/[\s/&-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  if (!cleaned) return null;
  if (VALID_ROLES.has(cleaned)) return cleaned as ErpRole;
  return DESIGNATION_ROLE_ALIASES[cleaned] || null;
}

export function normalizeErpRole(rawRole: string | null | undefined): ErpRole {
  return parseErpRole(rawRole) || 'PENDING';
}

export function canAccessRoute(
  role: string | null | undefined,
  pathname: string
): boolean {
  const normalizedRole = normalizeErpRole(role);
  if (normalizedRole === 'PENDING') return false;
  if (normalizedRole === 'MD' || normalizedRole === 'ADMIN') return true;

  const allowed = ROLE_ALLOWED_ROUTES[normalizedRole] || [];
  if (allowed.includes('*')) return true;
  if (pathname === '/') return true;

  return allowed.some((route) => {
    if (route === '/') return false;
    if (EXACT_MATCH_ONLY_ROUTES.has(route)) {
      return pathname === route;
    }
    return pathname === route || pathname.startsWith(`${route}/`);
  });
}

export function setErpRoleCookieClient(role: string | null | undefined): ErpRole {
  const normalized = normalizeErpRole(role);
  if (typeof document !== 'undefined') {
    document.cookie = `${ERP_ROLE_COOKIE_NAME}=${encodeURIComponent(
      normalized
    )}; path=/; max-age=2592000; SameSite=Lax`;
  }
  if (typeof window !== 'undefined') {
    localStorage.setItem(ERP_ROLE_COOKIE_NAME, normalized);
  }
  return normalized;
}

export function clearErpRoleCookieClient(): void {
  if (typeof document !== 'undefined') {
    document.cookie = `${ERP_ROLE_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
  if (typeof window !== 'undefined') {
    localStorage.removeItem(ERP_ROLE_COOKIE_NAME);
    localStorage.removeItem('erp_user_email');
  }
}

export function getErpRoleCookieClient(): ErpRole {
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(
      new RegExp('(^| )' + ERP_ROLE_COOKIE_NAME + '=([^;]+)')
    );
    if (match) {
      return normalizeErpRole(decodeURIComponent(match[2]));
    }
  }
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem(ERP_ROLE_COOKIE_NAME);
    if (stored) return normalizeErpRole(stored);
  }
  return 'PENDING';
}

