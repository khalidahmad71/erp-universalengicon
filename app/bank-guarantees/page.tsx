'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  ShieldCheck,
  Plus,
  AlertTriangle,
  Landmark,
  Printer,
  CheckCircle2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';

type InstrumentType =
  | 'PERFORMANCE_BG'
  | 'MOBILIZATION_BG'
  | 'RETENTION_BG'
  | 'EMD_BG'
  | 'EMD_FDR_DD';

type BgStatus = 'ACTIVE' | 'RENEWAL_DUE' | 'EXPIRED' | 'RELEASED' | 'INVOKED';

interface ProjectOption {
  id: string | number;
  name: string;
  code?: string;
}

interface BankGuarantee {
  id: string;
  project_id: string | null;
  division: string;
  instrument_type: InstrumentType;
  bg_number: string;
  issuing_bank: string;
  beneficiary_name: string;
  amount: number;
  cash_margin_pct: number;
  cash_margin_amount: number;
  issue_date: string;
  expiry_date: string;
  claim_expiry_date: string | null;
  status: BgStatus;
  remarks: string | null;
}

const INSTRUMENT_LABELS: Record<InstrumentType, string> = {
  PERFORMANCE_BG: 'Performance BG (PBG)',
  MOBILIZATION_BG: 'Mobilization Advance BG',
  RETENTION_BG: 'Retention Release BG',
  EMD_BG: 'Tender EMD (Bank Guarantee)',
  EMD_FDR_DD: 'Tender EMD (FDR / DD)',
};

