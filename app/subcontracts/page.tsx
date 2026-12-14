'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Briefcase,
  Plus,
  Printer,
  Search,
  CheckCircle2,
  ShieldAlert,
  X,
  FileCheck2,
} from 'lucide-react';

type TradeCategory =
  | 'EARTHWORK_ROAD'
  | 'STRUCTURAL_RCC'
  | 'CULVERT_BRIDGE'
  | 'ELECTRICAL_HT_LT'
  | 'PLUMBING_WATER'
  | 'FINISHING_MISC'
  | 'BACK_TO_BACK_EPC';

type WoStatus =
  | 'DRAFT'
  | 'PENDING_MD_APPROVAL'
  | 'ACTIVE'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'TERMINATED';

type TdsSection = '194C_1PCT' | '194C_2PCT' | '194J_10PCT';

interface SubcontractWo {
  id: string;
  division: string;
  wo_number: string;
  project_name: string;
  subcontractor_name: string;
  subcontractor_gstin: string | null;
  subcontractor_pan: string | null;
  trade_category: TradeCategory;
  scope_of_work: string;
  contract_value: number;
  gst_pct: number;
  total_wo_value: number;
  retention_pct: number;
  mob_advance_pct: number;
  tds_section: TdsSection;
  start_date: string;
  completion_date: string;
  status: WoStatus;
  remarks: string | null;
}

const TRADE_LABELS: Record<TradeCategory, string> = {
  EARTHWORK_ROAD: 'Earthwork & Highway / Road',
  STRUCTURAL_RCC: 'Structural & RCC Works',
  CULVERT_BRIDGE: 'Culverts, ROB & Bridges',
  ELECTRICAL_HT_LT: 'Electrical (HT / LT / Substation)',
  PLUMBING_WATER: 'Water Supply & Drainage',
  FINISHING_MISC: 'Finishing & Allied Civil',
  BACK_TO_BACK_EPC: 'Back-to-Back Sub-Contract',
};

const TDS_LABELS: Record<TdsSection, string> = {
  '194C_1PCT': 'Sec 194C (1% - Ind/HUF)',
  '194C_2PCT': 'Sec 194C (2% - Company/Firm)',
  '194J_10PCT': 'Sec 194J (10% - Technical)',
};

const STATUS_BADGE: Record<WoStatus, string> = {
  DRAFT: 'bg-slate-200 text-slate-800',
  PENDING_MD_APPROVAL: 'bg-amber-100 text-amber-900',
  ACTIVE: 'bg-emerald-100 text-emerald-900',
  ON_HOLD: 'bg-orange-100 text-orange-900',
  COMPLETED: 'bg-blue-100 text-blue-900',
  TERMINATED: 'bg-red-100 text-red-800',
};

