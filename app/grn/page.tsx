'use client';

import React, { useEffect, useState } from 'react';
import {
  PackageCheck,
  PlusCircle,
  RefreshCw,
  CheckCircle2,
  Printer,
  Truck,
  FileText,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getClientErpRole } from '@/lib/erp-session';
import type { ErpRole } from '@/lib/rbac';

interface MaterialRow {
  id: string | number;
  name?: string;
  material_name?: string;
  unit?: string;
  stock_qty?: number;
}

interface ChallanRecord {
  id: string;
  grnNumber: string;
  challanDate: string;
  poNumber: string;
  supplierOrSource: string;
  destinationSite: string;
  vehicleNo: string;
  materialName: string;
  unit: string;
  quantity: number;
  remarks: string;
  recordedBy: string;
}

export default function GrnPage() {
  const [role, setRole] = useState<ErpRole | null>(null);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('');
  const [grnNumber, setGrnNumber] = useState<string>('');
  const [poNumber, setPoNumber] = useState<string>('');
  const [supplierOrSource, setSupplierOrSource] = useState<string>('Central Store Patna');
  const [destinationSite, setDestinationSite] = useState<string>('Sahar Apartment, Patna');
  const [vehicleNo, setVehicleNo] = useState<string>('');
  const [receivedQty, setReceivedQty] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Recent Challans & Printable A4 Modal State
  const [recentChallans, setRecentChallans] = useState<ChallanRecord[]>([]);
  const [activeChallan, setActiveChallan] = useState<ChallanRecord | null>(null);

  const generateGrnNo = () => {
    const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const rand = Math.floor(100 + Math.random() * 900);
    return `UEPL-DC-${stamp}-${rand}`;
  };

  const loadMaterialsAndLogs = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [matRes, logRes] = await Promise.all([
        supabase.from('materials').select('*'),
        supabase
          .from('erp_audit_logs')
          .select('*')
          .eq('module', 'CENTRAL_STORE_GRN')
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

      if (matRes.error) {
        setErrorMsg(matRes.error.message);
        setMaterials([]);
      } else if (Array.isArray(matRes.data)) {
        setMaterials(matRes.data as MaterialRow[]);
        if (matRes.data.length > 0 && !selectedMaterialId) {
          setSelectedMaterialId(String(matRes.data[0].id));
        }
      }

      if (!logRes.error && Array.isArray(logRes.data)) {
        const parsed: ChallanRecord[] = logRes.data.map(
          (row: Record<string, unknown>, idx: number) => {
            const rawDetails = String(row.details || '');
            const parts = rawDetails.split('|').map((p) => p.trim());
            const docNo = parts[0] || `UEPL-DC-LOG-${idx + 1}`;
            const poPart = (parts[1] || 'PO: N/A').replace(/^PO:\s*/i, '');
            const matPart = parts[2] || 'Material Item (+0)';
            const qtyMatch = matPart.match(/\(\+([\d.]+)\)/);
            const qtyVal = qtyMatch ? Number(qtyMatch[1]) : 0;
            const cleanMat = matPart.replace(/\s*\(\+[\d.]+\)/, '').trim();
            const sitePart = (parts[3] || 'Site: Sahar Apartment, Patna').replace(
              /^Site:\s*/i,
              ''
            );
            const srcPart = (parts[4] || 'Source: Central Store Patna').replace(
              /^Source:\s*/i,
              ''
            );
            const vehPart = (parts[5] || 'Vehicle: N/A').replace(
              /^Vehicle:\s*/i,
              ''
            );
            const remPart = parts[6] || 'Verified at store';

            return {
              id: String(row.id || idx),
              grnNumber: docNo,
              challanDate: String(row.created_at || new Date().toISOString()),
              poNumber: poPart,
              supplierOrSource: srcPart,
              destinationSite: sitePart,
              vehicleNo: vehPart,
              materialName: cleanMat,
              unit: 'Units',
              quantity: qtyVal,
              remarks: remPart,
              recordedBy: String(row.role_used || 'STORE_MANAGER'),
            };
          }
        );
        setRecentChallans(parsed);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load materials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setRole(getClientErpRole());
    setGrnNumber(generateGrnNo());
    loadMaterialsAndLogs();
  }, []);

  const formatDateIN = (raw: string) => {
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const handleGrnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const qtyNum = Number(receivedQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setErrorMsg('Please enter a valid quantity greater than 0.');
      setSubmitting(false);
      return;
    }

    try {
      const chosen = materials.find((m) => String(m.id) === selectedMaterialId);
      const materialLabel = chosen?.name ?? chosen?.material_name ?? 'Material Item';
      const unitLabel = chosen?.unit || 'Units';

      if (chosen && typeof chosen.stock_qty === 'number') {
        const updatedQty = chosen.stock_qty + qtyNum;
        const { error: updErr } = await supabase
          .from('materials')
          .update({ stock_qty: updatedQty })
          .eq('id', chosen.id);

        if (updErr) {
          setErrorMsg(updErr.message);
          setSubmitting(false);
          return;
        }
      }

      const structuredDetails = `${grnNumber} | PO: ${poNumber || 'N/A'} | ${materialLabel} (+${qtyNum}) | Site: ${destinationSite || 'Sahar Apartment, Patna'} | Source: ${supplierOrSource || 'Central Store Patna'} | Vehicle: ${vehicleNo || 'N/A'} | ${remarks || 'Verified & Dispatched'}`;

      try {
        await supabase.from('erp_audit_logs').insert([
          {
            action: 'GRN_CHALLAN_RECORDED',
            module: 'CENTRAL_STORE_GRN',
            performed_by: `Role: ${role ?? 'Unauthenticated'}`,
            role_used: role ?? 'STORE_MANAGER',
            details: structuredDetails,
          },
        ]);
      } catch {
        // Non-blocking audit insert
      }

      const createdRecord: ChallanRecord = {
        id: String(Date.now()),
        grnNumber,
        challanDate: new Date().toISOString(),
        poNumber: poNumber || 'N/A',
        supplierOrSource: supplierOrSource || 'Central Store Patna',
        destinationSite: destinationSite || 'Sahar Apartment, Patna',
        vehicleNo: vehicleNo || 'N/A',
        materialName: materialLabel,
        unit: unitLabel,
        quantity: qtyNum,
        remarks: remarks || 'Verified & Dispatched',
        recordedBy: role ?? 'STORE_MANAGER',
      };

      setRecentChallans((prev) => [createdRecord, ...prev]);
      setActiveChallan(createdRecord);
      setStatusMsg(
        `Challan / GRN ${grnNumber} recorded for ${materialLabel} (+${qtyNum} ${unitLabel}).`
      );
      setReceivedQty('');
      setVehicleNo('');
      setRemarks('');
      setGrnNumber(generateGrnNo());
      await loadMaterialsAndLogs();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save GRN / Challan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-8">
      {/* A4 Print CSS */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-a4-challan,
          #printable-a4-challan * {
            visibility: visible;
          }
          #printable-a4-challan {
            position: fixed;
            left: 0;
            top: 0;
            width: 210mm;
            min-height: 297mm;
            padding: 14mm;
            background: #ffffff !important;
            color: #0f172a !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl">
          <div>
            <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-widest">
              <PackageCheck className="w-4 h-4" />
              Central Store, GRN &amp; Delivery Challan
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight mt-0.5">
              GRN &amp; Material Challan — UNIVERSAL ENGICON PVT. LTD.
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Active Role:{' '}
              <span className="font-semibold text-amber-300">
                {role ?? 'Not Authenticated'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={loadMaterialsAndLogs}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-bold uppercase tracking-wider transition-all self-start sm:self-auto"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Catalog
          </button>
        </div>

        {/* GRN & Challan Entry Card */}
        <form
          onSubmit={handleGrnSubmit}
          className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
              New Material Receipt (GRN) &amp; Printable Delivery Challan
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Truck className="w-4 h-4 text-amber-400" />
              Auto-generates A4 Challan on submit
            </span>
          </div>

          {statusMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-semibold">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
              {activeChallan && (
                <button
                  type="button"
                  onClick={() => setActiveChallan(activeChallan)}
                  className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1 text-white font-bold hover:bg-emerald-500"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Open A4 Challan
                </button>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-950/70 border border-red-700 text-red-200 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Challan / GRN Number
              </label>
              <input
                type="text"
                value={grnNumber}
                onChange={(e) => setGrnNumber(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                PO / Indent Reference
              </label>
              <input
                type="text"
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                placeholder="PO-UEPL-..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Material Item
              </label>
              <select
                value={selectedMaterialId}
                onChange={(e) => setSelectedMaterialId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              >
                {materials.length === 0 ? (
                  <option value="">No materials found in catalog</option>
                ) : (
                  materials.map((m) => (
                    <option key={String(m.id)} value={String(m.id)}>
                      {m.name ?? m.material_name ?? `Item #${m.id}`}
                      {m.unit ? ` (${m.unit})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Supplier / Dispatch Source
              </label>
              <input
                type="text"
                value={supplierOrSource}
                onChange={(e) => setSupplierOrSource(e.target.value)}
                placeholder="e.g. Central Store / Vendor Name"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Destination Site / Project
              </label>
              <input
                type="text"
                value={destinationSite}
                onChange={(e) => setDestinationSite(e.target.value)}
                placeholder="e.g. Sahar Apartment, Patna"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Vehicle No. / E-Way Ref
              </label>
              <input
                type="text"
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value)}
                placeholder="e.g. BR-01-GA-4521"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Quantity (Received / Dispatched) *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={receivedQty}
                onChange={(e) => setReceivedQty(e.target.value)}
                placeholder="Enter quantity"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Inspection / Gate Pass Remarks
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Quality verified, seal intact, etc."
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm shadow-lg transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            {submitting
              ? 'Generating Challan...'
              : 'Submit GRN & Generate Printable Challan'}
          </button>
        </form>

        {/* Recent GRN & Printable Challans Register */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-400">
              <FileText className="w-4 h-4" />
              Recent Material Challans &amp; GRN Register
            </div>
            <span className="text-xs text-slate-400">
              {recentChallans.length} Records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-3 px-3">Challan / GRN No.</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Material &amp; Qty</th>
                  <th className="py-3 px-3">Route (Source → Site)</th>
                  <th className="py-3 px-3">Vehicle</th>
                  <th className="py-3 px-3 text-right">A4 Challan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {recentChallans.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Abhi tak koi GRN / Challan record nahi hua hai. Upar form submit karke
                      pehla printable challan generate karein.
                    </td>
                  </tr>
                ) : (
                  recentChallans.map((ch) => (
                    <tr key={ch.id} className="hover:bg-slate-800/50">
                      <td className="py-3 px-3 font-bold text-amber-300">
                        {ch.grnNumber}
                        <div className="text-[11px] font-normal text-slate-400">
                          PO: {ch.poNumber}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-300">
                        {formatDateIN(ch.challanDate)}
                      </td>
                      <td className="py-3 px-3 font-semibold text-white">
                        {ch.materialName}{' '}
                        <span className="text-emerald-400 font-bold">
                          (+{ch.quantity} {ch.unit})
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-300">
                        <div>From: {ch.supplierOrSource}</div>
                        <div className="text-slate-400">To: {ch.destinationSite}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-300">{ch.vehicleNo}</td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveChallan(ch)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 border border-slate-700 px-3 py-1.5 font-bold text-slate-100 transition"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print A4
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* A4 PRINTABLE DELIVERY / MATERIAL CHALLAN MODAL */}
      {activeChallan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-2xl bg-white text-slate-900 shadow-2xl">
            {/* Modal Action Bar */}
            <div className="no-print flex items-center justify-between rounded-t-2xl border-b border-slate-200 bg-slate-100 px-6 py-3.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                A4 Material Delivery / Store Receipt Challan
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4" />
                  Print A4 Challan
                </button>
                <button
                  type="button"
                  onClick={() => setActiveChallan(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Printable A4 Sheet */}
            <div id="printable-a4-challan" className="p-8 text-slate-900">
              {/* Corporate Header */}
              <div className="border-b-2 border-slate-900 pb-4 text-center">
                <h2 className="text-2xl font-black tracking-wide text-slate-950">
                  UNIVERSAL ENGICON PVT. LTD.
                </h2>
                <p className="mt-0.5 text-xs font-semibold uppercase tracking-widest text-slate-600">
                  Civil Construction, Infrastructure &amp; Real Estate Developers • Patna, Bihar
                </p>
              </div>

              <div className="mt-4 bg-slate-900 py-1.5 text-center text-xs font-extrabold uppercase tracking-widest text-white">
                MATERIAL DELIVERY CHALLAN &amp; GOODS RECEIPT NOTE (GRN)
              </div>

              {/* Metadata Grid */}
              <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-slate-400 p-4 text-xs">
                <div className="space-y-1.5">
                  <div>
                    <span className="font-bold text-slate-600">Challan / GRN No: </span>
                    <span className="font-extrabold text-slate-950">
                      {activeChallan.grnNumber}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-600">Date: </span>
                    <span>{formatDateIN(activeChallan.challanDate)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-600">PO / Indent Ref: </span>
                    <span className="font-semibold">{activeChallan.poNumber}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-600">Vehicle / Gate Ref: </span>
                    <span className="font-bold">{activeChallan.vehicleNo}</span>
                  </div>
                </div>

                <div className="space-y-1.5 border-l border-slate-300 pl-4">
                  <div>
                    <span className="font-bold text-slate-600">Consignor / Source: </span>
                    <span className="font-bold">{activeChallan.supplierOrSource}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-600">Destination Site: </span>
                    <span className="font-extrabold text-slate-950">
                      {activeChallan.destinationSite}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-600">Issued / Verified By: </span>
                    <span>{activeChallan.recordedBy}</span>
                  </div>
                </div>
              </div>

              {/* Material Line Item Table */}
              <table className="mt-6 w-full border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-slate-100 font-bold uppercase text-slate-900">
                    <th className="border border-slate-400 px-3 py-2.5 text-left w-12">
                      S.No
                    </th>
                    <th className="border border-slate-400 px-3 py-2.5 text-left">
                      Material Description
                    </th>
                    <th className="border border-slate-400 px-3 py-2.5 text-center w-24">
                      Unit
                    </th>
                    <th className="border border-slate-400 px-3 py-2.5 text-right w-28">
                      Quantity
                    </th>
                    <th className="border border-slate-400 px-3 py-2.5 text-left">
                      Inspection / Remarks
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 px-3 py-4 text-center font-semibold">
                      1
                    </td>
                    <td className="border border-slate-400 px-3 py-4 font-extrabold text-slate-950">
                      {activeChallan.materialName}
                    </td>
                    <td className="border border-slate-400 px-3 py-4 text-center">
                      {activeChallan.unit}
                    </td>
                    <td className="border border-slate-400 px-3 py-4 text-right text-sm font-black">
                      {activeChallan.quantity}
                    </td>
                    <td className="border border-slate-400 px-3 py-4 text-slate-700">
                      {activeChallan.remarks}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-4 rounded border border-slate-300 bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
                <strong>Declaration:</strong> Materials listed above have been physically
                counted, quality checked, and recorded in the Central Store / Site Ledger of{' '}
                <strong>UNIVERSAL ENGICON PVT. LTD.</strong>
              </div>

              {/* 3-Tier Formal Approval Signature Blocks */}
              <div className="mt-20 grid grid-cols-3 gap-6 text-center text-xs">
                <div className="border-t border-slate-600 pt-2">
                  <div className="font-bold text-slate-900">Store Keeper / Dispatch</div>
                  <div className="text-[10px] text-slate-500">Checked &amp; Issued</div>
                </div>
                <div className="border-t border-slate-600 pt-2">
                  <div className="font-bold text-slate-900">Site Engineer / Receiver</div>
                  <div className="text-[10px] text-slate-500">Received in Good Order</div>
                </div>
                <div className="border-t border-slate-600 pt-2">
                  <div className="font-bold text-slate-900">Authorized Signatory</div>
                  <div className="text-[10px] text-slate-500">
                    UNIVERSAL ENGICON PVT. LTD.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}