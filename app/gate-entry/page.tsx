'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Truck, Plus, Trash2, CheckCircle2, AlertTriangle, X } from 'lucide-react';

export default function GateEntryPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    gate_token: '',
    vehicle_no: '',
    driver_name: '',
    driver_mobile: '',
    po_number: '',
    vendor_name: '',
    material_name: '',
    eway_bill_no: '',
    gross_weight: 0,
    tare_weight: 0,
    po_qty: 0,
    tolerance_pct: 2,
    remarks: '',
  });

  const load = async () => {
    const { data } = await supabase.from('store_gate_entries').select('*').order('created_at', { ascending: false });
    setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const netWeight = Math.max(0, Number(form.gross_weight) - Number(form.tare_weight));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = form.gate_token.trim() || `GE-${String(rows.length + 1).padStart(4, '0')}`;
    await supabase.from('store_gate_entries').insert([{
      ...form,
      gate_token: token,
      net_weight: netWeight,
      status: 'ENTERED',
    }]);
    setOpen(false);
    setForm({ gate_token: '', vehicle_no: '', driver_name: '', driver_mobile: '', po_number: '', vendor_name: '', material_name: '', eway_bill_no: '', gross_weight: 0, tare_weight: 0, po_qty: 0, tolerance_pct: 2, remarks: '' });
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Delete gate entry?')) return;
    await supabase.from('store_gate_entries').delete().eq('id', id);
    load();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-700 p-2.5 text-white"><Truck className="h-6 w-6" /></div>
          <div>
            <h1 className="text-xl font-extrabold">1. Gate Entry &amp; Weighbridge (Kanta Parchi)</h1>
            <p className="text-xs text-slate-500">Vehicle token, E-Way Bill, Gross/Tare/Net weight &amp; PO tolerance check</p>
          </div>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800">
          <Plus className="h-4 w-4" /> New Gate Entry
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-slate-100 font-bold uppercase text-slate-600">
            <tr>
              <th className="p-3">Token / Date</th>
              <th className="p-3">Vehicle &amp; Driver</th>
              <th className="p-3">Material &amp; PO</th>
              <th className="p-3 text-right">Gross / Tare / Net</th>
              <th className="p-3">Tolerance</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-slate-500">No gate entries yet.</td></tr>
            ) : rows.map((r) => {
              const diff = r.po_qty > 0 ? ((Number(r.net_weight) - Number(r.po_qty)) / Number(r.po_qty)) * 100 : 0;
              const withinTol = r.po_qty <= 0 || Math.abs(diff) <= Number(r.tolerance_pct || 2);
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="p-3"><div className="font-bold text-indigo-700">{r.gate_token}</div><div className="text-slate-500">{r.entry_date}</div></td>
                  <td className="p-3"><div className="font-bold">{r.vehicle_no}</div><div className="text-slate-500">{r.driver_name} {r.driver_mobile}</div></td>
                  <td className="p-3"><div className="font-semibold">{r.material_name}</div><div className="text-slate-500">PO: {r.po_number || '-'} • E-Way: {r.eway_bill_no || '-'}</div></td>
                  <td className="p-3 text-right font-mono">{r.gross_weight} / {r.tare_weight} / <strong>{r.net_weight}</strong></td>
                  <td className="p-3">
                    {withinTol ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"><CheckCircle2 className="h-3 w-3" /> OK (±{r.tolerance_pct}%)</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700"><AlertTriangle className="h-3 w-3" /> Variance {diff.toFixed(1)}%</span>
                    )}
                  </td>
                  <td className="p-3 text-right"><button onClick={() => del(r.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b pb-2">
              <h2 className="font-extrabold">New Gate Entry</h2>
              <button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={save} className="grid grid-cols-2 gap-3 text-xs">
              <input placeholder="Vehicle No *" required value={form.vehicle_no} onChange={(e) => setForm({ ...form, vehicle_no: e.target.value.toUpperCase() })} className="rounded-lg border p-2" />
              <input placeholder="Material Name *" required value={form.material_name} onChange={(e) => setForm({ ...form, material_name: e.target.value })} className="rounded-lg border p-2" />
              <input placeholder="Driver Name" value={form.driver_name} onChange={(e) => setForm({ ...form, driver_name: e.target.value })} className="rounded-lg border p-2" />
              <input placeholder="Driver Mobile" value={form.driver_mobile} onChange={(e) => setForm({ ...form, driver_mobile: e.target.value })} className="rounded-lg border p-2" />
              <input placeholder="PO Number" value={form.po_number} onChange={(e) => setForm({ ...form, po_number: e.target.value })} className="rounded-lg border p-2" />
              <input placeholder="E-Way Bill No" value={form.eway_bill_no} onChange={(e) => setForm({ ...form, eway_bill_no: e.target.value })} className="rounded-lg border p-2" />
              <input type="number" step="any" placeholder="Gross Weight" value={form.gross_weight} onChange={(e) => setForm({ ...form, gross_weight: Number(e.target.value) })} className="rounded-lg border p-2" />
              <input type="number" step="any" placeholder="Tare Weight" value={form.tare_weight} onChange={(e) => setForm({ ...form, tare_weight: Number(e.target.value) })} className="rounded-lg border p-2" />
              <input type="number" step="any" placeholder="PO Expected Qty" value={form.po_qty} onChange={(e) => setForm({ ...form, po_qty: Number(e.target.value) })} className="rounded-lg border p-2" />
              <input type="number" step="0.5" placeholder="Tolerance %" value={form.tolerance_pct} onChange={(e) => setForm({ ...form, tolerance_pct: Number(e.target.value) })} className="rounded-lg border p-2" />
              <div className="col-span-2 rounded-lg bg-slate-100 p-2 font-bold">Calculated Net Weight: {netWeight}</div>
              <button type="submit" className="col-span-2 rounded-lg bg-indigo-700 py-2 font-bold text-white">Save Gate Entry</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
