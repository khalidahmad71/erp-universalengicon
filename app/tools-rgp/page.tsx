'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Wrench, Plus, Trash2, X } from 'lucide-react';

export default function ToolsRgpPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project_name: '', item_name: '', quantity: 1, issued_to: '', contractor_or_dept: '', expected_return_date: '', recovery_amount: 0 });

  const load = async () => {
    const { data } = await supabase.from('tools_rgp_register').select('*').order('created_at', { ascending: false });
    setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const rgp_no = `RGP-${String(rows.length + 1).padStart(4, '0')}`;
    await supabase.from('tools_rgp_register').insert([{ ...form, rgp_no, expected_return_date: form.expected_return_date || null, status: 'ISSUED' }]);
    setOpen(false);
    load();
  };

  const markReturned = async (id: string, qty: number) => {
    await supabase.from('tools_rgp_register').update({ returned_qty: qty, status: 'RETURNED' }).eq('id', id);
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Delete RGP record?')) return;
    await supabase.from('tools_rgp_register').delete().eq('id', id);
    load();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-800 p-2.5 text-white"><Wrench className="h-6 w-6" /></div>
          <div>
            <h1 className="text-xl font-extrabold">4. Returnable Tools, Tackles &amp; Shuttering (RGP)</h1>
            <p className="text-xs text-slate-500">Issue/return tracking for vibrators, drills, scaffolding &amp; RA Bill recovery</p>
          </div>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-4 py-2 text-xs font-bold text-white"><Plus className="h-4 w-4" /> Issue Tool / RGP</button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-100 font-bold uppercase text-slate-600">
            <tr><th className="p-3">RGP No</th><th className="p-3">Site</th><th className="p-3">Item &amp; Qty</th><th className="p-3">Issued To</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? <tr><td colSpan={6} className="p-8 text-center text-slate-500">No tools issued yet.</td></tr> : rows.map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-bold text-slate-800">{r.rgp_no}</td>
                <td className="p-3">{r.project_name}</td>
                <td className="p-3 font-semibold">{r.item_name} ({r.quantity})</td>
                <td className="p-3">{r.issued_to} <span className="text-slate-500">({r.contractor_or_dept})</span></td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.status === 'RETURNED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{r.status}</span></td>
                <td className="p-3 text-right space-x-2">
                  {r.status !== 'RETURNED' && <button onClick={() => markReturned(r.id, r.quantity)} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white">Mark Returned</button>}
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
            <div className="mb-3 flex justify-between border-b pb-2"><h2 className="font-extrabold">Issue Returnable Tool (RGP)</h2><button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
            <form onSubmit={save} className="space-y-3 text-xs">
              <input placeholder="Project Site *" required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Tool / Shuttering Item *" required value={form.item_name} onChange={(e) => setForm({ ...form, item_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <input type="number" min={1} placeholder="Qty *" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className="w-full rounded-lg border p-2" />
              <input placeholder="Issued To (Name) *" required value={form.issued_to} onChange={(e) => setForm({ ...form, issued_to: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Contractor / Dept" value={form.contractor_or_dept} onChange={(e) => setForm({ ...form, contractor_or_dept: e.target.value })} className="w-full rounded-lg border p-2" />
              <input type="date" value={form.expected_return_date} onChange={(e) => setForm({ ...form, expected_return_date: e.target.value })} className="w-full rounded-lg border p-2" />
              <button type="submit" className="w-full rounded-lg bg-slate-800 py-2 font-bold text-white">Issue RGP</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
