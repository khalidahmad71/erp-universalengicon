'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import GrnProofUpload from '@/components/GrnProofUpload';
import { exportToCsv } from '@/lib/exportCsv';
import {
  Warehouse,
  Plus,
  RefreshCw,
  Trash2,
  X,
  Download,
  Printer,
  ShieldCheck,
  AlertTriangle,
  Clock,
} from 'lucide-react';

interface GrnRow {
  id: string;
  grn_no: string;
  grn_date: string;
  po_ref_no: string | null;
  project_site: string;
  vendor_name: string;
  challan_no: string | null;
  vehicle_no: string | null;
  material_name: string;
  uom: string;
  received_qty: number;
  accepted_qty: number;
  rejected_qty: number;
  qc_status: string;
  qm_test_ref_no: string | null;
  invoice_photo_url: string | null;
  weighbridge_photo_url: string | null;
  remarks: string | null;
  created_at?: string;
}

interface PoOption {
  id: string;
  po_no?: string;
  po_number?: string;
  project_site?: string;
  vendor_name: string;
  material_name: string;
  uom: string;
  quantity: number;
}

const getNextGrnNo = (rows: GrnRow[]): string => {
  const year = new Date().getFullYear();
  const prefix = `GRN-${year}-`;
  let max = 0;
  rows.forEach((r) => {
    if (r.grn_no?.startsWith(prefix)) {
      const n = parseInt(r.grn_no.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const INITIAL_FORM = {
  grn_no: '',
  grn_date: new Date().toISOString().split('T')[0],
  po_ref_no: '',
  project_site: '',
  vendor_name: '',
  challan_no: '',
  vehicle_no: '',
  material_name: '',
  uom: 'BAG',
  received_qty: '',
  accepted_qty: '',
  rejected_qty: '0',
  remarks: '',
};

export default function GrnPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<GrnRow[]>([]);
  const [poOptions, setPoOptions] = useState<PoOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');

    const { data, error } = await supabase
      .from('grn_entries')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setRows((data as GrnRow[]) || []);
    }

    try {
      const { data: pos } = await supabase
        .from('purchase_orders')
        .select('id, po_no, po_number, project_site, vendor_name, material_name, uom, quantity')
        .order('created_at', { ascending: false });
      if (pos && Array.isArray(pos)) {
        setPoOptions(pos as PoOption[]);
      }
    } catch {
      // ignore
    }

    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setFormData({
      ...INITIAL_FORM,
      grn_no: getNextGrnNo(rows),
      grn_date: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const handlePoSelect = (poNo: string) => {
    const found = poOptions.find((p) => (p.po_no || p.po_number) === poNo);
    if (!found) {
      setFormData((prev) => ({ ...prev, po_ref_no: poNo }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      po_ref_no: poNo,
      project_site: found.project_site || prev.project_site,
      vendor_name: found.vendor_name || prev.vendor_name,
      material_name: found.material_name || prev.material_name,
      uom: found.uom || prev.uom,
      received_qty: String(found.quantity || ''),
      accepted_qty: String(found.quantity || ''),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const finalGrnNo = formData.grn_no.trim().toUpperCase() || getNextGrnNo(rows);
    const recQty = parseFloat(formData.received_qty) || 0;
    const accQty = parseFloat(formData.accepted_qty) || recQty;
    const rejQty = parseFloat(formData.rejected_qty) || 0;

    const { error } = await supabase.from('grn_entries').insert([
      {
        grn_no: finalGrnNo,
        grn_date: formData.grn_date,
        po_ref_no: formData.po_ref_no.trim().toUpperCase() || null,
        project_site: formData.project_site.trim(),
        vendor_name: formData.vendor_name.trim(),
        challan_no: formData.challan_no.trim().toUpperCase() || null,
        vehicle_no: formData.vehicle_no.trim().toUpperCase() || null,
        material_name: formData.material_name.trim(),
        uom: formData.uom.trim().toUpperCase() || 'NOS',
        received_qty: recQty,
        accepted_qty: accQty,
        rejected_qty: rejQty,
        qc_status: 'QC_HOLD',
        remarks: formData.remarks.trim() || null,
      },
    ]);

    if (error) {
      setSaving(false);
      setErrorMsg(error.message);
      return;
    }

    // Best-effort sync to purchase_orders.grn_received_qty
    if (formData.po_ref_no.trim()) {
      try {
        await supabase
          .from('purchase_orders')
          .update({ grn_received_qty: accQty })
          .eq('po_no', formData.po_ref_no.trim().toUpperCase());
      } catch {
        // ignore if column differs
      }
    }

    setSaving(false);
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this GRN entry?')) return;
    await supabase.from('grn_entries').delete().eq('id', id);
    loadData();
  };

  const handleExport = () => {
    exportToCsv(
      `grn-register-${new Date().toISOString().split('T')[0]}.csv`,
      rows.map((r) => ({
        GRN_No: r.grn_no,
        Date: r.grn_date,
        PO_Ref: r.po_ref_no || '',
        Site: r.project_site,
        Vendor: r.vendor_name,
        Challan_No: r.challan_no || '',
        Vehicle_No: r.vehicle_no || '',
        Material: r.material_name,
        UOM: r.uom,
        Received_Qty: r.received_qty,
        Accepted_Qty: r.accepted_qty,
        Rejected_Qty: r.rejected_qty,
        QC_Status: r.qc_status,
        QM_Test_Ref: r.qm_test_ref_no || '',
      }))
    );
  };

  const renderQcBadge = (status: string, testRef?: string | null) => {
    if (status === 'PASSED') {
      return (
        <div>
          <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
            <ShieldCheck className="h-3 w-3" />
            PASSED
          </span>
          {testRef && <div className="mt-0.5 font-mono text-[10px] text-slate-500">{testRef}</div>}
        </div>
      );
    }
    if (status === 'FAILED_NCR') {
      return (
        <div>
          <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
            <AlertTriangle className="h-3 w-3" />
            FAILED / NCR
          </span>
          {testRef && <div className="mt-0.5 font-mono text-[10px] text-red-600">{testRef}</div>}
        </div>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
        <Clock className="h-3 w-3" />
        QC HOLD
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Warehouse className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Goods Receipt Note (GRN) &amp; Delivery Challan
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Log PO receipts (SAP 101), track QM Lab QC Hold Gate, and upload Invoice &amp; Weighbridge (Kanta) photo proofs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New GRN
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">GRN No / Date</th>
                <th className="px-4 py-3">PO Ref / Vendor</th>
                <th className="px-4 py-3">Material &amp; Qty</th>
                <th className="px-4 py-3">QC Hold Gate</th>
                <th className="px-4 py-3">Invoice / Kanta Proof</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Loading GRN records...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No GRN entries found. Click <strong>&ldquo;New GRN&rdquo;</strong> to log your first receipt.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{row.grn_no}</div>
                      <div className="text-xs text-slate-500">{row.grn_date}</div>
                      {row.vehicle_no && (
                        <div className="text-[10px] font-medium text-slate-600">
                          Veh: {row.vehicle_no}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{row.vendor_name}</div>
                      <div className="text-xs text-slate-500">
                        {row.po_ref_no ? `PO: ${row.po_ref_no} • ` : ''}
                        {row.project_site}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{row.material_name}</div>
                      <div className="text-xs text-slate-600">
                        Rec: <strong>{row.received_qty}</strong> | Acc:{' '}
                        <strong className="text-emerald-700">{row.accepted_qty}</strong>{' '}
                        {row.rejected_qty > 0 && (
                          <span className="text-rose-600">
                            | Rej: <strong>{row.rejected_qty}</strong>
                          </span>
                        )}{' '}
                        {row.uom}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {renderQcBadge(row.qc_status, row.qm_test_ref_no)}
                    </td>
                    <td className="px-4 py-3">
                      <GrnProofUpload
                        grnNo={row.grn_no}
                        invoiceUrl={row.invoice_photo_url}
                        weighbridgeUrl={row.weighbridge_photo_url}
                        onUploaded={(field, url) => {
                          setRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, [field]: url } : r))
                          );
                        }}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(row.id)}
                        title="Delete GRN"
                        className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create GRN Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Create Goods Receipt Note (GRN)</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  readOnly
                  value={formData.grn_no}
                  className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold"
                />
                <input
                  required
                  type="date"
                  value={formData.grn_date}
                  onChange={(e) => setFormData({ ...formData, grn_date: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Link Purchase Order (Auto-Fill)
                </label>
                <select
                  value={formData.po_ref_no}
                  onChange={(e) => handlePoSelect(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">-- Optional PO Select --</option>
                  {poOptions.map((po) => {
                    const code = po.po_no || po.po_number || '';
                    return (
                      <option key={po.id} value={code}>
                        {code} — {po.vendor_name} ({po.material_name})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Project / Site *"
                  value={formData.project_site}
                  onChange={(e) => setFormData({ ...formData, project_site: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Vendor Name *"
                  value={formData.vendor_name}
                  onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Challan / Invoice No"
                  value={formData.challan_no}
                  onChange={(e) => setFormData({ ...formData, challan_no: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Vehicle No (e.g. BR01-XX-1234)"
                  value={formData.vehicle_no}
                  onChange={(e) => setFormData({ ...formData, vehicle_no: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <input
                    required
                    placeholder="Material Description *"
                    value={formData.material_name}
                    onChange={(e) => setFormData({ ...formData, material_name: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  placeholder="UOM"
                  value={formData.uom}
                  onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Received Qty *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={formData.received_qty}
                    onChange={(e) => setFormData({ ...formData, received_qty: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Accepted Qty
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={formData.accepted_qty}
                    onChange={(e) => setFormData({ ...formData, accepted_qty: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Rejected Qty
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={formData.rejected_qty}
                    onChange={(e) => setFormData({ ...formData, rejected_qty: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <textarea
                rows={2}
                placeholder="Remarks (Optional)"
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  {saving ? 'Saving...' : 'Save GRN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}