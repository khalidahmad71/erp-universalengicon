'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  ShieldCheck,
  UserCheck,
  UserX,
  Mail,
  Search,
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  Layers,
  Lock,
  Unlock,
  AlertCircle,
  X,
} from 'lucide-react';

interface ProvisioningRequest {
  id: string;
  employee_code: string;
  employee_name: string;
  department: string;
  designation: string;
  site_location: string;
  job_profile: string;
  requested_by: string;
  corporate_email: string;
  assigned_role: string;
  allowed_modules: string[];
  status: 'PENDING_IT' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
  it_remarks: string;
  activated_by: string | null;
  activated_at: string | null;
  created_at: string;
}

const ERP_ROLES = [
  { value: 'MD', label: 'Managing Director (Full Access)' },
  { value: 'VP_PROCUREMENT', label: 'VP Procurement (PO > ₹5,00,000)' },
  { value: 'PURCHASE_MANAGER', label: 'Purchase Manager (PO ₹20k – ₹5L)' },
  { value: 'PURCHASE_OFFICER', label: 'Purchase Officer (PO up to ₹20k)' },
  { value: 'SITE_ENGINEER', label: 'Site Engineer (Restricted Site Access)' },
  { value: 'STORE_MANAGER', label: 'Central Store & GRN Manager' },
  { value: 'ACCOUNTANT', label: 'Finance & GST Accountant' },
  { value: 'HR_MANAGER', label: 'HR & Payroll Manager' },
  { value: 'SALES_EXECUTIVE', label: 'Real Estate Sales Executive' },
  { value: 'IT_ADMIN', label: 'IT Administrator' },
];

const ERP_MODULES = [
  { key: 'PROJECTS', label: 'Projects & Command Center' },
  { key: 'BOQ', label: 'BOQ & Estimation' },
  { key: 'DPR', label: 'Daily Progress Report (DPR)' },
  { key: 'MATERIAL_REQUESTS', label: 'Material Requests (MR / Indent)' },
  { key: 'PURCHASE_ORDERS', label: 'Purchase Orders (PO)' },
  { key: 'STORE_GRN', label: 'Central Store, GRN & Inventory' },
  { key: 'CONTRACTOR_BILLING', label: 'Contractor RA Billing & MB' },
  { key: 'SITE_PAYMENTS', label: 'Site Daily Payments' },
  { key: 'REAL_ESTATE_SALES', label: 'Real Estate Sales & Unit Matrix' },
  { key: 'FINANCE_GST', label: 'Finance, GST Ledger & Treasury' },
  { key: 'PLANT_MACHINERY', label: 'Plant & Machinery' },
  { key: 'HR_PAYROLL', label: 'HR, Onboarding & Payroll' },
  { key: 'MD_APPROVALS', label: 'MD Approval Center' },
  { key: 'IT_PROVISIONING', label: 'IT Provisioning & RBAC' },
];

