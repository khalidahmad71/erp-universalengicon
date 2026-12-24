'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { GitBranch, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface ChangeRow {
  id: string;
  change_id: string;
  change_date: string;
  module_name: string;
  change_type: string;
  description: string;
  deployed_by: string;
  approved_by: string | null;
  git_commit_or_ref: string | null;
  status: string;
}

const INITIAL_FORM = {
  change_id: '',
  change_date: new Date().toISOString().split('T')[0],
  module_name: '',
  change_type: 'NEW_MODULE',
  description: '',
  deployed_by: '',
  approved_by: '',
  git_commit_or_ref: '',
  status: 'DEPLOYED',
};

export default function ItChangesPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<ChangeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('it_change_logs').select('*').order('change_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as ChangeRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('it_change_logs').insert([{
      change_id: formData.change_id.trim().toUpperCase(),
      change_date: formData.change_date,
      module_name: formData.module_name.trim(),
      change_type: formData.change_type,
      description: formData.description.trim(),
      deployed_by: formData.deployed_by.trim(),
      approved_by: formData.approved_by.trim() || null,
      git_commit_or_ref: formData.git_commit_or_ref.trim() || null,
      status: formData.status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this change log?')) return;
    await supabase.from('it_change_logs').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Change Management &amp; Deployment Log</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Record ERP module releases, SQL triggers, RBAC updates, and approvals.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Log Change</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Change ID</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Module &amp; Type</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Deployed By</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No deployment changes logged yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{r.change_id}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-600">{r.change_date}</td>
                    <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.module_name}</div><div className="text-xs text-indigo-700 font-bold">{r.change_type}</div></td>
                    <td className="px-4 py-3 text-xs text-slate-700">{r.description}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.deployed_by}</td>
                    <td className="px-4 py-3"><span className={`rounded border px-2 py-0.5 text-xs font-semibold ${r.status === 'DEPLOYED' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-amber-300 bg-amber-50 text-amber-700'}`}>{r.status}</span></td>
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
              <h2 className="text-base font-semibold">Log Deployment / Change</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Change ID (CHG-001)" value={formData.change_id} onChange={(e) => setFormData({ ...formData, change_id: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="date" value={formData.change_date} onChange={(e) => setFormData({ ...formData, change_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Module Name (e.g. HR Claims)" value={formData.module_name} onChange={(e) => setFormData({ ...formData, module_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.change_type} onChange={(e) => setFormData({ ...formData, change_type: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="NEW_MODULE">NEW_MODULE</option>
                  <option value="SQL_TRIGGER">SQL_TRIGGER</option>
                  <option value="RBAC_UPDATE">RBAC_UPDATE</option>
                  <option value="BUG_FIX">BUG_FIX</option>
                  <option value="INFRA_CONFIG">INFRA_CONFIG</option>
                </select>
              </div>
              <textarea required placeholder="Description of change" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" rows={2} />
              <div className="grid grid-cols-3 gap-3">
                <input required placeholder="Deployed By" value={formData.deployed_by} onChange={(e) => setFormData({ ...formData, deployed_by: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Approved By" value={formData.approved_by} onChange={(e) => setFormData({ ...formData, approved_by: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="DEPLOYED">DEPLOYED</option>
                  <option value="IN_REVIEW">IN_REVIEW</option>
                  <option value="PLANNED">PLANNED</option>
                  <option value="ROLLED_BACK">ROLLED_BACK</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Change'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}