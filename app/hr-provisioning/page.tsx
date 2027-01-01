'use client';

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/auditLogger';
import {
  normalizeErpRole,
  parseErpRole,
  setErpRoleCookieClient,
  clearErpRoleCookieClient,
  type ErpRole,
} from '@/lib/rbac';
import {
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  RefreshCw,
  Search,
  Laptop,
  Users,
  AlertCircle,
  X,
  Building2,
  KeyRound,
  UserCheck,
} from 'lucide-react';

type ProvisionStatus = 'PENDING' | 'APPROVED' | 'PROVISIONED' | 'REJECTED';

interface HRProvisioningRequest {
  id: string;
  request_no: string;
  employee_name: string;
  employee_email: string;
  department: string;
  assigned_role: string;
  branch_code: string;
  requested_by_hr: string;
  status: ProvisionStatus;
  hr_remarks: string | null;
  created_at: string;
  provisioned_at: string | null;
}

interface ActiveProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: string | null;
  department?: string | null;
}

interface MasterEmployee {
  employee_code: string;
  full_name: string;
  designation: string;
  department: string;
  project_site: string;
  joining_date: string;
  mobile: string;
  email: string;
  pan_no: string;
  uan_pf_no: string;
}

interface DesignationMasterRecord {
  id: number;
  code: string;
  title: string;
  department: string;
  role_code: string;
  level_rank: number;
  is_active: boolean;
}

const MD_EMAILS = ['md@universalengicon.com', 'khalidahmad@universalengicon.com'];

const FALLBACK_ERP_ROLES = [
  { value: 'CFO', label: 'Chief Financial Officer (CFO — Full Finance, Billing, BG & Audit)' },
  { value: 'FINANCE_HEAD', label: 'Finance Head / VP Finance (All Finance, Billing, BG & Audit)' },
  { value: 'ACCOUNTS_MANAGER', label: 'Accounts Manager (Ledgers, GST, TDS, RA Bills & Vendor Bills)' },
  { value: 'ACCOUNT_ANALYST', label: 'Account Analyst (Reconciliation, Variance & MIS)' },
  { value: 'INTERNAL_AUDITOR', label: 'Internal Auditor / CA Review (Audit Logs, Tax & Stock Audit)' },
  { value: 'ACCOUNTANT', label: 'Finance & GST Accountant (Daily Vouchers, RERA 70/30, GST & TDS)' },
  { value: 'SITE_CASHIER', label: 'Site Cashier (Site Daily Payments & Petty Cash Only)' },
  { value: 'EPC_PROJECT_MANAGER', label: 'Project Manager / Construction Manager (Site Execution, DPR, MR & MB)' },
  { value: 'PLANNING_ENGINEER', label: 'Planning & Tendering Engineer (Tenders, WBS, BOQ & Variations)' },
  { value: 'PM_MANAGER', label: 'Plant & Machinery (P&M) Manager (Machinery, Maintenance & Tools)' },
  { value: 'EPC_SITE_ENGINEER', label: 'EPC Site Engineer (Civil Execution, DPR, MR & GRN)' },
  { value: 'BILLING_ENGINEER', label: 'QS / Billing Engineer (MB, Contractor & Client RA Billing)' },
  { value: 'QC_ENGINEER', label: 'QA / QC Engineer (Lab Tests, Batch Tracking & Compliance)' },
  { value: 'SAFETY_OFFICER', label: 'Safety / EHS Officer (PTW, HSE Register & Site Compliance)' },
  { value: 'SITE_ENGINEER', label: 'Site Engineer (DPR, MR, GRN — PO Creation Locked)' },
  { value: 'RE_SITE_ENGINEER', label: 'Real Estate Site Engineer (DPR, MR, GRN & Handover for RE projects)' },
  { value: 'STORE_MANAGER', label: 'Central Store Manager (GRN, Audit, Valuation & Scrap)' },
  { value: 'STORE_KEEPER', label: 'Store Keeper (Gate Entry, Daily GRN, Material Issue & Tools)' },
  { value: 'MATERIAL_ENGINEER', label: 'Material Engineer (MR, RFQ, GRN & Inventory)' },
  { value: 'PURCHASE_OFFICER', label: 'Purchase Officer (Create PO & Approve ≤ ₹20,000)' },
  { value: 'PURCHASE_MANAGER', label: 'Purchase Manager (Create PO & Approve ₹20k – ₹5L)' },
  { value: 'VP_PROCUREMENT', label: 'VP Procurement (Approval Only > ₹5,00,000)' },
  { value: 'RE_SALES_MANAGER', label: 'Real Estate Sales & CRM Manager (Unit Matrix, Bookings & Receipts)' },
  { value: 'RE_SALES_EXECUTIVE', label: 'Real Estate Sales Executive (Leads, Bookings & Cost Sheets)' },
  { value: 'RE_CRM_EXECUTIVE', label: 'Real Estate CRM Executive (Post-Sales Receipts, Ledger & Handover)' },
  { value: 'LEGAL_LIAISON', label: 'Legal & RERA Liaison Officer (Land Bank, Legal Cases & RERA)' },
  { value: 'HR_MANAGER', label: 'HR Manager (Recruitment, Payroll & Login Initiation)' },
  { value: 'HR_EXECUTIVE', label: 'HR Executive (Onboarding, Attendance & Letters)' },
  { value: 'IT_HEAD', label: 'IT Head / Systems Manager (ERP Systems & Access Governance)' },
  { value: 'IT_ADMIN', label: 'IT Department Admin (User Login & Password Activation)' },
];

