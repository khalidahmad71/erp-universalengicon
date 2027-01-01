'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { ErpRole } from '@/lib/rbac';

type PermissionKey = 'view' | 'create' | 'edit' | 'approve';

interface ModulePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  approve: boolean;
}

interface ModuleItem {
  id: string;
  name: string;
  division: string;
}

const ROLES: { code: ErpRole; label: string; department: string }[] = [
  // Executive
  { code: 'MD', label: 'Managing Director (MD)', department: 'Executive' },
  { code: 'ADMIN', label: 'System Admin', department: 'Executive' },

  // Finance & Accounts
  { code: 'CFO', label: 'Chief Financial Officer (CFO)', department: 'Finance & Accounts' },
  { code: 'FINANCE_HEAD', label: 'Finance Head / VP Finance', department: 'Finance & Accounts' },
  { code: 'ACCOUNTS_MANAGER', label: 'Accounts Manager', department: 'Finance & Accounts' },
  { code: 'ACCOUNT_ANALYST', label: 'Account Analyst', department: 'Finance & Accounts' },
  { code: 'INTERNAL_AUDITOR', label: 'Internal Auditor / CA Review', department: 'Finance & Accounts' },
  { code: 'ACCOUNTANT', label: 'Accountant / Accounts Executive', department: 'Finance & Accounts' },
  { code: 'SITE_CASHIER', label: 'Site Cashier / Petty Cash Officer', department: 'Finance & Accounts' },

  // EPC & Infra
  { code: 'EPC_PROJECT_MANAGER', label: 'EPC Project Manager', department: 'EPC & Infra' },
  { code: 'PLANNING_ENGINEER', label: 'Planning & Tendering Engineer', department: 'EPC & Infra' },
  { code: 'PM_MANAGER', label: 'Plant & Machinery (P&M) Manager', department: 'EPC & Infra' },
  { code: 'EPC_SITE_ENGINEER', label: 'EPC Site Engineer', department: 'EPC & Infra' },
  { code: 'BILLING_ENGINEER', label: 'QS / Billing Engineer', department: 'EPC & Infra' },
  { code: 'QC_ENGINEER', label: 'QA / QC Engineer', department: 'EPC & Infra' },
  { code: 'SAFETY_OFFICER', label: 'Safety / EHS Officer', department: 'EPC & Infra' },
  { code: 'SITE_ENGINEER', label: 'Site Engineer (General)', department: 'EPC & Infra' },

  // Procurement & Store
  { code: 'VP_PROCUREMENT', label: 'VP Procurement (PO > ₹5L Approval)', department: 'Procurement & Store' },
  { code: 'PURCHASE_MANAGER', label: 'Purchase Manager (PO ₹20K–₹5L)', department: 'Procurement & Store' },
  { code: 'PURCHASE_OFFICER', label: 'Purchase Officer (PO up to ₹20K)', department: 'Procurement & Store' },
  { code: 'MATERIAL_ENGINEER', label: 'Material Engineer', department: 'Procurement & Store' },
  { code: 'STORE_MANAGER', label: 'Central Store Manager', department: 'Procurement & Store' },
  { code: 'STORE_KEEPER', label: 'Store Keeper / Site Store Assistant', department: 'Procurement & Store' },

  // Real Estate & Legal
  { code: 'RE_SALES_MANAGER', label: 'Real Estate Sales Manager', department: 'Real Estate & Legal' },
  { code: 'RE_SALES_EXECUTIVE', label: 'Real Estate Sales Executive', department: 'Real Estate & Legal' },
  { code: 'RE_CRM_EXECUTIVE', label: 'Real Estate CRM Executive (Post-Sales)', department: 'Real Estate & Legal' },
  { code: 'LEGAL_LIAISON', label: 'Legal & RERA Liaison Officer', department: 'Real Estate & Legal' },
  { code: 'RE_SITE_ENGINEER', label: 'Real Estate Site Engineer', department: 'Real Estate & Legal' },

  // HR & IT
  { code: 'HR_MANAGER', label: 'HR & Payroll Manager', department: 'HR & Admin' },
  { code: 'HR_EXECUTIVE', label: 'HR / Admin Executive', department: 'HR & Admin' },
  { code: 'IT_HEAD', label: 'IT Head / Systems Manager', department: 'IT & Systems' },
  { code: 'IT_ADMIN', label: 'IT Administrator', department: 'IT & Systems' },
];

