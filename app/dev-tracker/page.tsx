'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Search,
  ExternalLink,
  Trash2,
  Activity,
  X,
  Save,
} from 'lucide-react';

type TrackerStatus = 'COMPLETED' | 'TESTING' | 'IN_PROGRESS' | 'BLOCKED' | 'PENDING';
type TrackerPriority = 'HIGH' | 'MEDIUM' | 'LOW';

interface TrackerItem {
  id: string;
  module_name: string;
  route_path: string;
  category: string;
  status: TrackerStatus;
  priority: TrackerPriority;
  completion_pct: number;
  owner: string;
  notes: string;
  updated_at?: string;
}

const CATEGORIES = [
  'Core & Admin',
  'HR & Workforce',
  'Procurement & Store',
  'Projects & Site',
  'Finance & Tax',
  'Real Estate',
  'Safety & Quality',
];

const STATUS_STYLES: Record<TrackerStatus, string> = {
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  TESTING: 'bg-sky-50 text-sky-800 border-sky-300',
  IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-300',
  BLOCKED: 'bg-rose-50 text-rose-800 border-rose-300',
  PENDING: 'bg-slate-100 text-slate-700 border-slate-300',
};

const PRIORITY_STYLES: Record<TrackerPriority, string> = {
  HIGH: 'bg-rose-100 text-rose-800',
  MEDIUM: 'bg-amber-100 text-amber-800',
  LOW: 'bg-slate-100 text-slate-700',
};

