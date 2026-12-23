'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Landmark,
  Plus,
  Search,
  RefreshCw,
  IndianRupee,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Trash2,
  X,
} from 'lucide-react';

interface CostCenter {
  id: string;
  cost_center_code: string;
  profit_center_code: string;
  name: string;
  division: 'EPC_INFRA' | 'REAL_ESTATE' | 'CORPORATE';
  project_name: string | null;
  wbs_code: string | null;
  head_person: string | null;
  annual_budget: number;
  actual_expense: number;
  status: 'ACTIVE' | 'LOCKED' | 'CLOSED';
}

const INITIAL_FORM = {
  cost_center_code: '',
  profit_center_code: '',
  name: '',
  division: 'EPC_INFRA' as CostCenter['division'],
  project_name: '',
  wbs_code: '',
  head_person: '',
  annual_budget: '',
  actual_expense: '0',
  status: 'ACTIVE' as CostCenter['status'],
};

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

const STATUS_BADGES: Record<CostCenter['status'], string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-300',
  LOCKED: 'bg-amber-50 text-amber-700 border-amber-300',
  CLOSED: 'bg-red-50 text-red-700 border-red-300',
};

export default function CostCentersPage() {
  const supabase = createClient();

  const [records, setRecords] = useState<CostCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(INITIAL_FORM);

  const fetchCostCenters = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('cost_centers')
      .select('*')
      .order('cost_center_code', { ascending: true });

    if (error) setErrorMsg(error.message);
    else setRecords((data as CostCenter[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchCostCenters();
  }, []);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      const q = searchTerm.toLowerCase();
      const matchesQuery =
        !q ||
        r.cost_center_code.toLowerCase().includes(q) ||
        r.profit_center_code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.project_name || '').toLowerCase().includes(q) ||
        (r.wbs_code || '').toLowerCase().includes(q);
      const matchesDiv = divisionFilter === 'ALL' || r.division === divisionFilter;
      return matchesQuery && matchesDiv;
    });
  }, [records, searchTerm, divisionFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => {
        acc.budget += Number(r.annual_budget || 0);
        acc.actual += Number(r.actual_expense || 0);
        return acc;
      },
      { budget: 0, actual: 0 }
    );
  }, [filtered]);

  const variance = totals.budget - totals.actual;

  const openCreate = () => {
    setEditingId(null);
    setFormData(INITIAL_FORM);
    setErrorMsg(null);
    setShowModal(true);
  };

  const openEdit = (r: CostCenter) => {
    setEditingId(r.id);
    setFormData({
      cost_center_code: r.cost_center_code,
      profit_center_code: r.profit_center_code,
      name: r.name,
      division: r.division,
      project_name: r.project_name || '',
      wbs_code: r.wbs_code || '',
      head_person: r.head_person || '',
      annual_budget: String(r.annual_budget),
      actual_expense: String(r.actual_expense),
      status: r.status,
    });
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    const payload = {
      cost_center_code: formData.cost_center_code.trim().toUpperCase(),
      profit_center_code: formData.profit_center_code.trim().toUpperCase(),
      name: formData.name.trim(),
      division: formData.division,
      project_name: formData.project_name.trim() || null,
      wbs_code: formData.wbs_code.trim().toUpperCase() || null,
      head_person: formData.head_person.trim() || null,
      annual_budget: parseFloat(formData.annual_budget) || 0,
      actual_expense: parseFloat(formData.actual_expense) || 0,
      status: formData.status,
      updated_at: new Date().toISOString(),
    };

    const { error } = editingId
      ? await supabase.from('cost_centers').update(payload).eq('id', editingId)
      : await supabase.from('cost_centers').insert([payload]);

    if (error) {
      setErrorMsg(error.message);
      setSaving(false);
      return;
    }

    setSaving(false);
    setShowModal(false);
    setEditingId(null);
    setFormData(INITIAL_FORM);
    fetchCostCenters();
  };

  const handleDelete = async (id: string, code: string) => {
    if (!confirm(`Delete Cost Center "${code}"?`)) return;
    const { error } = await supabase.from('cost_centers').delete().eq('id', id);
    if (error) setErrorMsg(error.message);
    else fetchCostCenters();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Landmark className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Cost &amp; Profit Centers (SAP FI/CO)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Division-wise Profit Centers, site Cost Centers, and Annual Budget vs. Actual variance control.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchCostCenters}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New Cost Center
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Annual Budget</span>
            <IndianRupee className="h-4 w-4 text-slate-700" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">{formatINR(totals.budget)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Actual Expense</span>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-blue-700">{formatINR(totals.actual)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Budget Variance (Available)</span>
            {variance < 0 ? (
              <AlertTriangle className="h-4 w-4 text-red-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <p className={`mt-2 text-xl font-bold ${variance < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
            {formatINR(variance)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search Cost Center, Profit Center, Project, or WBS..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>
        <select
          value={divisionFilter}
          onChange={(e) => setDivisionFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value="ALL">All Divisions</option>
          <option value="EPC_INFRA">EPC &amp; Infra</option>
          <option value="REAL_ESTATE">Real Estate</option>
          <option value="CORPORATE">Corporate</option>
        </select>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Cost Center</th>
                <th className="px-4 py-3">Profit Center</th>
                <th className="px-4 py-3">Name &amp; Project</th>
                <th className="px-4 py-3">Division</th>
                <th className="px-4 py-3 text-right">Budget (₹)</th>
                <th className="px-4 py-3 text-right">Actual (₹)</th>
                <th className="px-4 py-3 text-right">Variance (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Loading Cost Centers...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                    No Cost Centers found. Click <strong>&ldquo;New Cost Center&rdquo;</strong> to add your first one.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const v = Number(r.annual_budget) - Number(r.actual_expense);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                        {r.cost_center_code}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {r.profit_center_code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{r.name}</div>
                        <div className="text-xs text-slate-500">
                          {r.project_name || 'Corporate'} {r.wbs_code ? `• ${r.wbs_code}` : ''}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-600">
                        {r.division}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900">
                        {formatINR(r.annual_budget)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-blue-700">
                        {formatINR(r.actual_expense)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                          v < 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatINR(v)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${STATUS_BADGES[r.status]}`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEdit(r)}
                            className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
                            title="Edit"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(r.id, r.cost_center_code)}
                            className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">
                {editingId ? 'Edit Cost Center' : 'Create Cost Center (SAP FI/CO)'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-slate-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Cost Center Code *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="CC-PAT-01"
                    value={formData.cost_center_code}
                    onChange={(e) => setFormData({ ...formData, cost_center_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Profit Center Code *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="PC-EPC-01"
                    value={formData.profit_center_code}
                    onChange={(e) => setFormData({ ...formData, profit_center_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Cost Center Name *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Patna Site Operations"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Division</label>
                  <select
                    value={formData.division}
                    onChange={(e) =>
                      setFormData({ ...formData, division: e.target.value as CostCenter['division'] })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="EPC_INFRA">EPC_INFRA</option>
                    <option value="REAL_ESTATE">REAL_ESTATE</option>
                    <option value="CORPORATE">CORPORATE</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Project Name</label>
                  <input
                    type="text"
                    value={formData.project_name}
                    onChange={(e) => setFormData({ ...formData, project_name: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">WBS Code</label>
                  <input
                    type="text"
                    value={formData.wbs_code}
                    onChange={(e) => setFormData({ ...formData, wbs_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Annual Budget (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.annual_budget}
                    onChange={(e) => setFormData({ ...formData, annual_budget: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Actual Expense (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.actual_expense}
                    onChange={(e) => setFormData({ ...formData, actual_expense: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as CostCenter['status'] })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="LOCKED">LOCKED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Update' : 'Save Cost Center'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}