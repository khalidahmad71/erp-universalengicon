import { supabase } from '@/lib/supabase';

export interface ForwardToITPayload {
  employee_code?: string;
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

export async function forwardEmployeeToIT(payload: ForwardToITPayload) {
  const rawCode = (payload.employee_code || '').trim().toUpperCase();
  const empName = payload.employee_name.trim();
  const role = payload.assigned_role || inferErpRole(payload.designation, payload.department);
  const defaultModules = ROLE_DEFAULT_MODULES[role] || ['PROJECTS', 'DPR', 'MATERIAL_REQUESTS'];

  // Check duplicate by employee_code (if provided) or by employee_name + department
  if (rawCode && rawCode !== 'AUTO') {
    const { data: existingByCode } = await supabase
      .from('it_provisioning_requests')
      .select('id, status, employee_code')
      .eq('employee_code', rawCode)
      .in('status', ['PENDING_IT', 'ACTIVE'])
      .maybeSingle();

    if (existingByCode) {
      return {
        ok: false,
        alreadyExists: true,
        message: `Employee ${existingByCode.employee_code} ki IT request pehle se ${existingByCode.status} state mein hai.`,
      };
    }
  } else {
    const { data: existingByName } = await supabase
      .from('it_provisioning_requests')
      .select('id, status, employee_code')
      .ilike('employee_name', empName)
      .ilike('department', payload.department.trim())
      .in('status', ['PENDING_IT', 'ACTIVE'])
      .maybeSingle();

    if (existingByName) {
      return {
        ok: false,
        alreadyExists: true,
        message: `${empName} (${existingByName.employee_code}) ki IT request pehle se ${existingByName.status} state mein hai.`,
      };
    }
  }

  const { data, error } = await supabase
    .from('it_provisioning_requests')
    .insert([
      {
        employee_code: rawCode || null, // NULL triggers DB auto-generation (UE-EMP-001...)
        employee_name: empName,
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

  const generatedCode = data?.employee_code || rawCode || 'UE-EMP-NEW';

  return {
    ok: true,
    alreadyExists: false,
    data,
    message: `${empName} (${generatedCode}) ko IT Provisioning Queue mein forward kar diya gaya.`,
  };
}