export default function SubcontractsPage() {
  const supabase = createClient();

  const [orders, setOrders] = useState<SubcontractWo[]>([]);
  const [projectOptions, setProjectOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    wo_number: '',
    project_name: '',
    subcontractor_name: '',
    subcontractor_gstin: '',
    subcontractor_pan: '',
    trade_category: 'EARTHWORK_ROAD' as TradeCategory,
    scope_of_work: '',
    contract_value: '',
    gst_pct: '18',
    retention_pct: '5',
    mob_advance_pct: '0',
    tds_section: '194C_2PCT' as TdsSection,
    start_date: new Date().toISOString().slice(0, 10),
    completion_date: '',
    status: 'PENDING_MD_APPROVAL' as WoStatus,
    remarks: '',
  });

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [{ data: woData, error: woErr }, { data: projData }] = await Promise.all([
        supabase.from('epc_subcontracts').select('*').order('created_at', { ascending: false }),
        supabase.from('projects').select('name').order('name', { ascending: true }),
      ]);

      if (woErr) throw woErr;
      setOrders((woData as SubcontractWo[]) || []);
      if (projData) {
        setProjectOptions(projData.map((p: any) => p.name).filter(Boolean));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load Sub-Contractor Work Orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const kpis = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status === 'ACTIVE');
    const totalCommittedBase = activeOrders.reduce(
      (sum, o) => sum + Number(o.contract_value || 0),
      0
    );
    const totalCommittedWithGst = activeOrders.reduce(
      (sum, o) => sum + Number(o.total_wo_value || 0),
      0
    );
    const pendingApprovals = orders.filter((o) => o.status === 'PENDING_MD_APPROVAL').length;
    const maxRetentionPool = activeOrders.reduce(
      (sum, o) => sum + (Number(o.contract_value || 0) * Number(o.retention_pct || 0)) / 100,
      0
    );

    return {
      activeCount: activeOrders.length,
      totalCommittedBase,
      totalCommittedWithGst,
      pendingApprovals,
      maxRetentionPool,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        o.wo_number.toLowerCase().includes(q) ||
        o.project_name.toLowerCase().includes(q) ||
        o.subcontractor_name.toLowerCase().includes(q) ||
        o.scope_of_work.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'ALL') return true;
      return o.status === statusFilter;
    });
  }, [orders, searchTerm, statusFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const payload = {
        division: 'EPC_INFRA',
        wo_number: form.wo_number.trim().toUpperCase(),
        project_name: form.project_name.trim(),
        subcontractor_name: form.subcontractor_name.trim(),
        subcontractor_gstin: form.subcontractor_gstin.trim().toUpperCase() || null,
        subcontractor_pan: form.subcontractor_pan.trim().toUpperCase() || null,
        trade_category: form.trade_category,
        scope_of_work: form.scope_of_work.trim(),
        contract_value: Number(form.contract_value),
        gst_pct: Number(form.gst_pct || 18),
        retention_pct: Number(form.retention_pct || 5),
        mob_advance_pct: Number(form.mob_advance_pct || 0),
        tds_section: form.tds_section,
        start_date: form.start_date,
        completion_date: form.completion_date,
        status: form.status,
        remarks: form.remarks.trim() || null,
      };

      const { error } = await supabase.from('epc_subcontracts').insert(payload);
      if (error) throw error;

      setModalOpen(false);
      setForm({
        wo_number: '',
        project_name: '',
        subcontractor_name: '',
        subcontractor_gstin: '',
        subcontractor_pan: '',
        trade_category: 'EARTHWORK_ROAD',
        scope_of_work: '',
        contract_value: '',
        gst_pct: '18',
        retention_pct: '5',
        mob_advance_pct: '0',
        tds_section: '194C_2PCT',
        start_date: new Date().toISOString().slice(0, 10),
        completion_date: '',
        status: 'PENDING_MD_APPROVAL',
        remarks: '',
      });
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error creating Work Order');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (id: string, nextStatus: WoStatus) => {
    const { error } = await supabase
      .from('epc_subcontracts')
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

  const previewGross = useMemo(() => {
    const base = Number(form.contract_value || 0);
    const gst = Number(form.gst_pct || 0);
    return base * (1 + gst / 100);
  }, [form.contract_value, form.gst_pct]);

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-700">
            <Briefcase className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • EPC INFRA CONTRACTS & EXECUTION
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950">
            Sub-Contractor Work Orders & Rate Agreements
          </h1>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border-2 border-slate-900 bg-white px-4 py-2 text-sm font-bold text-slate-900 transition hover:bg-slate-100"
          >
            <Printer className="h-4 w-4" />
            Print WO Register
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-extrabold text-white shadow-sm transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Issue Sub-Contract WO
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
            Active Work Orders
          </div>
          <div className="mt-1 text-2xl font-black text-slate-950">{kpis.activeCount}</div>
          <div className="mt-0.5 text-xs font-bold text-slate-600">Running on EPC Sites</div>
        </div>

        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-slate-500">
            Active Commitment (Excl. GST)
          </div>
          <div className="mt-1 text-2xl font-black text-blue-900">
            {formatINR(kpis.totalCommittedBase)}
          </div>
          <div className="mt-0.5 text-xs font-bold text-slate-600">
            Incl. GST: {formatINR(kpis.totalCommittedWithGst)}
          </div>
        </div>

        <div className="rounded-xl border-2 border-amber-600 bg-amber-50 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-amber-800">
            <span>Pending MD Approval</span>
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="mt-1 text-2xl font-black text-amber-950">{kpis.pendingApprovals}</div>
          <div className="mt-0.5 text-xs font-bold text-amber-800">Awaiting Sign-Off</div>
        </div>

        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-slate-500">
            Contractual Retention Pool
          </div>
          <div className="mt-1 text-2xl font-black text-emerald-900">
            {formatINR(kpis.maxRetentionPool)}
          </div>
          <div className="mt-0.5 text-xs font-bold text-slate-500">Deductible via RA Bills</div>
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
            placeholder="Search WO No, Sub-Contractor, Project, Scope..."
            className="w-full rounded-lg border-2 border-slate-300 py-1.5 pl-9 pr-3 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'ALL', label: 'All WOs' },
            { id: 'PENDING_MD_APPROVAL', label: 'Pending Approval' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'COMPLETED', label: 'Completed' },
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

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border-2 border-slate-900 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b-2 border-slate-900 bg-slate-900 text-xs font-extrabold uppercase tracking-wider text-white">
              <th className="p-3">WO No. & Timeline</th>
              <th className="p-3">Project & Sub-Contractor</th>
              <th className="p-3">Trade & Scope of Work</th>
              <th className="p-3 text-right">Contract Value</th>
              <th className="p-3">Commercial Terms</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right print:hidden">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-slate-500">
                  Loading Work Orders...
                </td>
              </tr>
            ) : filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-slate-500">
                  No Sub-Contractor Work Orders found. Click &ldquo;Issue Sub-Contract WO&rdquo; to create one.
                </td>
              </tr>
            ) : (
              filteredOrders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="p-3 align-top">
                    <div className="font-mono font-black text-slate-950">{o.wo_number}</div>
                    <div className="mt-1 text-xs text-slate-600">
                      {o.start_date} → {o.completion_date}
                    </div>
                  </td>

                  <td className="p-3 align-top">
                    <div className="text-xs font-extrabold uppercase text-blue-900">
                      {o.project_name}
                    </div>
                    <div className="mt-0.5 font-black text-slate-950">{o.subcontractor_name}</div>
                    {(o.subcontractor_gstin || o.subcontractor_pan) && (
                      <div className="mt-0.5 font-mono text-xs text-slate-500">
                        {o.subcontractor_gstin ? `GST: ${o.subcontractor_gstin}` : ''}{' '}
                        {o.subcontractor_pan ? `PAN: ${o.subcontractor_pan}` : ''}
                      </div>
                    )}
                  </td>

                  <td className="max-w-xs p-3 align-top">
                    <span className="inline-block rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-extrabold text-slate-800">
                      {TRADE_LABELS[o.trade_category]}
                    </span>
                    <div className="mt-1 text-xs font-semibold text-slate-700">
                      {o.scope_of_work}
                    </div>
                  </td>

                  <td className="p-3 text-right align-top">
                    <div className="font-black text-slate-950">{formatINR(o.contract_value)}</div>
                    <div className="text-xs text-slate-500">
                      +{o.gst_pct}% GST = {formatINR(o.total_wo_value)}
                    </div>
                  </td>

                  <td className="p-3 align-top text-xs">
                    <div className="font-bold text-slate-800">Retention: {o.retention_pct}%</div>
                    <div className="text-slate-600">Mob. Adv: {o.mob_advance_pct}%</div>
                    <div className="text-slate-600">{TDS_LABELS[o.tds_section]}</div>
                  </td>

                  <td className="p-3 align-top">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        STATUS_BADGE[o.status]
                      }`}
                    >
                      {o.status.replace(/_/g, ' ')}
                    </span>
                  </td>

                  <td className="p-3 text-right align-top print:hidden">
                    {o.status === 'PENDING_MD_APPROVAL' && (
                      <button
                        type="button"
                        onClick={() => handleStatusUpdate(o.id, 'ACTIVE')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-extrabold text-white hover:bg-emerald-800"
                      >
                        <FileCheck2 className="h-3.5 w-3.5" />
                        Approve WO
                      </button>
                    )}
                    {o.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => handleStatusUpdate(o.id, 'COMPLETED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-700 px-2.5 py-1 text-xs font-bold text-blue-800 hover:bg-blue-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Complete
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* A4 Print Approval Signature Block */}
      <div className="mt-10 hidden grid-cols-3 gap-8 border-t-2 border-slate-900 pt-8 text-center text-xs font-extrabold uppercase print:grid">
        <div>Prepared By (Contracts & Billing Engineer)</div>
        <div>Verified By (GM / Project Head - EPC)</div>
        <div>Approved By (Managing Director)</div>
      </div>

      {/* Create WO Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b-2 border-slate-200 pb-3">
              <h2 className="text-lg font-black text-slate-950">
                Issue Sub-Contractor Work Order (EPC Infra)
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
                    Work Order Number *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.wo_number}
                    onChange={(e) => setForm({ ...form, wo_number: e.target.value })}
                    placeholder="e.g. UEPL/EPC/WO/2026-27/01"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    EPC Project Name *
                  </label>
                  <input
                    required
                    list="epc-project-list"
                    type="text"
                    value={form.project_name}
                    onChange={(e) => setForm({ ...form, project_name: e.target.value })}
                    placeholder="Select or type EPC Project"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                  <datalist id="epc-project-list">
                    {projectOptions.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Sub-Contractor / Agency Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.subcontractor_name}
                    onChange={(e) => setForm({ ...form, subcontractor_name: e.target.value })}
                    placeholder="e.g. Maa Tara Infra & Earthmovers"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Trade / Package Category *
                  </label>
                  <select
                    value={form.trade_category}
                    onChange={(e) =>
                      setForm({ ...form, trade_category: e.target.value as TradeCategory })
                    }
                    className="w-full rounded-lg border-2 border-slate-400 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    {Object.entries(TRADE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Sub-Contractor GSTIN
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={form.subcontractor_gstin}
                    onChange={(e) => setForm({ ...form, subcontractor_gstin: e.target.value })}
                    placeholder="10AAAAA0000A1Z5"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 font-mono text-sm font-bold uppercase text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Sub-Contractor PAN (for 194C TDS)
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={form.subcontractor_pan}
                    onChange={(e) => setForm({ ...form, subcontractor_pan: e.target.value })}
                    placeholder="AAAAA0000A"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 font-mono text-sm font-bold uppercase text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Scope of Work & BOQ Reference *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={form.scope_of_work}
                    onChange={(e) => setForm({ ...form, scope_of_work: e.target.value })}
                    placeholder="e.g. GSB, WMM & DBM laying from Km 12+000 to Km 24+500 as per BOQ Item 3.01-3.05"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Basic Contract Value Excl. GST (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={form.contract_value}
                    onChange={(e) => setForm({ ...form, contract_value: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    GST % (Gross: {formatINR(previewGross)})
                  </label>
                  <select
                    value={form.gst_pct}
                    onChange={(e) => setForm({ ...form, gst_pct: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="18">18% (Standard Works Contract)</option>
                    <option value="12">12% (Specified Govt Works)</option>
                    <option value="0">0% (Exempt / Pure Labour)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Retention Deduction %
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="25"
                    value={form.retention_pct}
                    onChange={(e) => setForm({ ...form, retention_pct: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    TDS Rule & Mob. Advance %
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={form.tds_section}
                      onChange={(e) =>
                        setForm({ ...form, tds_section: e.target.value as TdsSection })
                      }
                      className="flex-1 rounded-lg border-2 border-slate-400 bg-white px-2 py-2 text-xs font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="194C_2PCT">194C (2%)</option>
                      <option value="194C_1PCT">194C (1%)</option>
                      <option value="194J_10PCT">194J (10%)</option>
                    </select>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      value={form.mob_advance_pct}
                      onChange={(e) => setForm({ ...form, mob_advance_pct: e.target.value })}
                      placeholder="Mob %"
                      title="Mobilization Advance %"
                      className="w-24 rounded-lg border-2 border-slate-400 px-2 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Commencement Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Target Completion Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={form.completion_date}
                    onChange={(e) => setForm({ ...form, completion_date: e.target.value })}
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
                  {saving ? 'Issuing WO...' : 'Submit Work Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}