const ROLE_DEFAULT_MODULES: Record<string, string[]> = {
  MD: ERP_MODULES.map((m) => m.key),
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

const DEPARTMENTS = [
  'Civil Execution & Site',
  'Procurement & Purchase',
  'Central Store & Inventory',
  'Finance & Accounts',
  'Human Resources (HR)',
  'Real Estate Sales & CRM',
  'Plant & Machinery',
  'IT & Systems',
  'Management / Corporate',
];

export default function ITProvisioningPage() {
  const [requests, setRequests] = useState<ProvisioningRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'PENDING_IT' | 'ACTIVE' | 'REJECTED_SUSPENDED'>('PENDING_IT');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Review & Provisioning Modal State
  const [selectedReq, setSelectedReq] = useState<ProvisioningRequest | null>(null);
  const [corpEmail, setCorpEmail] = useState<string>('');
  const [assignedRole, setAssignedRole] = useState<string>('SITE_ENGINEER');
  const [selectedModules, setSelectedModules] = useState<string[]>([]);
  const [itRemarks, setItRemarks] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // New Request Modal State (Manual entry / HR-Dept Head intake)
  const [showNewModal, setShowNewModal] = useState<boolean>(false);
  const [newForm, setNewForm] = useState({
    employee_code: '',
    employee_name: '',
    department: 'Civil Execution & Site',
    designation: '',
    site_location: 'Head Office - Patna',
    job_profile: '',
    requested_by: 'HR / Dept Head',
    corporate_email: '',
    assigned_role: 'SITE_ENGINEER',
  });

  const fetchRequests = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('it_provisioning_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg(`Database load error: ${error.message}`);
    } else {
      setRequests((data as ProvisioningRequest[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const openProvisionModal = (req: ProvisioningRequest) => {
    setSelectedReq(req);
    const suggestedEmail =
      req.corporate_email ||
      `${req.employee_name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '')}@universalengicon.com`;
    setCorpEmail(suggestedEmail);
    const role = req.assigned_role || 'SITE_ENGINEER';
    setAssignedRole(role);
    setSelectedModules(
      req.allowed_modules && req.allowed_modules.length > 0
        ? req.allowed_modules
        : ROLE_DEFAULT_MODULES[role] || []
    );
    setItRemarks(req.it_remarks || '');
  };

  const handleRoleChangeInModal = (newRole: string) => {
    setAssignedRole(newRole);
    setSelectedModules(ROLE_DEFAULT_MODULES[newRole] || []);
  };

  const toggleModule = (modKey: string) => {
    setSelectedModules((prev) =>
      prev.includes(modKey) ? prev.filter((k) => k !== modKey) : [...prev, modKey]
    );
  };

  const handleApproveAndActivate = async () => {
    if (!selectedReq) return;
    if (!corpEmail.trim() || !corpEmail.includes('@')) {
      setErrorMsg('Valid corporate email ID enter karein.');
      return;
    }
    if (selectedModules.length === 0) {
      setErrorMsg('Kam se kam ek ERP module select karein.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase
      .from('it_provisioning_requests')
      .update({
        corporate_email: corpEmail.trim().toLowerCase(),
        assigned_role: assignedRole,
        allowed_modules: selectedModules,
        status: 'ACTIVE',
        it_remarks: itRemarks.trim() || 'Access provisioned and activated by IT',
        activated_by: 'IT_ADMIN',
        activated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', selectedReq.id);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Activation failed: ${error.message}`);
    } else {
      setSelectedReq(null);
      showToast(`${selectedReq.employee_name} ka ERP access activate ho gaya.`);
      fetchRequests();
    }
  };

  const handleRejectRequest = async () => {
    if (!selectedReq) return;
    if (!itRemarks.trim()) {
      setErrorMsg('Reject karne ke liye IT Remarks mein reason likhna zaroori hai.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase
      .from('it_provisioning_requests')
      .update({
        status: 'REJECTED',
        it_remarks: itRemarks.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', selectedReq.id);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Reject failed: ${error.message}`);
    } else {
      setSelectedReq(null);
      showToast(`${selectedReq.employee_name} ki request reject kar di gayi.`);
      fetchRequests();
    }
  };

  const handleToggleSuspend = async (req: ProvisioningRequest) => {
    const nextStatus = req.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const { error } = await supabase
      .from('it_provisioning_requests')
      .update({
        status: nextStatus,
        it_remarks:
          nextStatus === 'SUSPENDED'
            ? 'Access temporarily suspended by IT'
            : 'Access re-activated by IT',
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.id);

    if (error) {
      setErrorMsg(`Status update failed: ${error.message}`);
    } else {
      showToast(
        `${req.employee_name} ka access ${nextStatus === 'ACTIVE' ? 're-activate' : 'suspend'} ho gaya.`
      );
      fetchRequests();
    }
  };

  const handleCreateNewRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.employee_code.trim() || !newForm.employee_name.trim() || !newForm.designation.trim()) {
      setErrorMsg('Employee Code, Name aur Designation zaroori hain.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const defaultMods = ROLE_DEFAULT_MODULES[newForm.assigned_role] || [];

    const { error } = await supabase.from('it_provisioning_requests').insert([
      {
        employee_code: newForm.employee_code.trim().toUpperCase(),
        employee_name: newForm.employee_name.trim(),
        department: newForm.department,
        designation: newForm.designation.trim(),
        site_location: newForm.site_location.trim() || 'Head Office - Patna',
        job_profile: newForm.job_profile.trim(),
        requested_by: newForm.requested_by.trim() || 'HR / Dept Head',
        corporate_email: newForm.corporate_email.trim().toLowerCase(),
        assigned_role: newForm.assigned_role,
        allowed_modules: defaultMods,
        status: 'PENDING_IT',
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Request creation failed: ${error.message}`);
    } else {
      setShowNewModal(false);
      setNewForm({
        employee_code: '',
        employee_name: '',
        department: 'Civil Execution & Site',
        designation: '',
        site_location: 'Head Office - Patna',
        job_profile: '',
        requested_by: 'HR / Dept Head',
        corporate_email: '',
        assigned_role: 'SITE_ENGINEER',
      });
      showToast('New IT Provisioning Request queue mein add ho gayi.');
      fetchRequests();
    }
  };

  const counts = useMemo(() => {
    return {
      pending: requests.filter((r) => r.status === 'PENDING_IT').length,
      active: requests.filter((r) => r.status === 'ACTIVE').length,
      inactive: requests.filter((r) => r.status === 'REJECTED' || r.status === 'SUSPENDED').length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      const matchesTab =
        activeTab === 'PENDING_IT'
          ? req.status === 'PENDING_IT'
          : activeTab === 'ACTIVE'
          ? req.status === 'ACTIVE'
          : req.status === 'REJECTED' || req.status === 'SUSPENDED';

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        req.employee_name.toLowerCase().includes(q) ||
        req.employee_code.toLowerCase().includes(q) ||
        req.department.toLowerCase().includes(q) ||
        (req.corporate_email || '').toLowerCase().includes(q) ||
        req.assigned_role.toLowerCase().includes(q);

      return matchesTab && matchesSearch;
    });
  }, [requests, activeTab, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-600 text-white rounded-lg shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
                IT Department — Access Provisioning &amp; RBAC
              </h1>
              <p className="text-xs md:text-sm text-slate-500">
                UNIVERSAL ENGICON PVT LTD • HR / Dept Head Requests Approval, Email &amp; Module Activation
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchRequests}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 hover:border-slate-400 active:translate-y-[1px] transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 border border-indigo-700 rounded-lg shadow-[0_3px_0_0_#3730a3] hover:bg-indigo-700 active:translate-y-[1px] transition-all"
          >
            <Plus className="w-4 h-4" />
            Log Provisioning Request
          </button>
        </div>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="mb-4 flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-red-600 hover:text-red-900">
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

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
              Pending IT Approval
            </p>
            <p className="text-3xl font-bold text-slate-900 mt-1">{counts.pending}</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-lg">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Active Provisioned Users
            </p>
            <p className="text-3xl font-bold text-slate-900 mt-1">{counts.active}</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <UserCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
              Rejected / Suspended
            </p>
            <p className="text-3xl font-bold text-slate-900 mt-1">{counts.inactive}</p>
          </div>
          <div className="p-3 bg-rose-50 text-rose-600 rounded-lg">
            <UserX className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Tabs & Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('PENDING_IT')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'PENDING_IT'
                  ? 'bg-amber-600 text-white shadow-[0_2px_0_0_#92400e]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Pending Queue ({counts.pending})
            </button>
            <button
              onClick={() => setActiveTab('ACTIVE')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'ACTIVE'
                  ? 'bg-emerald-600 text-white shadow-[0_2px_0_0_#065f46]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Active ERP Users ({counts.active})
            </button>
            <button
              onClick={() => setActiveTab('REJECTED_SUSPENDED')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'REJECTED_SUSPENDED'
                  ? 'bg-rose-600 text-white shadow-[0_2px_0_0_#9f1239]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Rejected / Suspended ({counts.inactive})
            </button>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, code, dept, email..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-slate-500 text-sm">
              Loading provisioning records...
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="p-12 text-center">
              <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-700 font-semibold">Koi record nahi mila</p>
              <p className="text-slate-500 text-xs mt-1">
                HR / Department Head se jab new employee onboarding forward hogi ya aap manual request log karenge, toh yahan show hogi.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <th className="py-3.5 px-4">Employee</th>
                  <th className="py-3.5 px-4">Dept &amp; Site</th>
                  <th className="py-3.5 px-4">Corporate Email</th>
                  <th className="py-3.5 px-4">Assigned Role</th>
                  <th className="py-3.5 px-4">Modules</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">IT Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{req.employee_name}</div>
                      <div className="text-xs text-slate-500">
                        {req.employee_code} • {req.designation}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-800 font-medium">{req.department}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Building2 className="w-3 h-3" />
                        {req.site_location}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {req.corporate_email ? (
                        <span className="inline-flex items-center gap-1.5 text-indigo-700 font-medium text-xs bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-100">
                          <Mail className="w-3.5 h-3.5" />
                          {req.corporate_email}
                        </span>
                      ) : (
                        <span className="text-xs text-amber-600 font-medium">Not assigned yet</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2.5 py-1 text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300 rounded-md">
                        {req.assigned_role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                        <Layers className="w-3.5 h-3.5 text-indigo-600" />
                        {req.allowed_modules?.length || 0} Modules
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {req.status === 'PENDING_IT' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800">
                          <Clock className="w-3 h-3" /> Pending IT
                        </span>
                      )}
                      {req.status === 'ACTIVE' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </span>
                      )}
                      {req.status === 'REJECTED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-rose-100 text-rose-800">
                          <XCircle className="w-3 h-3" /> Rejected
                        </span>
                      )}
                      {req.status === 'SUSPENDED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-slate-200 text-slate-800">
                          <Lock className="w-3 h-3" /> Suspended
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => openProvisionModal(req)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg shadow-[0_2px_0_0_#3730a3] hover:bg-indigo-700 transition-all"
                        >
                          {req.status === 'PENDING_IT' ? 'Review & Activate' : 'Edit Access'}
                        </button>
                        {(req.status === 'ACTIVE' || req.status === 'SUSPENDED') && (
                          <button
                            onClick={() => handleToggleSuspend(req)}
                            title={req.status === 'ACTIVE' ? 'Suspend Access' : 'Re-activate Access'}
                            className={`p-1.5 rounded-lg border text-xs font-semibold transition-all ${
                              req.status === 'ACTIVE'
                                ? 'text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100'
                                : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {req.status === 'ACTIVE' ? (
                              <Lock className="w-4 h-4" />
                            ) : (
                              <Unlock className="w-4 h-4" />
                            )}
                          </button>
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

      {/* Review & Provision Access Modal */}
      {selectedReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Provision ERP Access — {selectedReq.employee_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedReq.employee_code} • {selectedReq.designation} ({selectedReq.department})
                </p>
              </div>
              <button
                onClick={() => setSelectedReq(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Job Profile from Dept Head */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1">
                <div className="font-bold text-slate-700 uppercase tracking-wide">
                  HR / Dept Head Submission Details
                </div>
                <div className="text-slate-600">
                  <strong>Requested By:</strong> {selectedReq.requested_by} &nbsp;|&nbsp;{' '}
                  <strong>Site:</strong> {selectedReq.site_location}
                </div>
                <div className="text-slate-600">
                  <strong>Job Profile / Scope:</strong>{' '}
                  {selectedReq.job_profile || 'No additional scope notes provided.'}
                </div>
              </div>

              {/* Email & Role */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Corporate Email ID *
                  </label>
                  <input
                    type="email"
                    value={corpEmail}
                    onChange={(e) => setCorpEmail(e.target.value)}
                    placeholder="name@universalengicon.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    ERP System Role (RBAC) *
                  </label>
                  <select
                    value={assignedRole}
                    onChange={(e) => handleRoleChangeInModal(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {ERP_ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Module Permissions Matrix */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-700 uppercase">
                    Module Access Permissions ({selectedModules.length} Selected)
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedModules(ERP_MODULES.map((m) => m.key))}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedModules([])}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                  {ERP_MODULES.map((mod) => {
                    const checked = selectedModules.includes(mod.key);
                    return (
                      <label
                        key={mod.key}
                        className={`flex items-center gap-2.5 p-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleModule(mod.key)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>{mod.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* IT Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  IT Remarks / Audit Note
                </label>
                <textarea
                  rows={2}
                  value={itRemarks}
                  onChange={(e) => setItRemarks(e.target.value)}
                  placeholder="Email created, RBAC policy applied, or rejection reason..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="p-5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={handleRejectRequest}
                className="px-4 py-2.5 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-300 rounded-lg hover:bg-rose-100 transition-all disabled:opacity-50"
              >
                Reject Request
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedReq(null)}
                  className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleApproveAndActivate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 border border-emerald-700 rounded-lg shadow-[0_3px_0_0_#065f46] hover:bg-emerald-700 active:translate-y-[1px] transition-all disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'Approve & Activate Access'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Provisioning Request Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <h2 className="text-lg font-bold text-slate-900">
                Log New Employee Provisioning Request
              </h2>
              <button
                onClick={() => setShowNewModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewRequest} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Employee Code *
                  </label>
                  <input
                    required
                    type="text"
                    value={newForm.employee_code}
                    onChange={(e) => setNewForm({ ...newForm, employee_code: e.target.value })}
                    placeholder="UEPL-EMP-001"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Employee Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={newForm.employee_name}
                    onChange={(e) => setNewForm({ ...newForm, employee_name: e.target.value })}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Department *
                  </label>
                  <select
                    value={newForm.department}
                    onChange={(e) => setNewForm({ ...newForm, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Designation *
                  </label>
                  <input
                    required
                    type="text"
                    value={newForm.designation}
                    onChange={(e) => setNewForm({ ...newForm, designation: e.target.value })}
                    placeholder="e.g. Site Engineer"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Assigned Site / Location
                  </label>
                  <input
                    type="text"
                    value={newForm.site_location}
                    onChange={(e) => setNewForm({ ...newForm, site_location: e.target.value })}
                    placeholder="Head Office - Patna"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Proposed Role
                  </label>
                  <select
                    value={newForm.assigned_role}
                    onChange={(e) => setNewForm({ ...newForm, assigned_role: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {ERP_ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Requested By (HR / Dept Head)
                  </label>
                  <input
                    type="text"
                    value={newForm.requested_by}
                    onChange={(e) => setNewForm({ ...newForm, requested_by: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Requested Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={newForm.corporate_email}
                    onChange={(e) => setNewForm({ ...newForm, corporate_email: e.target.value })}
                    placeholder="name@universalengicon.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Job Profile &amp; Access Scope
                </label>
                <textarea
                  rows={2}
                  value={newForm.job_profile}
                  onChange={(e) => setNewForm({ ...newForm, job_profile: e.target.value })}
                  placeholder="e.g. Site execution, DPR entry, material indents only..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg shadow-[0_3px_0_0_#3730a3] hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit to IT Queue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}