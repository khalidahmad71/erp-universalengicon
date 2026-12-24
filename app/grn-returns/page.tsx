'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Undo2, Plus, RefreshCw, Trash2, X, CheckCircle2 } from 'lucide-react';

interface ReturnRow {
  id: string;
  rtv_no: string;
  rtv_date: string;
  grn_ref_no: string | null;
  po_ref_no: string | null;
  vendor_name: string;
  project_site: string;
  material_name: string;
  uom: string;
  rejected_qty: number;
  unit_rate: number;
  gst_percent: number;
  debit_note_amount: number;
  return_reason: string;
  vehicle_no: string | null;
  debit_note_no: string | null;
  status: string;
}

const getNextRtvNo = (rows: ReturnRow[]): string => {
  const year = new Date().getFullYear();
  const prefix = `RTV-${year}-`;
  let max = 0;
  rows.forEach((r) => {
    if (r.rtv_no?.startsWith(prefix)) {
      const n = parseInt(r.rtv_no.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

const INITIAL_FORM = {
  rtv_no: '',
  rtv_date: new Date().toISOString().split('T')[0],
  grn_ref_no: '',
  po_ref_no: '',
  vendor_name: '',
  project_site: '',
  material_name: '',
  uom: 'BAG',
  rejected_qty: '',
  unit_rate: '',
  gst_percent: '18',
  return_reason: '',
  vehicle_no: '',
  debit_note_no: '',
};

export default function GrnReturnsPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<ReturnRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('grn_returns')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as ReturnRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const qtyNum = parseFloat(formData.rejected_qty) || 0;
  const rateNum = parseFloat(formData.unit_rate) || 0;
  const gstNum = parseFloat(formData.gst_percent) || 0;
  const taxable = qtyNum * rateNum;
  const debitTotal = taxable + (taxable * gstNum) / 100;

  const handleOpen = () => {
    setFormData({
      ...INITIAL_FORM,
      rtv_no: getNextRtvNo(rows),
      rtv_date: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const rtvNo = formData.rtv_no.trim().toUpperCase() || getNextRtvNo(rows);
    const roundedTotal = Math.round(debitTotal * 100) / 100;

    const { error } = await supabase.from('grn_returns').insert([
      {
        rtv_no: rtvNo,
        rtv_date: formData.rtv_date,
        grn_ref_no: formData.grn_ref_no.trim().toUpperCase() || null,
        po_ref_no: formData.po_ref_no.trim().toUpperCase() || null,
        vendor_name: formData.vendor_name.trim(),
        project_site: formData.project_site.trim(),
        material_name: formData.material_name.trim(),
        uom: formData.uom.trim().toUpperCase() || 'NOS',
        rejected_qty: qtyNum,
        unit_rate: rateNum,
        gst_percent: gstNum,
        debit_note_amount: roundedTotal,
        return_reason: formData.return_reason.trim(),
        vehicle_no: formData.vehicle_no.trim().toUpperCase() || null,
        debit_note_no: formData.debit_note_no.trim().toUpperCase() || null,
        status: 'RETURNED',
      },
    ]);

    if (error) {
      setSaving(false);
      setErrorMsg(error.message);
      return;
    }

    // Best-effort sync to stock_movements (SAP Movement 122: Return to Vendor)
    try {
      await supabase.from('stock_movements').insert([
        {
          movement_type: '122',
          material_name: formData.material_name.trim(),
          quantity: qtyNum,
          unit_rate: rateNum,
          reference_no: rtvNo,
          remarks: `RTV / Debit Note: ${formData.return_reason.trim()}`,
        },
      ]);
    } catch {
      // ignore if stock_movements schema differs
    }

    setSaving(false);
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleMarkAdjusted = async (id: string) => {
    await supabase
      .from('grn_returns')
      .update({ status: 'DEBIT_NOTE_ADJUSTED' })
      .eq('id', id);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this RTV / Debit Note entry?')) return;
    await supabase.from('grn_returns').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Undo2 className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Return to Vendor &amp; Debit Note (SAP 122)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Log rejected / damaged material against GRN, issue Debit Note value, and track adjustment in vendor ledger.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={handleOpen}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New Return / DN
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">RTV No / Date</th>
                <th className="px-4 py-3">Vendor &amp; Site</th>
                <th className="px-4 py-3">Material &amp; Qty</th>
                <th className="px-4 py-3">Reason / Ref</th>
                <th className="px-4 py-3 text-right">Debit Note (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading returns...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No vendor returns / debit notes recorded yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{r.rtv_no}</div>
                      <div className="text-xs text-slate-500">{r.rtv_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.vendor_name}</div>
                      <div className="text-xs text-slate-500">{r.project_site}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.material_name}</div>
                      <div className="text-xs font-semibold text-rose-700">
                        {r.rejected_qty} {r.uom} @ {formatINR(r.unit_rate)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div>{r.return_reason}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {r.grn_ref_no ? `GRN: ${r.grn_ref_no} ` : ''}
                        {r.po_ref_no ? `PO: ${r.po_ref_no}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-rose-700">
                      {formatINR(r.debit_note_amount)}
                      {r.debit_note_no && (
                        <div className="font-mono text-[10px] text-slate-500">
                          DN: {r.debit_note_no}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                          r.status === 'DEBIT_NOTE_ADJUSTED'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-amber-300 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {r.status !== 'DEBIT_NOTE_ADJUSTED' && (
                          <button
                            onClick={() => handleMarkAdjusted(r.id)}
                            title="Mark Debit Note Adjusted"
                            className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Adjust
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(r.id)}
                          className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">New Return to Vendor / Debit Note</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input readOnly value={formData.rtv_no} className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold" />
                <input required type="date" value={formData.rtv_date} onChange={(e) => setFormData({ ...formData, rtv_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="GRN Ref No" value={formData.grn_ref_no} onChange={(e) => setFormData({ ...formData, grn_ref_no: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="PO Ref No" value={formData.po_ref_no} onChange={(e) => setFormData({ ...formData, po_ref_no: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Vendor Name *" value={formData.vendor_name} onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Project / Site *" value={formData.project_site} onChange={(e) => setFormData({ ...formData, project_site: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <input required placeholder="Material Description *" value={formData.material_name} onChange={(e) => setFormData({ ...formData, material_name: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <div className="grid grid-cols-4 gap-2">
                <input required type="number" step="0.001" min="0.001" placeholder="Qty" value={formData.rejected_qty} onChange={(e) => setFormData({ ...formData, rejected_qty: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="UOM" value={formData.uom} onChange={(e) => setFormData({ ...formData, uom: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="number" step="0.01" min="0" placeholder="Rate" value={formData.unit_rate} onChange={(e) => setFormData({ ...formData, unit_rate: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input type="number" step="0.01" min="0" placeholder="GST %" value={formData.gst_percent} onChange={(e) => setFormData({ ...formData, gst_percent: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <textarea required rows={2} placeholder="Rejection / Return Reason *" value={formData.return_reason} onChange={(e) => setFormData({ ...formData, return_reason: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Vehicle No" value={formData.vehicle_no} onChange={(e) => setFormData({ ...formData, vehicle_no: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Debit Note No (Optional)" value={formData.debit_note_no} onChange={(e) => setFormData({ ...formData, debit_note_no: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex items-center justify-between rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm">
                <span className="font-medium text-rose-800">Debit Note Value:</span>
                <strong className="font-black text-rose-900">{formatINR(debitTotal)}</strong>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save RTV / DN'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}