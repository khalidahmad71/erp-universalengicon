'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, Printer } from 'lucide-react';

interface PoRecord {
  id: string;
  po_no?: string;
  po_number?: string;
  po_date?: string;
  created_at?: string;
  vendor_name?: string;
  vendor_address?: string;
  vendor_gstin?: string;
  vendor_contact?: string;
  project_site?: string;
  project_name?: string;
  delivery_address?: string;
  wbs_code?: string;
  rfq_ref_no?: string;
  material_name?: string;
  item_name?: string;
  hsn_code?: string;
  quantity?: number;
  qty?: number;
  uom?: string;
  unit?: string;
  rate?: number;
  unit_rate?: number;
  gst_percent?: number;
  freight_charges?: number;
  total_amount?: number;
  grand_total?: number;
  payment_terms?: string;
  status?: string;
  approved_by?: string;
  remarks?: string;
}

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

export default function PoPrintPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const poId = String(params?.id || '');

  const [po, setPo] = useState<PoRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const loadPo = async () => {
      if (!poId) return;
      setLoading(true);
      setErrorMsg('');
      const { data, error } = await supabase
        .from('purchase_orders')
        .select('*')
        .eq('id', poId)
        .single();

      if (error) setErrorMsg(error.message);
      else setPo(data as PoRecord);
      setLoading(false);
    };
    loadPo();
  }, [poId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-600">
        Loading Purchase Order...
      </div>
    );
  }

  if (errorMsg || !po) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6">
        <p className="rounded border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
          {errorMsg || 'Purchase Order not found.'}
        </p>
        <button
          onClick={() => router.back()}
          className="rounded bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Go Back
        </button>
      </div>
    );
  }

  const poNo = po.po_no || po.po_number || po.id.slice(0, 8).toUpperCase();
  const poDate = po.po_date || (po.created_at ? po.created_at.split('T')[0] : new Date().toISOString().split('T')[0]);
  const qty = Number(po.quantity ?? po.qty ?? 0);
  const rate = Number(po.unit_rate ?? po.rate ?? 0);
  const gstPercent = Number(po.gst_percent ?? 18);
  const freight = Number(po.freight_charges ?? 0);
  const taxableAmount = qty * rate;
  const gstAmount = (taxableAmount * gstPercent) / 100;
  const grandTotal = Number(po.grand_total ?? po.total_amount ?? taxableAmount + gstAmount + freight);

  return (
    <div className="min-h-screen bg-slate-200 p-4 print:bg-white print:p-0">
      {/* Action Toolbar (Hidden in Print) */}
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between print:hidden">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to PO List
        </button>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Printer className="h-4 w-4" />
          Print / Save A4 PDF
        </button>
      </div>

      {/* A4 Sheet */}
      <div className="mx-auto w-full max-w-[210mm] min-h-[297mm] bg-white p-8 shadow-lg print:shadow-none print:p-6">
        {/* Letterhead Header */}
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-slate-900 text-lg font-black text-white">
              UE
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-slate-900">
                UNIVERSAL ENGICON PVT. LTD.
              </h1>
              <p className="text-xs font-medium text-slate-600">
                Civil Construction, Infrastructure &amp; Real Estate
              </p>
              <p className="text-[11px] text-slate-500">
                Patna, Bihar, India • Email: khalidahmad@universalengicon.com
              </p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-lg font-extrabold uppercase tracking-wider text-slate-900">
              PURCHASE ORDER
            </h2>
            <p className="font-mono text-xs font-bold text-slate-700">{poNo}</p>
            <p className="text-xs text-slate-500">Date: {poDate}</p>
            {po.rfq_ref_no && (
              <p className="text-[11px] font-semibold text-indigo-700">
                RFQ Ref: {po.rfq_ref_no}
              </p>
            )}
          </div>
        </div>

        {/* Vendor & Delivery Address Boxes */}
        <div className="mt-5 grid grid-cols-2 gap-4 text-xs">
          <div className="rounded border border-slate-300 p-3">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Vendor / Supplier Details
            </div>
            <div className="text-sm font-bold text-slate-900">
              {po.vendor_name || 'Vendor Name'}
            </div>
            {po.vendor_address && <div className="mt-0.5 text-slate-700">{po.vendor_address}</div>}
            {po.vendor_contact && <div className="mt-0.5 text-slate-700">Contact: {po.vendor_contact}</div>}
            {po.vendor_gstin && (
              <div className="mt-1 font-mono font-semibold text-slate-800">
                GSTIN: {po.vendor_gstin}
              </div>
            )}
          </div>

          <div className="rounded border border-slate-300 p-3">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Deliver To / Project Site
            </div>
            <div className="text-sm font-bold text-slate-900">
              {po.project_site || po.project_name || 'Project Site'}
            </div>
            {po.delivery_address && <div className="mt-0.5 text-slate-700">{po.delivery_address}</div>}
            {po.wbs_code && (
              <div className="mt-1 font-mono text-xs text-slate-700">
                WBS Code: <strong>{po.wbs_code}</strong>
              </div>
            )}
            <div className="mt-1 text-slate-700">
              Status: <strong className="uppercase">{po.status || 'APPROVED'}</strong>
            </div>
          </div>
        </div>

        {/* Items Table */}
        <table className="mt-6 w-full border-collapse border border-slate-300 text-xs">
          <thead>
            <tr className="bg-slate-900 text-left text-[11px] uppercase text-white">
              <th className="border border-slate-300 px-3 py-2">#</th>
              <th className="border border-slate-300 px-3 py-2">Material Description</th>
              <th className="border border-slate-300 px-3 py-2">HSN/SAC</th>
              <th className="border border-slate-300 px-3 py-2 text-right">Qty</th>
              <th className="border border-slate-300 px-3 py-2">UOM</th>
              <th className="border border-slate-300 px-3 py-2 text-right">Rate (₹)</th>
              <th className="border border-slate-300 px-3 py-2 text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 px-3 py-2.5">1</td>
              <td className="border border-slate-300 px-3 py-2.5 font-semibold text-slate-900">
                {po.material_name || po.item_name || 'Material Item'}
              </td>
              <td className="border border-slate-300 px-3 py-2.5 font-mono">
                {po.hsn_code || '—'}
              </td>
              <td className="border border-slate-300 px-3 py-2.5 text-right font-semibold">
                {qty}
              </td>
              <td className="border border-slate-300 px-3 py-2.5 uppercase">
                {po.uom || po.unit || 'NOS'}
              </td>
              <td className="border border-slate-300 px-3 py-2.5 text-right">
                {formatINR(rate)}
              </td>
              <td className="border border-slate-300 px-3 py-2.5 text-right font-semibold">
                {formatINR(taxableAmount)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Totals Breakdown */}
        <div className="mt-4 flex justify-end">
          <div className="w-72 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Taxable Subtotal</span>
              <span className="font-semibold">{formatINR(taxableAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">GST ({gstPercent}%)</span>
              <span className="font-semibold">{formatINR(gstAmount)}</span>
            </div>
            {freight > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Freight / Packing</span>
                <span className="font-semibold">{formatINR(freight)}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-sm font-black text-slate-900">
              <span>Grand Total</span>
              <span>{formatINR(grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* Terms & Conditions */}
        <div className="mt-8 rounded border border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-700">
          <h3 className="mb-1.5 font-bold uppercase text-slate-900">
            Terms &amp; Conditions
          </h3>
          <ul className="list-disc space-y-1 pl-4">
            <li>Payment Terms: {po.payment_terms || '30 Days from GRN &amp; Invoice Verification'}.</li>
            <li>All materials must match approved specifications and quality standards; rejected lots will be returned at vendor&apos;s cost.</li>
            <li>Please quote PO No <strong>{poNo}</strong> on all delivery challans, E-Way bills, and tax invoices.</li>
            {po.remarks && <li>Remarks: {po.remarks}</li>}
          </ul>
        </div>

        {/* Signature Block */}
        <div className="mt-16 grid grid-cols-2 gap-8 text-xs">
          <div>
            <div className="h-12 border-b border-slate-400" />
            <p className="mt-1 font-semibold text-slate-700">
              Vendor Acceptance (Seal &amp; Sign)
            </p>
          </div>
          <div className="text-right">
            <div className="h-12 border-b border-slate-400" />
            <p className="mt-1 font-bold text-slate-900">
              For UNIVERSAL ENGICON PVT. LTD.
            </p>
            <p className="text-[11px] text-slate-500">
              {po.approved_by || 'Authorized Signatory / MD'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}