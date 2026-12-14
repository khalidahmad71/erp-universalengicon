'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Scale,
  Plus,
  Printer,
  Search,
  AlertOctagon,
  CheckCircle2,
  X,
  ShieldAlert,
} from 'lucide-react';

type MaterialCategory =
  | 'CEMENT_OPC_PPC'
  | 'REINFORCEMENT_STEEL'
  | 'BITUMEN_EMULSION'
  | 'AGGREGATE_SAND'
  | 'HSD_DIESEL'
  | 'PIPES_STRUCTURAL';

type ReconStatus =
  | 'WITHIN_NORM'
  | 'EXCESS_ALERT'
  | 'UNDER_INVESTIGATION'
  | 'RECOVERED_FROM_CONTRACTOR';

interface MaterialRecon {
  id: string;
  division: string;
  reconciliation_period: string;
  project_name: string;
  material_category: MaterialCategory;
  material_name: string;
  unit: string;
  unit_rate: number;
  theoretical_boq_qty: number;
  net_store_issued_qty: number;
  closing_site_stock_qty: number;
  actual_consumed_qty: number;
  variance_qty: number;
  wastage_pct: number;
  permissible_wastage_pct: number;
  status: ReconStatus;
  remarks: string | null;
}

const CATEGORY_META: Record<
  MaterialCategory,
  { label: string; defaultUnit: string; defaultNorm: string }
> = {
  CEMENT_OPC_PPC: { label: 'Cement (OPC 43/53 / PPC)', defaultUnit: 'Bags', defaultNorm: '2.0' },
  REINFORCEMENT_STEEL: { label: 'Reinforcement Steel (TMT)', defaultUnit: 'MT', defaultNorm: '2.5' },
  BITUMEN_EMULSION: { label: 'Bitumen (VG-30/40) & Emulsion', defaultUnit: 'MT', defaultNorm: '1.5' },
  AGGREGATE_SAND: { label: 'Aggregates (GSB/WMM) & Sand', defaultUnit: 'Cum', defaultNorm: '5.0' },
  HSD_DIESEL: { label: 'HSD Diesel (Plant & Machinery)', defaultUnit: 'Litres', defaultNorm: '1.0' },
  PIPES_STRUCTURAL: { label: 'Hume Pipes / Structural Steel', defaultUnit: 'MT', defaultNorm: '2.0' },
};

const STATUS_BADGE: Record<ReconStatus, { label: string; cls: string }> = {
  WITHIN_NORM: { label: 'Within Permissible Norm', cls: 'bg-emerald-100 text-emerald-900' },
  EXCESS_ALERT: { label: 'Excess Wastage Alert', cls: 'bg-red-100 text-red-900' },
  UNDER_INVESTIGATION: { label: 'Site Audit / Inquiry', cls: 'bg-amber-100 text-amber-900' },
  RECOVERED_FROM_CONTRACTOR: {
    label: 'Recovered in RA Bill',
    cls: 'bg-blue-100 text-blue-900',
  },
};