const BRANCHES = [
  { code: 'PAT-HQ', name: 'Patna Head Office (Bihar)' },
  { code: 'KOL-BR', name: 'Kolkata Regional Office (WB)' },
  { code: 'RNC-BR', name: 'Ranchi Site Office (Jharkhand)' },
  { code: 'LKO-BR', name: 'Lucknow Office (UP)' },
  { code: 'DEL-BR', name: 'New Delhi Office (NCR)' },
];

function mapDesignationToRole(
  designation: string,
  designationsMaster: DesignationMasterRecord[] = []
): string {
  // 1. Primary mapping via lib/rbac.ts (includes CFO, ACCOUNTS_MANAGER, ACCOUNT_ANALYST, ACCOUNTANT)
  const parsed = parseErpRole(designation);
  if (parsed && parsed !== 'PENDING') {
    return parsed;
  }

  const cleanTitle = designation.trim().toLowerCase();

  // 2. Exact match from public.designations table
  const exactMatch = designationsMaster.find(
    (d) =>
      d.title.trim().toLowerCase() === cleanTitle ||
      d.role_code.trim().toLowerCase() === cleanTitle
  );
  if (exactMatch) {
    const normalizedFromMaster = parseErpRole(exactMatch.role_code);
    return normalizedFromMaster || exactMatch.role_code.trim().toUpperCase();
  }

  // 3. Keyword fallback
  if (cleanTitle.includes('cfo') || cleanTitle.includes('chief financial') || cleanTitle.includes('vp finance')) return 'CFO';
  if (cleanTitle.includes('auditor')) return 'INTERNAL_AUDITOR';
  if (cleanTitle.includes('analyst')) return 'ACCOUNT_ANALYST';
  if (
    cleanTitle.includes('finance manager') ||
    cleanTitle.includes('accounts manager') ||
    cleanTitle.includes('finance controller') ||
    cleanTitle.includes('tax & gst manager') ||
    cleanTitle.includes('rera')
  ) {
    return 'ACCOUNTS_MANAGER';
  }
  if (cleanTitle.includes('finance head')) return 'FINANCE_HEAD';
  if (cleanTitle.includes('cashier') || cleanTitle.includes('petty cash')) return 'SITE_CASHIER';
  if (cleanTitle.includes('accountant') || cleanTitle.includes('accounts')) return 'ACCOUNTANT';
  if (cleanTitle.includes('project director') || cleanTitle.includes('construction manager') || cleanTitle.includes('project manager')) return 'EPC_PROJECT_MANAGER';
  if (cleanTitle.includes('store keeper') || cleanTitle.includes('storekeeper') || cleanTitle.includes('store assistant')) return 'STORE_KEEPER';
  if (cleanTitle.includes('store')) return 'STORE_MANAGER';
  if (cleanTitle.includes('planning')) return 'PLANNING_ENGINEER';
  if (cleanTitle.includes('machinery') || cleanTitle.includes('p&m')) return 'PM_MANAGER';
  if (cleanTitle.includes('crm executive')) return 'RE_CRM_EXECUTIVE';
  if (cleanTitle.includes('vp') && cleanTitle.includes('procurement')) return 'VP_PROCUREMENT';
  if (cleanTitle.includes('purchase manager')) return 'PURCHASE_MANAGER';
  if (cleanTitle.includes('purchase')) return 'PURCHASE_OFFICER';
  if (cleanTitle.includes('sales') || cleanTitle.includes('crm') || cleanTitle.includes('land')) return 'RE_SALES_MANAGER';
  if (cleanTitle.includes('hr') || cleanTitle.includes('admin')) return 'HR_MANAGER';
  if (cleanTitle.includes('it head') || cleanTitle.includes('it manager')) return 'IT_HEAD';
  if (cleanTitle.includes('it') || cleanTitle.includes('erp')) return 'IT_ADMIN';
  return 'SITE_ENGINEER';
}

function mapSiteToBranch(site: string): string {
  const s = site.toUpperCase();
  if (s.startsWith('KOL')) return 'KOL-BR';
  if (s.startsWith('RNC')) return 'RNC-BR';
  if (s.startsWith('LKO')) return 'LKO-BR';
  if (s.startsWith('DEL')) return 'DEL-BR';
  return 'PAT-HQ';
}

function HRITProvisioningDeskPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [requests, setRequests] = useState<HRProvisioningRequest[]>([]);
  const [profiles, setProfiles] = useState<ActiveProfile[]>([]);
  const [masterEmployees, setMasterEmployees] = useState<MasterEmployee[]>([]);
  const [designationsMaster, setDesignationsMaster] = useState<DesignationMasterRecord[]>([]);
  const [selectedEmpCode, setSelectedEmpCode] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'ALL' | ProvisionStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Authenticated User State
  const [activeDeskRole, setActiveDeskRole] = useState<ErpRole | null>(null);
  const [actorEmail, setActorEmail] = useState<string>('');
  const [actorName, setActorName] = useState<string>('');
  const [authChecking, setAuthChecking] = useState<boolean>(true);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showHRModal, setShowHRModal] = useState<boolean>(false);
  const [hrForm, setHrForm] = useState({
    employee_code: '',
    employee_name: '',
    employee_email: '',
    designation: '',
    department: 'Engineering & Projects',
    project_site: 'PAT-SITE-01',
    mobile: '',
    joining_date: '',
    pan_no: '',
    assigned_role: 'SITE_ENGINEER',
    branch_code: 'PAT-HQ',
    requested_by_hr: '',
    hr_remarks: '',
    auto_approve_hr: true,
  });

  // In-ERP Password Reset State
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [resetEmail, setResetEmail] = useState<string>('khalidahmad@universalengicon.com');
  const [resetUserId, setResetUserId] = useState<string>('');
  const [resetUserName, setResetUserName] = useState<string>('Mohammad Khalid Ahmad (MD)');
  const [newPassword, setNewPassword] = useState<string>('');
  const [resetting, setResetting] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 7000);
  };

  // Group live designations by department for the Role dropdown
  const groupedDesignations = useMemo(() => {
    const groups: Record<string, DesignationMasterRecord[]> = {};
    for (const d of designationsMaster) {
      if (!groups[d.department]) groups[d.department] = [];
      groups[d.department].push(d);
    }
    return groups;
  }, [designationsMaster]);

  const fillFormFromMasterEmployee = (
    emp: MasterEmployee,
    desigList: DesignationMasterRecord[] = designationsMaster,
    overrideRole?: string | null
  ) => {
    setSelectedEmpCode(emp.employee_code);
    const autoEmail =
      emp.email && emp.email.trim()
        ? emp.email.trim().toLowerCase()
        : `${emp.full_name.toLowerCase().replace(/[^a-z0-9]/g, '.').replace(/\.+/g, '.')}@universalengicon.com`;

    const autoRemarks = `Emp Code: ${emp.employee_code} | Desig: ${emp.designation} | Site: ${emp.project_site} | DOJ: ${emp.joining_date} | Mob: ${emp.mobile || 'N/A'} | PAN: ${emp.pan_no || 'N/A'}`;
    const parsedOverride = overrideRole ? parseErpRole(overrideRole) : null;

    setHrForm((prev) => ({
      ...prev,
      employee_code: emp.employee_code,
      employee_name: emp.full_name,
      employee_email: autoEmail,
      designation: emp.designation,
      department: emp.department || 'Engineering & Projects',
      project_site: emp.project_site || 'PAT-SITE-01',
      mobile: emp.mobile || '',
      joining_date: emp.joining_date || '',
      pan_no: emp.pan_no || '',
      assigned_role: parsedOverride || mapDesignationToRole(emp.designation || '', desigList),
      branch_code: mapSiteToBranch(emp.project_site || ''),
      hr_remarks: autoRemarks,
    }));
  };

  useEffect(() => {
    const resolveAuthenticatedUser = async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error || !user || !user.email) {
          clearErpRoleCookieClient();
          window.location.href = '/login';
          return;
        }

        const cleanEmail = user.email.trim().toLowerCase();
        setActorEmail(cleanEmail);

        let rawRole = (user.user_metadata?.role as string) || '';
        let displayName = (user.user_metadata?.full_name as string) || cleanEmail;

        const { data: profile } = await supabase
          .from('profiles')
          .select('role, full_name')
          .eq('id', user.id)
          .maybeSingle();

        if (profile?.role) rawRole = String(profile.role);
        if (profile?.full_name) displayName = String(profile.full_name);

        if (MD_EMAILS.includes(cleanEmail)) {
          rawRole = 'MD';
        }

        const verifiedRole = normalizeErpRole(rawRole);
        setErpRoleCookieClient(verifiedRole);
        setActiveDeskRole(verifiedRole);
        setActorName(displayName);
        setHrForm((prev) => ({
          ...prev,
          requested_by_hr: `${displayName} (${cleanEmail})`,
        }));
      } catch {
        clearErpRoleCookieClient();
        window.location.href = '/login';
      } finally {
        setAuthChecking(false);
      }
    };

    resolveAuthenticatedUser();
  }, [router]);

  const fetchRequests = async () => {
    setLoading(true);
    setErrorMsg(null);
    const [reqRes, profRes, empRes, desigRes] = await Promise.all([
      supabase
        .from('hr_provisioning_requests')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('profiles')
        .select('id, email, full_name, role, department')
        .order('full_name', { ascending: true }),
      supabase
        .from('corporate_hr_employees')
        .select('employee_code, full_name, designation, department, project_site, joining_date, mobile, email, pan_no, uan_pf_no')
        .order('employee_code', { ascending: true }),
      supabase
        .from('designations')
        .select('id, code, title, department, role_code, level_rank, is_active')
        .eq('is_active', true)
        .order('department', { ascending: true })
        .order('level_rank', { ascending: true })
        .order('title', { ascending: true }),
    ]);

    if (reqRes.error) {
      setErrorMsg(`HR Provisioning requests load error: ${reqRes.error.message}`);
    } else {
      setRequests((reqRes.data as HRProvisioningRequest[]) || []);
    }

    if (!profRes.error && profRes.data) {
      setProfiles(profRes.data as ActiveProfile[]);
    }

    const loadedDesignations =
      !desigRes.error && desigRes.data
        ? (desigRes.data as DesignationMasterRecord[])
        : [];
    setDesignationsMaster(loadedDesignations);

    if (!empRes.error && empRes.data) {
      const empList = empRes.data as MasterEmployee[];
      setMasterEmployees(empList);

      const preselectCode = searchParams.get('empCode');
      const preselectRole = searchParams.get('role');
      if (preselectCode) {
        const matched = empList.find((e) => e.employee_code === preselectCode);
        if (matched) {
          fillFormFromMasterEmployee(matched, loadedDesignations, preselectRole);
          setShowHRModal(true);
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!authChecking && activeDeskRole) {
      fetchRequests();
    }
  }, [authChecking, activeDeskRole]);

  const canHRRaise = activeDeskRole === 'HR_MANAGER' || activeDeskRole === 'ADMIN' || activeDeskRole === 'MD';
  const canITProvision = activeDeskRole === 'IT_ADMIN' || activeDeskRole === 'IT_HEAD' || activeDeskRole === 'ADMIN';
  const isExecutiveReadOnly = activeDeskRole === 'VP_PROCUREMENT';

  const handleOpenResetModal = (target?: { id?: string; email: string; name: string }) => {
    setErrorMsg(null);
    if (target) {
      setResetUserId(target.id || '');
      setResetEmail(target.email);
      setResetUserName(target.name);
    } else {
      setResetUserId('');
      setResetEmail('khalidahmad@universalengicon.com');
      setResetUserName('MD / Staff Account');
    }
    setNewPassword('');
    setShowResetModal(true);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canITProvision) {
      setErrorMsg('Password reset karne ka adhikar sirf IT Admin ko hai.');
      return;
    }
    if ((!resetUserId && !resetEmail.trim()) || newPassword.trim().length < 8) {
      setErrorMsg('Valid email aur kam se kam 8 characters ka password enter karein.');
      return;
    }

    setResetting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/it/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: resetUserId || undefined,
          email: resetEmail.trim().toLowerCase(),
          newPassword: newPassword.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setResetting(false);
        setErrorMsg(data.error || 'Password update failed.');
        return;
      }

      await logAuditEvent({
        action: 'IT_RESET_USER_PASSWORD',
        module: 'HR_IT_PROVISIONING',
        recordId: resetEmail.trim().toLowerCase(),
        branchCode: 'PAT-HQ',
        details: {
          target_email: resetEmail.trim().toLowerCase(),
          reset_by: actorEmail,
        },
      });

      setResetting(false);
      setShowResetModal(false);
      setNewPassword('');
      showToast(
        `Password Updated! ${resetEmail.trim().toLowerCase()} ka naya password ERP mein set ho gaya hai.`
      );
    } catch (err) {
      setResetting(false);
      setErrorMsg(err instanceof Error ? err.message : 'Network error.');
    }
  };

  const handleUserControl = async (
    target: ActiveProfile,
    action: 'LOCK' | 'UNLOCK' | 'UPDATE_ROLE' | 'FORCE_LOGOUT'
  ) => {
    if (!canITProvision) {
      setErrorMsg('Sirf IT Admin ya Admin user accounts control kar sakte hain.');
      return;
    }

    let newRole: string | undefined;
    if (action === 'UPDATE_ROLE') {
      const input = window.prompt(
        `${target.full_name || target.email} ke liye naya ERP Role enter karein (e.g. CFO, ACCOUNTS_MANAGER, ACCOUNT_ANALYST, ACCOUNTANT, SITE_ENGINEER, EPC_PROJECT_MANAGER, PURCHASE_MANAGER):`,
        target.role || 'SITE_ENGINEER'
      );
      if (!input || !input.trim()) return;
      newRole = parseErpRole(input) || input.trim().toUpperCase();
    } else if (action === 'LOCK') {
      if (!window.confirm(`Kya aap ${target.email} ka account LOCK (suspend) karna chahte hain?`)) return;
    } else if (action === 'UNLOCK') {
      if (!window.confirm(`Kya aap ${target.email} ka account UNLOCK (restore) karna chahte hain?`)) return;
    } else if (action === 'FORCE_LOGOUT') {
      if (!window.confirm(`${target.email} ko sabhi devices se force logout karein?`)) return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/it/user-control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, userId: target.id, newRole }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Action failed.');
        return;
      }

      await logAuditEvent({
        action: `IT_${action}`,
        module: 'HR_IT_PROVISIONING',
        recordId: target.email,
        branchCode: 'PAT-HQ',
        details: { target_email: target.email, new_role: newRole, actor: actorEmail },
      });

      showToast(data.message || `${action} completed for ${target.email}`);
      fetchRequests();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateHRRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canHRRaise) {
      setErrorMsg(
        `Delegation Policy (${activeDeskRole}): Login ID request sirf HR Manager apne login se raise kar sakte hain.`
      );
      return;
    }

    const cleanEmail = hrForm.employee_email.trim().toLowerCase();
    const cleanName = hrForm.employee_name.trim();
    if (!cleanName || !cleanEmail) {
      setErrorMsg('Employee ka poora naam aur official email ID zaroori hai.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const reqNo = `HR-PROV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
      100 + Math.random() * 899
    )}`;
    const initialStatus: ProvisionStatus = hrForm.auto_approve_hr ? 'APPROVED' : 'PENDING';
    const normalizedRole = parseErpRole(hrForm.assigned_role) || hrForm.assigned_role;

    const { error } = await supabase.from('hr_provisioning_requests').insert([
      {
        request_no: reqNo,
        employee_name: cleanName,
        employee_email: cleanEmail,
        department: hrForm.department.trim(),
        assigned_role: normalizedRole,
        branch_code: hrForm.branch_code,
        requested_by_hr: hrForm.requested_by_hr.trim() || `${actorName} (${actorEmail})`,
        status: initialStatus,
        hr_remarks: hrForm.hr_remarks.trim() || null,
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`HR Request failed: ${error.message}`);
    } else {
      await logAuditEvent({
        action: 'HR_RAISE_PROVISIONING_REQUEST',
        module: 'HR_IT_PROVISIONING',
        recordId: reqNo,
        branchCode: hrForm.branch_code,
        details: {
          employee_code: hrForm.employee_code,
          employee_name: cleanName,
          employee_email: cleanEmail,
          department: hrForm.department,
          assigned_role: normalizedRole,
          raised_by: actorEmail,
          status: initialStatus,
        },
      });

      setShowHRModal(false);
      setSelectedEmpCode('');
      setHrForm({
        employee_code: '',
        employee_name: '',
        employee_email: '',
        designation: '',
        department: 'Engineering & Projects',
        project_site: 'PAT-SITE-01',
        mobile: '',
        joining_date: '',
        pan_no: '',
        assigned_role: 'SITE_ENGINEER',
        branch_code: 'PAT-HQ',
        requested_by_hr: `${actorName} (${actorEmail})`,
        hr_remarks: '',
        auto_approve_hr: true,
      });
      showToast(
        `${reqNo} (${cleanName} • Role: ${normalizedRole}) submit ho gaya. Ab IT Admin apne login se is employee ka ERP account activate kar sakta hai.`
      );
      fetchRequests();
    }
  };

  const handleHRApprove = async (req: HRProvisioningRequest) => {
    if (!canHRRaise) {
      setErrorMsg('Sirf HR Manager hi HR Provisioning Request approve kar sakte hain.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase
      .from('hr_provisioning_requests')
      .update({ status: 'APPROVED' })
      .eq('id', req.id);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`HR Approval failed: ${error.message}`);
    } else {
      await logAuditEvent({
        action: 'HR_APPROVE_PROVISIONING_REQUEST',
        module: 'HR_IT_PROVISIONING',
        recordId: req.request_no,
        branchCode: req.branch_code,
        details: {
          employee_email: req.employee_email,
          assigned_role: req.assigned_role,
          approved_by: actorEmail,
        },
      });
      showToast(`${req.request_no} HR approved — IT Admin ke liye unlocked.`);
      fetchRequests();
    }
  };

  const handleITProvision = async (req: HRProvisioningRequest) => {
    if (!canITProvision) {
      setErrorMsg(
        `Delegation Policy (${activeDeskRole}): Login ID aur Role activate karne ka kaam sirf IT Admin Desk ka hai.`
      );
      return;
    }

    if (req.status !== 'APPROVED') {
      setErrorMsg(
        `IT PROVISIONING BLOCKED: ${req.employee_email} ke liye HR approval pending hai.`
      );
      return;
    }

    const customPass = window.prompt(
      `${req.employee_name} (${req.employee_email}) ke liye temporary login password enter karein (ya auto-generate ke liye OK dabayein):`,
      `Uepl@${Math.floor(1000 + Math.random() * 9000)}`
    );
    if (customPass === null) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/it/provision-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: req.id,
          email: req.employee_email,
          fullName: req.employee_name,
          role: req.assigned_role,
          branchCode: req.branch_code,
          tempPassword: customPass.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setSubmitting(false);
        setErrorMsg(`Provisioning Failed: ${result.error || 'Unknown error'}`);
        return;
      }

      await logAuditEvent({
        action: 'IT_PROVISION_EMPLOYEE_ACCESS',
        module: 'HR_IT_PROVISIONING',
        recordId: req.request_no,
        branchCode: req.branch_code,
        details: {
          employee_name: req.employee_name,
          employee_email: req.employee_email,
          assigned_role: req.assigned_role,
          provisioned_by: actorEmail,
        },
      });

      setSubmitting(false);
      showToast(
        `Login Active! Email: ${result.email} | Temp Password: ${result.tempPassword} | Role: ${result.role}`
      );
      fetchRequests();
    } catch (err) {
      setSubmitting(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'IT Provisioning API call failed.'
      );
    }
  };

  const handleRejectRequest = async (req: HRProvisioningRequest) => {
    if (!canHRRaise && !canITProvision) {
      setErrorMsg('Sirf HR Manager ya IT Admin hi ticket reject kar sakte hain.');
      return;
    }

    const reason = window.prompt('Rejection reason enter karein:');
    if (reason === null) return;

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase
      .from('hr_provisioning_requests')
      .update({
        status: 'REJECTED',
        hr_remarks: reason.trim() || 'Rejected during verification',
      })
      .eq('id', req.id);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Rejection failed: ${error.message}`);
    } else {
      await logAuditEvent({
        action: 'REJECT_PROVISIONING_REQUEST',
        module: 'HR_IT_PROVISIONING',
        recordId: req.request_no,
        branchCode: req.branch_code,
        details: {
          employee_email: req.employee_email,
          rejected_by: actorEmail,
          reason: reason.trim() || 'Rejected',
        },
      });
      showToast(`${req.request_no} reject kar diya gaya.`);
      fetchRequests();
    }
  };

  const stats = useMemo(() => {
    return {
      total: requests.length,
      pendingHR: requests.filter((r) => r.status === 'PENDING').length,
      readyForIT: requests.filter((r) => r.status === 'APPROVED').length,
      provisioned: requests.filter((r) => r.status === 'PROVISIONED').length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const matchesTab = activeTab === 'ALL' ? true : r.status === activeTab;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        r.request_no.toLowerCase().includes(q) ||
        r.employee_name.toLowerCase().includes(q) ||
        r.employee_email.toLowerCase().includes(q) ||
        r.assigned_role.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [requests, activeTab, searchQuery]);

  if (authChecking || !activeDeskRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-sm font-semibold text-slate-600">
        Verifying Department Session &amp; Access Permissions...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-sky-700 text-white rounded-xl shadow-sm">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">
              HR &amp; IT Login Provisioning Desk
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • Delegated Access Control: HR Manager Initiates → IT Admin Activates Login
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-300 px-3.5 py-2 rounded-lg">
            <UserCheck className="w-4 h-4 text-sky-800 shrink-0" />
            <div className="text-xs">
              <span className="font-bold text-sky-900">{activeDeskRole}</span>
              <span className="text-slate-500 ml-1.5">({actorEmail})</span>
            </div>
          </div>

          <button
            onClick={fetchRequests}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {canITProvision && (
            <button
              onClick={() => handleOpenResetModal()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-amber-600 border border-amber-700 rounded-lg shadow-[0_3px_0_0_#b45309] hover:bg-amber-700 active:translate-y-[1px] transition-all"
            >
              <KeyRound className="w-4 h-4" />
              Set / Reset User Password
            </button>
          )}

          {canHRRaise && (
            <button
              onClick={() => setShowHRModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-sky-700 border border-sky-800 rounded-lg shadow-[0_3px_0_0_#075985] hover:bg-sky-800 active:translate-y-[1px] transition-all"
            >
              <UserPlus className="w-4 h-4" />
              Raise HR Login Request
            </button>
          )}
        </div>
      </div>

      {isExecutiveReadOnly && (
        <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-950 px-4 py-3 rounded-xl text-xs md:text-sm flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <strong>Executive Delegation Policy ({activeDeskRole}):</strong> Staff login IDs aur roles banana{' '}
            <strong>HR Manager</strong> aur <strong>IT Admin</strong> ki zimmedari hai.
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Total Onboarding Tickets</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</p>
          <p className="text-xs text-slate-500 mt-0.5">All HR provisioning requests</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-amber-700">Pending HR Approval</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.pendingHR}</p>
          <p className="text-xs text-slate-500 mt-0.5">IT provisioning locked until approved</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-sky-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-sky-700">Ready for IT Provisioning</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.readyForIT}</p>
          <p className="text-xs text-slate-500 mt-0.5">HR verified &amp; unlocked for IT Admin</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700">Active ERP Users</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{profiles.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Registered accounts in ERP</p>
        </div>
      </div>

      {/* Active ERP User Directory & Account Control Desk */}
      {canITProvision && profiles.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden mb-6">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                Active ERP Accounts &amp; Account Control Desk
              </h2>
              <p className="text-xs text-slate-500">
                Password reset, Role switch, Force Logout, aur Account Lock/Unlock seedha ERP se control karein
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Corporate Email</th>
                  <th className="py-3 px-4">Assigned Role</th>
                  <th className="py-3 px-4 text-right">IT Account Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {profiles.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {p.full_name || 'ERP User'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{p.email}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300 rounded">
                        {p.role || 'STAFF'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenResetModal({
                              id: p.id,
                              email: p.email,
                              name: p.full_name || p.email,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white bg-amber-600 rounded-lg hover:bg-amber-700"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Password
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleUserControl(p, 'UPDATE_ROLE')}
                          className="px-2.5 py-1.5 text-xs font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 disabled:opacity-50"
                        >
                          Role
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleUserControl(p, 'FORCE_LOGOUT')}
                          className="px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 disabled:opacity-50"
                        >
                          Logout
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleUserControl(p, 'LOCK')}
                          className="px-2.5 py-1.5 text-xs font-bold text-white bg-rose-600 rounded-lg hover:bg-rose-700 disabled:opacity-50"
                        >
                          Lock
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleUserControl(p, 'UNLOCK')}
                          className="px-2.5 py-1.5 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Unlock
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Main Queue Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'ALL', label: `All (${stats.total})` },
              { key: 'PENDING', label: `Pending HR (${stats.pendingHR})` },
              { key: 'APPROVED', label: `Ready for IT (${stats.readyForIT})` },
              { key: 'PROVISIONED', label: `Provisioned (${stats.provisioned})` },
              { key: 'REJECTED', label: 'Rejected' },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key as any)}
                className={`px-3.5 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                  activeTab === t.key
                    ? 'bg-sky-700 text-white shadow-[0_2px_0_0_#075985]'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket, employee, email, role..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading HR &amp; IT Provisioning Queue...
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-700 font-semibold">Koi Provisioning Request nahi mili</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <th className="py-3.5 px-4">Ticket &amp; Date</th>
                  <th className="py-3.5 px-4">Employee Details</th>
                  <th className="py-3.5 px-4">Role &amp; Branch</th>
                  <th className="py-3.5 px-4">HR Sign-Off</th>
                  <th className="py-3.5 px-4">Gate Status</th>
                  <th className="py-3.5 px-4 text-right">Workflow Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-sky-800">{req.request_no}</div>
                      <div className="text-xs text-slate-500">
                        {new Date(req.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{req.employee_name}</div>
                      <div className="text-xs text-slate-600">{req.employee_email}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Dept: {req.department}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {req.assigned_role}
                      </span>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                        <Building2 className="w-3 h-3" />
                        {req.branch_code}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs font-semibold text-slate-800">
                        {req.requested_by_hr}
                      </div>
                      {req.hr_remarks && (
                        <div className="text-[11px] text-slate-500 mt-0.5 max-w-xs truncate">
                          {req.hr_remarks}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {req.status === 'PENDING' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800">
                          <Clock className="w-3 h-3" /> Pending HR Approval
                        </span>
                      )}
                      {req.status === 'APPROVED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-sky-100 text-sky-800">
                          <ShieldCheck className="w-3 h-3" /> HR Approved (IT Unlocked)
                        </span>
                      )}
                      {req.status === 'PROVISIONED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> Active &amp; Provisioned
                        </span>
                      )}
                      {req.status === 'REJECTED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-rose-100 text-rose-800">
                          <XCircle className="w-3 h-3" /> Rejected
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {req.status === 'PENDING' && (
                          <>
                            <button
                              disabled={submitting || !canHRRaise}
                              onClick={() => handleHRApprove(req)}
                              className="px-3 py-1.5 text-xs font-bold text-white bg-sky-700 rounded-lg shadow-[0_2px_0_0_#075985] hover:bg-sky-800 disabled:opacity-40"
                            >
                              HR Approve
                            </button>
                            <button
                              disabled={submitting || !canHRRaise}
                              onClick={() => handleRejectRequest(req)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 disabled:opacity-40"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {req.status === 'APPROVED' && (
                          <>
                            <button
                              disabled={submitting || !canITProvision}
                              onClick={() => handleITProvision(req)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-700 rounded-lg shadow-[0_2px_0_0_#065f46] hover:bg-emerald-800 disabled:opacity-40"
                            >
                              <Laptop className="w-3.5 h-3.5" />
                              {canITProvision ? 'IT Provision Access' : 'Awaiting IT Admin'}
                            </button>
                            {canITProvision && (
                              <button
                                disabled={submitting}
                                onClick={() => handleRejectRequest(req)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 disabled:opacity-40"
                              >
                                Reject
                              </button>
                            )}
                          </>
                        )}

                        {req.status === 'PROVISIONED' && (
                          <span className="text-xs font-semibold text-emerald-700">
                            Completed
                          </span>
                        )}

                        {req.status === 'REJECTED' && (
                          <span className="text-xs font-semibold text-slate-400">Closed</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* IN-ERP PASSWORD RESET MODAL */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Set / Reset ERP User Password
                </h2>
              </div>
              <button
                onClick={() => setShowResetModal(false)}
                className="p-1 text-slate-500 hover:text-slate-800 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="p-5 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Target User Corporate Email *
                </label>
                <input
                  required
                  type="email"
                  value={resetEmail}
                  onChange={(e) => {
                    setResetEmail(e.target.value);
                    setResetUserId('');
                  }}
                  placeholder="khalidahmad@universalengicon.com"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-medium"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Account: <span className="font-semibold text-slate-700">{resetUserName}</span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  New Password (Min 8 Characters) *
                </label>
                <input
                  required
                  type="text"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new strong password"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetting}
                  className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg disabled:opacity-50"
                >
                  {resetting ? 'Updating...' : 'Update Password in ERP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HR NEW PROVISIONING REQUEST MODAL (AUTO-POPULATED FROM EMPLOYEE MASTER) */}
      {showHRModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-6">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  HR Login Provisioning Request
                </h2>
                <p className="text-xs text-slate-500">
                  Employee Master se staff select karein — saara details apne aap form mein bhar jayega
                </p>
              </div>
              <button
                onClick={() => setShowHRModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateHRRequest} className="p-5 space-y-4">
              <div className="p-3.5 bg-sky-50 border border-sky-200 rounded-xl">
                <label className="block text-xs font-extrabold text-sky-950 uppercase mb-1.5">
                  Select Onboarded Employee from HR Master (Auto-Fill Details)
                </label>
                <select
                  value={selectedEmpCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setSelectedEmpCode(code);
                    const found = masterEmployees.find((emp) => emp.employee_code === code);
                    if (found) fillFormFromMasterEmployee(found);
                  }}
                  className="w-full px-3 py-2 text-sm border border-sky-300 rounded-lg bg-white font-semibold text-slate-900"
                >
                  <option value="">-- Employee Master se staff chunein (ya neeche manually bharein) --</option>
                  {masterEmployees.map((emp) => (
                    <option key={emp.employee_code} value={emp.employee_code}>
                      {emp.employee_code} — {emp.full_name} ({emp.designation} • {emp.project_site})
                    </option>
                  ))}
                </select>
              </div>

              {hrForm.employee_code && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-slate-100 border border-slate-200 rounded-lg text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Emp Code</span>
                    <strong className="font-mono text-sky-900">{hrForm.employee_code}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Designation</span>
                    <strong className="text-slate-900">{hrForm.designation}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Mobile / DOJ</span>
                    <strong className="text-slate-900">{hrForm.mobile || 'N/A'} • {hrForm.joining_date}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Site / PAN</span>
                    <strong className="font-mono text-slate-900">{hrForm.project_site} • {hrForm.pan_no || 'N/A'}</strong>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Employee Full Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={hrForm.employee_name}
                    onChange={(e) =>
                      setHrForm({ ...hrForm, employee_name: e.target.value })
                    }
                    placeholder="e.g. Rahul Kumar"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Official Email ID *
                  </label>
                  <input
                    required
                    type="email"
                    value={hrForm.employee_email}
                    onChange={(e) =>
                      setHrForm({ ...hrForm, employee_email: e.target.value })
                    }
                    placeholder="rahul.site@universalengicon.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Department
                  </label>
                  <input
                    required
                    type="text"
                    value={hrForm.department}
                    onChange={(e) =>
                      setHrForm({ ...hrForm, department: e.target.value })
                    }
                    placeholder="Accounts & Finance / Engineering & Projects"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Assigned Branch / Office
                  </label>
                  <select
                    value={hrForm.branch_code}
                    onChange={(e) =>
                      setHrForm({ ...hrForm, branch_code: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {BRANCHES.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  ERP Access Role / Designation (Auto-Mapped) *
                </label>
                <select
                  value={hrForm.assigned_role}
                  onChange={(e) =>
                    setHrForm({ ...hrForm, assigned_role: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  {designationsMaster.length > 0 ? (
                    Object.entries(groupedDesignations).map(([dept, list]) => (
                      <optgroup key={dept} label={dept}>
                        {list.map((d) => {
                          const code = parseErpRole(d.title) || d.role_code.trim().toUpperCase();
                          return (
                            <option key={d.code} value={code}>
                              {d.title} ({code})
                            </option>
                          );
                        })}
                      </optgroup>
                    ))
                  ) : (
                    FALLBACK_ERP_ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  HR Verification Remarks (Employee Code, Site, DOJ, Mobile, PAN)
                </label>
                <textarea
                  rows={2}
                  value={hrForm.hr_remarks}
                  onChange={(e) =>
                    setHrForm({ ...hrForm, hr_remarks: e.target.value })
                  }
                  placeholder="Offer letter signed, ID & PAN verified..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <label className="flex items-center gap-2.5 bg-sky-50 border border-sky-200 p-3 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={hrForm.auto_approve_hr}
                  onChange={(e) =>
                    setHrForm({ ...hrForm, auto_approve_hr: e.target.checked })
                  }
                  className="w-4 h-4 accent-sky-700"
                />
                <span className="text-xs font-semibold text-sky-950">
                  HR Head Sign-Off Included (Mark immediately APPROVED so IT Admin can activate right away)
                </span>
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowHRModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-bold text-white bg-sky-700 rounded-lg shadow-[0_3px_0_0_#075985] hover:bg-sky-800 disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Provisioning Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HRITProvisioningDeskPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-600">Loading Provisioning Desk...</div>}>
      <HRITProvisioningDeskPageContent />
    </Suspense>
  );
}