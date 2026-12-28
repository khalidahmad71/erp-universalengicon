export type ErpDivision = 'EPC_INFRA' | 'REAL_ESTATE' | 'CORPORATE';

export type ErpRole =
  | 'MD'
  | 'ADMIN'
  | 'ACCOUNTANT'
  | 'FINANCE_HEAD'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'MATERIAL_ENGINEER'
  | 'STORE_MANAGER'
  | 'EPC_PROJECT_MANAGER'
  | 'EPC_SITE_ENGINEER'
  | 'RE_SALES_MANAGER'
  | 'RE_SITE_ENGINEER'
  | 'SITE_ENGINEER'
  | 'HR_MANAGER'
  | 'IT_ADMIN'
  | 'IT_HEAD'
  | 'PENDING';

export type UserRole = ErpRole;

export const ERP_ROLE_COOKIE_NAME = 'erp_role';

export const ROLE_DIVISION_MAP: Record<ErpRole, ErpDivision> = {
  MD: 'CORPORATE',
  ADMIN: 'CORPORATE',
  ACCOUNTANT: 'CORPORATE',
  FINANCE_HEAD: 'CORPORATE',
  VP_PROCUREMENT: 'CORPORATE',
  PURCHASE_MANAGER: 'CORPORATE',
  PURCHASE_OFFICER: 'CORPORATE',
  MATERIAL_ENGINEER: 'CORPORATE',
  STORE_MANAGER: 'CORPORATE',
  HR_MANAGER: 'CORPORATE',
  IT_ADMIN: 'CORPORATE',
  IT_HEAD: 'CORPORATE',
  EPC_PROJECT_MANAGER: 'EPC_INFRA',
  EPC_SITE_ENGINEER: 'EPC_INFRA',
  SITE_ENGINEER: 'EPC_INFRA',
  RE_SALES_MANAGER: 'REAL_ESTATE',
  RE_SITE_ENGINEER: 'REAL_ESTATE',
  PENDING: 'CORPORATE',
};

export const ROLE_ALLOWED_ROUTES: Record<ErpRole, string[]> = {
  MD: ['*'],
  ADMIN: ['*'],
  FINANCE_HEAD: [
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
    '/site-payments',
    '/petty-cash',
    '/hr',
    '/hr-attendance',
    '/mb-bills',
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
  RE_SITE_ENGINEER: [
    '/',
    '/documents',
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
    '/site-payments',
    '/petty-cash',
    '/re-handover',
    '/hr',
    '/hr-attendance',
    '/qm',
    '/safety',
    '/compliance',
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
    '/maintenance',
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
  IT_ADMIN: [
    '/',
    '/dev-tracker',
    '/dms',
    '/documents',
    '/hr-provisioning',
    '/hr-exit',
    '/it-provisioning',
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
    '/it-desk',
    '/it-licenses',
    '/it-security',
    '/it-amc',
    '/it-changes',
    '/system-health',
    '/audit-logs',
  ],
  PENDING: [],
};

const VALID_ROLES = new Set<string>(
  Object.keys(ROLE_ALLOWED_ROUTES).filter((r) => r !== 'PENDING')
);

export const DESIGNATION_ROLE_ALIASES: Record<string, ErpRole> = {
  MANAGING_DIRECTOR: 'MD',
  DIRECTOR: 'MD',
  CEO: 'MD',
  COO: 'MD',
  CFO: 'FINANCE_HEAD',
  PROJECT_DIRECTOR: 'EPC_PROJECT_MANAGER',
  CONSTRUCTION_MANAGER: 'EPC_PROJECT_MANAGER',
  PROJECT_MANAGER: 'EPC_PROJECT_MANAGER',
  DEPUTY_PROJECT_MANAGER: 'EPC_PROJECT_MANAGER',
  ASST_PROJECT_MANAGER: 'EPC_SITE_ENGINEER',
  SENIOR_CIVIL_SITE_ENGINEER: 'EPC_SITE_ENGINEER',
  CIVIL_SITE_ENGINEER: 'EPC_SITE_ENGINEER',
  JUNIOR_CIVIL_SITE_ENGINEER: 'EPC_SITE_ENGINEER',
  STRUCTURAL_ENGINEER: 'SITE_ENGINEER',
  ELECTRICAL_ENGINEER: 'SITE_ENGINEER',
  MEP_ENGINEER: 'SITE_ENGINEER',
  CHIEF_ARCHITECT: 'EPC_PROJECT_MANAGER',
  SENIOR_ARCHITECT: 'EPC_SITE_ENGINEER',
  ARCHITECT: 'EPC_SITE_ENGINEER',
  PLANNING_MANAGER: 'EPC_PROJECT_MANAGER',
  PLANNING_ENGINEER: 'SITE_ENGINEER',
  CONTRACTS_MANAGER: 'EPC_PROJECT_MANAGER',
  QS_BILLING_ENGINEER: 'SITE_ENGINEER',
  QA_QC_MANAGER: 'EPC_PROJECT_MANAGER',
  QA_QC_ENGINEER: 'SITE_ENGINEER',
  EHS_SAFETY_MANAGER: 'EPC_PROJECT_MANAGER',
  SAFETY_OFFICER: 'SITE_ENGINEER',
  SITE_SUPERVISOR: 'SITE_ENGINEER',
  FOREMAN: 'SITE_ENGINEER',
  CENTRAL_STORE_KEEPER: 'STORE_MANAGER',
  STORE_KEEPER: 'STORE_MANAGER',
  STORE_ASSISTANT: 'STORE_MANAGER',
  SENIOR_GST_PROJECT_ACCOUNTANT: 'ACCOUNTANT',
  ACCOUNTS_EXECUTIVE: 'ACCOUNTANT',
  SALES_MANAGER: 'RE_SALES_MANAGER',
  SENIOR_SALES_EXECUTIVE: 'RE_SALES_MANAGER',
  SALES_EXECUTIVE: 'RE_SALES_MANAGER',
  CRM_MANAGER: 'RE_SALES_MANAGER',
  LAND_LIAISON_OFFICER: 'RE_SALES_MANAGER',
  IT_MANAGER: 'IT_HEAD',
  ERP_SYSTEMS_ADMINISTRATOR: 'IT_ADMIN',
};

export function parseErpRole(rawRole: string | null | undefined): ErpRole | null {
  const cleaned = String(rawRole || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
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

  return allowed.some(
    (route) =>
      route !== '/' && (pathname === route || pathname.startsWith(`${route}/`))
  );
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