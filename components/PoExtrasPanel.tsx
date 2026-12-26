'use client';

import React, { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { CheckCircle2, QrCode, Save, Truck, Scale } from 'lucide-react';

export interface PoExtrasData {
  id: string;
  po_number: string;
  cs_ref_no?: string | null;
  cs_l1_vendor?: string | null;
  cs_l1_amount?: number | null;
  cs_l2_vendor?: string | null;
  cs_l2_amount?: number | null;
  cs_l3_vendor?: string | null;
  cs_l3_amount?: number | null;
  non_l1_justification?: string | null;
  billing_gstin?: string | null;
  shipping_gstin?: string | null;
  shipping_pincode?: string | null;
  transporter_name?: string | null;
  site_contact_name?: string | null;
  site_contact_phone?: string | null;
  eway_bill_required?: boolean | null;
  qr_verify_code?: string | null;
  vendor_ack_status?: 'PENDING_SEND' | 'SENT' | 'ACCEPTED' | 'DISPATCHED' | null;
  vendor_ack_date?: string | null;
  vendor_ack_remarks?: string | null;
}

interface Props {
  po: PoExtrasData;
  onUpdated?: () => void;
}

export function PoQrVerificationStamp({
  poNumber,
  verifyCode,
}: {
  poNumber: string;
  verifyCode?: string | null;
}) {
  const token = verifyCode || `${poNumber}-VERIFIED`;
  const verifyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/po/print/${encodeURIComponent(poNumber)}?v=${encodeURIComponent(token)}`
      : `https://erp-universalengicon.vercel.app/po/print/${encodeURIComponent(poNumber)}`;

  // External lightweight QR image generator (no extra npm package required)
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(verifyUrl)}`;

  return (
    <div className="inline-flex items-center gap-3 rounded-lg border-2 border-slate-900 bg-white p-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qrSrc} alt="PO QR Verification" className="h-20 w-20 rounded border border-slate-200" />
      <div className="text-[11px] leading-snug text-slate-800">
        <div className="flex items-center gap-1 font-extrabold uppercase text-slate-950">
          <QrCode className="h-3.5 w-3.5" /> Scan to Verify PO
        </div>
        <div className="font-mono font-bold">{poNumber}</div>
        <div className="text-[10px] text-slate-500">Token: {token}</div>
      </div>
    </div>
  );
}

export default function PoExtrasPanel({ po, onUpdated }: Props) {
  const supabase = createClient();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    cs_ref_no: po.cs_ref_no || '',
    cs_l1_vendor: po.cs_l1_vendor || '',
    cs_l1_amount: po.cs_l1_amount ? String(po.cs_l1_amount) : '',
    cs_l2_vendor: po.cs_l2_vendor || '',
    cs_l2_amount: po.cs_l2_amount ? String(po.cs_l2_amount) : '',
    cs_l3_vendor: po.cs_l3_vendor || '',
    cs_l3_amount: po.cs_l3_amount ? String(po.cs_l3_amount) : '',
    non_l1_justification: po.non_l1_justification || '',
    billing_gstin: po.billing_gstin || '',
    shipping_gstin: po.shipping_gstin || '',
    shipping_pincode: po.shipping_pincode || '',
    transporter_name: po.transporter_name || '',
    site_contact_name: po.site_contact_name || '',
    site_contact_phone: po.site_contact_phone || '',
    eway_bill_required: Boolean(po.eway_bill_required),
    vendor_ack_status: po.vendor_ack_status || 'PENDING_SEND',
    vendor_ack_remarks: po.vendor_ack_remarks || '',
  });

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    const qrToken = po.qr_verify_code || `UEPL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const { error } = await supabase
      .from('purchase_orders')
      .update({
        cs_ref_no: form.cs_ref_no.trim() || null,
        cs_l1_vendor: form.cs_l1_vendor.trim() || null,
        cs_l1_amount: form.cs_l1_amount ? Number(form.cs_l1_amount) : null,
        cs_l2_vendor: form.cs_l2_vendor.trim() || null,
        cs_l2_amount: form.cs_l2_amount ? Number(form.cs_l2_amount) : null,
        cs_l3_vendor: form.cs_l3_vendor.trim() || null,
        cs_l3_amount: form.cs_l3_amount ? Number(form.cs_l3_amount) : null,
        non_l1_justification: form.non_l1_justification.trim() || null,
        billing_gstin: form.billing_gstin.trim().toUpperCase() || null,
        shipping_gstin: form.shipping_gstin.trim().toUpperCase() || null,
        shipping_pincode: form.shipping_pincode.trim() || null,
        transporter_name: form.transporter_name.trim() || null,
        site_contact_name: form.site_contact_name.trim() || null,
        site_contact_phone: form.site_contact_phone.trim() || null,
        eway_bill_required: form.eway_bill_required,
        qr_verify_code: qrToken,
        vendor_ack_status: form.vendor_ack_status,
        vendor_ack_date:
          form.vendor_ack_status === 'ACCEPTED' || form.vendor_ack_status === 'DISPATCHED'
            ? new Date().toISOString()
            : po.vendor_ack_date || null,
        vendor_ack_remarks: form.vendor_ack_remarks.trim() || null,
      })
      .eq('id', po.id);

    setSaving(false);
    if (error) {
      setMsg(`Error: ${error.message}`);
      return;
    }
    setMsg('PO compliance & dispatch details saved.');
    onUpdated?.();
  };

  return (
    <div className="space-y-4 rounded-xl border-2 border-slate-900 bg-white p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div className="font-extrabold uppercase tracking-wider text-slate-900">
          PO Compliance: Comparative Statement, GSTIN/Dispatch, Vendor Ack &amp; QR
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-extrabold text-amber-400 hover:bg-slate-800"
        >
          <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Details'}
        </button>
      </div>

      {msg && (
        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-slate-800">
          {msg}
        </div>
      )}

      {/* 1. Multi-Quote Comparative Statement */}
      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center gap-1.5 font-extrabold uppercase text-slate-800">
          <Scale className="h-4 w-4 text-blue-700" /> 1. Comparative Statement (L1 / L2 / L3)
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
          <input
            placeholder="CS Ref No"
            value={form.cs_ref_no}
            onChange={(e) => setForm({ ...form, cs_ref_no: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2 font-mono"
          />
          <input
            placeholder="L1 Vendor Name"
            value={form.cs_l1_vendor}
            onChange={(e) => setForm({ ...form, cs_l1_vendor: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2"
          />
          <input
            type="number"
            placeholder="L1 Amount (₹)"
            value={form.cs_l1_amount}
            onChange={(e) => setForm({ ...form, cs_l1_amount: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2 font-mono"
          />
          <input
            placeholder="L2 Vendor Name"
            value={form.cs_l2_vendor}
            onChange={(e) => setForm({ ...form, cs_l2_vendor: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2"
          />
          <input
            type="number"
            placeholder="L2 Amount (₹)"
            value={form.cs_l2_amount}
            onChange={(e) => setForm({ ...form, cs_l2_amount: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2 font-mono"
          />
          <input
            placeholder="L3 Vendor Name"
            value={form.cs_l3_vendor}
            onChange={(e) => setForm({ ...form, cs_l3_vendor: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2"
          />
          <input
            type="number"
            placeholder="L3 Amount (₹)"
            value={form.cs_l3_amount}
            onChange={(e) => setForm({ ...form, cs_l3_amount: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2 font-mono"
          />
          <input
            placeholder="Non-L1 Justification (if any)"
            value={form.non_l1_justification}
            onChange={(e) => setForm({ ...form, non_l1_justification: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2"
          />
        </div>
      </div>

      {/* 2. E-Way Bill, Transporter & GSTIN */}
      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center gap-1.5 font-extrabold uppercase text-slate-800">
          <Truck className="h-4 w-4 text-emerald-700" /> 2. E-Way Bill, Transporter &amp; GSTIN
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          <input
            placeholder="Billing GSTIN"
            value={form.billing_gstin}
            onChange={(e) => setForm({ ...form, billing_gstin: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2 font-mono uppercase"
          />
          <input
            placeholder="Shipping Site GSTIN"
            value={form.shipping_gstin}
            onChange={(e) => setForm({ ...form, shipping_gstin: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2 font-mono uppercase"
          />
          <input
            placeholder="Delivery Pin Code"
            value={form.shipping_pincode}
            onChange={(e) => setForm({ ...form, shipping_pincode: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2 font-mono"
          />
          <input
            placeholder="Transporter Name"
            value={form.transporter_name}
            onChange={(e) => setForm({ ...form, transporter_name: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2"
          />
          <input
            placeholder="Site Contact Engineer"
            value={form.site_contact_name}
            onChange={(e) => setForm({ ...form, site_contact_name: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2"
          />
          <input
            placeholder="Site Contact Phone"
            value={form.site_contact_phone}
            onChange={(e) => setForm({ ...form, site_contact_phone: e.target.value })}
            className="rounded border-2 border-slate-300 bg-white p-2 font-mono"
          />
        </div>
        <label className="inline-flex items-center gap-2 pt-1 font-bold text-slate-700">
          <input
            type="checkbox"
            checked={form.eway_bill_required}
            onChange={(e) => setForm({ ...form, eway_bill_required: e.target.checked })}
          />
          E-Way Bill Required for Dispatch
        </label>
      </div>

      {/* 3. Vendor Ack & QR Stamp */}
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3 md:flex-row md:items-center">
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-1.5 font-extrabold uppercase text-slate-800">
            <CheckCircle2 className="h-4 w-4 text-amber-700" /> 3. Vendor Acceptance Tracking
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <select
              value={form.vendor_ack_status}
              onChange={(e) =>
                setForm({
                  ...form,
                  vendor_ack_status: e.target.value as 'PENDING_SEND' | 'SENT' | 'ACCEPTED' | 'DISPATCHED',
                })
              }
              className="rounded border-2 border-slate-300 bg-white p-2 font-bold"
            >
              <option value="PENDING_SEND">Pending Send</option>
              <option value="SENT">Sent to Vendor</option>
              <option value="ACCEPTED">Accepted by Vendor</option>
              <option value="DISPATCHED">Dispatched</option>
            </select>
            <input
              placeholder="Vendor remarks / LR no"
              value={form.vendor_ack_remarks}
              onChange={(e) => setForm({ ...form, vendor_ack_remarks: e.target.value })}
              className="rounded border-2 border-slate-300 bg-white p-2"
            />
          </div>
        </div>

        <PoQrVerificationStamp poNumber={po.po_number} verifyCode={po.qr_verify_code} />
      </div>
    </div>
  );
}