export default function MaterialReconciliationPage() {
  const supabase = createClient();

  const [records, setRecords] = useState<MaterialRecon[]>([]);
  const [projectOptions, setProjectOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentMonthLabel = new Date().toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });

  const [form, setForm] = useState({
    reconciliation_period: currentMonthLabel,
    project_name: '',
    material_category: 'CEMENT_OPC_PPC' as MaterialCategory,
    material_name: '',
    unit: 'Bags',
    unit_rate: '',
    theoretical_boq_qty: '',
    net_store_issued_qty: '',
    closing_site_stock_qty: '0',
    permissible_wastage_pct: '2.0',
    remarks: '',
  });

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [{ data: reconData, error: reconErr }, { data: projData }] = await Promise.all([
        supabase
          .from('epc_material_reconciliation')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('projects').select('name').order('name', { ascending: true }),
      ]);

      if (reconErr) throw reconErr;
      setRecords((reconData as MaterialRecon[]) || []);
      if (projData) {
        setProjectOptions(projData.map((p: any) => p.name).filter(Boolean));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load Material Reconciliation records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCategoryChange = (cat: MaterialCategory) => {
    const meta = CATEGORY_META[cat];
    setForm((prev) => ({
      ...prev,
      material_category: cat,
      unit: meta.defaultUnit,
      permissible_wastage_pct: meta.defaultNorm,
    }));
  };

  const liveCalc = useMemo(() => {
    const theo = Number(form.theoretical_boq_qty || 0);
    const issued = Number(form.net_store_issued_qty || 0);
    const closing = Number(form.closing_site_stock_qty || 0);
    const norm = Number(form.permissible_wastage_pct || 0);
    const rate = Number(form.unit_rate || 0);

    const actual = Math.max(0, issued - closing);
    const variance = actual - theo;
    const wastagePct = theo > 0 ? (variance / theo) * 100 : 0;
    const allowedQty = theo * (1 + norm / 100);
    const excessQty = Math.max(0, actual - allowedQty);
    const excessValue = excessQty * rate;

    return { actual, variance, wastagePct, excessQty, excessValue };
  }, [
    form.theoretical_boq_qty,
    form.net_store_issued_qty,
    form.closing_site_stock_qty,
    form.permissible_wastage_pct,
    form.unit_rate,
  ]);

  const kpis = useMemo(() => {
    const totalEntries = records.length;
    const excessAlerts = records.filter(
      (r) => r.status === 'EXCESS_ALERT' || r.status === 'UNDER_INVESTIGATION'
    ).length;

    const totalExcessLoss = records.reduce((sum, r) => {
      const allowedQty =
        Number(r.theoretical_boq_qty) * (1 + Number(r.permissible_wastage_pct) / 100);
      const excessQty = Math.max(0, Number(r.actual_consumed_qty) - allowedQty);
      return sum + excessQty * Number(r.unit_rate || 0);
    }, 0);

    const recoveredCount = records.filter((r) => r.status === 'RECOVERED_FROM_CONTRACTOR').length;

    return { totalEntries, excessAlerts, totalExcessLoss, recoveredCount };
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        r.project_name.toLowerCase().includes(q) ||
        r.material_name.toLowerCase().includes(q) ||
        r.reconciliation_period.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'ALL') return true;
      return r.status === statusFilter;
    });
  }, [records, searchTerm, statusFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const isExcess = liveCalc.wastagePct > Number(form.permissible_wastage_pct || 0);
      const payload = {
        division: 'EPC_INFRA',
        reconciliation_period: form.reconciliation_period.trim(),
        project_name: form.project_name.trim(),
        material_category: form.material_category,
        material_name: form.material_name.trim(),
        unit: form.unit.trim(),
        unit_rate: Number(form.unit_rate || 0),
        theoretical_boq_qty: Number(form.theoretical_boq_qty),
        net_store_issued_qty: Number(form.net_store_issued_qty),
        closing_site_stock_qty: Number(form.closing_site_stock_qty || 0),
        permissible_wastage_pct: Number(form.permissible_wastage_pct || 2),
        status: isExcess ? 'EXCESS_ALERT' : 'WITHIN_NORM',
        remarks: form.remarks.trim() || null,
      };

      const { error } = await supabase.from('epc_material_reconciliation').insert(payload);
      if (error) throw error;

      setModalOpen(false);
      setForm({
        reconciliation_period: currentMonthLabel,
        project_name: '',
        material_category: 'CEMENT_OPC_PPC',
        material_name: '',
        unit: 'Bags',
        unit_rate: '',
        theoretical_boq_qty: '',
        net_store_issued_qty: '',
        closing_site_stock_qty: '0',
        permissible_wastage_pct: '2.0',
        remarks: '',
      });
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving Material Reconciliation entry');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (id: string, nextStatus: ReconStatus) => {
    const { error } = await supabase
      .from('epc_material_reconciliation')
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
            <Scale className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • EPC SITE STORE & QS AUDIT
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950">
            Material Reconciliation & Wastage Control (BOQ vs Actual)
          </h1>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border-2 border-slate-900 bg-white px-4 py-2 text-sm font-bold text-slate-900 transition hover:bg-slate-100"
          >
            <Printer className="h-4 w-4" />
            Print Reconciliation Sheet
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-extrabold text-white shadow-sm transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New Material Audit Entry
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-lg border-2 border-red-600 bg-red-50 p-3 text-sm font-bold text-red-800">
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-slate-500">
            Reconciled Line Items
          </div>
          <div className="mt-1 text-2xl font-black text-slate-950">{kpis.totalEntries}</div>
          <div className="mt-0.5 text-xs font-bold text-slate-600">BOQ vs Store Issue</div>
        </div>

        <div className="rounded-xl border-2 border-red-700 bg-red-50 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-red-800">
            <span>Excess Wastage Alerts</span>
            <AlertOctagon className="h-4 w-4" />
          </div>
          <div className="mt-1 text-2xl font-black text-red-950">{kpis.excessAlerts}</div>
          <div className="mt-0.5 text-xs font-bold text-red-800">Above Permissible Norm</div>
        </div>

        <div className="rounded-xl border-2 border-amber-600 bg-amber-50 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-amber-800">
            <span>Excess Wastage Value</span>
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="mt-1 text-2xl font-black text-amber-950">
            {formatINR(kpis.totalExcessLoss)}
          </div>
          <div className="mt-0.5 text-xs font-bold text-amber-800">Recoverable / Audit Impact</div>
        </div>

        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-slate-500">
            Recovered via RA Bills
          </div>
          <div className="mt-1 text-2xl font-black text-blue-900">{kpis.recoveredCount}</div>
          <div className="mt-0.5 text-xs font-bold text-slate-500">Deducted from Sub-Contractors</div>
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
            placeholder="Search Project, Material (Cement, TMT, Bitumen, Diesel), Month..."
            className="w-full rounded-lg border-2 border-slate-300 py-1.5 pl-9 pr-3 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'ALL', label: 'All Items' },
            { id: 'EXCESS_ALERT', label: 'Excess Alerts' },
            { id: 'WITHIN_NORM', label: 'Within Norm' },
            { id: 'RECOVERED_FROM_CONTRACTOR', label: 'Recovered' },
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
              <th className="p-3">Period & Project</th>
              <th className="p-3">Material & Rate</th>
              <th className="p-3 text-right">BOQ Theoretical</th>
              <th className="p-3 text-right">Store Issued / Closing</th>
              <th className="p-3 text-right">Actual vs Wastage %</th>
              <th className="p-3">Audit Status</th>
              <th className="p-3 text-right print:hidden">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-slate-500">
                  Loading Material Reconciliation Data...
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-slate-500">
                  No reconciliation entries yet. Click &ldquo;New Material Audit Entry&rdquo; to reconcile site consumption.
                </td>
              </tr>
            ) : (
              filteredRecords.map((r) => {
                const isOverNorm = Number(r.wastage_pct) > Number(r.permissible_wastage_pct);
                const allowedQty =
                  Number(r.theoretical_boq_qty) * (1 + Number(r.permissible_wastage_pct) / 100);
                const excessQty = Math.max(0, Number(r.actual_consumed_qty) - allowedQty);
                const excessCost = excessQty * Number(r.unit_rate || 0);

                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="p-3 align-top">
                      <span className="inline-block rounded bg-slate-200 px-2 py-0.5 text-xs font-extrabold text-slate-800">
                        {r.reconciliation_period}
                      </span>
                      <div className="mt-1 font-black text-slate-950">{r.project_name}</div>
                    </td>

                    <td className="p-3 align-top">
                      <div className="font-bold text-slate-900">{r.material_name}</div>
                      <div className="text-xs text-slate-500">
                        {CATEGORY_META[r.material_category]?.label} • Rate: {formatINR(r.unit_rate)}/
                        {r.unit}
                      </div>
                    </td>

                    <td className="p-3 text-right align-top">
                      <div className="font-black text-slate-950">
                        {Number(r.theoretical_boq_qty).toLocaleString('en-IN')} {r.unit}
                      </div>
                      <div className="text-xs text-slate-500">
                        Norm: ≤{r.permissible_wastage_pct}%
                      </div>
                    </td>

                    <td className="p-3 text-right align-top text-xs">
                      <div className="font-bold text-slate-800">
                        Issued: {Number(r.net_store_issued_qty).toLocaleString('en-IN')} {r.unit}
                      </div>
                      <div className="text-slate-500">
                        Closing: {Number(r.closing_site_stock_qty).toLocaleString('en-IN')} {r.unit}
                      </div>
                    </td>

                    <td className="p-3 text-right align-top">
                      <div className="font-black text-slate-950">
                        Actual: {Number(r.actual_consumed_qty).toLocaleString('en-IN')} {r.unit}
                      </div>
                      <div
                        className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-xs font-extrabold ${
                          isOverNorm
                            ? 'bg-red-100 text-red-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {Number(r.wastage_pct) > 0 ? `+${r.wastage_pct}%` : `${r.wastage_pct}%`}{' '}
                        Wastage
                      </div>
                      {excessCost > 0 && (
                        <div className="mt-0.5 text-xs font-extrabold text-red-700">
                          Excess Loss: {formatINR(excessCost)}
                        </div>
                      )}
                    </td>

                    <td className="p-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                          STATUS_BADGE[r.status].cls
                        }`}
                      >
                        {STATUS_BADGE[r.status].label}
                      </span>
                    </td>

                    <td className="p-3 text-right align-top print:hidden">
                      {r.status === 'EXCESS_ALERT' && (
                        <button
                          type="button"
                          onClick={() => handleStatusUpdate(r.id, 'RECOVERED_FROM_CONTRACTOR')}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2.5 py-1 text-xs font-extrabold text-white hover:bg-blue-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Recovered
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* A4 Print Approval Signature Block */}
      <div className="mt-10 hidden grid-cols-3 gap-8 border-t-2 border-slate-900 pt-8 text-center text-xs font-extrabold uppercase print:grid">
        <div>Prepared By (Site Store In-Charge)</div>
        <div>Verified By (QS / Billing Engineer)</div>
        <div>Approved By (Managing Director)</div>
      </div>

      {/* Add Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b-2 border-slate-200 pb-3">
              <h2 className="text-lg font-black text-slate-950">
                Record Material Reconciliation (BOQ vs Site Store)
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
                    Audit Month / RA Bill Period *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.reconciliation_period}
                    onChange={(e) => setForm({ ...form, reconciliation_period: e.target.value })}
                    placeholder="e.g. Dec 2026 / RA-04"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    EPC Project Name *
                  </label>
                  <input
                    required
                    list="recon-project-list"
                    type="text"
                    value={form.project_name}
                    onChange={(e) => setForm({ ...form, project_name: e.target.value })}
                    placeholder="Select or type EPC Project"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                  <datalist id="recon-project-list">
                    {projectOptions.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Material Category *
                  </label>
                  <select
                    value={form.material_category}
                    onChange={(e) => handleCategoryChange(e.target.value as MaterialCategory)}
                    className="w-full rounded-lg border-2 border-slate-400 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    {Object.entries(CATEGORY_META).map(([k, meta]) => (
                      <option key={k} value={k}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Material Specification *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.material_name}
                    onChange={(e) => setForm({ ...form, material_name: e.target.value })}
                    placeholder="e.g. Ultratech OPC 53 Grade / Fe-550D 16mm"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Unit & Weighted Avg Rate (₹) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      required
                      type="text"
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                      className="w-24 rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.unit_rate}
                      onChange={(e) => setForm({ ...form, unit_rate: e.target.value })}
                      placeholder="Rate per unit"
                      className="flex-1 rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Permissible Wastage Norm (%) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="0"
                    max="25"
                    value={form.permissible_wastage_pct}
                    onChange={(e) => setForm({ ...form, permissible_wastage_pct: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Theoretical BOQ Qty (As per MB/DPR) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0"
                    value={form.theoretical_boq_qty}
                    onChange={(e) => setForm({ ...form, theoretical_boq_qty: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Net Store Issued Qty *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0"
                    value={form.net_store_issued_qty}
                    onChange={(e) => setForm({ ...form, net_store_issued_qty: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Closing Physical Stock at Site
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={form.closing_site_stock_qty}
                    onChange={(e) => setForm({ ...form, closing_site_stock_qty: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex flex-col justify-center rounded-xl border-2 border-slate-300 bg-slate-100 p-3">
                  <div className="text-xs font-extrabold uppercase text-slate-600">
                    Live Audit Preview
                  </div>
                  <div className="mt-1 text-sm font-black text-slate-950">
                    Actual: {liveCalc.actual.toFixed(2)} {form.unit} (
                    {liveCalc.wastagePct >= 0
                      ? `+${liveCalc.wastagePct.toFixed(2)}%`
                      : `${liveCalc.wastagePct.toFixed(2)}%`}
                    )
                  </div>
                  {liveCalc.excessValue > 0 && (
                    <div className="text-xs font-extrabold text-red-700">
                      Excess Loss: {formatINR(liveCalc.excessValue)}
                    </div>
                  )}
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
                  {saving ? 'Saving Audit...' : 'Post Reconciliation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}