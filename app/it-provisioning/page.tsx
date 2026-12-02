'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/auditLogger';
import { ALL_ERP_ROLES, ERP_ROLE_LABELS, type ErpRole } from '@/lib/rbac';
import {
  ShieldCheck, CheckCircle2, XCircle, Clock, Lock, RefreshCw,
  Search, Laptop, Users, AlertCircle, X, Building2, KeyRound, Save,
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
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'PENDING_IT' | 'ACTIVE' | 'REJECTED'>('PENDING_IT');
  const [searchQuery, setSearchQuery] = useState('');
  const [actorEmail, setActorEmail] = useState('it@universalengicon.com');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [emailEdits, setEmailEdits] = useState<Record<string, string>>({});
  const [roleEdits, setRoleEdits] = useState<Record<string, string>>({});
  const [passwordEdits, setPasswordEdits] = useState<Record<string, string>>({});

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 6000);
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
      const eMap: Record<string, string> = {};
      const rMap: Record<string, string> = {};
      const pMap: Record<string, string> = {};
      list.forEach((r) => {
        eMap[r.id] = r.corporate_email || '';
        rMap[r.id] = r.assigned_role || 'SITE_ENGINEER';
        pMap[r.id] = r.status === 'PENDING_IT' ? `Uepl@${r.employee_code.replace(/[^a-zA-Z0-9]/g, '') || '2026'}` : '';
      });
      setEmailEdits(eMap);
      setRoleEdits(rMap);
      setPasswordEdits(pMap);
    }
    setLoading(false);
  };

  useEffect(() => { fetchQueue(); }, []);

  const handleActivateAccess = async (row: ITProvisioningRow) => {
    const finalEmail = (emailEdits[row.id] ?? row.corporate_email ?? '').trim().toLowerCase();
    const finalRole = roleEdits[row.id] || row.assigned_role || 'SITE_ENGINEER';
    const tempPassword = (passwordEdits[row.id] || '').trim();

    if (!finalEmail || !finalEmail.includes('@')) {
      setErrorMsg(`Valid email ID enter karein (${row.employee_name}).`);
      return;
    }
    if (tempPassword.length < 8) {
      setErrorMsg('Kam se kam 8 characters ka Temporary Password daalein.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const res = await fetch('/api/it/provision-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'ACTIVATE',
        ticketId: row.id,
        email: finalEmail,
        password: tempPassword,
        fullName: row.employee_name,
        role: finalRole,
        branchCode: 'PAT-HQ',
      }),
    });

    const result = await res.json();
    if (!res.ok) {
      setSubmitting(false);
      setErrorMsg(`Activation Failed: ${result.error || 'Unknown error'}`);
      return;
    }

    await logAuditEvent({
      action: 'IT_PROVISION_EMPLOYEE_ACCESS',
      module: 'IT_PROVISIONING',
      recordId: row.employee_code,
      branchCode: 'PAT-HQ',
      details: { employee_name: row.employee_name, corporate_email: finalEmail, assigned_role: finalRole, provisioned_by: actorEmail },
    });

    setSubmitting(false);
    showToast(`Login Active: ${row.employee_name} (${finalEmail}) | Role: ${finalRole} | Password: ${tempPassword}`);
    fetchQueue();
  };

  const handleUpdateActiveUser = async (row: ITProvisioningRow) => {
    const updatedRole = roleEdits[row.id] || row.assigned_role;
    const newPass = (passwordEdits[row.id] || '').trim();
    if (newPass && newPass.length < 8) {
      setErrorMsg('Naya password kam se kam 8 characters ka hona chahiye.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { data: prof } = await supabase.from('profiles').select('id').ilike('email', row.corporate_email).maybeSingle();
    const res = await fetch('/api/it/provision-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'UPDATE_ACTIVE_USER',
        ticketId: row.id,
        profileId: prof?.id,
        email: row.corporate_email,
        role: updatedRole,
        password: newPass || undefined,
      }),
    });

    const result = await res.json();
    if (!res.ok) {
      setSubmitting(false);
      setErrorMsg(`Update Failed: ${result.error || 'Unknown error'}`);
      return;
    }

    await logAuditEvent({
      action: 'IT_UPDATE_USER_ROLE_OR_PASSWORD',
      module: 'IT_PROVISIONING',
      recordId: row.employee_code,
      branchCode: 'PAT-HQ',
      details: { employee_name: row.employee_name, new_role: updatedRole, updated_by: actorEmail },
    });

    setSubmitting(false);
    showToast(`Updated: ${row.employee_name} -> Role: ${updatedRole}`);
    fetchQueue();
  };

  const handleReject = async (row: ITProvisioningRow) => {
    if (!window.confirm(`Kya aap ${row.employee_name} ki request reject karna chahte hain?`)) return;
    setSubmitting(true);
    const { error } = await supabase.from('it_provisioning_requests').update({ status: 'REJECTED' }).eq('id', row.id);
    setSubmitting(false);
    if (error) setErrorMsg(error.message);
    else {
      showToast(`${row.employee_name} reject kar diya gaya.`);
      fetchQueue();
    }
  };

  const counts = useMemo(() => ({
    pending: rows.filter((r) => r.status === 'PENDING_IT').length,
    active: rows.filter((r) => r.status === 'ACTIVE').length,
    rejected: rows.filter((r) => r.status === 'REJECTED').length,
  }), [rows]);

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
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-indigo-700 text-white rounded-xl shadow-sm"><ShieldCheck className="w-6 h-6" /></div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">IT Department — Access Provisioning &amp; RBAC</h1>
            <p className="text-xs md:text-sm text-slate-500">UNIVERSAL ENGICON PVT LTD • Strict HR-to-IT Gate &amp; Live Login Provisioning</p>
          </div>
        </div>
        <button onClick={fetchQueue} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {errorMsg && (
        <div className="mb-4 flex items-center justify-between bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
          <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4" /><span>{errorMsg}</span></div>
          <button onClick={() => setErrorMsg(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm">
          <CheckCircle2 className="w-4 h-4" /><span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-amber-200 flex items-center justify-between">
          <div><p className="text-xs font-bold uppercase text-slate-500">Pending IT Approval</p><p className="text-3xl font-extrabold mt-1">{counts.pending}</p></div>
          <Clock className="w-7 h-7 text-amber-500" />
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200 flex items-center justify-between">
          <div><p className="text-xs font-bold uppercase text-slate-500">Active Provisioned Users</p><p className="text-3xl font-extrabold mt-1">{counts.active}</p></div>
          <Users className="w-7 h-7 text-emerald-600" />
        </div>
        <div className="bg-white p-4 rounded-xl border border-rose-200 flex items-center justify-between">
          <div><p className="text-xs font-bold uppercase text-slate-500">Rejected / Suspended</p><p className="text-3xl font-extrabold mt-1">{counts.rejected}</p></div>
          <XCircle className="w-7 h-7 text-rose-500" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setActiveTab('PENDING_IT')} className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold ${activeTab === 'PENDING_IT' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'}`}>Pending Queue ({counts.pending})</button>
            <button onClick={() => setActiveTab('ACTIVE')} className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold ${activeTab === 'ACTIVE' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}>Active ERP Users ({counts.active})</button>
            <button onClick={() => setActiveTab('REJECTED')} className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold ${activeTab === 'REJECTED' ? 'bg-rose-700 text-white' : 'bg-slate-100 text-slate-700'}`}>Rejected ({counts.rejected})</button>
          </div>
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search name, code, dept, email..." className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg" />
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">Loading IT Provisioning Queue...</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">Koi record nahi mila.</div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <th className="py-3.5 px-4">Employee &amp; Code</th>
                  <th className="py-3.5 px-4">Dept &amp; Site</th>
                  <th className="py-3.5 px-4">Corporate Email ID</th>
                  <th className="py-3.5 px-4">Assigned ERP Role</th>
                  <th className="py-3.5 px-4">{activeTab === 'PENDING_IT' ? 'Temp Password' : 'Reset Password'}</th>
                  <th className="py-3.5 px-4 text-right">IT Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-xs font-bold text-indigo-700">{row.employee_code}</div>
                      <div className="font-bold text-slate-900">{row.employee_name}</div>
                      <div className="text-xs text-slate-500">{row.designation}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{row.department}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5"><Building2 className="w-3 h-3" />{row.site_location}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      {row.status === 'PENDING_IT' ? (
                        <input type="email" value={emailEdits[row.id] ?? ''} onChange={(e) => setEmailEdits({ ...emailEdits, [row.id]: e.target.value })} placeholder="name@universalengicon.com" className="w-52 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
                      ) : (
                        <span className="font-mono text-xs text-slate-800">{row.corporate_email}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {row.status !== 'REJECTED' ? (
                        <select value={roleEdits[row.id] ?? row.assigned_role} onChange={(e) => setRoleEdits({ ...roleEdits, [row.id]: e.target.value })} className="w-56 px-2.5 py-1.5 text-xs font-bold bg-sky-50 text-sky-900 border border-sky-300 rounded-lg">
                          {ALL_ERP_ROLES.map((r: ErpRole) => (
                            <option key={r} value={r}>{r} — {ERP_ROLE_LABELS[r].split('(')[0].trim()}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="px-2.5 py-1 text-xs font-bold bg-slate-100 rounded-md">{row.assigned_role}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {row.status !== 'REJECTED' ? (
                        <div className="relative w-44">
                          <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input type="text" value={passwordEdits[row.id] ?? ''} onChange={(e) => setPasswordEdits({ ...passwordEdits, [row.id]: e.target.value })} placeholder={row.status === 'PENDING_IT' ? 'Min 8 chars' : 'New password...'} className="w-full pl-8 pr-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white" />
                        </div>
                      ) : <span className="text-xs text-slate-400">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {row.status === 'PENDING_IT' ? (
                        <div className="inline-flex items-center gap-2">
                          <button disabled={submitting} onClick={() => handleActivateAccess(row)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50">
                            <Laptop className="w-3.5 h-3.5" /> Activate Login
                          </button>
                          <button disabled={submitting} onClick={() => handleReject(row)} className="px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">Reject</button>
                        </div>
                      ) : row.status === 'ACTIVE' ? (
                        <button disabled={submitting} onClick={() => handleUpdateActiveUser(row)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-50">
                          <Save className="w-3.5 h-3.5" /> Update Role / Pass
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-rose-100 text-rose-800">Rejected</span>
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
