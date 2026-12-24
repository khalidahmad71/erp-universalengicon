'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Award, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface AppraisalRow {
  id: string;
  employee_code: string;
  employee_name: string;
  appraisal_period: string;
  designation: string | null;
  rating: string;
  current_ctc: number;
  revised_ctc: number;
  increment_percent: number;
  bonus_amount: number;
  effective_date: string;
  status: string;
}

const INITIAL_FORM = {
  employee_code: '',
  employee_name: '',
  appraisal_period: 'FY 2026-27',
  designation: '',
  rating: 'MEETS_EXPECTATIONS',
  current_ctc: '',
  revised_ctc: '',
  bonus_amount: '0',
  effective_date: new Date().toISOString().split('T')[0],
  status: 'APPROVED',
};

export default function HrAppraisalPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<AppraisalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('hr_appraisals').select('*').order('effective_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as AppraisalRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('hr_appraisals').insert([{
      employee_code: formData.employee_code.trim().toUpperCase(),
      employee_name: formData.employee_name.trim(),
      appraisal_period: formData.appraisal_period.trim(),
      designation: formData.designation.trim() || null,
      rating: formData.rating,
      current_ctc: parseFloat(formData.current_ctc) || 0,
      revised_ctc: parseFloat(formData.revised_ctc) || 0,
      bonus_amount: parseFloat(formData.bonus_amount) || 0,
      effective_date: formData.effective_date,
      status: formData.status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this appraisal record?')) return;
    await supabase.from('hr_appraisals').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Performance Appraisal &amp; Increment History</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Annual KRA/KPI ratings, salary revisions, increment %, and performance bonuses.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Add Appraisal</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3 text-right">Current CTC</th>
                <th className="px-4 py-3 text-right">Revised CTC</th>
                <th className="px-4 py-3 text-right">Increment %</th>
                <th className="px-4 py-3">Effective</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">No appraisal records yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.employee_name}</div><div className="text-xs font-mono text-slate-500">{r.employee_code}</div></td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{r.appraisal_period}</td>
                    <td className="px-4 py-3 text-xs font-bold text-indigo-700">{r.rating}</td>
                    <td className="px-4 py-3 text-right text-slate-700">₹ {Number(r.current_ctc).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">₹ {Number(r.revised_ctc).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-700">{r.increment_percent}%</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.effective_date}</td>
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
              <h2 className="text-base font-semibold">Add Performance Appraisal</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Emp Code" value={formData.employee_code} onChange={(e) => setFormData({ ...formData, employee_code: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Employee Name" value={formData.employee_name} onChange={(e) => setFormData({ ...formData, employee_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Period (FY 2026-27)" value={formData.appraisal_period} onChange={(e) => setFormData({ ...formData, appraisal_period: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.rating} onChange={(e) => setFormData({ ...formData, rating: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="OUTSTANDING">OUTSTANDING</option>
                  <option value="EXCEEDS_EXPECTATIONS">EXCEEDS_EXPECTATIONS</option>
                  <option value="MEETS_EXPECTATIONS">MEETS_EXPECTATIONS</option>
                  <option value="NEEDS_IMPROVEMENT">NEEDS_IMPROVEMENT</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required type="number" step="0.01" min="0" placeholder="Current CTC (₹)" value={formData.current_ctc} onChange={(e) => setFormData({ ...formData, current_ctc: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="number" step="0.01" min="0" placeholder="Revised CTC (₹)" value={formData.revised_ctc} onChange={(e) => setFormData({ ...formData, revised_ctc: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" step="0.01" min="0" placeholder="Bonus Amount (₹)" value={formData.bonus_amount} onChange={(e) => setFormData({ ...formData, bonus_amount: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="date" value={formData.effective_date} onChange={(e) => setFormData({ ...formData, effective_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Appraisal'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}