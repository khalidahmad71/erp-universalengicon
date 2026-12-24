'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { UsersRound, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface RosterRow {
  id: string;
  employee_code: string;
  employee_name: string;
  designation: string;
  site_project: string;
  wbs_code: string | null;
  cost_center_code: string | null;
  shift_type: string;
  from_date: string;
  status: string;
}

const INITIAL_FORM = {
  employee_code: '',
  employee_name: '',
  designation: '',
  site_project: '',
  wbs_code: '',
  cost_center_code: '',
  shift_type: 'DAY_SHIFT',
  from_date: new Date().toISOString().split('T')[0],
  status: 'ACTIVE',
};

export default function HrRosterPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<RosterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('hr_site_roster').select('*').order('created_at', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as RosterRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('hr_site_roster').insert([{
      employee_code: formData.employee_code.trim().toUpperCase(),
      employee_name: formData.employee_name.trim(),
      designation: formData.designation.trim(),
      site_project: formData.site_project.trim(),
      wbs_code: formData.wbs_code.trim().toUpperCase() || null,
      cost_center_code: formData.cost_center_code.trim().toUpperCase() || null,
      shift_type: formData.shift_type,
      from_date: formData.from_date,
      status: formData.status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this deployment entry?')) return;
    await supabase.from('hr_site_roster').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <UsersRound className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Shift &amp; Site Deployment Roster</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Track staff &amp; engineer postings mapped to Sites, WBS Codes, and Cost Centers.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Assign Staff</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Site / Project</th>
                <th className="px-4 py-3">WBS / CC</th>
                <th className="px-4 py-3">Shift</th>
                <th className="px-4 py-3">From</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">No site deployments added yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.employee_name}</div><div className="text-xs font-mono text-slate-500">{r.employee_code}</div></td>
                    <td className="px-4 py-3 text-slate-700">{r.designation}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{r.site_project}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{r.wbs_code || '—'} / {r.cost_center_code || '—'}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-indigo-700">{r.shift_type}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.from_date}</td>
                    <td className="px-4 py-3"><span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{r.status}</span></td>
                    <td className="px-4 py-3 text-right"><button onClick={() => handleDelete(r.id)} className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Assign Staff to Site</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Emp Code" value={formData.employee_code} onChange={(e) => setFormData({ ...formData, employee_code: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Employee Name" value={formData.employee_name} onChange={(e) => setFormData({ ...formData, employee_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Designation (Site Engineer)" value={formData.designation} onChange={(e) => setFormData({ ...formData, designation: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Site / Project Name" value={formData.site_project} onChange={(e) => setFormData({ ...formData, site_project: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="WBS Code" value={formData.wbs_code} onChange={(e) => setFormData({ ...formData, wbs_code: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Cost Center Code" value={formData.cost_center_code} onChange={(e) => setFormData({ ...formData, cost_center_code: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <select value={formData.shift_type} onChange={(e) => setFormData({ ...formData, shift_type: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="DAY_SHIFT">DAY_SHIFT</option>
                  <option value="NIGHT_SHIFT">NIGHT_SHIFT</option>
                  <option value="GENERAL">GENERAL</option>
                  <option value="ROTATIONAL">ROTATIONAL</option>
                </select>
                <input required type="date" value={formData.from_date} onChange={(e) => setFormData({ ...formData, from_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="TRANSFERRED">TRANSFERRED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Roster'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}