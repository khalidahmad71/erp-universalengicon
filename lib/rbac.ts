export type ErpRole =
  | 'MD'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'SITE_ENGINEER'
  | 'STORE_MANAGER'
  | 'ACCOUNTANT'
  | 'HR_MANAGER'
  | 'IT_ADMIN'
  | 'ADMIN';

export const ERP_ROLE_LABELS: Record<ErpRole, string> = {
  MD: 'Managing Director',
  VP_PROCUREMENT: 'VP Procurement',
  PURCHASE_MANAGER: 'Purchase Manager',
  PURCHASE_OFFICER: 'Purchase Officer',
  SITE_ENGINEER: 'Site Engineer',
  STORE_MANAGER: 'Central Store Manager',
  ACCOUNTANT: 'Finance & GST Accountant',
  HR_MANAGER: 'HR Manager',
  IT_ADMIN: 'IT Department Admin',
  ADMIN: 'System Administrator',
};

export const ROLE_ALLOWED_ROUTES: Record<ErpRole, string[]> = {
  MD: [
    '/',
    '/md-approvals',
    '/projects',
    '/boq',
    '/dpr',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
    '/finance',
    '/billing',
    '/contractor-billing',
    '/client-billing',
    '/site-payments',
    '/sales',
    '/hr',
    '/hr-provisioning',
    '/contracts-epc',
    '/audit-logs',
  ],
  VP_PROCUREMENT: ['/', '/po', '/mr', '/projects', '/boq'],
  PURCHASE_MANAGER: ['/', '/po', '/mr', '/projects', '/boq'],
  PURCHASE_OFFICER: ['/', '/po', '/mr', '/projects'],
  SITE_ENGINEER: ['/', '/projects', '/boq', '/dpr', '/mr', '/grn', '/site-payments', '/contractor-billing'],
  STORE_MANAGER: ['/', '/grn', '/inventory', '/mr'],
  ACCOUNTANT: ['/', '/finance', '/billing', '/contractor-billing', '/client-billing', '/sales', '/grn', '/site-payments'],
  HR_MANAGER: ['/', '/hr', '/hr-provisioning', '/contracts-epc'],
  IT_ADMIN: ['/', '/hr-provisioning', '/audit-logs'],
  ADMIN: [
    '/',
    '/md-approvals',
    '/projects',
    '/boq',
    '/dpr',
    '/mr',
    '/po',
    '/grn',
    '/inventory',
    '/finance',
    '/billing',
    '/contractor-billing',
    '/client-billing',
    '/site-payments',
    '/sales',
    '/hr',
    '/hr-provisioning',
    '/contracts-epc',
    '/audit-logs',
  ],
};

export function normalizeErpRole(raw?: string | null): ErpRole {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper in ROLE_ALLOWED_ROUTES) {
    return upper as ErpRole;
  }
  return 'SITE_ENGINEER';
}

export function canAccessRoute(role: ErpRole, pathname: string): boolean {
  if (pathname === '/' || pathname === '/unauthorized' || pathname === '/login') {
    return true;
  }
  if (role === 'MD' || role === 'ADMIN') {
    return true;
  }
  const allowed = ROLE_ALLOWED_ROUTES[role] || [];
  return allowed.some(
    (route) => route !== '/' && (pathname === route || pathname.startsWith(`${route}/`))
  );
}

export function setErpRoleCookieClient(role: ErpRole) {
  if (typeof document !== 'undefined') {
    document.cookie = `erp_role=${role}; path=/; max-age=86400; SameSite=Lax`;
    localStorage.setItem('erp_role', role);
  }
}

export function clearErpRoleCookieClient() {
  if (typeof document !== 'undefined') {
    document.cookie = 'erp_role=; path=/; max-age=0; SameSite=Lax';
    localStorage.removeItem('erp_role');
  }
}