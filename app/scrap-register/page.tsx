'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Recycle, Plus, Trash2, X } from 'lucide-react';

export default function ScrapRegisterPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ entry_type: 'BIN_LOCATION', project_name: '', item_name: '', rack_bin_no: '', quantity: 0, unit: 'Kg', sale_value: 0, buyer_or_remarks: '' });

  const load = async () => {
    const { data } = await supabase.from('store_bins_and_scrap').select('*').order('created_at', { ascending: false });
    setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await supabase.from('store_bins_and_scrap').insert([form]);
    setOpen(false);
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Delete entry?')) return;
    await supabase.from('store_bins_and_scrap').delete().eq('id', id);
    load();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-700 p-2.5 text-white"><Recycle className="h-6 w-6" /></div>
          <div>
            <h1 className="text-xl font-extrabold">7. Bin / Rack Location &amp; Scrap Register</h1>
            <p className="text-xs text-slate-500">Store rack tagging &amp; empty cement bag / TMT scrap recovery sales</p>
          </div>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white"><Plus className="h-4 w-4" /> Add Entry</button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-100 font-bold uppercase text-slate-600">
            <tr><th className="p-3">Type</th><th className="p-3">Site &amp; Item</th><th className="p-3">Rack/Bin</th><th className="p-3 text-right">Qty / Sale (₹)</th><th className="p-3">Remarks</th><th className="p-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? <tr><td colSpan={6} className="p-8 text-center text-slate-500">No bin or scrap records yet.</td></tr> : rows.map((r) => (
              <tr key={r.id}>
                <td className="p-3"><span className={`rounded px-2 py-0.5 text-[10px] font-bold ${r.entry_type === 'SCRAP_SALE' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'}`}>{r.entry_type}</span></td>
                <td className="p-3"><div className="font-semibold">{r.item_name}</div><div className="text-slate-500">{r.project_name}</div></td>
                <td className="p-3 font-mono">{r.rack_bin_no || '-'}</td>
                <td className="p-3 text-right font-mono">{r.quantity} {r.unit} {r.sale_value > 0 ? `/ ₹${Number(r.sale_value).toLocaleString('en-IN')}` : ''}</td>
                <td className="p-3">{r.buyer_or_remarks || '-'}</td>
                <td className="p-3 text-right"><button onClick={() => del(r.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex justify-between border-b pb-2"><h2 className="font-extrabold">Add Bin Location / Scrap Entry</h2><button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
            <form onSubmit={save} className="space-y-3 text-xs">
              <select value={form.entry_type} onChange={(e) => setForm({ ...form, entry_type: e.target.value })} className="w-full rounded-lg border p-2 font-bold">
                <option value="BIN_LOCATION">BIN_LOCATION (Rack Tagging)</option>
                <option value="SCRAP_SALE">SCRAP_SALE (Scrap / Empty Bags)</option>
              </select>
              <input placeholder="Project Site *" required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Item / Scrap Name *" required value={form.item_name} onChange={(e) => setForm({ ...form, item_name: e.target.value })} className="w-full rounded-lg border p-2" />
              <input placeholder="Rack / Bin No (e.g. R-02 / B-14)" value={form.rack_bin_no} onChange={(e) => setForm({ ...form, rack_bin_no: e.target.value })} className="w-full rounded-lg border p-2" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" step="any" placeholder="Qty" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className="rounded-lg border p-2" />
                <input placeholder="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-lg border p-2" />
                <input type="number" step="any" placeholder="Sale ₹" value={form.sale_value} onChange={(e) => setForm({ ...form, sale_value: Number(e.target.value) })} className="rounded-lg border p-2" />
              </div>
              <input placeholder="Buyer / Remarks" value={form.buyer_or_remarks} onChange={(e) => setForm({ ...form, buyer_or_remarks: e.target.value })} className="w-full rounded-lg border p-2" />
              <button type="submit" className="w-full rounded-lg bg-emerald-700 py-2 font-bold text-white">Save Record</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
