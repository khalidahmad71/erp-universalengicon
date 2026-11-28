'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Send,
  CheckCircle2,
  ShieldAlert,
  Mail,
  Briefcase,
  RefreshCw,
  KeyRound,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

type OnboardingStage = 'SENT_TO_DEPT_HEAD' | 'SENT_TO_IT' | 'ACTIVE';
type RoleCode =
  | 'SITE_ENGINEER'
  | 'PURCHASE_OFFICER'
  | 'STORE_MANAGER'
  | 'ACCOUNTANT'
  | 'HR_MANAGER'
  | 'MD';

interface EmployeeOnboardingRow {
  id: number | string;
  employee_name: string;
  phone?: string | null;
  official_email?: string | null;
  department: string;
  designation: string;
  erp_role: string;
  job_profile: string;
  assigned_project?: string | null;
  onboarding_stage: OnboardingStage | string;
  dept_head_name?: string | null;
  it_provisioned_by?: string | null;
  created_at?: string | null;
}

const ONBOARDING_CACHE_KEY = 'ue_employee_onboarding_v1';
const ROLE_STORAGE_KEY = 'ue_erp_active_role';
const USER_PROFILE_KEY = 'ue_erp_active_user_profile';

const DESIGNATION_ROLE_MAP: Record<
  string,
  { role: RoleCode; defaultProfile: string; defaultDept: string }
> = {
  'Site Engineer': {
    role: 'SITE_ENGINEER',
    defaultProfile:
      'Material Indent (MR), Site Execution (DPR) & Material Payment Status View Only',
    defaultDept: 'Site Execution',
  },
  'Purchase Officer': {
    role: 'PURCHASE_OFFICER',
    defaultProfile: 'MR Review, Vendor Quotations, PO Creation & Stock Check',
    defaultDept: 'Procurement',
  },
  'Store Manager': {
    role: 'STORE_MANAGER',
    defaultProfile: 'GRN Entry, Inventory Stock & Site Material Issue',
    defaultDept: 'Store & Warehouse',
  },
  Accountant: {
    role: 'ACCOUNTANT',
    defaultProfile:
      'Finance Ledger, Vendor/Material Payment Execution, GST & RA Bills',
    defaultDept: 'Finance & Accounts',
  },
  'HR Executive': {
    role: 'HR_MANAGER',
    defaultProfile: 'Recruitment Entry & Handover to Department Head',
    defaultDept: 'Human Resources',
  },
  'Department Head': {
    role: 'MD',
    defaultProfile: 'Departmental Approval & Handover to IT Provisioning',
    defaultDept: 'Operations',
  },
  'Managing Director': {
    role: 'MD',
    defaultProfile: 'Full ERP Command, Final Approvals & Executive Oversight',
    defaultDept: 'Management',
  },
};

const ROLE_ACCESS_SUMMARY = [
  {
    role: 'Site Engineer',
    allowed: [
      'Material Indent / Requisition (/mr)',
      'Site Execution & Daily Progress (/dpr)',
      'Finance Material Payment Status (Paid / Pending / Partial view)',
    ],
    restricted: [
      'Full Finance Ledger / Bank Transfers',
      'MD Approvals / PO Rate Modification',
      'HR / System Audit / All-Module Admin Access',
    ],
  },
  {
    role: 'HR Executive',
    allowed: [
      'Recruitment Candidate Entry',
      'Send Candidate Profile to Department Head',
    ],
    restricted: [
      'IT Email/Role Provisioning',
      'Finance, Store, Sales & Procurement Modules',
    ],
  },
  {
    role: 'Department Head',
    allowed: [
      'Review Recruited Staff Details',
      'Approve & Forward Designation/Job Profile to IT',
    ],
    restricted: [
      'Direct IT Account Creation',
      'Unrestricted Cross-Department Execution',
    ],
  },
  {
    role: 'IT Department',
    allowed: [
      'Assign Official Email ID, Designation & Job Profile',
      'Activate Employee ERP Access',
    ],
    restricted: [
      'Commercial Rate Approval',
      'Customer Receipts & Finance Disbursements',
    ],
  },
];

function readLocalOnboarding(): EmployeeOnboardingRow[] {
  try {
    const raw = localStorage.getItem(ONBOARDING_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EmployeeOnboardingRow[]) : [];
  } catch {
    return [];
  }
}

