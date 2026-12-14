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
  | 'IT_HEAD';

export type UserRole = ErpRole;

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
};

export const ROLE_ALLOWED_ROUTES: Record<ErpRole, string[]> = {
  MD: ['*'],
  ADMIN: ['*'],
  FINANCE_HEAD: [
    '/',
    '/tenders',
    '/bank-guarantees',
    '/projects',
    '/subcontracts',
    '/po',
    '/grn',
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
  ],
  ACCOUNTANT: [
    '/',
    '/bank-guarantees',
    '/projects',
    '/subcontracts',
    '/po',
    '/grn',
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
  ],
  VP_PROCUREMENT: [
    '/',
    '/tenders',
    '/projects',
    '/boq',
    '/subcontracts',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
  ],
  PURCHASE_MANAGER: [
    '/',
    '/projects',
    '/boq',
    '/subcontracts',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
  ],
  PURCHASE_OFFICER: [
    '/',
    '/mr',
    '/po',
  ],
  MATERIAL_ENGINEER: [
    '/',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
    '/reconciliation',
  ],
  STORE_MANAGER: [
    '/',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
    '/reconciliation',
  ],
  EPC_PROJECT_MANAGER: [
    '/',
    '/tenders',
    '/bank-guarantees',
    '/projects',
    '/boq',
    '/subcontracts',
    '/dpr',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
    '/reconciliation',
    '/contractor-billing',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/petty-cash',
  ],
  EPC_SITE_ENGINEER: [
    '/',
    '/projects',
    '/boq',
    '/dpr',
    '/mr',
    '/grn',
    '/inventory',
    '/site-payments',
    '/petty-cash',
    '/hr',
  ],
  RE_SALES_MANAGER: [
    '/',
    '/projects',
    '/sales',
    '/finance',
  ],
  RE_SITE_ENGINEER: [
    '/',
    '/dpr',
    '/mr',
    '/grn',
    '/inventory',
    '/site-payments',
    '/petty-cash',
    '/hr',
  ],
  SITE_ENGINEER: [
    '/',
    '/projects',
    '/boq',
    '/dpr',
    '/mr',
    '/grn',
    '/inventory',
    '/contractor-billing',
    '/billing',
    '/site-payments',
    '/petty-cash',
    '/hr',
  ],
  HR_MANAGER: [
    '/',
    '/hr',
    '/payroll',
    '/letters',
    '/hr-provisioning',
  ],
  IT_ADMIN: [
    '/',
    '/hr-provisioning',
    '/it-provisioning',
    '/audit-logs',
  ],
  IT_HEAD: [
    '/',
    '/hr-provisioning',
    '/it-provisioning',
    '/audit-logs',
  ],
};

const VALID_ROLES = new Set<string>(Object.keys(ROLE_ALLOWED_ROUTES));

export function normalizeErpRole(rawRole: string | null | undefined): ErpRole {
  const cleaned = String(rawRole || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  if (VALID_ROLES.has(cleaned)) {
    return cleaned as ErpRole;
  }
  return 'SITE_ENGINEER';
}

export function canAccessRoute(
  role: string | null | undefined,
  pathname: string
): boolean {
  const normalizedRole = normalizeErpRole(role);
  if (normalizedRole === 'MD' || normalizedRole === 'ADMIN') return true;

  const allowed = ROLE_ALLOWED_ROUTES[normalizedRole] || ['/'];
  if (allowed.includes('*')) return true;
  if (pathname === '/') return true;

  return allowed.some(
    (route) =>
      route !== '/' && (pathname === route || pathname.startsWith(`${route}/`))
  );
}