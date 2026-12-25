'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ClipboardList, Plus, Trash2, X } from 'lucide-react';

export default function StockAuditPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project_name: '', material_name: '', unit: 'Bags', system_qty: 0, physical_qty: 0, reason: '' });

  const load = async () => {
    const { data } = await supabase.from('physical_stock_audits').select('*').order('created_at', { ascending: false });
    setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const audit_no = `AUD-${String(rows.length + 1).padStart(4, '0')}`;
    const variance_qty = Number(form.physical_qty) - Number(form.system_qty);
    await supabase.from('physical_stock_audits').insert([{ ...form, audit_no, variance_qty, status: 'PENDING_APPROVAL' }]);
    setOpen(false);
    load();
  };

  const approve = async (id: string) => {
    await supabase.from('physical_stock_audits').update({ status: 'APPROVED' }).eq('id', id);
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Delete audit?')) return;
    await supabase.from('physical_stock_audits').delete().eq('id', id);
    load();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-800 p-2.5 text-white"><ClipboardList className="h-6 w-6" /></div>
          <div>
            <h1 className="text-xl font-extrabold">6. Physical Stock Audit &amp; Variance Adjustment</h1>
            <p className="text-xs text-slate-500">Monthly cycle count vs system stock with shortage/excess approval</p>
          </div>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-800 px-4 py-2 text-xs font-bold text-white"><Plus className="h-4 w-4" /> New Audit Entry</button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-100 font-bold uppercase text-slate-600">
            <tr><th className="p-3">Audit No</th><th className="p-3">Site &amp; Material</th><th className="p-3 text-right">System / Physical / Variance</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? <tr><td colSpan={5} className="p-8 text-center text-slate-500">No audits logged yet.</td></tr> : rows.map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-bold text-indigo-700">{r.audit_no}</td>
                <td className="p-3"><div className="font-semibold">{r.material_name}</div><div className="text-slate-500">{r.project_name}</div></td>
                <td className="p-3 text-right font-mono">{r.system_qty} / {r.physical_qty} / <strong className={Number(r.variance_qty) < 0 ? 'text-rose-600' : 'text-emerald-700'}>{r.variance_qty} {r.unit}</strong></td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{r.status}</span></td>
                <td className="p-3 text-right space-x-2">
                  {r.status !== 'APPROVED' && <button onClick={() => approve(r.id)} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white">Approve</button>}
                  <button onClick={() => del(r.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4 inline" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex justify-between border-b pb-2"><h2 className="font-extrabold">Physical Stock Count</h2><button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
            <form onSubmit={save} className="space-y-3 text-xs">
              <input placeholder="Project Site *" required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Material Name *" required value={form.material_name} onChange={(e) => setForm({ ...form, material_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" step="any" placeholder="System Qty" value={form.system_qty} onChange={(e) => setForm({ ...form, system_qty: Number(e.target.value) })} className="rounded-lg border p-2" />
                <input type="number" step="any" placeholder="Physical Qty" value={form.physical_qty} onChange={(e) => setForm({ ...form, physical_qty: Number(e.target.value) })} className="rounded-lg border p-2" />
                <input placeholder="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-lg border p-2" />
              </div>
              <input placeholder="Reason / Note" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full rounded-lg border p-2" />
              <button type="submit" className="w-full rounded-lg bg-indigo-800 py-2 font-bold text-white">Submit Audit</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
