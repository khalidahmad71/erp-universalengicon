'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ArrowLeftRight, Plus, Trash2, X } from 'lucide-react';

export default function StockTransferPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ from_project: '', to_project: '', material_name: '', quantity: 0, unit: 'Bags', vehicle_no: '', movement_type: '301', remarks: '' });

  const load = async () => {
    const { data } = await supabase.from('stock_transfers').select('*').order('created_at', { ascending: false });
    setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const stn_no = `STN-${String(rows.length + 1).padStart(4, '0')}`;
    await supabase.from('stock_transfers').insert([{ ...form, stn_no, status: 'IN_TRANSIT' }]);
    setOpen(false);
    load();
  };

  const markReceived = async (id: string) => {
    await supabase.from('stock_transfers').update({ status: 'RECEIVED' }).eq('id', id);
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Delete transfer?')) return;
    await supabase.from('stock_transfers').delete().eq('id', id);
    load();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-teal-700 p-2.5 text-white"><ArrowLeftRight className="h-6 w-6" /></div>
          <div>
            <h1 className="text-xl font-extrabold">2. Inter-Site Stock Transfer (STN 301/311)</h1>
            <p className="text-xs text-slate-500">Transfer surplus cement, steel, or material between project sites</p>
          </div>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white">
          <Plus className="h-4 w-4" /> Create STN
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-100 font-bold uppercase text-slate-600">
            <tr><th className="p-3">STN No</th><th className="p-3">From → To Site</th><th className="p-3">Material &amp; Qty</th><th className="p-3">Mvt</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? <tr><td colSpan={6} className="p-8 text-center text-slate-500">No stock transfers yet.</td></tr> : rows.map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-bold text-teal-700">{r.stn_no}</td>
                <td className="p-3">{r.from_project} → <strong>{r.to_project}</strong></td>
                <td className="p-3">{r.material_name} — <strong>{r.quantity} {r.unit}</strong></td>
                <td className="p-3 font-mono">{r.movement_type}</td>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.status === 'RECEIVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{r.status}</span></td>
                <td className="p-3 text-right space-x-2">
                  {r.status !== 'RECEIVED' && <button onClick={() => markReceived(r.id)} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white">Mark Received</button>}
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
            <div className="mb-3 flex justify-between border-b pb-2"><h2 className="font-extrabold">New Stock Transfer Note</h2><button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
            <form onSubmit={save} className="space-y-3 text-xs">
              <input placeholder="From Project Site *" required value={form.from_project} onChange={(e) => setForm({ ...form, from_project: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="To Project Site *" required value={form.to_project} onChange={(e) => setForm({ ...form, to_project: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Material Name *" required value={form.material_name} onChange={(e) => setForm({ ...form, material_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" step="any" placeholder="Qty *" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className="rounded-lg border p-2" />
                <input placeholder="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-lg border p-2" />
                <select value={form.movement_type} onChange={(e) => setForm({ ...form, movement_type: e.target.value })} className="rounded-lg border p-2"><option value="301">301 (Inter-Site)</option><option value="311">311 (Intra-Site)</option></select>
              </div>
              <input placeholder="Vehicle No" value={form.vehicle_no} onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })} className="w-full rounded-lg border p-2" />
              <button type="submit" className="w-full rounded-lg bg-teal-700 py-2 font-bold text-white">Issue STN</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
