'use client';

import React from 'react';

export interface PrintLineItem {
  description: string;
  unit?: string;
  quantity: number | string;
  rate: number | string;
  amount: number;
}

export interface OfficialPrintDocumentProps {
  docType?: string;
  documentTitle?: string;
  documentNumber?: string;
  documentDate?: string;
  projectName?: string;
  partyName?: string;
  partyAddress?: string;
  partyGstOrPan?: string;
  items?: PrintLineItem[];
  subTotal?: number;
  gstAmount?: number;
  tdsAmount?: number;
  retentionAmount?: number;
  grandTotal?: number;
  termsOrRemarks?: string;
  preparedBy?: string;
  approvedBy?: string;
  onClose?: () => void;
}

export default function OfficialPrintDocument({
  docType,
  documentTitle,
  documentNumber,
  documentDate,
  projectName,
  partyName,
  partyAddress,
  partyGstOrPan,
  items = [],
  subTotal = 0,
  gstAmount = 0,
  tdsAmount = 0,
  retentionAmount = 0,
  grandTotal = 0,
  termsOrRemarks,
  preparedBy,
  approvedBy,
  onClose,
}: OfficialPrintDocumentProps) {
  const title = documentTitle || docType || 'OFFICIAL ERP DOCUMENT';

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(val) || 0);

  return (
    <div className="bg-white text-slate-900 p-8 max-w-4xl mx-auto border border-slate-300 shadow-sm print:shadow-none print:border-0">
      {/* Action Bar (Hidden on Print) */}
      <div className="flex justify-end gap-2 mb-6 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
        >
          Print / Save PDF
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            Close
          </button>
        )}
      </div>

      {/* Company Header */}
      <div className="border-b-2 border-slate-900 pb-4 mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
            UNIVERSAL ENGICON PVT. LTD.
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Civil Construction, Infrastructure &amp; Real Estate Development
          </p>
          <p className="text-xs text-slate-500">Patna, Bihar, India</p>
        </div>

        <div className="sm:text-right">
          <span className="inline-block px-3 py-1 rounded bg-slate-900 text-white text-xs font-bold uppercase tracking-wider">
            {title}
          </span>
          {documentNumber && (
            <p className="text-xs font-mono font-semibold text-slate-800 mt-2">
              Ref No: {documentNumber}
            </p>
          )}
          {documentDate && (
            <p className="text-xs text-slate-600 mt-0.5">Date: {documentDate}</p>
          )}
        </div>
      </div>

      {/* Party & Project Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 text-xs">
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
          <p className="font-bold text-slate-500 uppercase text-[10px] mb-1">
            Party / Vendor / Contractor
          </p>
          <p className="font-bold text-slate-900 text-sm">{partyName || '—'}</p>
          {partyAddress && <p className="text-slate-600 mt-0.5">{partyAddress}</p>}
          {partyGstOrPan && (
            <p className="font-mono text-slate-700 mt-1">GST / PAN: {partyGstOrPan}</p>
          )}
        </div>

        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
          <p className="font-bold text-slate-500 uppercase text-[10px] mb-1">
            Project / Site Details
          </p>
          <p className="font-bold text-slate-900 text-sm">{projectName || 'Head Office / General'}</p>
        </div>
      </div>

      {/* Line Items Table */}
      <table className="w-full text-left border-collapse border border-slate-300 text-xs mb-6">
        <thead>
          <tr className="bg-slate-100 text-slate-700 uppercase text-[11px]">
            <th className="border border-slate-300 py-2 px-3 w-10">#</th>
            <th className="border border-slate-300 py-2 px-3">Description</th>
            <th className="border border-slate-300 py-2 px-3 text-center">Unit</th>
            <th className="border border-slate-300 py-2 px-3 text-right">Qty</th>
            <th className="border border-slate-300 py-2 px-3 text-right">Rate</th>
            <th className="border border-slate-300 py-2 px-3 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={6} className="border border-slate-300 py-4 text-center text-slate-400">
                No line items attached.
              </td>
            </tr>
          ) : (
            items.map((item, idx) => (
              <tr key={idx}>
                <td className="border border-slate-300 py-2 px-3">{idx + 1}</td>
                <td className="border border-slate-300 py-2 px-3 font-medium">
                  {item.description}
                </td>
                <td className="border border-slate-300 py-2 px-3 text-center">
                  {item.unit || '—'}
                </td>
                <td className="border border-slate-300 py-2 px-3 text-right">{item.quantity}</td>
                <td className="border border-slate-300 py-2 px-3 text-right">
                  {formatINR(Number(item.rate) || 0)}
                </td>
                <td className="border border-slate-300 py-2 px-3 text-right font-semibold">
                  {formatINR(item.amount)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Totals */}
      <div className="flex justify-end mb-6">
        <div className="w-full sm:w-72 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Sub Total:</span>
            <span className="font-medium">{formatINR(subTotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>GST:</span>
            <span className="font-medium">{formatINR(gstAmount)}</span>
          </div>
          {tdsAmount > 0 && (
            <div className="flex justify-between text-red-600">
              <span>Less TDS:</span>
              <span>- {formatINR(tdsAmount)}</span>
            </div>
          )}
          {retentionAmount > 0 && (
            <div className="flex justify-between text-red-600">
              <span>Less Retention:</span>
              <span>- {formatINR(retentionAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-300 pt-2">
            <span>Grand Total:</span>
            <span>{formatINR(grandTotal)}</span>
          </div>
        </div>
      </div>

      {/* Remarks */}
      {termsOrRemarks && (
        <div className="mb-8 text-xs">
          <p className="font-bold text-slate-700 uppercase text-[10px] mb-1">
            Terms &amp; Remarks
          </p>
          <p className="text-slate-600 whitespace-pre-line">{termsOrRemarks}</p>
        </div>
      )}

      {/* Signatures */}
      <div className="grid grid-cols-2 gap-8 pt-8 border-t border-slate-200 text-xs text-slate-600">
        <div>
          <p className="font-semibold text-slate-800">{preparedBy || 'Authorized Signatory'}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Prepared By</p>
        </div>
        <div className="text-right">
          <p className="font-semibold text-slate-800">
            {approvedBy || 'Managing Director / Approving Authority'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Approved By</p>
        </div>
      </div>
    </div>
  );
}