const ERP_MODULES: ModuleItem[] = [
  // 1. EPC & Infra Division
  { id: 'projects', name: 'Projects & Site Master', division: '1. EPC & Infra Division' },
  { id: 'tenders', name: 'Tender & Bid Pipeline', division: '1. EPC & Infra Division' },
  { id: 'boq', name: 'BOQ & Estimation', division: '1. EPC & Infra Division' },
  { id: 'work_orders', name: 'Sub-Contractor Work Orders', division: '1. EPC & Infra Division' },
  { id: 'dpr', name: 'Daily Progress Report (DPR)', division: '1. EPC & Infra Division' },
  { id: 'variations_eot', name: 'Variations & EOT Claims', division: '1. EPC & Infra Division' },
  { id: 'material_reconciliation', name: 'Material Reconciliation & Wastage', division: '1. EPC & Infra Division' },
  { id: 'bg_emd', name: 'Bank Guarantee (BG) & Tender EMD', division: '1. EPC & Infra Division' },
  { id: 'quality_control', name: 'Quality Control (QC) & HSE', division: '1. EPC & Infra Division' },

  // 2. Procurement & Store
  { id: 'vendors', name: 'Vendor Master', division: '2. Procurement & Store' },
  { id: 'material_requests', name: 'Material Requests & RFQ', division: '2. Procurement & Store' },
  { id: 'purchase_orders', name: 'Purchase Orders (PO)', division: '2. Procurement & Store' },
  { id: 'grn_inventory', name: 'Central Store GRN & Inventory', division: '2. Procurement & Store' },

  // 3. Real Estate & Sales
  { id: 'real_estate_units', name: 'Real Estate Units & Tower Visualizer', division: '3. Real Estate & Sales' },
  { id: 'sales_receipts', name: 'Sales & Customer Receipts', division: '3. Real Estate & Sales' },
  { id: 'rera_escrow', name: 'RERA 70/30 Escrow & Legal Compliance', division: '3. Real Estate & Sales' },

  // 4. Billing & Finance
  { id: 'ra_billing', name: 'Contractor RA Billing', division: '4. Billing & Finance' },
  { id: 'finance_ledger', name: 'Finance Ledger, GST & TDS', division: '4. Billing & Finance' },
  { id: 'vendor_payments', name: 'Vendor Payment Gate', division: '4. Billing & Finance' },
  { id: 'site_petty_cash', name: 'Site Petty Cash', division: '4. Billing & Finance' },
  { id: 'fixed_assets', name: 'Fixed Assets & Valuation', division: '4. Billing & Finance' },

  // 5. HR, IT & Governance
  { id: 'hr_payroll', name: 'HR Onboarding & Payroll', division: '5. HR, IT & Governance' },
  { id: 'it_provisioning', name: 'IT Provisioning & Access', division: '5. HR, IT & Governance' },
  { id: 'md_approvals', name: 'MD Approvals Queue', division: '5. HR, IT & Governance' },
  { id: 'audit_logs', name: 'ERP Audit Logs', division: '5. HR, IT & Governance' },
];

const emptyPermissions = (): Record<string, ModulePermission> => {
  const map: Record<string, ModulePermission> = {};
  ERP_MODULES.forEach((mod) => {
    map[mod.id] = { view: false, create: false, edit: false, approve: false };
  });
  return map;
};

