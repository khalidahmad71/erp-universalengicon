import { supabase } from '@/lib/supabase';

export interface ForwardToITPayload {
  employee_code: string;
  employee_name: string;
  department: string;
  designation: string;
  site_location?: string;
  job_profile?: string;
  requested_by?: string;
  corporate_email?: string;
  assigned_role?: string;
}

const ROLE_DEFAULT_MODULES: Record<string, string[]> = {
  MD: [
    'PROJECTS',
    'BOQ',
    'DPR',
    'MATERIAL_REQUESTS',
    'PURCHASE_ORDERS',
    'STORE_GRN',
    'CONTRACTOR_BILLING',
    'SITE_PAYMENTS',
    'REAL_ESTATE_SALES',
    'FINANCE_GST',
    'PLANT_MACHINERY',
    'HR_PAYROLL',
    'MD_APPROVALS',
    'IT_PROVISIONING',
  ],
  IT_ADMIN: ['IT_PROVISIONING', 'HR_PAYROLL', 'PROJECTS'],
  VP_PROCUREMENT: ['PROJECTS', 'BOQ', 'MATERIAL_REQUESTS', 'PURCHASE_ORDERS', 'STORE_GRN'],
  PURCHASE_MANAGER: ['MATERIAL_REQUESTS', 'PURCHASE_ORDERS', 'STORE_GRN'],
  PURCHASE_OFFICER: ['MATERIAL_REQUESTS', 'PURCHASE_ORDERS'],
  SITE_ENGINEER: ['PROJECTS', 'DPR', 'MATERIAL_REQUESTS', 'SITE_PAYMENTS'],
  STORE_MANAGER: ['MATERIAL_REQUESTS', 'STORE_GRN', 'PLANT_MACHINERY'],
  ACCOUNTANT: ['FINANCE_GST', 'CONTRACTOR_BILLING', 'PURCHASE_ORDERS', 'SITE_PAYMENTS'],
  HR_MANAGER: ['HR_PAYROLL'],
  SALES_EXECUTIVE: ['REAL_ESTATE_SALES'],
};

/**
 * Designation ya Department ke hisaab se default ERP role guess karta hai
 * agar HR/Dept Head ne explicitly role select na kiya ho.
 */
export function inferErpRole(designation: string, department: string): string {
  const text = `${designation} ${department}`.toLowerCase();
  if (text.includes('vp') && text.includes('procure')) return 'VP_PROCUREMENT';
  if (text.includes('purchase manager')) return 'PURCHASE_MANAGER';
  if (text.includes('purchase') || text.includes('procurement') || text.includes('material engineer')) {
    return 'PURCHASE_OFFICER';
  }
  if (text.includes('store') || text.includes('inventory')) return 'STORE_MANAGER';
  if (text.includes('account') || text.includes('finance') || text.includes('gst')) return 'ACCOUNTANT';
  if (text.includes('hr') || text.includes('human resource')) return 'HR_MANAGER';
  if (text.includes('sales') || text.includes('crm')) return 'SALES_EXECUTIVE';
  if (text.includes('it') || text.includes('system')) return 'IT_ADMIN';
  return 'SITE_ENGINEER';
}

/**
 * HR Onboarding se employee ko seedha IT Provisioning Queue mein forward karta hai.
 */
export async function forwardEmployeeToIT(payload: ForwardToITPayload) {
  const empCode = payload.employee_code.trim().toUpperCase();
  const role = payload.assigned_role || inferErpRole(payload.designation, payload.department);
  const defaultModules = ROLE_DEFAULT_MODULES[role] || ['PROJECTS', 'DPR', 'MATERIAL_REQUESTS'];

  // Duplicate PENDING_IT request prevent karne ke liye check
  const { data: existing } = await supabase
    .from('it_provisioning_requests')
    .select('id, status')
    .eq('employee_code', empCode)
    .in('status', ['PENDING_IT', 'ACTIVE'])
    .maybeSingle();

  if (existing) {
    return {
      ok: false,
      alreadyExists: true,
      message: `Employee ${empCode} ki IT request pehle se ${existing.status} state mein hai.`,
    };
  }

  const { data, error } = await supabase
    .from('it_provisioning_requests')
    .insert([
      {
        employee_code: empCode,
        employee_name: payload.employee_name.trim(),
        department: payload.department.trim(),
        designation: payload.designation.trim(),
        site_location: payload.site_location?.trim() || 'Head Office - Patna',
        job_profile: payload.job_profile?.trim() || `${payload.designation} (${payload.department})`,
        requested_by: payload.requested_by?.trim() || 'HR / Dept Head',
        corporate_email: payload.corporate_email?.trim().toLowerCase() || '',
        assigned_role: role,
        allowed_modules: defaultModules,
        status: 'PENDING_IT',
      },
    ])
    .select()
    .single();

  if (error) {
    return {
      ok: false,
      alreadyExists: false,
      message: `IT Queue forward failed: ${error.message}`,
    };
  }

  return {
    ok: true,
    alreadyExists: false,
    data,
    message: `${payload.employee_name} (${empCode}) ko IT Provisioning Queue mein forward kar diya gaya.`,
  };
}