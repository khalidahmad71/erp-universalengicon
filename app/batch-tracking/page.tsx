'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Layers, Plus, Trash2, X } from 'lucide-react';

export default function BatchTrackingPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project_name: '', material_name: '', batch_or_heat_no: '', mfg_date: '', expiry_date: '', quantity: 0, unit: 'Bags', qm_lab_ref: '' });

  const load = async () => {
    const { data } = await supabase.from('material_batches').select('*').order('expiry_date', { ascending: true });
    setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await supabase.from('material_batches').insert([{ ...form, mfg_date: form.mfg_date || null, expiry_date: form.expiry_date || null }]);
    setOpen(false);
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Delete batch record?')) return;
    await supabase.from('material_batches').delete().eq('id', id);
    load();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-amber-600 p-2.5 text-white"><Layers className="h-6 w-6" /></div>
          <div>
            <h1 className="text-xl font-extrabold">3. Batch / Heat Number &amp; FIFO Shelf-Life</h1>
            <p className="text-xs text-slate-500">Cement/chemical 90-day expiry tracking &amp; TMT steel heat numbers linked to QM</p>
          </div>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white"><Plus className="h-4 w-4" /> Add Batch</button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-100 font-bold uppercase text-slate-600">
            <tr><th className="p-3">Site</th><th className="p-3">Material</th><th className="p-3">Batch / Heat No</th><th className="p-3">Mfg / Expiry</th><th className="p-3">Qty</th><th className="p-3">QM Ref</th><th className="p-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? <tr><td colSpan={7} className="p-8 text-center text-slate-500">No batches recorded yet.</td></tr> : rows.map((r) => (
              <tr key={r.id}>
                <td className="p-3">{r.project_name}</td>
                <td className="p-3 font-semibold">{r.material_name}</td>
                <td className="p-3 font-mono font-bold text-indigo-700">{r.batch_or_heat_no}</td>
                <td className="p-3">{r.mfg_date || '-'} / <strong>{r.expiry_date || '-'}</strong></td>
                <td className="p-3">{r.quantity} {r.unit}</td>
                <td className="p-3">{r.qm_lab_ref || '-'}</td>
                <td className="p-3 text-right"><button onClick={() => del(r.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex justify-between border-b pb-2"><h2 className="font-extrabold">Add Material Batch / Heat No</h2><button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
            <form onSubmit={save} className="space-y-3 text-xs">
              <input placeholder="Project Site *" required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Material Name *" required value={form.material_name} onChange={(e) => setForm({ ...form, material_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Batch / Heat No *" required value={form.batch_or_heat_no} onChange={(e) => setForm({ ...form, batch_or_heat_no: e.target.value })} className="w-full rounded-lg border p-2" />
              <div className="grid grid-cols-2 gap-2">
                <div><label className="text-[10px] font-bold">Mfg Date</label><input type="date" value={form.mfg_date} onChange={(e) => setForm({ ...form, mfg_date: e.target.value })} className="w-full rounded-lg border p-2" /></div>
                <div><label className="text-[10px] font-bold">Expiry Date</label><input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="w-full rounded-lg border p-2" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Qty" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className="rounded-lg border p-2" />
                <input placeholder="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-lg border p-2" />
              </div>
              <input placeholder="QM Lab Report Ref (Optional)" value={form.qm_lab_ref} onChange={(e) => setForm({ ...form, qm_lab_ref: e.target.value })} className="w-full rounded-lg border p-2" />
              <button type="submit" className="w-full rounded-lg bg-amber-600 py-2 font-bold text-white">Save Batch</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
