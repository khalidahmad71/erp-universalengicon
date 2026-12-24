'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Receipt, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface ClaimRow {
  id: string;
  claim_no: string;
  employee_code: string;
  employee_name: string;
  claim_date: string;
  category: string;
  amount: number;
  site_project: string | null;
  cost_center_code: string | null;
  bill_ref_no: string | null;
  approval_status: string;
}

const INITIAL_FORM = {
  claim_no: '',
  employee_code: '',
  employee_name: '',
  claim_date: new Date().toISOString().split('T')[0],
  category: 'TRAVEL',
  amount: '',
  site_project: '',
  cost_center_code: '',
  bill_ref_no: '',
  approval_status: 'PENDING',
};

export default function HrClaimsPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<ClaimRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('hr_expense_claims').select('*').order('claim_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as ClaimRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('hr_expense_claims').insert([{
      claim_no: formData.claim_no.trim().toUpperCase(),
      employee_code: formData.employee_code.trim().toUpperCase(),
      employee_name: formData.employee_name.trim(),
      claim_date: formData.claim_date,
      category: formData.category,
      amount: parseFloat(formData.amount) || 0,
      site_project: formData.site_project.trim() || null,
      cost_center_code: formData.cost_center_code.trim().toUpperCase() || null,
      bill_ref_no: formData.bill_ref_no.trim().toUpperCase() || null,
      approval_status: formData.approval_status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this expense claim?')) return;
    await supabase.from('hr_expense_claims').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Receipt className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Employee Expense Claims &amp; Reimbursements</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Site travel, hotel, conveyance, and miscellaneous claim approvals.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Submit Claim</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Claim No</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Amount (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No expense claims submitted yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{r.claim_no}</td>
                    <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.employee_name}</div><div className="text-xs font-mono text-slate-500">{r.employee_code}</div></td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.claim_date}</td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-700">{r.category}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">₹ {Number(r.amount).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3"><span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">{r.approval_status}</span></td>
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
              <h2 className="text-base font-semibold">Submit Expense Claim</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Claim No (CLM-001)" value={formData.claim_no} onChange={(e) => setFormData({ ...formData, claim_no: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="date" value={formData.claim_date} onChange={(e) => setFormData({ ...formData, claim_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Emp Code" value={formData.employee_code} onChange={(e) => setFormData({ ...formData, employee_code: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Employee Name" value={formData.employee_name} onChange={(e) => setFormData({ ...formData, employee_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="TRAVEL">TRAVEL</option>
                  <option value="HOTEL">HOTEL</option>
                  <option value="FOOD">FOOD</option>
                  <option value="FUEL_CONVEYANCE">FUEL_CONVEYANCE</option>
                  <option value="SITE_MISC">SITE_MISC</option>
                </select>
                <input required type="number" step="0.01" min="0" placeholder="Amount (₹)" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Site / Project" value={formData.site_project} onChange={(e) => setFormData({ ...formData, site_project: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.approval_status} onChange={(e) => setFormData({ ...formData, approval_status: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="PAID">PAID</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Claim'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}