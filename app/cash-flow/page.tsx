'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { TrendingUp, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface CashRow {
  id: string;
  expected_date: string;
  flow_type: 'INFLOW' | 'OUTFLOW';
  category: string;
  party_or_project: string;
  reference_no: string | null;
  amount: number;
  status: string;
}

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val || 0);

const INITIAL_FORM = {
  expected_date: new Date().toISOString().split('T')[0],
  flow_type: 'INFLOW' as 'INFLOW' | 'OUTFLOW',
  category: 'CLIENT_RA_BILL',
  party_or_project: '',
  reference_no: '',
  amount: '',
  status: 'FORECAST',
};

export default function CashFlowPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<CashRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('cash_flow_entries').select('*').order('expected_date', { ascending: true });
    if (error) setErrorMsg(error.message);
    else setRows((data as CashRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalInflow = rows.filter((r) => r.flow_type === 'INFLOW').reduce((s, r) => s + Number(r.amount || 0), 0);
  const totalOutflow = rows.filter((r) => r.flow_type === 'OUTFLOW').reduce((s, r) => s + Number(r.amount || 0), 0);
  const netPosition = totalInflow - totalOutflow;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('cash_flow_entries').insert([{
      expected_date: formData.expected_date,
      flow_type: formData.flow_type,
      category: formData.category,
      party_or_project: formData.party_or_project.trim(),
      reference_no: formData.reference_no.trim() || null,
      amount: parseFloat(formData.amount) || 0,
      status: formData.status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this cash flow entry?')) return;
    await supabase.from('cash_flow_entries').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Cash Flow &amp; Fund Forecast (SAP FI-TR)</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Track expected inflows (Client RA, CLP demands) vs. outflows (Vendors, Contractors, Payroll, EMIs).</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Add Forecast</button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-emerald-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-emerald-700">Expected Inflows</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{formatINR(totalInflow)}</div>
        </div>
        <div className="rounded-lg border border-rose-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-rose-700">Expected Outflows</div>
          <div className="mt-1 text-2xl font-bold text-rose-700">{formatINR(totalOutflow)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-slate-600">Net Cash Position</div>
          <div className={`mt-1 text-2xl font-bold ${netPosition >= 0 ? 'text-slate-900' : 'text-red-700'}`}>{formatINR(netPosition)}</div>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Expected Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Party / Project</th>
                <th className="px-4 py-3 text-right">Amount (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No cash flow entries yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.expected_date}</td>
                    <td className="px-4 py-3"><span className={`rounded border px-2 py-0.5 text-xs font-bold ${r.flow_type === 'INFLOW' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-rose-300 bg-rose-50 text-rose-700'}`}>{r.flow_type}</span></td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{r.category}</td>
                    <td className="px-4 py-3"><div className="font-medium text-slate-900">{r.party_or_project}</div><div className="text-xs text-slate-500">{r.reference_no || ''}</div></td>
                    <td className={`px-4 py-3 text-right font-bold ${r.flow_type === 'INFLOW' ? 'text-emerald-700' : 'text-rose-700'}`}>{formatINR(r.amount)}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{r.status}</td>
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
              <h2 className="text-base font-semibold">Add Cash Flow Forecast Entry</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required type="date" value={formData.expected_date} onChange={(e) => setFormData({ ...formData, expected_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.flow_type} onChange={(e) => setFormData({ ...formData, flow_type: e.target.value as 'INFLOW' | 'OUTFLOW' })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="INFLOW">INFLOW</option>
                  <option value="OUTFLOW">OUTFLOW</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="CLIENT_RA_BILL">CLIENT_RA_BILL</option>
                  <option value="RE_CLP_DEMAND">RE_CLP_DEMAND</option>
                  <option value="VENDOR_PAYMENT">VENDOR_PAYMENT</option>
                  <option value="CONTRACTOR_RA">CONTRACTOR_RA</option>
                  <option value="PAYROLL">PAYROLL</option>
                  <option value="STATUTORY_TAX">STATUTORY_TAX</option>
                  <option value="LOAN_EMI">LOAN_EMI</option>
                  <option value="OTHER">OTHER</option>
                </select>
                <input required type="number" step="0.01" min="0" placeholder="Amount (₹)" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <input required placeholder="Party / Project Name" value={formData.party_or_project} onChange={(e) => setFormData({ ...formData, party_or_project: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Ref No (Bill / PO)" value={formData.reference_no} onChange={(e) => setFormData({ ...formData, reference_no: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="FORECAST">FORECAST</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="REALIZED">REALIZED</option>
                  <option value="DELAYED">DELAYED</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Forecast'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}