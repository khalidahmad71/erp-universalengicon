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
  | 'PENDING'; // signed in but no role given yet -> no module access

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
    '/tenders',
    '/bank-guarantees',
    '/projects',
    '/estimation',
    '/subcontracts',
    '/po',
    '/grn',
    '/store',
    '/inventory',
    '/reconciliation',
    '/contractor-billing',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/petty-cash',
    '/sales',
    '/finance',
    '/hr',
    '/audit-logs',
    '/customer-payments',
    '/customer-ledger',
    '/contracts-epc',
    '/revenue-recognition',
    '/bank',
    '/analytics',
    '/reports',
    '/accounting-rules',
  ],
  ACCOUNTANT: [
    '/',
    '/bank-guarantees',
    '/projects',
    '/estimation',
    '/subcontracts',
    '/po',
    '/grn',
    '/store',
    '/inventory',
    '/reconciliation',
    '/contractor-billing',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/petty-cash',
    '/sales',
    '/finance',
    '/hr',
    '/payroll',
    '/customer-payments',
    '/customer-ledger',
    '/contracts-epc',
    '/revenue-recognition',
    '/bank',
  ],
  VP_PROCUREMENT: [
    '/',
    '/tenders',
    '/projects',
    '/boq',
    '/estimation',
    '/subcontracts',
    '/mr',
    '/po',
    '/grn',
    '/store',
    '/inventory',
    '/vendors',
  ],
  PURCHASE_MANAGER: [
    '/',
    '/projects',
    '/boq',
    '/estimation',
    '/subcontracts',
    '/mr',
    '/po',
    '/grn',
    '/store',
    '/inventory',
    '/vendors',
  ],
  PURCHASE_OFFICER: [
    '/',
    '/mr',
    '/po',
    '/vendors',
  ],
  MATERIAL_ENGINEER: [
    '/',
    '/estimation',
    '/mr',
    '/po',
    '/grn',
    '/store',
    '/inventory',
    '/reconciliation',
  ],
  STORE_MANAGER: [
    '/',
    '/mr',
    '/po',
    '/grn',
    '/store',
    '/inventory',
    '/reconciliation',
  ],
  EPC_PROJECT_MANAGER: [
    '/',
    '/tenders',
    '/bank-guarantees',
    '/projects',
    '/boq',
    '/estimation',
    '/subcontracts',
    '/dpr',
    '/mr',
    '/po',
    '/grn',
    '/store',
    '/inventory',
    '/reconciliation',
    '/contractor-billing',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/petty-cash',
    '/mb-bills',
    '/machinery',
    '/safety',
    '/compliance',
  ],
  EPC_SITE_ENGINEER: [
    '/',
    '/projects',
    '/boq',
    '/estimation',
    '/dpr',
    '/mr',
    '/grn',
    '/store',
    '/inventory',
    '/site-payments',
    '/petty-cash',
    '/hr',
    '/mb-bills',
    '/safety',
    '/compliance',
  ],
  RE_SALES_MANAGER: [
    '/',
    '/leads',
    '/projects',
    '/sales',
    '/finance',
    '/customer-payments',
    '/customer-ledger',
    '/contracts-epc',
  ],
  RE_SITE_ENGINEER: [
    '/',
    '/estimation',
    '/dpr',
    '/mr',
    '/grn',
    '/store',
    '/inventory',
    '/site-payments',
    '/petty-cash',
    '/hr',
    '/safety',
    '/compliance',
  ],
  SITE_ENGINEER: [
    '/',
    '/projects',
    '/boq',
    '/estimation',
    '/dpr',
    '/mr',
    '/grn',
    '/store',
    '/inventory',
    '/contractor-billing',
    '/billing',
    '/site-payments',
    '/petty-cash',
    '/hr',
    '/mb-bills',
    '/safety',
    '/compliance',
  ],
  HR_MANAGER: [
    '/',
    '/hr',
    '/payroll',
    '/letters',
    '/hr-provisioning',
    '/it-desk',
  ],
  IT_ADMIN: [
    '/',
    '/hr-provisioning',
    '/it-provisioning',
    '/it-desk',
    '/audit-logs',
  ],
  IT_HEAD: [
    '/',
    '/hr-provisioning',
    '/it-provisioning',
    '/it-desk',
    '/audit-logs',
  ],
  PENDING: [],
};

const VALID_ROLES = new Set<string>(
  Object.keys(ROLE_ALLOWED_ROUTES).filter((r) => r !== 'PENDING')
);

/**
- HR designations used in the provisioning desk -> the ERP access role they get.
- (Earlier these unknown names silently became MD = full access. Now they map
- to the right department role.)
 */
export const DESIGNATION_ROLE_ALIASES: Record<string, ErpRole> = {
  PROJECT_DIRECTOR: 'EPC_PROJECT_MANAGER',
  CONSTRUCTION_MANAGER: 'EPC_PROJECT_MANAGER',
  PROJECT_MANAGER: 'EPC_PROJECT_MANAGER',
  ASST_PROJECT_MANAGER: 'EPC_SITE_ENGINEER',
  ELECTRICAL_ENGINEER: 'SITE_ENGINEER',
  MEP_ENGINEER: 'SITE_ENGINEER',
  QS_BILLING_ENGINEER: 'SITE_ENGINEER',
  QA_QC_ENGINEER: 'SITE_ENGINEER',
  SAFETY_OFFICER: 'SITE_ENGINEER',
  SITE_SUPERVISOR: 'SITE_ENGINEER',
  FOREMAN: 'SITE_ENGINEER',
  SALES_MANAGER: 'RE_SALES_MANAGER',
  SALES_EXECUTIVE: 'RE_SALES_MANAGER',
  LAND_LIAISON_OFFICER: 'RE_SALES_MANAGER',
};

/** Returns the role if it is a real ERP role (or a known designation), otherwise null. Never guesses. */
export function parseErpRole(rawRole: string | null | undefined): ErpRole | null {
  const cleaned = String(rawRole || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (VALID_ROLES.has(cleaned)) return cleaned as ErpRole;
  return DESIGNATION_ROLE_ALIASES[cleaned] || null;
}

/** Unknown or missing roles become PENDING (no access) — never MD. */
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