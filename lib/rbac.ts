export type ErpRole =
  | 'MD'
  | 'ADMIN'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'SITE_ENGINEER'
  | 'STORE_MANAGER'
  | 'ACCOUNTANT'
  | 'ACCOUNTS'
  | 'HR_MANAGER'
  | 'SALES_EXECUTIVE'
  | 'SALES'
  | 'IT_ADMIN'
  | 'VIEWER';

export const ERP_ROLE_COOKIE = 'erp_role';

export const ALL_ERP_ROLES: ErpRole[] = [
  'MD',
  'ADMIN',
  'VP_PROCUREMENT',
  'PURCHASE_MANAGER',
  'PURCHASE_OFFICER',
  'SITE_ENGINEER',
  'STORE_MANAGER',
  'ACCOUNTANT',
  'HR_MANAGER',
  'SALES_EXECUTIVE',
  'IT_ADMIN',
  'VIEWER',
];

export const ERP_ROLE_LABELS: Record<ErpRole, string> = {
  MD: 'Managing Director (Full Command & Approvals)',
  ADMIN: 'System Administrator (Full Access)',
  VP_PROCUREMENT: 'VP Procurement (PO > ₹5L & Vendors)',
  PURCHASE_MANAGER: 'Purchase Manager (PO ₹20k–₹5L)',
  PURCHASE_OFFICER: 'Purchase Officer (PO ≤ ₹20k)',
  SITE_ENGINEER: 'Site Engineer (Projects, DPR, MR & Site Payments)',
  STORE_MANAGER: 'Central Store Manager (GRN, Inventory & Machinery)',
  ACCOUNTANT: 'Finance & GST Accountant (Ledger, RA Bills & Receipts)',
  ACCOUNTS: 'Finance & GST Accountant',
  HR_MANAGER: 'HR & Payroll Manager (Onboarding & Letters)',
  SALES_EXECUTIVE: 'Real Estate Sales Executive (Unit Matrix & CRM)',
  SALES: 'Real Estate Sales Executive',
  IT_ADMIN: 'IT Provisioning Admin (User Access Gate)',
  VIEWER: 'Read-Only Observer',
};

export function normalizeErpRole(rawRole?: string | null): ErpRole {
  if (!rawRole) return 'VIEWER';
  const upper = rawRole.trim().toUpperCase().replace(/\s+/g, '_');

  if (upper === 'MANAGING_DIRECTOR' || upper === 'DIRECTOR') return 'MD';
  if (upper === 'ACCOUNTS' || upper === 'FINANCE' || upper === 'FINANCE_MANAGER') {
    return 'ACCOUNTANT';
  }
  if (upper === 'SALES' || upper === 'CRM' || upper === 'SALES_MANAGER') {
    return 'SALES_EXECUTIVE';
  }
  if (upper === 'HR' || upper === 'HUMAN_RESOURCES') return 'HR_MANAGER';
  if (upper === 'IT' || upper === 'SYSADMIN') return 'IT_ADMIN';
  if (upper === 'STORE' || upper === 'INVENTORY_MANAGER') return 'STORE_MANAGER';

  if (ALL_ERP_ROLES.includes(upper as ErpRole)) {
    return upper as ErpRole;
  }
  return 'VIEWER';
}

export function setErpRoleCookieClient(role: ErpRole): void {
  if (typeof document === 'undefined') return;
  const normalized = normalizeErpRole(role);
  const maxAgeSeconds = 60 * 60 * 24 * 7;
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${ERP_ROLE_COOKIE}=${encodeURIComponent(normalized)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
  try {
    localStorage.setItem('erp_role', normalized);
  } catch {
    // ignore storage errors
  }
}

export function clearErpRoleCookieClient(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${ERP_ROLE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  try {
    localStorage.removeItem('erp_role');
  } catch {
    // ignore storage errors
  }
}

const ROLE_ALLOWED_PREFIXES: Record<ErpRole, string[]> = {
  MD: ['*'],
  ADMIN: ['*'],
  VP_PROCUREMENT: ['/projects', '/boq', '/mr', '/po', '/grn', '/inventory', '/vendors'],
  PURCHASE_MANAGER: ['/projects', '/boq', '/mr', '/po', '/grn', '/inventory', '/vendors'],
  PURCHASE_OFFICER: ['/projects', '/mr', '/po', '/vendors'],
  SITE_ENGINEER: ['/projects', '/dpr', '/mr', '/site-payments', '/hr'],
  STORE_MANAGER: ['/projects', '/mr', '/po', '/grn', '/inventory', '/machinery'],
  ACCOUNTANT: [
    '/projects',
    '/finance',
    '/accounts',
    '/contractor-bills',
    '/ra',
    '/po',
    '/site-payments',
    '/sales',
    '/real-estate',
    '/customer-ledger',
    '/customer-payments',
  ],
  ACCOUNTS: [
    '/projects',
    '/finance',
    '/accounts',
    '/contractor-bills',
    '/ra',
    '/po',
    '/site-payments',
    '/sales',
    '/real-estate',
    '/customer-ledger',
    '/customer-payments',
  ],
  HR_MANAGER: ['/hr', '/projects'],
  SALES_EXECUTIVE: [
    '/projects',
    '/sales',
    '/real-estate',
    '/customer-ledger',
    '/customer-payments',
  ],
  SALES: [
    '/projects',
    '/sales',
    '/real-estate',
    '/customer-ledger',
    '/customer-payments',
  ],
  IT_ADMIN: ['/it-provisioning', '/hr', '/projects'],
  VIEWER: ['/projects'],
};

export function canAccessRoute(role: ErpRole, pathname: string): boolean {
  const normalized = normalizeErpRole(role);

  if (
    pathname === '/' ||
    pathname === '/dashboard' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/verify')
  ) {
    return true;
  }

  const allowed = ROLE_ALLOWED_PREFIXES[normalized] || ['/projects'];
  if (allowed.includes('*')) {
    return true;
  }

  return allowed.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}