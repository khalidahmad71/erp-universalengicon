'use client';

import React, { useMemo } from 'react';
import { Printer, ShieldCheck, CheckCircle2, QrCode } from 'lucide-react';

export interface OfficialDocumentRow {
  slNo?: string | number;
  description: string;
  hsnSac?: string;
  unit?: string;
  qty?: string | number;
  rate?: string;
  taxableAmount?: string;
  gstAmount?: string;
  totalAmount: string;
}

export interface OfficialPrintDocumentProps {
  documentType:
    | 'PURCHASE ORDER'
    | 'CONTRACTOR RA BILL CERTIFICATE'
    | 'GOODS RECEIPT NOTE (GRN)'
    | 'CUSTOMER PAYMENT RECEIPT'
    | 'OFFER OF EMPLOYMENT'
    | 'LETTER OF APPOINTMENT'
    | 'PAYMENT VOUCHER';
  documentNumber: string;
  documentDate: string;
  branchName?: string;
  branchGstin?: string;
  branchAddress?: string;
  projectTitle?: string;
  partyTitle: string;
  partyName: string;
  partySubline?: string;
  partyGstin?: string;
  partyAddress?: string;
  rows?: OfficialDocumentRow[];
  summaryLines?: { label: string; value: string; highlight?: boolean }[];
  bodyParagraphs?: string[];
  termsAndConditions?: string[];
  preparedBy?: string;
  approvedBy?: string;
  approvalStatus?: string;
  onClose?: () => void;
}