const getRolePreset = (role: ErpRole): Record<string, ModulePermission> => {
  const perms = emptyPermissions();

  const grant = (ids: string[], access: Partial<ModulePermission>) => {
    ids.forEach((id) => {
      if (perms[id]) {
        perms[id] = { ...perms[id], ...access };
      }
    });
  };

  switch (role) {
    case 'MD':
    case 'ADMIN':
      ERP_MODULES.forEach((m) => {
        perms[m.id] = { view: true, create: true, edit: true, approve: true };
      });
      if (role === 'MD') {
        perms['purchase_orders'] = { view: true, create: false, edit: false, approve: true };
      }
      break;

    case 'CFO':
    case 'FINANCE_HEAD':
      grant(
        ['ra_billing', 'finance_ledger', 'vendor_payments', 'site_petty_cash', 'fixed_assets', 'bg_emd', 'rera_escrow', 'audit_logs'],
        { view: true, create: false, edit: true, approve: true }
      );
      grant(['projects', 'tenders', 'boq', 'purchase_orders', 'grn_inventory', 'sales_receipts', 'hr_payroll', 'md_approvals'], { view: true });
      break;

    case 'ACCOUNTS_MANAGER':
      grant(
        ['ra_billing', 'finance_ledger', 'vendor_payments', 'site_petty_cash', 'fixed_assets', 'bg_emd', 'rera_escrow'],
        { view: true, create: true, edit: true, approve: true }
      );
      grant(['purchase_orders', 'grn_inventory', 'sales_receipts', 'hr_payroll', 'vendors'], { view: true });
      break;

    case 'ACCOUNT_ANALYST':
      grant(
        ['ra_billing', 'finance_ledger', 'vendor_payments', 'site_petty_cash', 'fixed_assets', 'rera_escrow', 'bg_emd', 'audit_logs'],
        { view: true, create: false, edit: true, approve: false }
      );
      grant(['projects', 'boq', 'purchase_orders', 'grn_inventory', 'sales_receipts', 'material_reconciliation'], { view: true });
      break;

    case 'INTERNAL_AUDITOR':
      grant(
        ['finance_ledger', 'vendor_payments', 'fixed_assets', 'grn_inventory', 'material_reconciliation', 'audit_logs', 'ra_billing', 'rera_escrow'],
        { view: true, create: false, edit: false, approve: false }
      );
      break;

    case 'ACCOUNTANT':
      grant(['finance_ledger', 'site_petty_cash', 'sales_receipts', 'vendor_payments'], { view: true, create: true, edit: true, approve: false });
      grant(['ra_billing', 'purchase_orders', 'grn_inventory', 'fixed_assets'], { view: true });
      break;

    case 'SITE_CASHIER':
      grant(['site_petty_cash'], { view: true, create: true, edit: true, approve: false });
      break;

    case 'EPC_PROJECT_MANAGER':
      grant(
        ['projects', 'tenders', 'boq', 'work_orders', 'dpr', 'variations_eot', 'material_reconciliation', 'quality_control'],
        { view: true, create: true, edit: true, approve: true }
      );
      grant(['material_requests', 'ra_billing', 'site_petty_cash'], { view: true, create: true, approve: true });
      break;

    case 'PLANNING_ENGINEER':
      grant(['tenders', 'boq', 'variations_eot', 'material_reconciliation'], { view: true, create: true, edit: true, approve: false });
      grant(['projects', 'dpr', 'work_orders'], { view: true });
      break;

    case 'PM_MANAGER':
      grant(['dpr', 'quality_control', 'site_petty_cash'], { view: true, create: true, edit: true, approve: false });
      grant(['projects', 'grn_inventory'], { view: true });
      break;

    case 'BILLING_ENGINEER':
      grant(['boq', 'ra_billing', 'material_reconciliation', 'variations_eot'], { view: true, create: true, edit: true, approve: false });
      grant(['projects', 'work_orders', 'dpr', 'grn_inventory'], { view: true });
      break;

    case 'QC_ENGINEER':
    case 'SAFETY_OFFICER':
      grant(['quality_control', 'dpr'], { view: true, create: true, edit: true, approve: true });
      grant(['projects', 'grn_inventory', 'material_reconciliation'], { view: true });
      break;

    case 'EPC_SITE_ENGINEER':
    case 'RE_SITE_ENGINEER':
    case 'SITE_ENGINEER':
      grant(['dpr', 'material_requests', 'site_petty_cash', 'quality_control'], { view: true, create: true, edit: true, approve: false });
      grant(['projects', 'boq', 'vendor_payments', 'grn_inventory'], { view: true });
      break;

    case 'VP_PROCUREMENT':
      grant(['vendors', 'material_requests', 'grn_inventory'], { view: true, create: true, edit: true, approve: true });
      grant(['purchase_orders'], { view: true, create: false, edit: false, approve: true });
      grant(['projects', 'boq', 'work_orders', 'material_reconciliation'], { view: true });
      break;

    case 'PURCHASE_MANAGER':
    case 'PURCHASE_OFFICER':
      grant(['vendors', 'material_requests', 'purchase_orders'], { view: true, create: true, edit: true, approve: true });
      grant(['grn_inventory', 'projects', 'boq'], { view: true });
      break;

    case 'MATERIAL_ENGINEER':
    case 'STORE_MANAGER':
      grant(['grn_inventory', 'material_reconciliation'], { view: true, create: true, edit: true, approve: true });
      grant(['purchase_orders', 'material_requests', 'vendors'], { view: true });
      break;

    case 'STORE_KEEPER':
      grant(['grn_inventory', 'material_requests'], { view: true, create: true, edit: true, approve: false });
      break;

    case 'RE_SALES_MANAGER':
      grant(['real_estate_units', 'sales_receipts'], { view: true, create: true, edit: true, approve: true });
      grant(['rera_escrow', 'projects'], { view: true });
      break;

    case 'RE_SALES_EXECUTIVE':
      grant(['real_estate_units', 'sales_receipts'], { view: true, create: true, edit: false, approve: false });
      grant(['projects'], { view: true });
      break;

    case 'RE_CRM_EXECUTIVE':
      grant(['sales_receipts', 'real_estate_units'], { view: true, create: true, edit: true, approve: false });
      grant(['projects'], { view: true });
      break;

    case 'LEGAL_LIAISON':
      grant(['rera_escrow'], { view: true, create: true, edit: true, approve: false });
      grant(['projects'], { view: true });
      break;

    case 'HR_MANAGER':
      grant(['hr_payroll'], { view: true, create: true, edit: true, approve: true });
      grant(['it_provisioning'], { view: true, create: true });
      break;

    case 'HR_EXECUTIVE':
      grant(['hr_payroll'], { view: true, create: true, edit: true, approve: false });
      break;

    case 'IT_HEAD':
    case 'IT_ADMIN':
      grant(['it_provisioning', 'audit_logs'], { view: true, create: true, edit: true, approve: true });
      grant(['hr_payroll'], { view: true });
      break;
  }

  return perms;
};

