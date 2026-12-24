'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  ShoppingCart,
  Plus,
  RefreshCw,
  Trash2,
  X,
  Printer,
  Ban,
  CheckCircle2,
  ReceiptText,
} from 'lucide-react';

interface PoRow {
  id: string;
  po_no?: string;
  po_number?: string;
  po_date?: string;
  mr_ref_no?: string | null;
  rfq_ref_no?: string | null;
  project_site?: string;
  project_name?: string;
  wbs_code?: string | null;
  vendor_name: string;
  vendor_gstin?: string | null;
  material_name: string;
  hsn_code?: string | null;
  quantity: number;
  received_qty?: number;
  grn_received_qty?: number;
  invoiced_qty?: number;
  invoice_no?: string | null;
  invoice_date?: string | null;
  uom: string;
  unit_rate: number;
  gst_percent: number;
  freight_charges?: number;
  packing_charges?: number;
  loading_charges?: number;
  total_amount: number;
  payment_terms?: string | null;
  status: string;
  is_short_closed?: boolean;
  short_close_qty?: number;
  short_close_reason?: string | null;
  remarks?: string | null;
  created_at?: string;
}

interface ProjectOption {
  id: string;
  name: string;
  code?: string;
}

interface RfqOption {
  id: string;
  rfq_no: string;
  mr_ref_no?: string | null;
  project_site: string;
  wbs_code?: string | null;
  material_name: string;
  uom: string;
  required_qty: number;
  awarded_vendor?: string | null;
  awarded_rate?: number | null;
}