export default function DevTrackerPage() {
  const [items, setItems] = useState<TrackerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [form, setForm] = useState({
    module_name: '',
    route_path: '/',
    category: 'Projects & Site',
    status: 'IN_PROGRESS' as TrackerStatus,
    priority: 'MEDIUM' as TrackerPriority,
    completion_pct: 0,
    owner: 'MD / Dev Team',
    notes: '',
  });

  const loadItems = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('erp_dev_tracker')
      .select('*')
      .order('category', { ascending: true })
      .order('module_name', { ascending: true });

    if (error) {
      setErrorMsg(error.message);
      setItems([]);
    } else {
      setItems((data || []) as TrackerItem[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadItems();
  }, []);

  const handleUpdateField = async (
    id: string,
    updates: Partial<Pick<TrackerItem, 'status' | 'priority' | 'completion_pct' | 'notes'>>
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload = { ...updates, updated_at: new Date().toISOString() };
    const { error } = await supabase.from('erp_dev_tracker').update(payload).eq('id', id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...payload } : item))
    );
    setSuccessMsg('Tracker updated.');
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const { error } = await supabase.from('erp_dev_tracker').insert([
      {
        ...form,
        module_name: form.module_name.trim(),
        route_path: form.route_path.trim() || '/',
        completion_pct: Number(form.completion_pct) || 0,
      },
    ]);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setIsModalOpen(false);
    setForm({
      module_name: '',
      route_path: '/',
      category: 'Projects & Site',
      status: 'IN_PROGRESS',
      priority: 'MEDIUM',
      completion_pct: 0,
      owner: 'MD / Dev Team',
      notes: '',
    });
    setSuccessMsg('New module added to tracker.');
    await loadItems();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Is tracker item ko delete karna chahte hain?')) return;
    const { error } = await supabase.from('erp_dev_tracker').delete().eq('id', id);
    if (!error) {
      setItems((prev) => prev.filter((item) => item.id !== id));
    } else {
      setErrorMsg(error.message);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCat = categoryFilter === 'ALL' || item.category === categoryFilter;
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        item.module_name.toLowerCase().includes(q) ||
        item.route_path.toLowerCase().includes(q) ||
        item.owner?.toLowerCase().includes(q) ||
        item.notes?.toLowerCase().includes(q);
      return matchesCat && matchesStatus && matchesSearch;
    });
  }, [items, categoryFilter, statusFilter, searchQuery]);

  const totalModules = items.length;
  const completedCount = items.filter((i) => i.status === 'COMPLETED').length;
  const testingCount = items.filter((i) => i.status === 'TESTING').length;
  const blockedCount = items.filter((i) => i.status === 'BLOCKED').length;
  const overallProgress =
    totalModules === 0
      ? 0
      : Math.round(items.reduce((sum, i) => sum + Number(i.completion_pct || 0), 0) / totalModules);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-900 p-3 text-white">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 md:text-2xl">
              ERP Development &amp; QA Tracker
            </h1>
            <p className="text-xs text-slate-500 md:text-sm">
              UNIVERSAL ENGICON PVT. LTD. — Module-wise Build, Testing &amp; Go-Live Progress
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-sky-800"
        >
          <Plus className="h-4 w-4" />
          Add Module / Task
        </button>
      </div>

      {/* KPI Summary */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Overall Progress</p>
          <p className="mt-1 text-2xl font-black text-sky-700">{overallProgress}%</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-sky-600 transition-all"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Total Modules</p>
          <p className="mt-1 text-2xl font-black text-slate-900">{totalModules}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700">Completed</p>
          <p className="mt-1 text-2xl font-black text-emerald-700">{completedCount}</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-sky-700">In Testing</p>
          <p className="mt-1 text-2xl font-black text-sky-700">{testingCount}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-rose-700">Blocked</p>
          <p className="mt-1 text-2xl font-black text-rose-700">{blockedCount}</p>
        </div>
      </div>

      {/* Messages */}
      {errorMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search module, route, owner, or notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-sky-500 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="COMPLETED">Completed</option>
          <option value="TESTING">Testing</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="BLOCKED">Blocked</option>
          <option value="PENDING">Pending</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 font-bold uppercase text-slate-600">
                <th className="px-4 py-3">Module &amp; Route</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Progress (%)</th>
                <th className="px-4 py-3">Owner &amp; Notes</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    Loading tracker...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-500">
                    Koi record nahi mila. Pehle Supabase SQL table seed karein ya{' '}
                    <strong>Add Module / Task</strong> par click karein.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{item.module_name}</div>
                      <Link
                        href={item.route_path}
                        className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-sky-700 hover:underline"
                      >
                        {item.route_path}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-600">{item.category}</td>
                    <td className="px-4 py-3">
                      <select
                        value={item.status}
                        onChange={(e) => {
                          const newStatus = e.target.value as TrackerStatus;
                          handleUpdateField(item.id, {
                            status: newStatus,
                            completion_pct: newStatus === 'COMPLETED' ? 100 : item.completion_pct,
                          });
                        }}
                        className={`rounded-md border px-2 py-1 text-[11px] font-bold ${STATUS_STYLES[item.status]}`}
                      >
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="TESTING">TESTING</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="BLOCKED">BLOCKED</option>
                        <option value="PENDING">PENDING</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.priority}
                        onChange={(e) =>
                          handleUpdateField(item.id, {
                            priority: e.target.value as TrackerPriority,
                          })
                        }
                        className={`rounded px-2 py-1 text-[11px] font-bold ${PRIORITY_STYLES[item.priority]}`}
                      >
                        <option value="HIGH">HIGH</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="LOW">LOW</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item.completion_pct}
                          onChange={(e) =>
                            handleUpdateField(item.id, {
                              completion_pct: Math.min(100, Math.max(0, Number(e.target.value))),
                            })
                          }
                          className="w-14 rounded border border-slate-300 px-1.5 py-1 font-mono font-bold"
                        />
                        <span className="text-slate-500">%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[11px] font-semibold text-slate-700">{item.owner}</div>
                      <input
                        type="text"
                        defaultValue={item.notes}
                        onBlur={(e) => {
                          if (e.target.value !== item.notes) {
                            handleUpdateField(item.id, { notes: e.target.value });
                          }
                        }}
                        placeholder="Add status note..."
                        className="mt-1 w-full min-w-[180px] rounded border border-transparent bg-transparent px-1 py-0.5 text-[11px] text-slate-600 hover:border-slate-300 focus:border-sky-500 focus:bg-white focus:outline-none"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete Item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-extrabold text-slate-900">Add Module / Task</h2>
              <button onClick={() => setIsModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleAddItem} className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-bold uppercase text-slate-700">
                  Module / Task Name *
                </label>
                <input
                  required
                  type="text"
                  value={form.module_name}
                  onChange={(e) => setForm({ ...form, module_name: e.target.value })}
                  placeholder="e.g. RERA 70/30 Escrow Report"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Route Path</label>
                  <input
                    type="text"
                    value={form.route_path}
                    onChange={(e) => setForm({ ...form, route_path: e.target.value })}
                    placeholder="/sales"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as TrackerStatus })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="TESTING">TESTING</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="BLOCKED">BLOCKED</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as TrackerPriority })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">% Done</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.completion_pct}
                    onChange={(e) =>
                      setForm({ ...form, completion_pct: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase text-slate-700">Owner</label>
                <input
                  type="text"
                  value={form.owner}
                  onChange={(e) => setForm({ ...form, owner: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase text-slate-700">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 font-bold text-white hover:bg-sky-800"
                >
                  <Save className="h-4 w-4" />
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}