'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  FileDiff,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarClock,
  IndianRupee,
  Download,
  X,
  AlertCircle,
} from 'lucide-react';

type ClaimType = 'VARIATION' | 'EOT' | 'BOTH';
type ClaimStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';

interface VariationClaim {
  id: string;
  claim_no: string;
  project_name: string;
  claim_type: ClaimType;
  title: string;
  description: string | null;
  hindrance_reason: string | null;
  cost_impact: number;
  eot_days: number;
  submitted_date: string;
  status: ClaimStatus;
  remarks: string | null;
  created_at: string;
}

interface ProjectOption {
  id: string;
  name: string;
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export default function VariationsEotPage() {
  const [claims, setClaims] = useState<VariationClaim[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ClaimType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ClaimStatus>('ALL');

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    claim_no: '',
    project_name: '',
    claim_type: 'VARIATION' as ClaimType,
    title: '',
    description: '',
    hindrance_reason: '',
    cost_impact: 0,
    eot_days: 0,
    submitted_date: new Date().toISOString().split('T')[0],
    status: 'SUBMITTED' as ClaimStatus,
    remarks: '',
  });

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);

    const [claimsRes, projRes] = await Promise.all([
      supabase
        .from('variations_eot_claims')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('projects').select('id, name').order('name', { ascending: true }),
    ]);

    if (claimsRes.error) {
      setErrorMsg(`Load error: ${claimsRes.error.message}`);
      setClaims([]);
    } else {
      setClaims(
        ((claimsRes.data as any[]) || []).map((r) => ({
          ...r,
          cost_impact: Number(r.cost_impact || 0),
          eot_days: Number(r.eot_days || 0),
        }))
      );
    }

    if (!projRes.error && projRes.data) {
      setProjects(
        projRes.data.map((p: any) => ({
          id: String(p.id),
          name: String(p.name || 'Unnamed Project'),
        }))
      );
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openNewModal = () => {
    const seq = String(claims.length + 1).padStart(3, '0');
    setForm({
      claim_no: `UEPL/VAR-EOT/2026-27/${seq}`,
      project_name: projects[0]?.name || '',
      claim_type: 'VARIATION',
      title: '',
      description: '',
      hindrance_reason: '',
      cost_impact: 0,
      eot_days: 0,
      submitted_date: new Date().toISOString().split('T')[0],
      status: 'SUBMITTED',
      remarks: '',
    });
    setShowModal(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.project_name.trim() || !form.title.trim()) {
      setErrorMsg('Project Name aur Claim Title zaroori hai.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.from('variations_eot_claims').insert([
      {
        claim_no: form.claim_no.trim(),
        project_name: form.project_name.trim(),
        claim_type: form.claim_type,
        title: form.title.trim(),
        description: form.description.trim() || null,
        hindrance_reason: form.hindrance_reason.trim() || null,
        cost_impact: Number(form.cost_impact || 0),
        eot_days: Number(form.eot_days || 0),
        submitted_date: form.submitted_date,
        status: form.status,
        remarks: form.remarks.trim() || null,
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Save failed: ${error.message}`);
    } else {
      setShowModal(false);
      showToast(`${form.claim_no} successfully register ho gaya.`);
      fetchData();
    }
  };

  const updateStatus = async (id: string, newStatus: ClaimStatus) => {
    const { error } = await supabase
      .from('variations_eot_claims')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      setErrorMsg(`Status update failed: ${error.message}`);
    } else {
      showToast(`Status updated to ${newStatus}`);
      fetchData();
    }
  };

  const filteredClaims = useMemo(() => {
    const q = search.trim().toLowerCase();
    return claims.filter((c) => {
      if (typeFilter !== 'ALL' && c.claim_type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (
        q &&
        !c.claim_no.toLowerCase().includes(q) &&
        !c.project_name.toLowerCase().includes(q) &&
        !c.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [claims, search, typeFilter, statusFilter]);

  const stats = useMemo(() => {
    const approved = claims.filter((c) => c.status === 'APPROVED');
    const pending = claims.filter((c) => c.status === 'SUBMITTED' || c.status === 'DRAFT');
    return {
      totalCount: claims.length,
      pendingCount: pending.length,
      approvedCost: approved.reduce((s, c) => s + c.cost_impact, 0),
      approvedDays: approved.reduce((s, c) => s + c.eot_days, 0),
    };
  }, [claims]);

  const exportCSV = () => {
    const headers = [
      'Claim No',
      'Project',
      'Type',
      'Title',
      'Hindrance Reason',
      'Cost Impact (INR)',
      'EOT Days',
      'Submitted Date',
      'Status',
    ];
    const rows = [
      headers.join(','),
      ...filteredClaims.map((c) =>
        [
          `"${c.claim_no}"`,
          `"${c.project_name.replace(/"/g, '""')}"`,
          c.claim_type,
          `"${c.title.replace(/"/g, '""')}"`,
          `"${(c.hindrance_reason || '').replace(/"/g, '""')}"`,
          c.cost_impact,
          c.eot_days,
          c.submitted_date,
          c.status,
        ].join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'variations-eot-claims.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-sm">
            <FileDiff className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900">
              Variations &amp; EOT Claims Register
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              Extra Items, BOQ Variations, Hindrance Delays &amp; Extension of Time (EOT) Approvals
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={fetchData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={exportCSV}
            disabled={filteredClaims.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Variation / EOT Claim
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 flex items-center justify-between bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Total Claims</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.totalCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-amber-700">Pending / Submitted</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.pendingCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700 flex items-center gap-1">
            <IndianRupee className="w-3.5 h-3.5" /> Approved Variation Value
          </p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            {formatINR(stats.approvedCost)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-indigo-700 flex items-center gap-1">
            <CalendarClock className="w-3.5 h-3.5" /> Approved EOT Extension
          </p>
          <p className="text-2xl font-bold text-indigo-700 mt-1">{stats.approvedDays} Days</p>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'VARIATION', 'EOT', 'BOTH'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  typeFilter === t
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t}
              </button>
            ))}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search claim no, project, title..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-100 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Claim No &amp; Date</th>
                <th className="py-3 px-4">Project &amp; Title</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Cost Impact</th>
                <th className="py-3 px-4 text-right">EOT Days</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Loading claims...
                  </td>
                </tr>
              ) : filteredClaims.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Koi Variation ya EOT claim record nahi mila.
                  </td>
                </tr>
              ) : (
                filteredClaims.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-indigo-700">{c.claim_no}</div>
                      <div className="text-xs text-slate-500">{c.submitted_date}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{c.title}</div>
                      <div className="text-xs text-slate-500">{c.project_name}</div>
                      {c.hindrance_reason && (
                        <div className="text-[11px] text-amber-700 mt-0.5">
                          Hindrance: {c.hindrance_reason}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {c.claim_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold">
                      {formatINR(c.cost_impact)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold">
                      {c.eot_days > 0 ? `+${c.eot_days} d` : '-'}
                    </td>
                    <td className="py-3 px-4">
                      {c.status === 'APPROVED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> Approved
                        </span>
                      )}
                      {c.status === 'SUBMITTED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                          <Clock className="w-3 h-3" /> Submitted
                        </span>
                      )}
                      {c.status === 'DRAFT' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
                          Draft
                        </span>
                      )}
                      {c.status === 'REJECTED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                          <XCircle className="w-3 h-3" /> Rejected
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {c.status !== 'APPROVED' && (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => updateStatus(c.id, 'APPROVED')}
                            className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                          {c.status !== 'REJECTED' && (
                            <button
                              onClick={() => updateStatus(c.id, 'REJECTED')}
                              className="px-2.5 py-1 text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-100"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Register New Variation / EOT Claim
              </h2>
              <button onClick={() => setShowModal(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Claim No *</label>
                  <input
                    required
                    type="text"
                    value={form.claim_no}
                    onChange={(e) => setForm({ ...form, claim_no: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-indigo-700"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Claim Type *</label>
                  <select
                    value={form.claim_type}
                    onChange={(e) => setForm({ ...form, claim_type: e.target.value as ClaimType })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="VARIATION">Variation / Extra Item</option>
                    <option value="EOT">Extension of Time (EOT)</option>
                    <option value="BOTH">Variation + EOT (Both)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Submitted Date</label>
                  <input
                    type="date"
                    value={form.submitted_date}
                    onChange={(e) => setForm({ ...form, submitted_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Project / Site *</label>
                {projects.length > 0 && (
                  <select
                    value={form.project_name}
                    onChange={(e) => setForm({ ...form, project_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white mb-2"
                  >
                    <option value="">-- Select Project --</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  required
                  type="text"
                  placeholder="Project / Site Name"
                  value={form.project_name}
                  onChange={(e) => setForm({ ...form, project_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Claim Title *</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Extra Pile Depth due to Soil Strata / Monsoon EOT Claim"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Estimated Cost Impact (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={form.cost_impact}
                    onChange={(e) => setForm({ ...form, cost_impact: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    EOT Extension Requested (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.eot_days}
                    onChange={(e) => setForm({ ...form, eot_days: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Hindrance / Delay Reason (For EOT Justification)
                </label>
                <input
                  type="text"
                  placeholder="e.g. GFC Drawing delay by 25 days, Heavy Rainfall, Land Handover pending"
                  value={form.hindrance_reason}
                  onChange={(e) => setForm({ ...form, hindrance_reason: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Detailed Scope / Remarks
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 font-semibold border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Claim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}