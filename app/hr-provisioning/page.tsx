'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/auditLogger';
import {
  normalizeErpRole,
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

const MD_EMAILS = ['md@universalengicon.com', 'khalidahmad@universalengicon.com'];

const ERP_ROLES = [
  { value: 'SITE_ENGINEER', label: 'Site Engineer (DPR, MR, GRN — PO Creation Locked)' },
  { value: 'STORE_MANAGER', label: 'Central Store Manager (Inventory & Stock Issue)' },
  { value: 'PURCHASE_OFFICER', label: 'Purchase Officer (Create PO & Approve ≤ ₹20,000)' },
  { value: 'PURCHASE_MANAGER', label: 'Purchase Manager (Create PO & Approve ₹20k – ₹5L)' },
  { value: 'VP_PROCUREMENT', label: 'VP Procurement (Approval Only > ₹5,00,000)' },
  { value: 'ACCOUNTANT', label: 'Finance & GST Accountant (RA Bills, GST, TDS)' },
  { value: 'HR_MANAGER', label: 'HR Manager (Recruitment & Login Initiation)' },
  { value: 'IT_ADMIN', label: 'IT Department Admin (User Login Activation)' },
];

const BRANCHES = [
  { code: 'PAT-HQ', name: 'Patna Head Office (Bihar)' },
  { code: 'KOL-BR', name: 'Kolkata Regional Office (WB)' },
  { code: 'RNC-BR', name: 'Ranchi Site Office (Jharkhand)' },
  { code: 'LKO-BR', name: 'Lucknow Office (UP)' },
  { code: 'DEL-BR', name: 'New Delhi Office (NCR)' },
];

export default function HRITProvisioningDeskPage() {
  const router = useRouter();

  const [requests, setRequests] = useState<HRProvisioningRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'ALL' | ProvisionStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Authenticated User State (No Fake Dropdown)
  const [activeDeskRole, setActiveDeskRole] = useState<ErpRole | null>(null);
  const [actorEmail, setActorEmail] = useState<string>('');
  const [actorName, setActorName] = useState<string>('');
  const [authChecking, setAuthChecking] = useState<boolean>(true);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showHRModal, setShowHRModal] = useState<boolean>(false);
  const [hrForm, setHrForm] = useState({
    employee_name: '',
    employee_email: '',
    department: 'Civil Execution',
    assigned_role: 'SITE_ENGINEER',
    branch_code: 'PAT-HQ',
    requested_by_hr: '',
    hr_remarks: '',
    auto_approve_hr: true,
  });

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 6000);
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
          router.replace('/login');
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
        router.replace('/login');
      } finally {
        setAuthChecking(false);
      }
    };

    resolveAuthenticatedUser();
  }, [router]);

  const fetchRequests = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('hr_provisioning_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg(`HR Provisioning requests load error: ${error.message}`);
    } else {
      setRequests((data as HRProvisioningRequest[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!authChecking && activeDeskRole) {
      fetchRequests();
    }
  }, [authChecking, activeDeskRole]);

  // Strict Departmental Delegation:
  // HR_MANAGER raises/approves HR requests; IT_ADMIN creates & activates login IDs.
  // MD & VP are shielded from clerical account creation.
  const canHRRaise = activeDeskRole === 'HR_MANAGER' || activeDeskRole === 'ADMIN';
  const canITProvision = activeDeskRole === 'IT_ADMIN' || activeDeskRole === 'ADMIN';
  const isExecutiveReadOnly =
    activeDeskRole === 'MD' || activeDeskRole === 'VP_PROCUREMENT';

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

    const { error } = await supabase.from('hr_provisioning_requests').insert([
      {
        request_no: reqNo,
        employee_name: cleanName,
        employee_email: cleanEmail,
        department: hrForm.department.trim(),
        assigned_role: hrForm.assigned_role,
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
          employee_name: cleanName,
          employee_email: cleanEmail,
          department: hrForm.department,
          assigned_role: hrForm.assigned_role,
          raised_by: actorEmail,
          status: initialStatus,
        },
      });

      setShowHRModal(false);
      setHrForm({
        employee_name: '',
        employee_email: '',
        department: 'Civil Execution',
        assigned_role: 'SITE_ENGINEER',
        branch_code: 'PAT-HQ',
        requested_by_hr: `${actorName} (${actorEmail})`,
        hr_remarks: '',
        auto_approve_hr: true,
      });
      showToast(
        `${reqNo} (${cleanName}) submit ho gaya. Ab IT Admin apne login se is employee ka ERP account activate kar sakta hai.`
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
          {/* Read-Only Authenticated User & Role Badge */}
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

      {/* Executive Read-Only Notice for MD / VP */}
      {isExecutiveReadOnly && (
        <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-950 px-4 py-3 rounded-xl text-xs md:text-sm flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <strong>Executive Delegation Policy ({activeDeskRole}):</strong> Staff login IDs aur roles banana{' '}
            <strong>HR Manager</strong> aur <strong>IT Admin</strong> ki zimmedari hai. Aap yahan live audit status dekh sakte hain; account activate karne ke liye IT Admin apni login ID se sign-in karega.
          </div>
        </div>
      )}

      {/* Policy Banner */}
      <div className="mb-5 bg-sky-50 border border-sky-200 text-sky-950 px-4 py-3 rounded-xl text-xs md:text-sm flex items-center gap-3">
        <ShieldCheck className="w-5 h-5 text-sky-700 shrink-0" />
        <div>
          <strong>HR-to-IT Auto-Sync &amp; Maker-Checker Gate:</strong> HR &amp; Payroll mein recruit hote hi employee automatic is queue mein aata hai. HR Manager ke verify karne ke baad <strong>IT Admin</strong> ek click mein login ID, password aur department role activate karta hai.
        </div>
      </div>

      {/* Alerts */}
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
          <p className="text-xs font-bold uppercase text-emerald-700">Active ERP Provisioned</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.provisioned}</p>
          <p className="text-xs text-slate-500 mt-0.5">Profiles synced &amp; audit logged</p>
        </div>
      </div>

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

      {/* HR NEW PROVISIONING REQUEST MODAL */}
      {showHRModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  HR Login Provisioning Request
                </h2>
                <p className="text-xs text-slate-500">
                  Employee onboarding verification &amp; RBAC role assignment for IT Admin Desk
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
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
                    placeholder="Civil Execution / Accounts / Purchase"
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
                  ERP Access Role (RBAC Permission Level) *
                </label>
                <select
                  value={hrForm.assigned_role}
                  onChange={(e) =>
                    setHrForm({ ...hrForm, assigned_role: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {ERP_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  HR Verification Remarks (Offer Letter / Joining Info)
                </label>
                <textarea
                  rows={2}
                  value={hrForm.hr_remarks}
                  onChange={(e) =>
                    setHrForm({ ...hrForm, hr_remarks: e.target.value })
                  }
                  placeholder="Offer letter signed, ID & PAN verified for Sahar Apartment..."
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