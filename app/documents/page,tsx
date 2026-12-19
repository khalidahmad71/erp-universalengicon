'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  FileText,
  Printer,
  ShoppingCart,
  Briefcase,
  Building2,
  RefreshCw,
} from 'lucide-react';

type DocType = 'PO' | 'WO' | 'RECEIPT';

interface PoRecord {
  id: string | number;
  po_number?: string;
  vendor_name?: string;
  vendor_gstin?: string;
  project_name?: string;
  total_amount?: number;
  created_at?: string;
  status?: string;
  notes?: string;
}

interface WoRecord {
  id: string;
  wo_number?: string;
  project_name?: string;
  subcontractor_name?: string;
  subcontractor_gstin?: string;
  subcontractor_pan?: string;
  scope_of_work?: string;
  contract_value?: number;
  gst_pct?: number;
  total_wo_value?: number;
  retention_pct?: number;
  mob_advance_pct?: number;
  start_date?: string;
  completion_date?: string;
}

interface ReceiptRecord {
  id: string | number;
  receipt_no?: string;
  project_name?: string;
  unit_no?: string;
  customer_name?: string;
  amount?: number;
  payment_mode?: string;
  payment_date?: string;
  reference_no?: string;
}

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

const formatDate = (d?: string) => {
  if (!d) return new Date().toLocaleDateString('en-IN');
  const parsed = new Date(d);
  return isNaN(parsed.getTime()) ? d : parsed.toLocaleDateString('en-IN');
};

