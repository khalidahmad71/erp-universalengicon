'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { BellRing, Plus, Trash2, X } from 'lucide-react';

export default function ReorderAlertsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project_name: '', material_name: '', unit: 'Bags', min_stock: 0, current_stock: 0, reorder_qty: 0 });

  const load = async () => {
    const { data } = await supabase.from('material_reorder_levels').select('*').order('created_at', { ascending: false });
    setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const status = Number(form.current_stock) <= Number(form.min_stock) ? 'LOW_STOCK' : 'OK';
    await supabase.from('material_reorder_levels').insert([{ ...form, status }]);
    setOpen(false);
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Delete reorder rule?')) return;
    await supabase.from('material_reorder_levels').delete().eq('id', id);
    load();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-rose-600 p-2.5 text-white"><BellRing className="h-6 w-6" /></div>
          <div>
            <h1 className="text-xl font-extrabold">5. Reorder Level (ROL) &amp; Low-Stock Alerts</h1>
            <p className="text-xs text-slate-500">Minimum safety stock thresholds with direct MR creation link</p>
          </div>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white"><Plus className="h-4 w-4" /> Set ROL Rule</button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-100 font-bold uppercase text-slate-600">
            <tr><th className="p-3">Site</th><th className="p-3">Material</th><th className="p-3 text-right">Min / Current Stock</th><th className="p-3">Alert</th><th className="p-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? <tr><td colSpan={5} className="p-8 text-center text-slate-500">No reorder rules set.</td></tr> : rows.map((r) => {
              const isLow = Number(r.current_stock) <= Number(r.min_stock);
              return (
                <tr key={r.id}>
                  <td className="p-3">{r.project_name}</td>
                  <td className="p-3 font-semibold">{r.material_name}</td>
                  <td className="p-3 text-right font-mono">{r.min_stock} / <strong>{r.current_stock} {r.unit}</strong></td>
                  <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${isLow ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>{isLow ? 'LOW STOCK' : 'OK'}</span></td>
                  <td className="p-3 text-right space-x-2">
                    {isLow && <Link href="/mr" className="rounded bg-indigo-600 px-2 py-1 text-[10px] font-bold text-white">Create MR</Link>}
                    <button onClick={() => del(r.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4 inline" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex justify-between border-b pb-2"><h2 className="font-extrabold">Set Safety Stock Rule</h2><button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
            <form onSubmit={save} className="space-y-3 text-xs">
              <input placeholder="Project Site *" required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Material Name *" required value={form.material_name} onChange={(e) => setForm({ ...form, material_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" placeholder="Min Stock" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: Number(e.target.value) })} className="rounded-lg border p-2" />
                <input type="number" placeholder="Current Stock" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: Number(e.target.value) })} className="rounded-lg border p-2" />
                <input placeholder="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-lg border p-2" />
              </div>
              <button type="submit" className="w-full rounded-lg bg-rose-600 py-2 font-bold text-white">Save Rule</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
