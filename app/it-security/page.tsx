'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ShieldCheck, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface SecurityRow {
  id: string;
  check_date: string;
  check_type: string;
  system_name: string;
  performed_by: string;
  status: string;
  next_due_date: string | null;
  remarks: string | null;
}

const INITIAL_FORM = {
  check_date: new Date().toISOString().split('T')[0],
  check_type: 'DB_BACKUP',
  system_name: '',
  performed_by: '',
  status: 'PASSED',
  next_due_date: '',
  remarks: '',
};

export default function ItSecurityPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<SecurityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('it_security_logs').select('*').order('check_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as SecurityRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('it_security_logs').insert([{
      check_date: formData.check_date,
      check_type: formData.check_type,
      system_name: formData.system_name.trim(),
      performed_by: formData.performed_by.trim(),
      status: formData.status,
      next_due_date: formData.next_due_date || null,
      remarks: formData.remarks.trim() || null,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this security check log?')) return;
    await supabase.from('it_security_logs').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Backup, Recovery &amp; Security Checklist</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Audit Supabase DB backups, GitHub repo access, 2FA compliance, and access revocations.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Log Check</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Check Type</th>
                <th className="px-4 py-3">System</th>
                <th className="px-4 py-3">Performed By</th>
                <th className="px-4 py-3">Next Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No security checks logged yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs font-mono text-slate-700">{r.check_date}</td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-900">{r.check_type}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{r.system_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.performed_by}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-600">{r.next_due_date || '—'}</td>
                    <td className="px-4 py-3"><span className={`rounded border px-2 py-0.5 text-xs font-semibold ${r.status === 'PASSED' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-red-300 bg-red-50 text-red-700'}`}>{r.status}</span></td>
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
              <h2 className="text-base font-semibold">Log Backup / Security Check</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required type="date" value={formData.check_date} onChange={(e) => setFormData({ ...formData, check_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.check_type} onChange={(e) => setFormData({ ...formData, check_type: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="DB_BACKUP">DB_BACKUP</option>
                  <option value="REPO_AUDIT">REPO_AUDIT</option>
                  <option value="2FA_REVIEW">2FA_REVIEW</option>
                  <option value="ACCESS_REVOCATION">ACCESS_REVOCATION</option>
                  <option value="VULNERABILITY_SCAN">VULNERABILITY_SCAN</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="System (e.g. Supabase Prod)" value={formData.system_name} onChange={(e) => setFormData({ ...formData, system_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Performed By" value={formData.performed_by} onChange={(e) => setFormData({ ...formData, performed_by: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="PASSED">PASSED</option>
                  <option value="FAILED">FAILED</option>
                  <option value="PENDING">PENDING</option>
                </select>
                <input type="date" value={formData.next_due_date} onChange={(e) => setFormData({ ...formData, next_due_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <textarea placeholder="Remarks / Findings" value={formData.remarks} onChange={(e) => setFormData({ ...formData, remarks: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" rows={2} />
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Log'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}