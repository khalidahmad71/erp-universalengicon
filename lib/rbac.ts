export type ErpDivision = 'EPC_INFRA' | 'REAL_ESTATE' | 'CORPORATE';

export type UserRole =
  | 'MD'
  | 'ADMIN'
  | 'ACCOUNTANT'
  | 'EPC_PROJECT_MANAGER'
  | 'EPC_SITE_ENGINEER'
  | 'RE_SALES_MANAGER'
  | 'RE_SITE_ENGINEER'
  | 'STORE_MANAGER'
  | 'VP_PROCUREMENT'
  | 'SITE_ENGINEER';

export const ROLE_DIVISION_MAP: Record<UserRole, ErpDivision> = {
  MD: 'CORPORATE',
  ADMIN: 'CORPORATE',
  ACCOUNTANT: 'CORPORATE',
  VP_PROCUREMENT: 'CORPORATE',
  STORE_MANAGER: 'CORPORATE',
  EPC_PROJECT_MANAGER: 'EPC_INFRA',
  EPC_SITE_ENGINEER: 'EPC_INFRA',
  RE_SALES_MANAGER: 'REAL_ESTATE',
  RE_SITE_ENGINEER: 'REAL_ESTATE',
  SITE_ENGINEER: 'EPC_INFRA',
};

export const ROLE_ALLOWED_ROUTES: Record<UserRole, string[]> = {
  MD: ['*'],
  ADMIN: ['*'],
  ACCOUNTANT: [
    '/',
    '/projects',
    '/po',
    '/grn',
    '/inventory',
    '/contractor-billing',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
    '/sales',
    '/finance',
    '/payroll',
  ],
  VP_PROCUREMENT: [
    '/',
    '/projects',
    '/boq',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
  ],
  STORE_MANAGER: [
    '/',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
  ],
  EPC_PROJECT_MANAGER: [
    '/',
    '/projects',
    '/boq',
    '/dpr',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
    '/contractor-billing',
    '/billing',
    '/client-billing',
    '/ra',
    '/site-payments',
  ],
  EPC_SITE_ENGINEER: [
    '/',
    '/dpr',
    '/mr',
    '/grn',
    '/inventory',
    '/site-payments',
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
  ],
  SITE_ENGINEER: [
    '/',
    '/dpr',
    '/mr',
    '/grn',
    '/inventory',
    '/site-payments',
  ],
};

export function canAccessRoute(role: string | null | undefined, pathname: string): boolean {
  const normalizedRole = (role || 'MD').toUpperCase() as UserRole;
  if (normalizedRole === 'MD' || normalizedRole === 'ADMIN') return true;

  const allowed = ROLE_ALLOWED_ROUTES[normalizedRole] || ['/'];
  if (allowed.includes('*')) return true;
  if (pathname === '/') return true;

  return allowed.some(
    (route) => route !== '/' && (pathname === route || pathname.startsWith(`${route}/`))
  );
}