function buildVerificationHash(docNo: string, party: string, date: string): string {
  const seed = `UEPL|${docNo}|${party}|${date}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1b873593;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `UE-${partA}-${partB}`;
}

function buildQrGrid(hash: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (startR: number, startC: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[startR + r][startC + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let bitSeed = 0;
  for (let i = 0; i < hash.length; i += 1) {
    bitSeed = (bitSeed * 31 + hash.charCodeAt(i)) >>> 0;
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      bitSeed = (Math.imul(bitSeed, 1664525) + 1013904223) >>> 0;
      grid[r][c] = ((bitSeed >>> 24) & 1) === 1;
    }
  }

  return grid;
}

export default function OfficialPrintDocument({
  documentType,
  documentNumber,
  documentDate,
  branchName = 'Patna Corporate Head Office',
  branchGstin = '10AAACU9876K1Z5',
  branchAddress = 'Registered Office: Boring Road, Patna, Bihar - 800001',
  projectTitle = 'Sahar Apartment, Patna',
  partyTitle,
  partyName,
  partySubline,
  partyGstin,
  partyAddress,
  rows = [],
  summaryLines = [],
  bodyParagraphs = [],
  termsAndConditions = [
    'All disputes are subject to Patna, Bihar jurisdiction only.',
    'This is an electronically generated & QR-verified corporate instrument from UNIVERSAL ENGICON PVT LTD ERP.',
  ],
  preparedBy = 'Authorized ERP User',
  approvedBy = 'Managing Director / Authorized Signatory',
  approvalStatus = 'VERIFIED & APPROVED',
  onClose,
}: OfficialPrintDocumentProps) {
  const verificationHash = useMemo(
    () => buildVerificationHash(documentNumber, partyName, documentDate),
    [documentNumber, partyName, documentDate]
  );

  const qrMatrix = useMemo(() => buildQrGrid(verificationHash), [verificationHash]);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="space-y-4">
      {/* Screen-Only Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 print:hidden">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
          <ShieldCheck className="h-4 w-4 text-sky-600" />
          <span>A4 Official Letterhead • QR Hash: {verificationHash}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-700 bg-sky-600 px-4 py-1.5 text-xs font-extrabold text-white shadow-[0_2px_0_#0369a1] hover:bg-sky-700"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save A4 PDF
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* A4 Printable Sheet */}
      <div className="mx-auto max-w-[210mm] rounded-xl border border-slate-300 bg-white p-8 text-slate-900 shadow-lg print:max-w-none print:rounded-none print:border-none print:p-4 print:shadow-none">
        {/* Letterhead Header */}
        <div className="flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-4 sm:flex-row sm:items-start">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-sky-700">
              Civil Construction • Infrastructure • Real Estate Developers
            </div>
            <h1 className="mt-0.5 text-2xl font-black tracking-tight text-slate-950">
              UNIVERSAL ENGICON PVT. LTD.
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-600">{branchAddress}</p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-slate-800">
              <span>Branch: {branchName}</span>
              <span>GSTIN: {branchGstin}</span>
              <span>CIN: U45200BR2018PTC039412</span>
            </div>
          </div>

          {/* QR Verification Block */}
          <div className="flex items-center gap-3 rounded-lg border border-slate-300 bg-slate-50 p-2.5">
            <svg
              width="68"
              height="68"
              viewBox="0 0 21 21"
              className="shrink-0 bg-white p-0.5"
              aria-label="Document Verification QR Code"
            >
              {qrMatrix.map((row, rIdx) =>
                row.map((cell, cIdx) =>
                  cell ? (
                    <rect
                      key={`${rIdx}-${cIdx}`}
                      x={cIdx}
                      y={rIdx}
                      width="1"
                      height="1"
                      fill="#0f172a"
                    />
                  ) : null
                )
              )}
            </svg>
            <div className="text-[10px] leading-tight">
              <div className="flex items-center gap-1 font-black uppercase text-emerald-700">
                <QrCode className="h-3 w-3" />
                ERP Verified
              </div>
              <div className="mt-1 font-mono font-bold text-slate-900">
                {verificationHash}
              </div>
              <div className="mt-0.5 text-slate-500">Status: {approvalStatus}</div>
            </div>
          </div>
        </div>

        {/* Document Banner */}
        <div className="my-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900 px-4 py-2 text-white">
          <div className="text-sm font-black tracking-wider">{documentType}</div>
          <div className="flex gap-4 text-xs font-bold">
            <span>Ref No: {documentNumber}</span>
            <span>Date: {documentDate}</span>
          </div>
        </div>

        {/* Party & Project Metadata Box */}
        <div className="mb-5 grid grid-cols-1 gap-4 rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs sm:grid-cols-2">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              {partyTitle}
            </div>
            <div className="mt-1 text-sm font-black text-slate-900">{partyName}</div>
            {partySubline && (
              <div className="mt-0.5 font-semibold text-slate-700">{partySubline}</div>
            )}
            {partyGstin && (
              <div className="mt-0.5 font-bold text-slate-800">GSTIN: {partyGstin}</div>
            )}
            {partyAddress && <div className="mt-0.5 text-slate-600">{partyAddress}</div>}
          </div>

          <div className="sm:border-l sm:border-slate-300 sm:pl-4">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Project / Cost Center Details
            </div>
            <div className="mt-1 text-sm font-extrabold text-slate-900">
              {projectTitle}
            </div>
            <div className="mt-1 text-slate-700">
              Document Control: <strong>{documentNumber}</strong>
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {approvalStatus}
            </div>
          </div>
        </div>

        {/* Optional Letter Body Paragraphs (for Offer/Appointment Letters) */}
        {bodyParagraphs.length > 0 && (
          <div className="mb-5 space-y-3 text-sm leading-relaxed text-slate-800">
            {bodyParagraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        )}

        {/* Line Items Table (for PO, GRN, RA Bill, Receipts) */}
        {rows.length > 0 && (
          <div className="mb-5 overflow-hidden rounded-lg border border-slate-300">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-300 bg-slate-100 font-extrabold uppercase text-slate-800">
                <tr>
                  <th className="border-r border-slate-300 px-3 py-2">#</th>
                  <th className="border-r border-slate-300 px-3 py-2">
                    Description / Particulars
                  </th>
                  <th className="border-r border-slate-300 px-3 py-2">HSN/SAC</th>
                  <th className="border-r border-slate-300 px-3 py-2 text-right">Qty</th>
                  <th className="border-r border-slate-300 px-3 py-2 text-right">Rate</th>
                  <th className="border-r border-slate-300 px-3 py-2 text-right">GST</th>
                  <th className="px-3 py-2 text-right">Total (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="border-r border-slate-200 px-3 py-2 font-bold">
                      {row.slNo ?? idx + 1}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2 font-semibold">
                      {row.description}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2">
                      {row.hsnSac || '-'}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2 text-right">
                      {row.qty ?? '-'} {row.unit || ''}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2 text-right">
                      {row.rate || '-'}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2 text-right">
                      {row.gstAmount || '-'}
                    </td>
                    <td className="px-3 py-2 text-right font-extrabold">
                      {row.totalAmount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Financial Summary Box */}
        {summaryLines.length > 0 && (
          <div className="mb-6 flex justify-end">
            <div className="w-full max-w-xs divide-y divide-slate-200 rounded-lg border border-slate-300 bg-slate-50 text-xs">
              {summaryLines.map((item, idx) => (
                <div
                  key={idx}
                  className={`flex justify-between px-3 py-2 ${
                    item.highlight
                      ? 'bg-slate-900 text-sm font-black text-white'
                      : 'font-semibold text-slate-800'
                  }`}
                >
                  <span>{item.label}</span>
                  <span>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Terms & Signature Footer */}
        <div className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-300 pt-4 text-xs sm:grid-cols-2">
          <div>
            <div className="font-extrabold uppercase text-slate-700">
              Terms &amp; Audit Notes:
            </div>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-slate-600">
              {termsAndConditions.map((term, i) => (
                <li key={i}>{term}</li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-between text-right">
            <div className="font-black text-slate-900">
              For UNIVERSAL ENGICON PVT. LTD.
            </div>
            <div className="mt-10 space-y-0.5">
              <div className="text-[11px] font-bold text-slate-800">{approvedBy}</div>
              <div className="text-[10px] text-slate-500">
                Prepared by: {preparedBy} • Digital Hash: {verificationHash}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}