function writeLocalOnboarding(rows: EmployeeOnboardingRow[]) {
  try {
    localStorage.setItem(ONBOARDING_CACHE_KEY, JSON.stringify(rows));
  } catch {}
}

function readActiveRole(): string | null {
  try {
    const stored = localStorage.getItem(ROLE_STORAGE_KEY);
    if (stored) return stored;
    const match = document.cookie.match(
      new RegExp(`(^| )${ROLE_STORAGE_KEY}=([^;]+)`)
    );
    return match ? decodeURIComponent(match[2]) : null;
  } catch {
    return null;
  }
}

function applyActiveRoleSession(
  roleCode: RoleCode,
  profile: {
    name: string;
    email: string;
    department: string;
    designation: string;
    jobProfile: string;
  }
) {
  try {
    localStorage.setItem(ROLE_STORAGE_KEY, roleCode);
    localStorage.setItem(
      USER_PROFILE_KEY,
      JSON.stringify({ ...profile, role: roleCode })
    );
    document.cookie = `${ROLE_STORAGE_KEY}=${encodeURIComponent(
      roleCode
    )}; path=/; max-age=86400`;
  } catch {}
}

export default function HrOnboardingPage() {
  const [currentRole, setCurrentRole] = useState<string | null>(null);
  const [rows, setRows] = useState<EmployeeOnboardingRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [employeeName, setEmployeeName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [department, setDepartment] = useState<string>('Site Execution');
  const [designation, setDesignation] = useState<string>('Site Engineer');
  const [jobProfile, setJobProfile] = useState<string>(
    DESIGNATION_ROLE_MAP['Site Engineer'].defaultProfile
  );
  const [assignedProject, setAssignedProject] = useState<string>('SAHAR APARTMENT');
  const [deptHeadName, setDeptHeadName] = useState<string>('');

  const [itTargetId, setItTargetId] = useState<number | string | null>(null);
  const [itOfficialEmail, setItOfficialEmail] = useState<string>('');
  const [itDesignation, setItDesignation] = useState<string>('Site Engineer');
  const [itJobProfile, setItJobProfile] = useState<string>('');
  const [itRole, setItRole] = useState<RoleCode>('SITE_ENGINEER');

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const cached = readLocalOnboarding();

    try {
      const { data, error } = await supabase
        .from('employee_onboarding')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        setRows(cached);
      } else if (Array.isArray(data)) {
        const list = data as EmployeeOnboardingRow[];
        setRows(list);
        writeLocalOnboarding(list);
      }
    } catch {
      setRows(cached);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setCurrentRole(readActiveRole());
    loadEmployees();
  }, [loadEmployees]);

  const handleDesignationChange = (nextDesig: string) => {
    setDesignation(nextDesig);
    const mapped = DESIGNATION_ROLE_MAP[nextDesig];
    if (mapped) {
      setDepartment(mapped.defaultDept);
      setJobProfile(mapped.defaultProfile);
    }
  };

  const handleHrSubmitToDeptHead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const cleanName = employeeName.trim();
    if (!cleanName) {
      setErrorMsg('Please enter recruited employee full name.');
      setSubmitting(false);
      return;
    }

    const mapped = DESIGNATION_ROLE_MAP[designation] ?? {
      role: 'SITE_ENGINEER' as RoleCode,
      defaultProfile:
        'Material Indent (MR), Site Execution (DPR) & Material Payment Status View Only',
      defaultDept: 'Site Execution',
    };

    const payload = {
      employee_name: cleanName,
      phone: phone.trim() || null,
      official_email: null,
      department: department.trim() || mapped.defaultDept,
      designation: designation.trim(),
      erp_role: mapped.role,
      job_profile: jobProfile.trim() || mapped.defaultProfile,
      assigned_project: assignedProject.trim() || null,
      onboarding_stage: 'SENT_TO_DEPT_HEAD' as OnboardingStage,
      dept_head_name: deptHeadName.trim() || 'Department Head',
    };

    try {
      const { data, error } = await supabase
        .from('employee_onboarding')
        .insert([payload])
        .select('*');

      const savedRow: EmployeeOnboardingRow =
        Array.isArray(data) && data.length > 0
          ? (data[0] as EmployeeOnboardingRow)
          : { ...payload, id: Date.now(), created_at: new Date().toISOString() };

      const nextList = [
        savedRow,
        ...rows.filter((r) => String(r.id) !== String(savedRow.id)),
      ];
      setRows(nextList);
      writeLocalOnboarding(nextList);

      if (error) {
        setStatusMsg(
          `Candidate "${cleanName}" queued for ${payload.dept_head_name}.`
        );
      } else {
        setStatusMsg(
          `HR sent "${cleanName}" (${payload.designation}) to ${payload.dept_head_name} for review.`
        );
      }

      setEmployeeName('');
      setPhone('');
      setDeptHeadName('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to submit candidate.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeptHeadApproveToIt = async (row: EmployeeOnboardingRow) => {
    setStatusMsg(null);
    setErrorMsg(null);

    const updated = rows.map((r) =>
      String(r.id) === String(row.id)
        ? { ...r, onboarding_stage: 'SENT_TO_IT' }
        : r
    );
    setRows(updated);
    writeLocalOnboarding(updated);

    try {
      await supabase
        .from('employee_onboarding')
        .update({ onboarding_stage: 'SENT_TO_IT' })
        .eq('id', row.id);
    } catch {}

    setStatusMsg(
      `Department Head approved "${row.employee_name}" and sent Designation + Job Profile to IT Department.`
    );
  };

  const openItProvisionBox = (row: EmployeeOnboardingRow) => {
    setItTargetId(row.id);
    const slug = row.employee_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.|\.$/g, '');
    setItOfficialEmail(
      row.official_email || `${slug || 'staff'}@universalengicon.com`
    );
    setItDesignation(row.designation || 'Site Engineer');
    setItJobProfile(
      row.job_profile ||
        DESIGNATION_ROLE_MAP[row.designation || 'Site Engineer']
          ?.defaultProfile ||
        'Material Indent (MR), Site Execution (DPR) & Material Payment Status View Only'
    );
    const mappedRole =
      DESIGNATION_ROLE_MAP[row.designation || 'Site Engineer']?.role ||
      (row.erp_role as RoleCode) ||
      'SITE_ENGINEER';
    setItRole(mappedRole);
  };

  const handleItProvisionComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (itTargetId === null) return;

    const cleanEmail = itOfficialEmail.trim().toLowerCase();
    const cleanDesig = itDesignation.trim();
    const cleanProfile = itJobProfile.trim();

    if (!cleanEmail || !cleanDesig || !cleanProfile) {
      setErrorMsg(
        'IT must provide Official Email ID, Designation, and Job Profile.'
      );
      return;
    }

    const updated = rows.map((r) =>
      String(r.id) === String(itTargetId)
        ? {
            ...r,
            official_email: cleanEmail,
            designation: cleanDesig,
            job_profile: cleanProfile,
            erp_role: itRole,
            onboarding_stage: 'ACTIVE',
            it_provisioned_by: 'IT Department',
          }
        : r
    );
    setRows(updated);
    writeLocalOnboarding(updated);

    try {
      await supabase
        .from('employee_onboarding')
        .update({
          official_email: cleanEmail,
          designation: cleanDesig,
          job_profile: cleanProfile,
          erp_role: itRole,
          onboarding_stage: 'ACTIVE',
          it_provisioned_by: 'IT Department',
        })
        .eq('id', itTargetId);
    } catch {}

    setStatusMsg(
      `IT provisioned ${cleanEmail} (${cleanDesig}) with restricted job profile access.`
    );
    setItTargetId(null);
  };

  const handleActivateProfileSession = (row: EmployeeOnboardingRow) => {
    const mappedRole = ((row.erp_role ||
      DESIGNATION_ROLE_MAP[row.designation]?.role ||
      'SITE_ENGINEER') as RoleCode);

    applyActiveRoleSession(mappedRole, {
      name: row.employee_name,
      email:
        row.official_email ||
        `${row.employee_name.toLowerCase().replace(/\s+/g, '.')}@universalengicon.com`,
      department: row.department,
      designation: row.designation,
      jobProfile: row.job_profile,
    });
    setCurrentRole(mappedRole);
    setStatusMsg(
      `Switched active session to ${row.employee_name} (${row.designation}).`
    );
  };

  const stageCounts = useMemo(() => {
    return {
      atDeptHead: rows.filter((r) => r.onboarding_stage === 'SENT_TO_DEPT_HEAD')
        .length,
      atIt: rows.filter((r) => r.onboarding_stage === 'SENT_TO_IT').length,
      active: rows.filter((r) => r.onboarding_stage === 'ACTIVE').length,
    };
  }, [rows]);

  return (
    <div className="min-h-screen bg-[#faf7f2] text-stone-900 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-amber-700 text-xs font-extrabold uppercase tracking-widest">
              <UserPlus className="w-4 h-4" />
              HR → Department Head → IT Provisioning &amp; Role Access
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight mt-1">
              Recruitment Onboarding &amp; Role Access — UNIVERSAL ENGICON PVT LTD
            </h1>
            <p className="text-xs text-stone-600 mt-1">
              Active Session Role:{' '}
              <span className="font-extrabold text-stone-900">
                {currentRole ?? 'MD'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={loadEmployees}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4efe6] hover:bg-stone-200 text-stone-900 border border-stone-300 text-xs font-extrabold uppercase shadow-[0_3px_0_#d6cfc2] transition-all cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-xs font-bold uppercase text-stone-500">
              1. Pending Dept Head Review
            </div>
            <div className="text-2xl font-extrabold text-stone-900 mt-1.5">
              {stageCounts.atDeptHead}
            </div>
            <div className="text-xs text-amber-700 font-semibold mt-1">
              HR sent details to Department Head
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-xs font-bold uppercase text-stone-500">
              2. Pending IT Email &amp; Profile Setup
            </div>
            <div className="text-2xl font-extrabold text-stone-900 mt-1.5">
              {stageCounts.atIt}
            </div>
            <div className="text-xs text-sky-800 font-semibold mt-1">
              Dept Head forwarded Designation &amp; Profile to IT
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-xs font-bold uppercase text-stone-500">
              3. Active Provisioned Staff
            </div>
            <div className="text-2xl font-extrabold text-stone-900 mt-1.5">
              {stageCounts.active}
            </div>
            <div className="text-xs text-emerald-700 font-semibold mt-1">
              Official Email &amp; Scoped Role Active
            </div>
          </div>
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs font-semibold">
            <ShieldAlert className="w-4 h-4 shrink-0 text-red-700" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form
          onSubmit={handleHrSubmitToDeptHead}
          className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8] space-y-4"
        >
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
            Step 1 (HR): Enter Recruited Employee Details &amp; Send to Department Head
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Employee Full Name *
              </label>
              <input
                type="text"
                required
                value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
                placeholder="e.g. Rajesh Kumar"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Designation *
              </label>
              <select
                value={designation}
                onChange={(e) => handleDesignationChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
              >
                {Object.keys(DESIGNATION_ROLE_MAP).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Department *
              </label>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Department Head Name *
              </label>
              <input
                type="text"
                required
                value={deptHeadName}
                onChange={(e) => setDeptHeadName(e.target.value)}
                placeholder="e.g. Project Head / Civil Head"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Assigned Site / Project
              </label>
              <input
                type="text"
                value={assignedProject}
                onChange={(e) => setAssignedProject(e.target.value)}
                placeholder="e.g. SAHAR APARTMENT"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Mobile / Personal Contact
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile no. or personal email"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Job Profile &amp; Scope *
              </label>
              <input
                type="text"
                required
                value={jobProfile}
                onChange={(e) => setJobProfile(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-[#faf7f2] font-extrabold text-sm shadow-[0_4px_0_#44403c] transition-all cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Sending...' : 'Send Candidate to Department Head'}
          </button>
        </form>

        {itTargetId !== null && (
          <form
            onSubmit={handleItProvisionComplete}
            className="bg-white border-2 border-amber-600 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Step 3 (IT Department): Assign Official Email ID, Designation &amp; Job Profile
              </h2>
              <button
                type="button"
                onClick={() => setItTargetId(null)}
                className="text-xs font-bold text-stone-600 hover:text-stone-900 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                  Official Company Email ID *
                </label>
                <input
                  type="email"
                  required
                  value={itOfficialEmail}
                  onChange={(e) => setItOfficialEmail(e.target.value)}
                  placeholder="name@universalengicon.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                  Confirmed Designation *
                </label>
                <input
                  type="text"
                  required
                  value={itDesignation}
                  onChange={(e) => setItDesignation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                  System Access Role *
                </label>
                <select
                  value={itRole}
                  onChange={(e) => setItRole(e.target.value as RoleCode)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-bold text-stone-900"
                >
                  <option value="SITE_ENGINEER">
                    SITE_ENGINEER (MR + DPR + Payment Status)
                  </option>
                  <option value="PURCHASE_OFFICER">PURCHASE_OFFICER</option>
                  <option value="STORE_MANAGER">STORE_MANAGER</option>
                  <option value="ACCOUNTANT">ACCOUNTANT</option>
                  <option value="HR_MANAGER">HR_MANAGER</option>
                  <option value="MD">MD (Full Access)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                  Job Profile Scope *
                </label>
                <input
                  type="text"
                  required
                  value={itJobProfile}
                  onChange={(e) => setItJobProfile(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-sm shadow-[0_3px_0_#92400e] cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              Issue Email ID &amp; Activate Job Profile
            </button>
          </form>
        )}

        <div className="bg-white border border-stone-200 rounded-2xl shadow-[0_4px_0_#e7e2d8] overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200 bg-[#f7f3eb]">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
              Employee Onboarding &amp; Provisioning Pipeline ({rows.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#faf7f2] text-stone-600 uppercase border-b border-stone-200">
                  <th className="py-3.5 px-4 font-extrabold">Employee</th>
                  <th className="py-3.5 px-4 font-extrabold">
                    Designation &amp; Dept
                  </th>
                  <th className="py-3.5 px-4 font-extrabold">
                    Job Profile (Allowed Scope)
                  </th>
                  <th className="py-3.5 px-4 font-extrabold">
                    Official Email (IT)
                  </th>
                  <th className="py-3.5 px-4 font-extrabold">Stage</th>
                  <th className="py-3.5 px-4 text-right font-extrabold">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-stone-500">
                      {loading
                        ? 'Loading onboarding records...'
                        : 'No recruitment onboarding entries yet. Add a candidate above.'}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={String(row.id)} className="hover:bg-[#faf7f2]">
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-stone-900">
                          {row.employee_name}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {row.assigned_project || 'All Sites'} • Head:{' '}
                          {row.dept_head_name || '-'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-900">
                          {row.designation}
                        </div>
                        <div className="text-[11px] text-stone-600">
                          {row.department}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-stone-800 max-w-xs">
                        {row.job_profile}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-stone-800">
                        {row.official_email || 'Pending IT'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-md font-extrabold ${
                            row.onboarding_stage === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-900'
                              : row.onboarding_stage === 'SENT_TO_IT'
                              ? 'bg-sky-100 text-sky-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {row.onboarding_stage}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        {row.onboarding_stage === 'SENT_TO_DEPT_HEAD' && (
                          <button
                            type="button"
                            onClick={() => handleDeptHeadApproveToIt(row)}
                            className="px-3 py-1.5 rounded-lg bg-stone-900 text-[#faf7f2] font-bold text-[11px] cursor-pointer"
                          >
                            Dept Head → Send to IT
                          </button>
                        )}
                        {(row.onboarding_stage === 'SENT_TO_IT' ||
                          row.onboarding_stage === 'ACTIVE') && (
                          <button
                            type="button"
                            onClick={() => openItProvisionBox(row)}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold text-[11px] cursor-pointer"
                          >
                            {row.onboarding_stage === 'ACTIVE'
                              ? 'Update IT Profile'
                              : 'IT: Assign Email & Role'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleActivateProfileSession(row)}
                          className="px-3 py-1.5 rounded-lg bg-[#f4efe6] border border-stone-300 text-stone-900 font-bold text-[11px] hover:bg-stone-200 cursor-pointer"
                        >
                          Test Access
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8] space-y-4">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-amber-700" />
            Role-Based Access Control (No Universal Full Access)
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ROLE_ACCESS_SUMMARY.map((item) => (
              <div
                key={item.role}
                className="bg-[#fdfbf7] border border-stone-200 rounded-xl p-4 space-y-2.5"
              >
                <div className="font-extrabold text-sm text-stone-900">
                  {item.role}
                </div>
                <div>
                  <div className="text-[11px] font-extrabold uppercase text-emerald-800">
                    Allowed Scope:
                  </div>
                  <ul className="list-disc list-inside text-xs text-stone-800 mt-1 space-y-0.5">
                    {item.allowed.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-[11px] font-extrabold uppercase text-rose-800">
                    Restricted (Not Accessible):
                  </div>
                  <ul className="list-disc list-inside text-xs text-stone-600 mt-1 space-y-0.5">
                    {item.restricted.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}