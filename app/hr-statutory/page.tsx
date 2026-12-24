'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ShieldCheck, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface StatutoryRow {
  id: string;
  compliance_type: string;
  period_month: string;
  due_date: string;
  payment_date: string | null;
  amount: number;
  challan_no: string | null;
  status: string;
}

const INITIAL_FORM = {
  compliance_type: 'PF',
  period_month: new Date().toISOString().slice(0, 7),
  due_date: new Date().toISOString().split('T')[0],
  payment_date: '',
  amount: '',
  challan_no: '',
  status: 'PENDING',
};

export default function HrStatutoryPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<StatutoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('hr_statutory_compliance').select('*').order('due_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as StatutoryRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('hr_statutory_compliance').insert([{
      compliance_type: formData.compliance_type,
      period_month: formData.period_month,
      due_date: formData.due_date,
      payment_date: formData.payment_date || null,
      amount: parseFloat(formData.amount) || 0,
      challan_no: formData.challan_no.trim().toUpperCase() || null,
      status: formData.status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this compliance record?')) return;
    await supabase.from('hr_statutory_compliance').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Statutory Compliance Tracker (PF / ESIC / PT / LWF)</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Monthly challan due dates, paid receipts, and statutory audit compliance.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Add Challan</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Challan No</th>
                <th className="px-4 py-3 text-right">Amount (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No statutory challans recorded yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{r.compliance_type}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-700">{r.period_month}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">{r.due_date}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-600">{r.challan_no || '—'}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">₹ {Number(r.amount).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3"><span className={`rounded border px-2 py-0.5 text-xs font-semibold ${r.status === 'PAID' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-amber-300 bg-amber-50 text-amber-700'}`}>{r.status}</span></td>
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
              <h2 className="text-base font-semibold">Add Statutory Compliance Entry</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <select value={formData.compliance_type} onChange={(e) => setFormData({ ...formData, compliance_type: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="PF">PF</option>
                  <option value="ESIC">ESIC</option>
                  <option value="PT">PT (Professional Tax)</option>
                  <option value="LWF">LWF</option>
                  <option value="TDS_SALARY">TDS Salary (192)</option>
                </select>
                <input required type="month" value={formData.period_month} onChange={(e) => setFormData({ ...formData, period_month: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required type="date" value={formData.due_date} onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="number" step="0.01" min="0" placeholder="Amount (₹)" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Challan No" value={formData.challan_no} onChange={(e) => setFormData({ ...formData, challan_no: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                  <option value="OVERDUE">OVERDUE</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Challan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}