'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/auditLogger';
import {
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
} from 'lucide-react';

interface ITProvisioningRow {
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
  status: 'PENDING_IT' | 'ACTIVE' | 'REJECTED';
  created_at: string;
}

export default function ITProvisioningDeskPage() {
  const [rows, setRows] = useState<ITProvisioningRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'PENDING_IT' | 'ACTIVE' | 'REJECTED'>('PENDING_IT');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [actorEmail, setActorEmail] = useState<string>('it@universalengicon.com');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Email edit state before IT activates
  const [emailEdits, setEmailEdits] = useState<Record<string, string>>({});

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user?.email) setActorEmail(data.user.email);
    });
  }, []);

  const fetchQueue = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('it_provisioning_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg(`Queue load error: ${error.message}`);
    } else {
      const list = (data as ITProvisioningRow[]) || [];
      setRows(list);
      const map: Record<string, string> = {};
      list.forEach((r) => {
        map[r.id] = r.corporate_email || '';
      });
      setEmailEdits(map);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  // IT Department activates ONLY requests forwarded by HR
  const handleActivateAccess = async (row: ITProvisioningRow) => {
    const finalEmail = (emailEdits[row.id] ?? row.corporate_email ?? '').trim().toLowerCase();
    if (!finalEmail || !finalEmail.includes('@')) {
      setErrorMsg(
        `Employee ${row.employee_name} (${row.employee_code}) ke liye valid corporate email ID enter karein.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    // 1. Update corporate email on HR ticket first so database trigger matches it
    const { error: prepErr } = await supabase
      .from('it_provisioning_requests')
      .update({ corporate_email: finalEmail })
      .eq('id', row.id);

    if (prepErr) {
      setSubmitting(false);
      setErrorMsg(`Ticket update error: ${prepErr.message}`);
      return;
    }

    // 2. Sync to public.profiles (Database trigger trg_enforce_hr_provisioning_gate verifies HR ticket & marks ACTIVE)
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .ilike('email', finalEmail)
      .maybeSingle();

    if (existingProfile?.id) {
      const { error: updErr } = await supabase
        .from('profiles')
        .update({
          full_name: row.employee_name,
          role: row.assigned_role,
          branch_code: 'PAT-HQ',
        })
        .eq('id', existingProfile.id);

      if (updErr) {
        setSubmitting(false);
        setErrorMsg(`Profile update failed: ${updErr.message}`);
        return;
      }

      await supabase
        .from('it_provisioning_requests')
        .update({ status: 'ACTIVE' })
        .eq('id', row.id);
    } else {
      const { error: insErr } = await supabase.from('profiles').insert([
        {
          id: crypto.randomUUID(),
          email: finalEmail,
          full_name: row.employee_name,
          role: row.assigned_role,
          branch_code: 'PAT-HQ',
        },
      ]);

      if (insErr) {
        setSubmitting(false);
        setErrorMsg(`Database Gate Blocked: ${insErr.message}`);
        return;
      }
    }

    // 3. Immutable Audit Log
    await logAuditEvent({
      action: 'IT_PROVISION_EMPLOYEE_ACCESS',
      module: 'IT_PROVISIONING',
      recordId: row.employee_code,
      branchCode: 'PAT-HQ',
      details: {
        employee_name: row.employee_name,
        corporate_email: finalEmail,
        assigned_role: row.assigned_role,
        requested_by_hr: row.requested_by,
        provisioned_by_it: actorEmail,
      },
    });

    setSubmitting(false);
    showToast(
      `Activated: ${row.employee_name} (${finalEmail}) ko ${row.assigned_role} access mil gaya aur Audit Log mein record ho gaya.`
    );
    fetchQueue();
  };

  const handleReject = async (row: ITProvisioningRow) => {
    const confirmReject = window.confirm(
      `Kya aap ${row.employee_name} (${row.employee_code}) ki provisioning request reject karna chahte hain?`
    );
    if (!confirmReject) return;

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase
      .from('it_provisioning_requests')
      .update({ status: 'REJECTED' })
      .eq('id', row.id);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Reject failed: ${error.message}`);
    } else {
      await logAuditEvent({
        action: 'IT_REJECT_PROVISIONING_REQUEST',
        module: 'IT_PROVISIONING',
        recordId: row.employee_code,
        branchCode: 'PAT-HQ',
        details: {
          employee_name: row.employee_name,
          rejected_by: actorEmail,
        },
      });
      showToast(`${row.employee_name} (${row.employee_code}) reject kar diya gaya.`);
      fetchQueue();
    }
  };

  const counts = useMemo(() => {
    return {
      pending: rows.filter((r) => r.status === 'PENDING_IT').length,
      active: rows.filter((r) => r.status === 'ACTIVE').length,
      rejected: rows.filter((r) => r.status === 'REJECTED').length,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (r.status !== activeTab) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        r.employee_code.toLowerCase().includes(q) ||
        r.employee_name.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        (r.corporate_email || '').toLowerCase().includes(q) ||
        r.assigned_role.toLowerCase().includes(q)
      );
    });
  }, [rows, activeTab, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header (No Manual Add Button — HR Onboarding Only) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-indigo-700 text-white rounded-xl shadow-sm">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">
              IT Department — Access Provisioning &amp; RBAC
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • Strict HR-to-IT Gate (Manual IT Addition Disabled)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 rounded-lg">
            <Lock className="w-3.5 h-3.5 text-amber-700" />
            Intake Source: HR Onboarding Only
          </span>

          <button
            onClick={fetchQueue}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Security Notice */}
      <div className="mb-5 bg-sky-50 border border-sky-200 text-sky-950 px-4 py-3 rounded-xl text-xs md:text-sm flex items-center gap-3">
        <Lock className="w-5 h-5 text-sky-700 shrink-0" />
        <div>
          <strong>HR-First Compliance Enforced:</strong> IT Department khud se koi naya employee add nahi kar sakta.
          Jab HR Department <strong>HR &amp; Payroll → Staff Onboarding &amp; IT</strong> se request forward karega,
          tabhi employee yahan <strong>Pending Queue</strong> mein dikhega aur activate ho payega.
        </div>
      </div>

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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Pending IT Approval</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{counts.pending}</p>
          </div>
          <Clock className="w-7 h-7 text-amber-500" />
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Active Provisioned Users</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{counts.active}</p>
          </div>
          <Users className="w-7 h-7 text-emerald-600" />
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Rejected / Suspended</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{counts.rejected}</p>
          </div>
          <XCircle className="w-7 h-7 text-rose-500" />
        </div>
      </div>

      {/* Queue Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab('PENDING_IT')}
              className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-all ${
                activeTab === 'PENDING_IT'
                  ? 'bg-amber-600 text-white shadow-[0_2px_0_0_#92400e]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Pending Queue ({counts.pending})
            </button>
            <button
              onClick={() => setActiveTab('ACTIVE')}
              className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-all ${
                activeTab === 'ACTIVE'
                  ? 'bg-emerald-700 text-white shadow-[0_2px_0_0_#065f46]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Active ERP Users ({counts.active})
            </button>
            <button
              onClick={() => setActiveTab('REJECTED')}
              className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-all ${
                activeTab === 'REJECTED'
                  ? 'bg-rose-700 text-white shadow-[0_2px_0_0_#9f1239]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Rejected / Suspended ({counts.rejected})
            </button>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, code, dept, email..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading IT Provisioning Queue...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-700 font-semibold">Koi record nahi mila</p>
              <p className="text-xs text-slate-500 mt-1">
                HR / Department Head se jab new employee onboarding forward hogi, tabhi yahan show hogi.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <th className="py-3.5 px-4">Employee &amp; Code</th>
                  <th className="py-3.5 px-4">Dept &amp; Site</th>
                  <th className="py-3.5 px-4">Corporate Email ID</th>
                  <th className="py-3.5 px-4">Assigned Role &amp; Modules</th>
                  <th className="py-3.5 px-4">HR Forwarded By</th>
                  <th className="py-3.5 px-4 text-right">IT Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-xs font-bold text-indigo-700">
                        {row.employee_code}
                      </div>
                      <div className="font-bold text-slate-900">{row.employee_name}</div>
                      <div className="text-xs text-slate-500">{row.designation}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{row.department}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Building2 className="w-3 h-3" />
                        {row.site_location}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {row.status === 'PENDING_IT' ? (
                        <input
                          type="email"
                          value={emailEdits[row.id] ?? ''}
                          onChange={(e) =>
                            setEmailEdits({ ...emailEdits, [row.id]: e.target.value })
                          }
                          placeholder="name@universalengicon.com"
                          className="w-56 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      ) : (
                        <span className="font-mono text-xs text-slate-800">
                          {row.corporate_email}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2.5 py-1 text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200 rounded-md">
                        {row.assigned_role}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-1 max-w-xs truncate">
                        {(row.allowed_modules || []).join(', ')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      <div className="font-semibold">{row.requested_by}</div>
                      <div className="text-slate-400">
                        {new Date(row.created_at).toLocaleDateString('en-IN')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {row.status === 'PENDING_IT' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            disabled={submitting}
                            onClick={() => handleActivateAccess(row)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 rounded-lg shadow-[0_2px_0_0_#065f46] hover:bg-emerald-800 disabled:opacity-50"
                          >
                            <Laptop className="w-3.5 h-3.5" />
                            Activate Login
                          </button>
                          <button
                            disabled={submitting}
                            onClick={() => handleReject(row)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full ${
                            row.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {row.status === 'ACTIVE' ? 'Active' : 'Rejected'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}