export default function DocumentCenterPage() {
  const supabase = createClient();

  const [docType, setDocType] = useState<DocType>('PO');
  const [loading, setLoading] = useState(true);

  const [pos, setPos] = useState<PoRecord[]>([]);
  const [wos, setWos] = useState<WoRecord[]>([]);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');

  const [companyInfo] = useState({
    name: 'UNIVERSAL ENGICON PRIVATE LIMITED',
    tagline: 'Civil Construction • Infrastructure • Real Estate Development',
    address: 'Patna, Bihar, India',
    email: 'khalidahmad@universalengicon.com',
    gstin: '10XXXXXXXXX1Z5',
  });

  const loadRecords = async () => {
    setLoading(true);
    try {
      const [poRes, woRes, recRes] = await Promise.all([
        supabase.from('purchase_orders').select('*').order('created_at', { ascending: false }).limit(25),
        supabase.from('epc_subcontracts').select('*').order('created_at', { ascending: false }).limit(25),
        supabase.from('customer_receipts').select('*').order('created_at', { ascending: false }).limit(25),
      ]);

      const poList = Array.isArray(poRes.data) ? (poRes.data as PoRecord[]) : [];
      const woList = Array.isArray(woRes.data) ? (woRes.data as WoRecord[]) : [];
      const recList = Array.isArray(recRes.data) ? (recRes.data as ReceiptRecord[]) : [];

      setPos(poList);
      setWos(woList);
      setReceipts(recList);

      if (docType === 'PO' && poList[0]) setSelectedId(String(poList[0].id));
      if (docType === 'WO' && woList[0]) setSelectedId(String(woList[0].id));
      if (docType === 'RECEIPT' && recList[0]) setSelectedId(String(recList[0].id));
    } catch {
      // Keep empty gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const handleTypeSwitch = (next: DocType) => {
    setDocType(next);
    if (next === 'PO') setSelectedId(pos[0] ? String(pos[0].id) : '');
    if (next === 'WO') setSelectedId(wos[0] ? String(wos[0].id) : '');
    if (next === 'RECEIPT') setSelectedId(receipts[0] ? String(receipts[0].id) : '');
  };

  const activePo = pos.find((p) => String(p.id) === selectedId);
  const activeWo = wos.find((w) => String(w.id) === selectedId);
  const activeReceipt = receipts.find((r) => String(r.id) === selectedId);

  const docTitle =
    docType === 'PO'
      ? 'GST PURCHASE ORDER (PO)'
      : docType === 'WO'
        ? 'SUB-CONTRACTOR WORK ORDER (WO)'
        : 'PAYMENT RECEIPT & ALLOTMENT CONFIRMATION';

  return (
    <div className="min-h-screen bg-[#f4f7fb] p-5 text-slate-900 lg:p-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Control Bar (Hidden in Print) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] print:hidden">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-indigo-600 uppercase">
                <FileText className="h-3.5 w-3.5" />
                Automated Document Center
              </div>
              <h1 className="mt-1 text-xl font-extrabold text-slate-900">
                Official A4 Letterhead PDF &amp; Print Studio
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadRecords}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Sync Live Data
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-indigo-700 hover:to-slate-900 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                Print / Save as PDF
              </button>
            </div>
          </div>

          {/* Template Tabs */}
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => handleTypeSwitch('PO')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                docType === 'PO'
                  ? 'border-indigo-700 bg-indigo-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              GST Purchase Order ({pos.length})
            </button>

            <button
              type="button"
              onClick={() => handleTypeSwitch('WO')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                docType === 'WO'
                  ? 'border-indigo-700 bg-indigo-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              Sub-Contract Work Order ({wos.length})
            </button>

            <button
              type="button"
              onClick={() => handleTypeSwitch('RECEIPT')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                docType === 'RECEIPT'
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Real Estate Receipt ({receipts.length})
            </button>

            {/* Record Selector */}
            <div className="ml-auto min-w-[240px]">
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-600 focus:outline-none"
              >
                {docType === 'PO' &&
                  (pos.length === 0 ? (
                    <option value="">No POs found (Preview Mode)</option>
                  ) : (
                    pos.map((p) => (
                      <option key={String(p.id)} value={String(p.id)}>
                        {p.po_number || `PO #${p.id}`} — {p.vendor_name || 'Vendor'}
                      </option>
                    ))
                  ))}

                {docType === 'WO' &&
                  (wos.length === 0 ? (
                    <option value="">No WOs found (Preview Mode)</option>
                  ) : (
                    wos.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.wo_number || w.id} — {w.subcontractor_name || 'Contractor'}
                      </option>
                    ))
                  ))}

                {docType === 'RECEIPT' &&
                  (receipts.length === 0 ? (
                    <option value="">No Receipts found (Preview Mode)</option>
                  ) : (
                    receipts.map((r) => (
                      <option key={String(r.id)} value={String(r.id)}>
                        {r.receipt_no || `REC #${r.id}`} — {r.customer_name || 'Customer'}
                      </option>
                    ))
                  ))}
              </select>
            </div>
          </div>
        </div>

        {/* Printable A4 Letterhead Sheet */}
        <article className="mx-auto min-h-[260mm] w-full max-w-[210mm] rounded-2xl border border-slate-300 bg-white p-8 shadow-lg sm:p-12 print:min-h-0 print:max-w-none print:rounded-none print:border-0 print:p-6 print:shadow-none">
          {/* Corporate Letterhead Header */}
          <header className="flex flex-col justify-between gap-4 border-b-4 border-slate-900 pb-5 sm:flex-row sm:items-start">
            <div>
              <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
                {companyInfo.name}
              </h2>
              <p className="mt-1 text-xs font-bold tracking-wider text-indigo-700 uppercase">
                {companyInfo.tagline}
              </p>
              <p className="mt-1.5 text-xs text-slate-600">
                {companyInfo.address} • Email: {companyInfo.email}
              </p>
            </div>

            <div className="text-left text-xs sm:text-right">
              <div className="inline-block rounded-md bg-slate-900 px-3 py-1 font-extrabold tracking-wider text-white uppercase">
                {docTitle}
              </div>
              <p className="mt-2 font-mono text-[11px] font-bold text-slate-700">
                GSTIN: {companyInfo.gstin}
              </p>
              <p className="text-[11px] text-slate-500">
                Printed On: {new Date().toLocaleDateString('en-IN')}
              </p>
            </div>
          </header>

          {/* Document Body */}
          <div className="mt-7 space-y-6 text-xs text-slate-800">
            {/* PO Template */}
            {docType === 'PO' && (
              <>
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      To Vendor / Supplier
                    </p>
                    <p className="mt-1 text-sm font-black text-slate-950">
                      {activePo?.vendor_name || 'Sample Vendor Pvt Ltd'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                      GSTIN: {activePo?.vendor_gstin || '—'}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      Order Reference
                    </p>
                    <p className="mt-1 font-mono text-sm font-black text-indigo-800">
                      {activePo?.po_number || 'UEPL/PO/2026-27/001'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Date: {formatDate(activePo?.created_at)} • Project: {activePo?.project_name || '—'}
                    </p>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-left text-[10px] font-bold tracking-wider text-white uppercase">
                      <th className="border border-slate-300 px-3 py-2">Sl</th>
                      <th className="border border-slate-300 px-3 py-2">Description of Material / Scope</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">Status</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">Total Value (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 px-3 py-3">1</td>
                      <td className="border border-slate-300 px-3 py-3 font-semibold">
                        Supply of materials as per approved MR / BOQ specification for{' '}
                        {activePo?.project_name || 'assigned project site'}.
                        {activePo?.notes ? ` (${activePo.notes})` : ''}
                      </td>
                      <td className="border border-slate-300 px-3 py-3 text-right font-bold">
                        {activePo?.status || 'ISSUED'}
                      </td>
                      <td className="border border-slate-300 px-3 py-3 text-right font-black text-slate-950">
                        {formatINR(Number(activePo?.total_amount || 0))}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="rounded-lg border border-slate-200 p-4 text-[11px] leading-relaxed text-slate-600">
                  <p className="mb-1 font-bold text-slate-900 uppercase">Standard PO Terms &amp; Conditions:</p>
                  <ul className="list-disc space-y-0.5 pl-4">
                    <li>All invoices must quote the exact PO Number and Universal Engicon Pvt Ltd GSTIN.</li>
                    <li>Material must be accompanied by Delivery Challan, Test Certificate (where applicable) &amp; e-Way Bill.</li>
                    <li>Payment will be released as per agreed credit terms after GRN verification at site store.</li>
                  </ul>
                </div>
              </>
            )}

            {/* WO Template */}
            {docType === 'WO' && (
              <>
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      To Sub-Contractor / Agency
                    </p>
                    <p className="mt-1 text-sm font-black text-slate-950">
                      {activeWo?.subcontractor_name || 'Sample Infra Contractors'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                      GSTIN: {activeWo?.subcontractor_gstin || '—'} • PAN: {activeWo?.subcontractor_pan || '—'}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      Work Order Reference
                    </p>
                    <p className="mt-1 font-mono text-sm font-black text-indigo-800">
                      {activeWo?.wo_number || 'UEPL/EPC/WO/2026-27/001'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Project: {activeWo?.project_name || '—'}
                    </p>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-left text-[10px] font-bold tracking-wider text-white uppercase">
                      <th className="border border-slate-300 px-3 py-2">Scope of Work</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">Basic Value</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">GST %</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">Gross WO Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 px-3 py-3 font-semibold">
                        {activeWo?.scope_of_work || 'Execution of civil & infrastructure works as per BOQ.'}
                      </td>
                      <td className="border border-slate-300 px-3 py-3 text-right font-semibold">
                        {formatINR(Number(activeWo?.contract_value || 0))}
                      </td>
                      <td className="border border-slate-300 px-3 py-3 text-right">
                        {activeWo?.gst_pct ?? 18}%
                      </td>
                      <td className="border border-slate-300 px-3 py-3 text-right font-black text-slate-950">
                        {formatINR(Number(activeWo?.total_wo_value || activeWo?.contract_value || 0))}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] font-semibold">
                  <div>Retention: <span className="font-bold text-slate-900">{activeWo?.retention_pct ?? 5}%</span></div>
                  <div>Mob. Advance: <span className="font-bold text-slate-900">{activeWo?.mob_advance_pct ?? 0}%</span></div>
                  <div>Timeline: <span className="font-bold text-slate-900">{activeWo?.start_date || '—'} → {activeWo?.completion_date || '—'}</span></div>
                </div>
              </>
            )}

            {/* Real Estate Receipt Template */}
            {docType === 'RECEIPT' && (
              <>
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-teal-200 bg-teal-50/40 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-bold tracking-wider text-teal-800 uppercase">
                      Received With Thanks From
                    </p>
                    <p className="mt-1 text-sm font-black text-slate-950">
                      {activeReceipt?.customer_name || 'Sample Allottee Name'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Project: {activeReceipt?.project_name || '—'} • Unit No:{' '}
                      <span className="font-bold text-slate-900">{activeReceipt?.unit_no || '—'}</span>
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[10px] font-bold tracking-wider text-teal-800 uppercase">
                      Receipt Reference
                    </p>
                    <p className="mt-1 font-mono text-sm font-black text-teal-800">
                      {activeReceipt?.receipt_no || 'UEPL/RCPT/2026-27/001'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Date: {formatDate(activeReceipt?.payment_date)}
                    </p>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-left text-[10px] font-bold tracking-wider text-white uppercase">
                      <th className="border border-slate-300 px-3 py-2">Payment Mode</th>
                      <th className="border border-slate-300 px-3 py-2">Instrument / UTR Reference</th>
                      <th className="border border-slate-300 px-3 py-2 text-right">Amount Received (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 px-3 py-3 font-semibold">
                        {activeReceipt?.payment_mode || 'RTGS / NEFT / Cheque'}
                      </td>
                      <td className="border border-slate-300 px-3 py-3 font-mono">
                        {activeReceipt?.reference_no || '—'}
                      </td>
                      <td className="border border-slate-300 px-3 py-3 text-right text-sm font-black text-teal-800">
                        {formatINR(Number(activeReceipt?.amount || 0))}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <p className="text-[11px] text-slate-600">
                  * This receipt is subject to realization of cheque / bank credit confirmation.
                  Allocation and demand schedules remain governed by the executed Allotment Letter / Builder-Buyer Agreement.
                </p>
              </>
            )}
          </div>

          {/* 3-Column Signature Block */}
          <footer className="mt-20 grid grid-cols-3 gap-6 border-t-2 border-slate-900 pt-10 text-center text-[11px] font-extrabold text-slate-800 uppercase">
            <div>
              <div className="mb-1 text-[10px] font-medium text-slate-400">(Signature &amp; Date)</div>
              Prepared By
              <div className="text-[10px] font-semibold text-slate-500">
                {docType === 'PO'
                  ? 'Purchase Officer'
                  : docType === 'WO'
                    ? 'Contracts Engineer'
                    : 'Accounts Executive'}
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium text-slate-400">(Signature &amp; Date)</div>
              Verified By
              <div className="text-[10px] font-semibold text-slate-500">
                {docType === 'PO'
                  ? 'Purchase Manager / VP'
                  : docType === 'WO'
                    ? 'Project Head / GM'
                    : 'Finance Manager'}
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium text-slate-400">(Company Seal &amp; Sign)</div>
              Authorized Signatory
              <div className="text-[10px] font-semibold text-slate-500">
                Managing Director • UEPL
              </div>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}