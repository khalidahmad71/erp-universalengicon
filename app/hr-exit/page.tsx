'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/auditLogger';
import { UserCheck, Plus, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

interface ExitClearance {
  id: string;
  emp_code: string;
  emp_name: string;
  department: string | null;
  last_working_day: string;
  it_asset_returned: boolean;
  erp_login_locked: boolean;
  finance_advance_settled: boolean;
  hr_no_dues: boolean;
  fnf_amount: number;
  status: 'IN_PROGRESS' | 'CLEARED' | 'SETTLED';
  remarks: string | null;
  created_at: string;
}

export default function HrExitClearancePage() {
  const [records, setRecords] = useState<ExitClearance[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    emp_code: '',
    emp_name: '',
    department: '',
    last_working_day: '',
    fnf_amount: '0',
    remarks: '',
  });

  const loadRecords = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('hr_exit_clearances')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) setErrorMsg(error.message);
    else setRecords((data as ExitClearance[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.emp_code.trim() || !form.emp_name.trim() || !form.last_working_day) return;

    setSaving(true);
    setErrorMsg(null);
    const { error } = await supabase.from('hr_exit_clearances').insert([
      {
        emp_code: form.emp_code.trim().toUpperCase(),
        emp_name: form.emp_name.trim(),
        department: form.department.trim() || null,
        last_working_day: form.last_working_day,
        fnf_amount: parseFloat(form.fnf_amount) || 0,
        remarks: form.remarks.trim() || null,
        status: 'IN_PROGRESS',
      },
    ]);
    setSaving(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    await logAuditEvent({
      action: 'INITIATE_HR_EXIT_CLEARANCE',
      module: 'HR_EXIT',
      recordId: form.emp_code.trim().toUpperCase(),
      details: { emp_name: form.emp_name, last_working_day: form.last_working_day },
    });

    setSuccessMsg(`Exit & F&F clearance initiated for ${form.emp_name}.`);
    setForm({
      emp_code: '',
      emp_name: '',
      department: '',
      last_working_day: '',
      fnf_amount: '0',
      remarks: '',
    });
    await loadRecords();
  };

  const toggleClearance = async (
    rec: ExitClearance,
    field: 'it_asset_returned' | 'erp_login_locked' | 'finance_advance_settled' | 'hr_no_dues'
  ) => {
    const nextVal = !rec[field];
    const updated = {
      it_asset_returned: field === 'it_asset_returned' ? nextVal : rec.it_asset_returned,
      erp_login_locked: field === 'erp_login_locked' ? nextVal : rec.erp_login_locked,
      finance_advance_settled: field === 'finance_advance_settled' ? nextVal : rec.finance_advance_settled,
      hr_no_dues: field === 'hr_no_dues' ? nextVal : rec.hr_no_dues,
    };

    const allDone =
      updated.it_asset_returned &&
      updated.erp_login_locked &&
      updated.finance_advance_settled &&
      updated.hr_no_dues;

    const { error } = await supabase
      .from('hr_exit_clearances')
      .update({
        ...updated,
        status: allDone ? 'CLEARED' : 'IN_PROGRESS',
      })
      .eq('id', rec.id);

    if (!error) {
      setSuccessMsg(`${rec.emp_code} clearance checklist updated.`);
      await loadRecords();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-rose-700 text-white rounded-xl shadow-sm">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
                Employee Exit &amp; F&amp;F No-Dues Clearance
              </h1>
              <p className="text-xs md:text-sm text-slate-500">
                UNIVERSAL ENGICON PVT LTD • Linked Checklist: IT Asset Return, Login Lock, Advance Settlement &amp; HR No-Dues
              </p>
            </div>
          </div>
          <button onClick={loadRecords} className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
          </div>
        )}

        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
          <input required placeholder="Emp Code (e.g. UEPL-EMP-001)" value={form.emp_code} onChange={(e) => setForm({ ...form, emp_code: e.target.value })} className="px-3 py-2 border rounded-lg font-mono font-bold" />
          <input required placeholder="Employee Name" value={form.emp_name} onChange={(e) => setForm({ ...form, emp_name: e.target.value })} className="px-3 py-2 border rounded-lg font-semibold" />
          <input placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input required type="date" value={form.last_working_day} onChange={(e) => setForm({ ...form, last_working_day: e.target.value })} className="px-3 py-2 border rounded-lg" />
          <input type="number" placeholder="F&F Amount (₹)" value={form.fnf_amount} onChange={(e) => setForm({ ...form, fnf_amount: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
          <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg px-4 py-2">
            <Plus className="w-4 h-4" /> Initiate Exit
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 border-b font-bold uppercase text-slate-600">
              <tr>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Last Working Day</th>
                <th className="py-3 px-4 text-center">IT Asset</th>
                <th className="py-3 px-4 text-center">Login Lock</th>
                <th className="py-3 px-4 text-center">Advance</th>
                <th className="py-3 px-4 text-center">HR No-Dues</th>
                <th className="py-3 px-4 text-right">F&amp;F (₹)</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {records.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-500">No exit clearances initiated yet.</td></tr>
              ) : records.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-rose-800">{r.emp_code}</div>
                    <div className="font-semibold text-slate-900">{r.emp_name}</div>
                  </td>
                  <td className="py-3 px-4 font-mono">{r.last_working_day}</td>
                  <td className="py-3 px-4 text-center">
                    <input type="checkbox" checked={r.it_asset_returned} onChange={() => toggleClearance(r, 'it_asset_returned')} className="w-4 h-4 accent-emerald-600 cursor-pointer" />
                  </td>
                  <td className="py-3 px-4 text-center">
                    <input type="checkbox" checked={r.erp_login_locked} onChange={() => toggleClearance(r, 'erp_login_locked')} className="w-4 h-4 accent-emerald-600 cursor-pointer" />
                  </td>
                  <td className="py-3 px-4 text-center">
                    <input type="checkbox" checked={r.finance_advance_settled} onChange={() => toggleClearance(r, 'finance_advance_settled')} className="w-4 h-4 accent-emerald-600 cursor-pointer" />
                  </td>
                  <td className="py-3 px-4 text-center">
                    <input type="checkbox" checked={r.hr_no_dues} onChange={() => toggleClearance(r, 'hr_no_dues')} className="w-4 h-4 accent-emerald-600 cursor-pointer" />
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold">₹{Number(r.fnf_amount).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      r.status === 'CLEARED' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}