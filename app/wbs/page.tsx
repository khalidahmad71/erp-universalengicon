'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  FolderTree,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Layers,
  Trash2,
  Edit3,
  X,
  IndianRupee,
  Lock,
} from 'lucide-react';

interface WbsElement {
  id: string;
  wbs_code: string;
  project_name: string;
  parent_wbs_code: string | null;
  level_type: 'PROJECT' | 'PHASE' | 'ACTIVITY' | 'COST_CODE';
  description: string;
  cost_center_code: string | null;
  planned_budget: number;
  actual_cost: number;
  committed_cost: number;
  status: 'CRTD' | 'REL' | 'TECO' | 'CLSD';
  responsible_person: string | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
}

const INITIAL_FORM = {
  wbs_code: '',
  project_name: '',
  parent_wbs_code: '',
  level_type: 'PHASE' as WbsElement['level_type'],
  description: '',
  cost_center_code: '',
  planned_budget: '',
  actual_cost: '0',
  committed_cost: '0',
  status: 'REL' as WbsElement['status'],
  responsible_person: '',
  start_date: '',
  end_date: '',
};

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

const STATUS_BADGES: Record<WbsElement['status'], { label: string; cls: string }> = {
  CRTD: { label: 'CRTD (Created)', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  REL: { label: 'REL (Released)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-300' },
  TECO: { label: 'TECO (Tech Complete)', cls: 'bg-blue-50 text-blue-700 border-blue-300' },
  CLSD: { label: 'CLSD (Closed)', cls: 'bg-red-50 text-red-700 border-red-300' },
};

const LEVEL_STYLES: Record<WbsElement['level_type'], string> = {
  PROJECT: 'font-bold bg-slate-100 text-slate-900',
  PHASE: 'font-semibold text-slate-800 pl-6',
  ACTIVITY: 'font-medium text-slate-700 pl-10',
  COST_CODE: 'text-slate-600 pl-14',
};

export default function WbsPage() {
  const supabase = createClient();

  const [elements, setElements] = useState<WbsElement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProject, setSelectedProject] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(INITIAL_FORM);

  const fetchWbs = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('wbs_elements')
      .select('*')
      .order('wbs_code', { ascending: true });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setElements((data as WbsElement[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchWbs();
  }, []);

  const projects = useMemo(() => {
    const unique = Array.from(new Set(elements.map((e) => e.project_name))).filter(Boolean);
    return ['ALL', ...unique];
  }, [elements]);

  const filteredElements = useMemo(() => {
    return elements.filter((item) => {
      const matchesProject = selectedProject === 'ALL' || item.project_name === selectedProject;
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        item.wbs_code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.project_name.toLowerCase().includes(q) ||
        (item.cost_center_code || '').toLowerCase().includes(q);
      return matchesProject && matchesSearch;
    });
  }, [elements, selectedProject, searchTerm]);

  const totals = useMemo(() => {
    return filteredElements.reduce(
      (acc, el) => {
        acc.budget += Number(el.planned_budget || 0);
        acc.actual += Number(el.actual_cost || 0);
        acc.committed += Number(el.committed_cost || 0);
        return acc;
      },
      { budget: 0, actual: 0, committed: 0 }
    );
  }, [filteredElements]);

  const availableBudget = totals.budget - (totals.actual + totals.committed);

  const openCreateModal = () => {
    setEditingId(null);
    setFormData(INITIAL_FORM);
    setErrorMsg(null);
    setShowModal(true);
  };

  const openEditModal = (el: WbsElement) => {
    setEditingId(el.id);
    setFormData({
      wbs_code: el.wbs_code,
      project_name: el.project_name,
      parent_wbs_code: el.parent_wbs_code || '',
      level_type: el.level_type,
      description: el.description,
      cost_center_code: el.cost_center_code || '',
      planned_budget: String(el.planned_budget),
      actual_cost: String(el.actual_cost),
      committed_cost: String(el.committed_cost),
      status: el.status,
      responsible_person: el.responsible_person || '',
      start_date: el.start_date || '',
      end_date: el.end_date || '',
    });
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    const payload = {
      wbs_code: formData.wbs_code.trim().toUpperCase(),
      project_name: formData.project_name.trim(),
      parent_wbs_code: formData.parent_wbs_code.trim().toUpperCase() || null,
      level_type: formData.level_type,
      description: formData.description.trim(),
      cost_center_code: formData.cost_center_code.trim().toUpperCase() || null,
      planned_budget: parseFloat(formData.planned_budget) || 0,
      actual_cost: parseFloat(formData.actual_cost) || 0,
      committed_cost: parseFloat(formData.committed_cost) || 0,
      status: formData.status,
      responsible_person: formData.responsible_person.trim() || null,
      start_date: formData.start_date || null,
      end_date: formData.end_date || null,
      updated_at: new Date().toISOString(),
    };

    const { error } = editingId
      ? await supabase.from('wbs_elements').update(payload).eq('id', editingId)
      : await supabase.from('wbs_elements').insert([payload]);

    if (error) {
      setErrorMsg(error.message);
      setSaving(false);
      return;
    }

    setSaving(false);
    setShowModal(false);
    setEditingId(null);
    setFormData(INITIAL_FORM);
    fetchWbs();
  };

  const handleDelete = async (id: string, code: string) => {
    if (!confirm(`Delete WBS Element "${code}"?`)) return;
    const { error } = await supabase.from('wbs_elements').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
    } else {
      fetchWbs();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <FolderTree className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              WBS &amp; Budget Control (SAP PS)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Work Breakdown Structure hierarchy, Cost Centers, Committed POs, and Budget Variance tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchWbs}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New WBS Element
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Planned Budget</span>
            <IndianRupee className="h-4 w-4 text-slate-700" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">{formatINR(totals.budget)}</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Committed (PO / WO)</span>
            <Lock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-amber-700">{formatINR(totals.committed)}</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Actual Cost (GRN / RA)</span>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-blue-700">{formatINR(totals.actual)}</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Available Budget</span>
            {availableBudget < 0 ? (
              <AlertTriangle className="h-4 w-4 text-red-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <p
            className={`mt-2 text-xl font-bold ${
              availableBudget < 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {formatINR(availableBudget)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search WBS Code, Description, Project, or Cost Center..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-slate-500" />
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            {projects.map((p) => (
              <option key={p} value={p}>
                {p === 'ALL' ? 'All Projects' : p}
              </option>
            ))}
          </select>
        </div>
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
                <th className="px-4 py-3">WBS Code</th>
                <th className="px-4 py-3">Project / Hierarchy</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Cost Center</th>
                <th className="px-4 py-3 text-right">Planned Budget</th>
                <th className="px-4 py-3 text-right">Committed</th>
                <th className="px-4 py-3 text-right">Actual</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                    Loading WBS structure...
                  </td>
                </tr>
              ) : filteredElements.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                    No WBS elements found. Click <strong>&ldquo;New WBS Element&rdquo;</strong> to create your first project hierarchy.
                  </td>
                </tr>
              ) : (
                filteredElements.map((el) => {
                  const avail = Number(el.planned_budget) - (Number(el.actual_cost) + Number(el.committed_cost));
                  const badge = STATUS_BADGES[el.status] || STATUS_BADGES.REL;
                  return (
                    <tr key={el.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                        {el.wbs_code}
                      </td>
                      <td className={`px-4 py-3 ${LEVEL_STYLES[el.level_type]}`}>
                        <div className="text-slate-900">{el.description}</div>
                        <div className="text-xs font-normal text-slate-500">{el.project_name}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-600">
                        {el.level_type}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {el.cost_center_code || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900">
                        {formatINR(el.planned_budget)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-amber-700">
                        {formatINR(el.committed_cost)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-blue-700">
                        {formatINR(el.actual_cost)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                          avail < 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatINR(avail)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${badge.cls}`}>
                          {el.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(el)}
                            className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
                            title="Edit"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(el.id, el.wbs_code)}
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

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">
                {editingId ? 'Edit WBS Element' : 'Create New WBS Element (SAP PS)'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-slate-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    WBS Code *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. PRJ-01.01"
                    value={formData.wbs_code}
                    onChange={(e) => setFormData({ ...formData, wbs_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Project Name *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Patna Commercial Tower"
                    value={formData.project_name}
                    onChange={(e) => setFormData({ ...formData, project_name: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Level Type *
                  </label>
                  <select
                    value={formData.level_type}
                    onChange={(e) =>
                      setFormData({ ...formData, level_type: e.target.value as WbsElement['level_type'] })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="PROJECT">PROJECT</option>
                    <option value="PHASE">PHASE</option>
                    <option value="ACTIVITY">ACTIVITY</option>
                    <option value="COST_CODE">COST_CODE</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Parent WBS Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PRJ-01 (blank if root)"
                    value={formData.parent_wbs_code}
                    onChange={(e) => setFormData({ ...formData, parent_wbs_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Description *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Foundation & Excavation Work"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Planned Budget (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.planned_budget}
                    onChange={(e) => setFormData({ ...formData, planned_budget: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Committed PO/WO (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.committed_cost}
                    onChange={(e) => setFormData({ ...formData, committed_cost: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Actual Cost (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.actual_cost}
                    onChange={(e) => setFormData({ ...formData, actual_cost: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Cost Center Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. CC-101"
                    value={formData.cost_center_code}
                    onChange={(e) => setFormData({ ...formData, cost_center_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    SAP Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as WbsElement['status'] })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="CRTD">CRTD - Created</option>
                    <option value="REL">REL - Released</option>
                    <option value="TECO">TECO - Tech Complete</option>
                    <option value="CLSD">CLSD - Closed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Responsible Person
                  </label>
                  <input
                    type="text"
                    placeholder="Site Engineer / PM"
                    value={formData.responsible_person}
                    onChange={(e) => setFormData({ ...formData, responsible_person: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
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
                  {saving ? 'Saving...' : editingId ? 'Update WBS' : 'Save WBS Element'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}