export default function RoleManagementPage() {
  const [fullName, setFullName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('EPC & Infra');
  const [selectedRole, setSelectedRole] = useState<ErpRole>('EPC_PROJECT_MANAGER');
  const [permissions, setPermissions] = useState<Record<string, ModulePermission>>(() =>
    getRolePreset('EPC_PROJECT_MANAGER')
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const divisions = Array.from(new Set(ERP_MODULES.map((m) => m.division)));
  const departments = Array.from(new Set(ROLES.map((r) => r.department)));

  const handleRoleChange = (role: ErpRole) => {
    setSelectedRole(role);
    const roleMeta = ROLES.find((r) => r.code === role);
    if (roleMeta) {
      setDepartment(roleMeta.department);
      if (!designation.trim()) {
        setDesignation(roleMeta.label.split(' (')[0]);
      }
    }
    setPermissions(getRolePreset(role));
    setStatusMsg(null);
  };

  const togglePermission = (moduleId: string, key: PermissionKey) => {
    setPermissions((prev) => {
      const current = prev[moduleId];
      const nextVal = !current[key];
      const updated: ModulePermission = {
        ...current,
        [key]: nextVal,
        view: key !== 'view' && nextVal ? true : key === 'view' ? nextVal : current.view,
      };
      if (key === 'view' && !nextVal) {
        updated.create = false;
        updated.edit = false;
        updated.approve = false;
      }
      return { ...prev, [moduleId]: updated };
    });
  };

  const toggleRowAll = (moduleId: string) => {
    setPermissions((prev) => {
      const cur = prev[moduleId];
      const allOn = cur.view && cur.create && cur.edit && cur.approve;
      return {
        ...prev,
        [moduleId]: {
          view: !allOn,
          create: !allOn,
          edit: !allOn,
          approve: !allOn,
        },
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (!fullName.trim() || !userEmail.trim()) {
      setStatusMsg({ type: 'error', text: 'Full Name aur Company Email zaroori hai.' });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('role_module_permissions').upsert(
        {
          user_email: userEmail.trim().toLowerCase(),
          employee_id: employeeId.trim() || null,
          full_name: fullName.trim(),
          designation: designation.trim() || null,
          department: department.trim() || null,
          role_code: selectedRole,
          module_permissions: permissions,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_email' }
      );

      if (error) throw error;

      setStatusMsg({
        type: 'success',
        text: `${fullName} (${selectedRole}) ke role aur module permissions successfully save ho gaye!`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Permissions save karne mein error aaya.';
      setStatusMsg({ type: 'error', text: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-6xl rounded-lg border border-slate-300 bg-white shadow-sm">
        <div className="border-b border-slate-300 bg-slate-900 px-6 py-4 text-white rounded-t-lg flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-wide">
              UNIVERSAL ENGICON PVT LTD — Role &amp; Module Access Form
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Sabhi 32 Designated Roles aur 25 ERP Modules ke liye granular View, Create, Edit &amp; Approve matrix.
            </p>
          </div>
          <span className="rounded bg-sky-600 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
            RBAC Matrix
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {statusMsg && (
            <div
              className={`rounded-md border px-4 py-3 text-sm font-medium ${
                statusMsg.type === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-red-300 bg-red-50 text-red-800'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* User Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-md border border-slate-300 bg-slate-50 p-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rajesh Kumar"
                className="w-full rounded border border-slate-400 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Company Email *
              </label>
              <input
                type="email"
                required
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="name@universalengicon.com"
                className="w-full rounded border border-slate-400 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Employee ID
              </label>
              <input
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="UEPL-EMP-001"
                className="w-full rounded border border-slate-400 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Assign Primary Role (Auto-Preset) *
              </label>
              <select
                value={selectedRole}
                onChange={(e) => handleRoleChange(e.target.value as ErpRole)}
                className="w-full rounded border border-slate-400 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600"
              >
                {departments.map((dept) => (
                  <optgroup key={dept} label={dept}>
                    {ROLES.filter((r) => r.department === dept).map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Department
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded border border-slate-400 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Designation
              </label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Accounts Manager"
                className="w-full rounded border border-slate-400 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600"
              />
            </div>
          </div>

          {/* Module Matrix */}
          <div className="space-y-5">
            {divisions.map((division) => {
              const divisionModules = ERP_MODULES.filter((m) => m.division === division);
              return (
                <div key={division} className="overflow-hidden rounded-md border border-slate-300">
                  <div className="bg-slate-200 px-4 py-2 text-sm font-bold text-slate-800 border-b border-slate-300">
                    {division}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                        <tr>
                          <th className="px-4 py-2.5 w-1/2">Module Name</th>
                          <th className="px-3 py-2.5 text-center">View</th>
                          <th className="px-3 py-2.5 text-center">Create</th>
                          <th className="px-3 py-2.5 text-center">Edit</th>
                          <th className="px-3 py-2.5 text-center">Approve</th>
                          <th className="px-3 py-2.5 text-center">Full</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {divisionModules.map((mod) => {
                          const p = permissions[mod.id];
                          const isAll = p.view && p.create && p.edit && p.approve;
                          return (
                            <tr key={mod.id} className="hover:bg-sky-50/60 transition-colors">
                              <td className="px-4 py-2.5 font-medium text-slate-800">{mod.name}</td>
                              {(['view', 'create', 'edit', 'approve'] as PermissionKey[]).map((key) => (
                                <td key={key} className="px-3 py-2.5 text-center">
                                  <input
                                    type="checkbox"
                                    checked={p[key]}
                                    onChange={() => togglePermission(mod.id, key)}
                                    className="h-4 w-4 cursor-pointer accent-sky-700"
                                  />
                                </td>
                              ))}
                              <td className="px-3 py-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => toggleRowAll(mod.id)}
                                  className={`rounded px-2 py-0.5 text-xs font-semibold border transition-colors cursor-pointer ${
                                    isAll
                                      ? 'border-sky-700 bg-sky-700 text-white hover:bg-sky-800'
                                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {isAll ? 'All On' : 'Select All'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setPermissions(emptyPermissions())}
              className="rounded border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Clear All
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded bg-sky-700 px-6 py-2 text-sm font-semibold text-white shadow hover:bg-sky-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving Permissions...' : 'Save Role & Module Access'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