const getNextPoNo = (rows: PoRow[]): string => {
  const year = new Date().getFullYear();
  const prefix = `PO-${year}-`;
  let maxSeq = 0;

  rows.forEach((r) => {
    const code = (r.po_no || r.po_number || '').toUpperCase();
    if (code.startsWith(prefix)) {
      const num = parseInt(code.slice(prefix.length), 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  });

  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
};

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

const getThreeWayMatchStatus = (po: PoRow) => {
  const ordered = Number(po.quantity || 0);
  const grn = Number(po.grn_received_qty ?? po.received_qty ?? 0);
  const inv = Number(po.invoiced_qty || 0);

  if (inv > grn && grn >= 0) {
    return { label: 'QTY MISMATCH', cls: 'border-red-300 bg-red-50 text-red-700' };
  }
  if (grn === 0) {
    return { label: 'PENDING GRN', cls: 'border-slate-300 bg-slate-100 text-slate-600' };
  }
  if (grn < ordered && inv === grn) {
    return { label: 'PARTIAL MATCH', cls: 'border-blue-300 bg-blue-50 text-blue-700' };
  }
  if (grn > 0 && inv < grn) {
    return { label: 'AWAITING BILL', cls: 'border-amber-300 bg-amber-50 text-amber-800' };
  }
  if (grn >= ordered && inv === grn) {
    return { label: '3-WAY MATCHED', cls: 'border-emerald-300 bg-emerald-50 text-emerald-700' };
  }
  return { label: 'PARTIAL GRN', cls: 'border-blue-300 bg-blue-50 text-blue-700' };
};

const INITIAL_FORM = {
  po_no: '',
  po_date: new Date().toISOString().split('T')[0],
  rfq_ref_no: '',
  mr_ref_no: '',
  project_site: '',
  wbs_code: '',
  vendor_name: '',
  vendor_gstin: '',
  material_name: '',
  hsn_code: '',
  quantity: '',
  uom: 'BAG',
  unit_rate: '',
  gst_percent: '18',
  freight_charges: '0',
  packing_charges: '0',
  loading_charges: '0',
  payment_terms: '30 Days Credit',
  remarks: '',
};

export default function PurchaseOrdersPage() {
  const supabase = createClient();

  const [pos, setPos] = useState<PoRow[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [awardedRfqs, setAwardedRfqs] = useState<RfqOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);

  // Short-Close Modal state
  const [shortClosePo, setShortClosePo] = useState<PoRow | null>(null);
  const [shortCloseQty, setShortCloseQty] = useState('');
  const [shortCloseReason, setShortCloseReason] = useState('');

  // Record Invoice / 3-Way Match Modal state
  const [invoicePo, setInvoicePo] = useState<PoRow | null>(null);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [invoicedQty, setInvoicedQty] = useState('');
  const [grnQtyInput, setGrnQtyInput] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');

    const { data, error } = await supabase
      .from('purchase_orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      const normalized = ((data as Record<string, unknown>[]) || []).map((r) => ({
        id: String(r.id ?? ''),
        po_no: String(r.po_no ?? r.po_number ?? ''),
        po_date: String(r.po_date ?? (r.created_at ? String(r.created_at).split('T')[0] : '')),
        mr_ref_no: r.mr_ref_no ? String(r.mr_ref_no) : null,
        rfq_ref_no: r.rfq_ref_no ? String(r.rfq_ref_no) : null,
        project_site: String(r.project_site ?? r.project_name ?? ''),
        wbs_code: r.wbs_code ? String(r.wbs_code) : null,
        vendor_name: String(r.vendor_name ?? ''),
        vendor_gstin: r.vendor_gstin ? String(r.vendor_gstin) : null,
        material_name: String(r.material_name ?? r.item_name ?? ''),
        hsn_code: r.hsn_code ? String(r.hsn_code) : null,
        quantity: Number(r.quantity ?? r.qty ?? 0),
        received_qty: Number(r.received_qty ?? 0),
        grn_received_qty: Number(r.grn_received_qty ?? r.received_qty ?? 0),
        invoiced_qty: Number(r.invoiced_qty ?? 0),
        invoice_no: r.invoice_no ? String(r.invoice_no) : null,
        invoice_date: r.invoice_date ? String(r.invoice_date) : null,
        uom: String(r.uom ?? r.unit ?? 'NOS'),
        unit_rate: Number(r.unit_rate ?? r.rate ?? 0),
        gst_percent: Number(r.gst_percent ?? 18),
        freight_charges: Number(r.freight_charges ?? 0),
        packing_charges: Number(r.packing_charges ?? 0),
        loading_charges: Number(r.loading_charges ?? 0),
        total_amount: Number(r.total_amount ?? r.grand_total ?? 0),
        payment_terms: r.payment_terms ? String(r.payment_terms) : null,
        status: String(r.status ?? 'PENDING'),
        is_short_closed: Boolean(r.is_short_closed),
        short_close_qty: Number(r.short_close_qty ?? 0),
        short_close_reason: r.short_close_reason ? String(r.short_close_reason) : null,
        remarks: r.remarks ? String(r.remarks) : null,
      }));
      setPos(normalized);
    }

    // Load Projects dropdown
    try {
      const { data: projData } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false });
      if (projData && Array.isArray(projData)) {
        setProjects(
          projData
            .map((p: Record<string, unknown>) => ({
              id: String(p.id ?? ''),
              name: String(p.project_name ?? p.name ?? p.title ?? '').trim(),
              code: p.project_code ? String(p.project_code) : undefined,
            }))
            .filter((p) => p.name.length > 0)
        );
      }
    } catch {
      // ignore
    }

    // Load Awarded RFQs for auto-fill
    try {
      const { data: rfqData } = await supabase
        .from('rfq_headers')
        .select('*')
        .eq('status', 'AWARDED')
        .order('created_at', { ascending: false });
      if (rfqData && Array.isArray(rfqData)) {
        setAwardedRfqs(rfqData as RfqOption[]);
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
      po_no: getNextPoNo(pos),
      po_date: new Date().toISOString().split('T')[0],
    });
    setShowCreateModal(true);
  };

  const handleRfqSelect = (rfqNo: string) => {
    const found = awardedRfqs.find((r) => r.rfq_no === rfqNo);
    if (!found) {
      setFormData((prev) => ({ ...prev, rfq_ref_no: '' }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      rfq_ref_no: found.rfq_no,
      mr_ref_no: found.mr_ref_no || prev.mr_ref_no,
      project_site: found.project_site || prev.project_site,
      wbs_code: found.wbs_code || prev.wbs_code,
      material_name: found.material_name || prev.material_name,
      uom: found.uom || prev.uom,
      quantity: String(found.required_qty || ''),
      vendor_name: found.awarded_vendor || prev.vendor_name,
      unit_rate: found.awarded_rate ? String(found.awarded_rate) : prev.unit_rate,
    }));
  };

  // Live Totals Calculation
  const qtyNum = parseFloat(formData.quantity) || 0;
  const rateNum = parseFloat(formData.unit_rate) || 0;
  const gstNum = parseFloat(formData.gst_percent) || 0;
  const freightNum = parseFloat(formData.freight_charges) || 0;
  const packingNum = parseFloat(formData.packing_charges) || 0;
  const loadingNum = parseFloat(formData.loading_charges) || 0;
  const taxableValue = qtyNum * rateNum;
  const gstValue = (taxableValue * gstNum) / 100;
  const grandTotal = taxableValue + gstValue + freightNum + packingNum + loadingNum;

  const getApprovalLevel = (amt: number) => {
    if (amt <= 20000) return 'Purchase Officer (≤ ₹20,000)';
    if (amt <= 500000) return 'Purchase Manager (≤ ₹5,00,000)';
    return 'VP Procurement (> ₹5,00,000)';
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const finalPoNo = formData.po_no.trim().toUpperCase() || getNextPoNo(pos);

    const { error } = await supabase.from('purchase_orders').insert([
      {
        po_no: finalPoNo,
        po_date: formData.po_date,
        rfq_ref_no: formData.rfq_ref_no.trim() || null,
        mr_ref_no: formData.mr_ref_no.trim() || null,
        project_site: formData.project_site.trim(),
        wbs_code: formData.wbs_code.trim().toUpperCase() || null,
        vendor_name: formData.vendor_name.trim(),
        vendor_gstin: formData.vendor_gstin.trim().toUpperCase() || null,
        material_name: formData.material_name.trim(),
        hsn_code: formData.hsn_code.trim().toUpperCase() || null,
        quantity: qtyNum,
        uom: formData.uom.trim().toUpperCase() || 'NOS',
        unit_rate: rateNum,
        gst_percent: gstNum,
        freight_charges: freightNum,
        packing_charges: packingNum,
        loading_charges: loadingNum,
        total_amount: Math.round(grandTotal * 100) / 100,
        payment_terms: formData.payment_terms.trim() || null,
        status: 'PENDING_APPROVAL',
        remarks: formData.remarks.trim() || null,
      },
    ]);

    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setShowCreateModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleApprovePo = async (po: PoRow) => {
    const level = getApprovalLevel(po.total_amount);
    if (!confirm(`Approve PO ${po.po_no || po.id} (${formatINR(po.total_amount)})?\nAuthority: ${level}`)) {
      return;
    }
    const { error } = await supabase
      .from('purchase_orders')
      .update({ status: 'APPROVED' })
      .eq('id', po.id);
    if (error) setErrorMsg(error.message);
    else loadData();
  };

  const handleOpenShortClose = (po: PoRow) => {
    const balance = Math.max(po.quantity - (po.grn_received_qty ?? po.received_qty ?? 0), 0);
    setShortClosePo(po);
    setShortCloseQty(String(balance || po.quantity));
    setShortCloseReason('');
  };

  const handleConfirmShortClose = async (e: React.FormEvent) => {
    if (!shortClosePo) return;
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const { error } = await supabase
      .from('purchase_orders')
      .update({
        status: 'SHORT_CLOSED',
        is_short_closed: true,
        short_close_qty: parseFloat(shortCloseQty) || 0,
        short_close_reason: shortCloseReason.trim(),
        short_closed_at: new Date().toISOString(),
      })
      .eq('id', shortClosePo.id);

    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setShortClosePo(null);
    loadData();
  };

  const handleOpenInvoiceModal = (po: PoRow) => {
    setInvoicePo(po);
    setInvoiceNo(po.invoice_no || '');
    setInvoiceDate(po.invoice_date || new Date().toISOString().split('T')[0]);
    setGrnQtyInput(String(po.grn_received_qty ?? po.received_qty ?? 0));
    setInvoicedQty(String(po.invoiced_qty || po.grn_received_qty || po.received_qty || 0));
  };

  const handleSaveInvoiceMatch = async (e: React.FormEvent) => {
    if (!invoicePo) return;
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const { error } = await supabase
      .from('purchase_orders')
      .update({
        grn_received_qty: parseFloat(grnQtyInput) || 0,
        invoiced_qty: parseFloat(invoicedQty) || 0,
        invoice_no: invoiceNo.trim().toUpperCase() || null,
        invoice_date: invoiceDate || null,
      })
      .eq('id', invoicePo.id);

    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setInvoicePo(null);
    loadData();
  };

  const handleDeletePo = async (id: string) => {
    if (!confirm('Delete this Purchase Order?')) return;
    const { error } = await supabase.from('purchase_orders').delete().eq('id', id);
    if (error) setErrorMsg(error.message);
    else loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Purchase Orders (PO)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            HSN/SAC &amp; freight split, tiered approval workflow, 3-Way Match audit, Short-Close control, and A4 PDF print view.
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
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Create PO
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* PO Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">PO No / RFQ</th>
                <th className="px-4 py-3">Vendor &amp; Site</th>
                <th className="px-4 py-3">Material / HSN</th>
                <th className="px-4 py-3 text-right">Qty / Rate</th>
                <th className="px-4 py-3 text-right">Total (incl. GST)</th>
                <th className="px-4 py-3">3-Way Match</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Loading Purchase Orders...
                  </td>
                </tr>
              ) : pos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    No Purchase Orders created yet. Click <strong>&ldquo;Create PO&rdquo;</strong> to issue your first order.
                  </td>
                </tr>
              ) : (
                pos.map((po) => {
                  const extraCharges =
                    (po.freight_charges || 0) +
                    (po.packing_charges || 0) +
                    (po.loading_charges || 0);
                  const match = getThreeWayMatchStatus(po);
                  const grnQty = po.grn_received_qty ?? po.received_qty ?? 0;

                  return (
                    <tr key={po.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900">
                          {po.po_no || po.id.slice(0, 8).toUpperCase()}
                        </div>
                        <div className="text-xs text-slate-500">
                          {po.po_date} {po.rfq_ref_no ? `• ${po.rfq_ref_no}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{po.vendor_name}</div>
                        <div className="text-xs text-slate-500">
                          {po.project_site} {po.wbs_code ? `(${po.wbs_code})` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{po.material_name}</div>
                        <div className="font-mono text-xs text-slate-500">
                          HSN: {po.hsn_code || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-semibold text-slate-900">
                          {po.quantity} {po.uom}
                        </div>
                        <div className="text-xs text-slate-500">
                          @ {formatINR(po.unit_rate)} (+{po.gst_percent}% GST)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-bold text-slate-900">
                          {formatINR(po.total_amount)}
                        </div>
                        {extraCharges > 0 && (
                          <div className="text-[11px] text-slate-500">
                            incl. {formatINR(extraCharges)} F/P/L
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${match.cls}`}>
                          {match.label}
                        </span>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                          PO:{po.quantity} | GRN:{grnQty} | INV:{po.invoiced_qty ?? 0}
                        </div>
                        {po.invoice_no && (
                          <div className="text-[10px] text-slate-600">
                            Bill: {po.invoice_no}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                            po.status === 'APPROVED'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                              : po.status === 'SHORT_CLOSED'
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-blue-300 bg-blue-50 text-blue-700'
                          }`}
                        >
                          {po.status}
                        </span>
                        {po.is_short_closed && (
                          <div className="mt-0.5 text-[10px] text-amber-700">
                            Closed: {po.short_close_qty} {po.uom}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <Link
                            href={`/po/print/${po.id}`}
                            title="Print A4 PO"
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print
                          </Link>
                          <button
                            onClick={() => handleOpenInvoiceModal(po)}
                            title="Record Vendor Invoice / 3-Way Match"
                            className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            <ReceiptText className="h-3.5 w-3.5" />
                            Match
                          </button>
                          {po.status !== 'APPROVED' && po.status !== 'SHORT_CLOSED' && (
                            <button
                              onClick={() => handleApprovePo(po)}
                              title="Approve PO"
                              className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                          )}
                          {po.status !== 'SHORT_CLOSED' && (
                            <button
                              onClick={() => handleOpenShortClose(po)}
                              title="Short-Close Balance Qty"
                              className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Close
                            </button>
                          )}
                          <button
                            onClick={() => handleDeletePo(po.id)}
                            title="Delete PO"
                            className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create PO Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Create Purchase Order (PO)</h2>
              <button type="button" onClick={() => setShowCreateModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePo} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    PO No (Auto)
                  </label>
                  <input
                    readOnly
                    value={formData.po_no}
                    className="w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    PO Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={formData.po_date}
                    onChange={(e) => setFormData({ ...formData, po_date: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Link Awarded RFQ
                  </label>
                  <select
                    value={formData.rfq_ref_no}
                    onChange={(e) => handleRfqSelect(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Optional RFQ --</option>
                    {awardedRfqs.map((r) => (
                      <option key={r.id} value={r.rfq_no}>
                        {r.rfq_no} — {r.awarded_vendor || r.material_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Project / Site *
                  </label>
                  <select
                    required
                    value={formData.project_site}
                    onChange={(e) => setFormData({ ...formData, project_site: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Select Project --</option>
                    {projects.map((p) => (
                      <option key={p.id || p.name} value={p.name}>
                        {p.code ? `${p.code} — ${p.name}` : p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    WBS Code
                  </label>
                  <input
                    placeholder="PRJ-01.01"
                    value={formData.wbs_code}
                    onChange={(e) => setFormData({ ...formData, wbs_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Vendor Name *
                  </label>
                  <input
                    required
                    placeholder="e.g. Shree Cement Ltd."
                    value={formData.vendor_name}
                    onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Vendor GSTIN
                  </label>
                  <input
                    placeholder="10AAAAA0000A1Z5"
                    value={formData.vendor_gstin}
                    onChange={(e) => setFormData({ ...formData, vendor_gstin: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Material Description *
                  </label>
                  <input
                    required
                    placeholder="e.g. OPC 53 Grade Cement"
                    value={formData.material_name}
                    onChange={(e) => setFormData({ ...formData, material_name: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    HSN / SAC Code
                  </label>
                  <input
                    placeholder="e.g. 2523"
                    value={formData.hsn_code}
                    onChange={(e) => setFormData({ ...formData, hsn_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Qty *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    UOM
                  </label>
                  <input
                    value={formData.uom}
                    onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Rate (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.unit_rate}
                    onChange={(e) => setFormData({ ...formData, unit_rate: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    GST %
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.gst_percent}
                    onChange={(e) => setFormData({ ...formData, gst_percent: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Freight, Packing & Loading Split */}
              <div className="grid grid-cols-3 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Freight (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.freight_charges}
                    onChange={(e) => setFormData({ ...formData, freight_charges: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Packing (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.packing_charges}
                    onChange={(e) => setFormData({ ...formData, packing_charges: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Loading (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.loading_charges}
                    onChange={(e) => setFormData({ ...formData, loading_charges: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  placeholder="Payment Terms (e.g. 30 Days Credit)"
                  value={formData.payment_terms}
                  onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Remarks (Optional)"
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {/* Live Calculation Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs">
                <div>
                  <span className="text-indigo-800">Approval Authority: </span>
                  <strong className="text-indigo-950">{getApprovalLevel(grandTotal)}</strong>
                </div>
                <div className="text-right">
                  <span className="text-indigo-800">Grand Total: </span>
                  <strong className="text-base font-black text-indigo-950">
                    {formatINR(grandTotal)}
                  </strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  {saving ? 'Saving...' : 'Create PO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Built-in 3-Way Match / Record Vendor Invoice Modal */}
      {invoicePo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-indigo-900 px-5 py-3 text-white">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-indigo-200" />
                <h2 className="text-sm font-semibold">
                  3-Way Match — {invoicePo.po_no || invoicePo.id.slice(0, 8)}
                </h2>
              </div>
              <button type="button" onClick={() => setInvoicePo(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveInvoiceMatch} className="space-y-4 p-5">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  Vendor: <strong>{invoicePo.vendor_name}</strong>
                </div>
                <div>
                  PO Ordered Qty: <strong>{invoicePo.quantity} {invoicePo.uom}</strong>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    GRN Received Qty
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={grnQtyInput}
                    onChange={(e) => setGrnQtyInput(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Vendor Invoice Qty
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={invoicedQty}
                    onChange={(e) => setInvoicedQty(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Invoice No
                  </label>
                  <input
                    placeholder="INV-2026-101"
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setInvoicePo(null)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
                >
                  {saving ? 'Updating...' : 'Save Match'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Built-in Short-Close Modal */}
      {shortClosePo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <div className="flex items-center gap-2">
                <Ban className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-semibold">
                  Short-Close PO — {shortClosePo.po_no || shortClosePo.id.slice(0, 8)}
                </h2>
              </div>
              <button type="button" onClick={() => setShortClosePo(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmShortClose} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-500">Ordered Qty</span>
                  <div className="font-bold text-slate-900">
                    {shortClosePo.quantity} {shortClosePo.uom}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Received Qty</span>
                  <div className="font-bold text-emerald-700">
                    {shortClosePo.grn_received_qty ?? shortClosePo.received_qty ?? 0} {shortClosePo.uom}
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Balance Qty to Cancel *
                </label>
                <input
                  required
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={shortCloseQty}
                  onChange={(e) => setShortCloseQty(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Short-Close Reason *
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="e.g. Site work completed, remaining qty not required."
                  value={shortCloseReason}
                  onChange={(e) => setShortCloseReason(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShortClosePo(null)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  {saving ? 'Closing...' : 'Confirm Short-Close'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}