export default function BankGuaranteesPage() {
  const supabase = createClient();

  const [records, setRecords] = useState<BankGuarantee[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    project_id: '',
    instrument_type: 'PERFORMANCE_BG' as InstrumentType,
    bg_number: '',
    issuing_bank: '',
    beneficiary_name: '',
    amount: '',
    cash_margin_pct: '10',
    issue_date: new Date().toISOString().slice(0, 10),
    expiry_date: '',
    claim_expiry_date: '',
    status: 'ACTIVE' as BgStatus,
    remarks: '',
  });

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [{ data: bgData, error: bgErr }, { data: projData }] = await Promise.all([
        supabase
          .from('bank_guarantees')
          .select('*')
          .order('expiry_date', { ascending: true }),
        supabase.from('projects').select('id, name').order('name', { ascending: true }),
      ]);

      if (bgErr) throw bgErr;
      setRecords((bgData as BankGuarantee[]) || []);
      setProjects((projData as ProjectOption[]) || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load Bank Guarantees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const projectNameMap = useMemo(() => {
    const map = new Map<string, string>();
    projects.forEach((p) => {
      map.set(String(p.id), p.name);
    });
    return map;
  }, [projects]);

  const getProjectLabel = (projectId: string | null) => {
    if (!projectId) return 'General / Pre-Award Tender';
    return projectNameMap.get(String(projectId)) || projectId;
  };

  const getDaysRemaining = (expiryDate: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(expiryDate);
    exp.setHours(0, 0, 0, 0);
    return Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const kpis = useMemo(() => {
    const activeList = records.filter((r) => r.status === 'ACTIVE' || r.status === 'RENEWAL_DUE');
    const totalActiveExposure = activeList.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const totalMarginLocked = activeList.reduce(
      (sum, r) => sum + Number(r.cash_margin_amount || 0),
      0
    );
    const expiringSoon = activeList.filter((r) => {
      const days = getDaysRemaining(r.expiry_date);
      return days >= 0 && days <= 30;
    }).length;
    const expiredCount = activeList.filter((r) => getDaysRemaining(r.expiry_date) < 0).length;

    return { totalActiveExposure, totalMarginLocked, expiringSoon, expiredCount };
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      const projLabel = getProjectLabel(item.project_id).toLowerCase();
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        item.bg_number.toLowerCase().includes(q) ||
        item.issuing_bank.toLowerCase().includes(q) ||
        item.beneficiary_name.toLowerCase().includes(q) ||
        projLabel.includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'EXPIRING_30') {
        const d = getDaysRemaining(item.expiry_date);
        return (item.status === 'ACTIVE' || item.status === 'RENEWAL_DUE') && d <= 30;
      }
      return item.status === statusFilter;
    });
  }, [records, searchTerm, statusFilter, projectNameMap]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const payload = {
        project_id: form.project_id || null,
        division: 'EPC_INFRA',
        instrument_type: form.instrument_type,
        bg_number: form.bg_number.trim().toUpperCase(),
        issuing_bank: form.issuing_bank.trim(),
        beneficiary_name: form.beneficiary_name.trim(),
        amount: Number(form.amount),
        cash_margin_pct: Number(form.cash_margin_pct || 0),
        issue_date: form.issue_date,
        expiry_date: form.expiry_date,
        claim_expiry_date: form.claim_expiry_date || null,
        status: form.status,
        remarks: form.remarks.trim() || null,
      };

      const { error } = await supabase.from('bank_guarantees').insert(payload);
      if (error) throw error;

      setModalOpen(false);
      setForm({
        project_id: '',
        instrument_type: 'PERFORMANCE_BG',
        bg_number: '',
        issuing_bank: '',
        beneficiary_name: '',
        amount: '',
        cash_margin_pct: '10',
        issue_date: new Date().toISOString().slice(0, 10),
        expiry_date: '',
        claim_expiry_date: '',
        status: 'ACTIVE',
        remarks: '',
      });
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving Bank Guarantee');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (id: string, nextStatus: BgStatus) => {
    const { error } = await supabase
      .from('bank_guarantees')
      .update({ status: nextStatus })
      .eq('id', id);
    if (!error) {
      loadData();
    }
  };

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(val || 0);

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-700">
            <ShieldCheck className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • EPC INFRA DIVISION
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950">
            Bank Guarantee (BG) & Tender EMD Register
          </h1>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border-2 border-slate-900 bg-white px-4 py-2 text-sm font-bold text-slate-900 transition hover:bg-slate-100"
          >
            <Printer className="h-4 w-4" />
            Print Register
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-extrabold text-white shadow-sm transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Register New BG / EMD
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-lg border-2 border-red-600 bg-red-50 p-3 text-sm font-bold text-red-800">
          {errorMsg}
        </div>
      )}

      {/* KPI Strip */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-slate-500">
            Active BG / EMD Exposure
          </div>
          <div className="mt-1 text-2xl font-black text-slate-950">
            {formatINR(kpis.totalActiveExposure)}
          </div>
        </div>

        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-slate-500">
            Locked Bank Cash Margin
          </div>
          <div className="mt-1 text-2xl font-black text-blue-900">
            {formatINR(kpis.totalMarginLocked)}
          </div>
        </div>

        <div className="rounded-xl border-2 border-amber-600 bg-amber-50 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-amber-800">
            <span>Expiring Within 30 Days</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="mt-1 text-2xl font-black text-amber-950">{kpis.expiringSoon}</div>
        </div>

        <div className="rounded-xl border-2 border-red-700 bg-red-50 p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-red-800">
            Overdue / Expired (Action Needed)
          </div>
          <div className="mt-1 text-2xl font-black text-red-950">{kpis.expiredCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-300 bg-white p-3 print:hidden">
        <div className="relative min-w-[260px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search BG No, Bank, Beneficiary, Project..."
            className="w-full rounded-lg border-2 border-slate-300 py-1.5 pl-9 pr-3 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'EXPIRING_30', label: 'Renewal Alert (≤30d)' },
            { id: 'RELEASED', label: 'Released' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-lg border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                statusFilter === tab.id
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Register Table */}
      <div className="overflow-x-auto rounded-xl border-2 border-slate-900 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b-2 border-slate-900 bg-slate-900 text-xs font-extrabold uppercase tracking-wider text-white">
              <th className="p-3">BG / Instrument No.</th>
              <th className="p-3">Type & Project</th>
              <th className="p-3">Issuing Bank & Beneficiary</th>
              <th className="p-3 text-right">Amount & Margin</th>
              <th className="p-3">Validity / Expiry</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right print:hidden">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-slate-500">
                  Loading Bank Guarantee Register...
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-slate-500">
                  No Bank Guarantees or EMD records found. Click &ldquo;Register New BG / EMD&rdquo; to add.
                </td>
              </tr>
            ) : (
              filteredRecords.map((item) => {
                const daysLeft = getDaysRemaining(item.expiry_date);
                const isUrgent =
                  (item.status === 'ACTIVE' || item.status === 'RENEWAL_DUE') && daysLeft <= 30;

                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="p-3 align-top">
                      <div className="font-mono font-black text-slate-950">{item.bg_number}</div>
                      <div className="mt-0.5 text-xs text-slate-500">Issued: {item.issue_date}</div>
                    </td>

                    <td className="p-3 align-top">
                      <span className="inline-block rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-extrabold text-slate-800">
                        {INSTRUMENT_LABELS[item.instrument_type]}
                      </span>
                      <div className="mt-1 font-bold text-slate-900">
                        {getProjectLabel(item.project_id)}
                      </div>
                    </td>

                    <td className="p-3 align-top">
                      <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                        <Landmark className="h-3.5 w-3.5 text-slate-600" />
                        {item.issuing_bank}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600">
                        To: {item.beneficiary_name}
                      </div>
                    </td>

                    <td className="p-3 text-right align-top">
                      <div className="font-black text-slate-950">{formatINR(item.amount)}</div>
                      <div className="text-xs text-slate-600">
                        Margin ({item.cash_margin_pct}%): {formatINR(item.cash_margin_amount)}
                      </div>
                    </td>

                    <td className="p-3 align-top">
                      <div className="font-bold text-slate-900">Exp: {item.expiry_date}</div>
                      {item.claim_expiry_date && (
                        <div className="text-xs text-slate-500">
                          Claim: {item.claim_expiry_date}
                        </div>
                      )}
                      {item.status !== 'RELEASED' && (
                        <div
                          className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-extrabold ${
                            daysLeft < 0
                              ? 'bg-red-100 text-red-800'
                              : isUrgent
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {daysLeft < 0
                            ? `Expired ${Math.abs(daysLeft)}d ago`
                            : `${daysLeft} days left`}
                        </div>
                      )}
                    </td>

                    <td className="p-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                          item.status === 'RELEASED'
                            ? 'bg-slate-200 text-slate-800'
                            : item.status === 'EXPIRED' || item.status === 'INVOKED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="p-3 text-right align-top print:hidden">
                      {item.status !== 'RELEASED' && (
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(item.id, 'RENEWAL_DUE')}
                            title="Flag for Renewal"
                            className="rounded border border-amber-600 px-2 py-1 text-xs font-bold text-amber-800 hover:bg-amber-50"
                          >
                            <RefreshCw className="inline h-3 w-3" /> Renew
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(item.id, 'RELEASED')}
                            title="Mark BG Released by Client"
                            className="rounded border border-emerald-700 px-2 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                          >
                            <CheckCircle2 className="inline h-3 w-3" /> Release
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* A4 Print Approval Footer */}
      <div className="mt-10 hidden grid-cols-3 gap-8 border-t-2 border-slate-900 pt-8 text-center text-xs font-extrabold uppercase print:grid">
        <div>Prepared By (Accounts / Tender Cell)</div>
        <div>Verified By (Finance Head)</div>
        <div>Approved By (Managing Director)</div>
      </div>

      {/* Add Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b-2 border-slate-200 pb-3">
              <h2 className="text-lg font-black text-slate-950">
                Register Bank Guarantee / EMD Instrument
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Instrument Type *
                  </label>
                  <select
                    required
                    value={form.instrument_type}
                    onChange={(e) =>
                      setForm({ ...form, instrument_type: e.target.value as InstrumentType })
                    }
                    className="w-full rounded-lg border-2 border-slate-400 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    {Object.entries(INSTRUMENT_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    EPC Project (Optional for Tender EMD)
                  </label>
                  <select
                    value={form.project_id}
                    onChange={(e) => setForm({ ...form, project_id: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">-- Pre-Award / General Tender --</option>
                    {projects.map((p) => (
                      <option key={String(p.id)} value={String(p.id)}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    BG / FDR / DD Number *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.bg_number}
                    onChange={(e) => setForm({ ...form, bg_number: e.target.value })}
                    placeholder="e.g. 0042BG00091826"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Issuing Bank & Branch *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.issuing_bank}
                    onChange={(e) => setForm({ ...form, issuing_bank: e.target.value })}
                    placeholder="e.g. SBI Commercial Branch, Patna"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Beneficiary (Client / Department Name) *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.beneficiary_name}
                    onChange={(e) => setForm({ ...form, beneficiary_name: e.target.value })}
                    placeholder="e.g. Executive Engineer, RCD / NHAI / BUIDCo"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    BG / EMD Amount (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Bank Cash Margin (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={form.cash_margin_pct}
                    onChange={(e) => setForm({ ...form, cash_margin_pct: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Issue Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={form.issue_date}
                    onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Expiry Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Claim Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={form.claim_expiry_date}
                    onChange={(e) => setForm({ ...form, claim_expiry_date: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Remarks
                  </label>
                  <input
                    type="text"
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                    placeholder="Agreement No. / Tender Ref"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t-2 border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border-2 border-slate-400 px-4 py-2 text-sm font-extrabold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save BG / EMD Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}