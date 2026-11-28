'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShoppingCart,
  PlusCircle,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getClientErpRole } from '@/lib/erp-session';

interface PurchaseOrderRow {
  id: number | string;
  po_number?: string | null;
  mr_number?: string | null;
  project_name?: string | null;
  vendor_name?: string | null;
  material_desc?: string | null;
  quantity?: number | null;
  unit?: string | null;
  rate?: number | null;
  total_amount?: number | null;
  amount?: number | null;
  approval_tier?: string | null;
  required_approver_role?: string | null;
  approved_by_role?: string | null;
  approval_remarks?: string | null;
  status?: string | null;
  created_at?: string | null;
}

interface ApprovedMrOption {
  id: number | string;
  mr_number?: string | null;
  mr_no?: string | null;
  project_name?: string | null;
  material_desc?: string | null;
  material_name?: string | null;
  quantity?: number | null;
  unit?: string | null;
}

const PO_CACHE_KEY = 'ue_purchase_orders_cache_v1';

function readLocalPos(): PurchaseOrderRow[] {
  try {
    const raw = localStorage.getItem(PO_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PurchaseOrderRow[]) : [];
  } catch {
    return [];
  }
}

function saveLocalPos(rows: PurchaseOrderRow[]) {
  try {
    localStorage.setItem(PO_CACHE_KEY, JSON.stringify(rows));
  } catch {}
}

function getApprovalRuleByValue(value: number) {
  if (value <= 20000) {
    return {
      tier: 'UP_TO_20000',
      approverRole: 'PURCHASE_OFFICER / MATERIAL_ENGINEER',
      status: 'APPROVED',
      remarks: 'Direct Approved (Value up to INR 20,000)',
    };
  }
  if (value <= 500000) {
    return {
      tier: '20001_TO_500000',
      approverRole: 'PURCHASE_MANAGER',
      status: 'APPROVED',
      remarks: 'Direct Approved by Purchase Manager (INR 20,001 - 5,00,000)',
    };
  }
  return {
    tier: 'ABOVE_500000',
    approverRole: 'VP_PROCUREMENT',
    status: 'PENDING_VP_PROCUREMENT',
    remarks: 'Above INR 5,00,000 — Routed to VP Procurement',
  };
}

export default function PurchaseOrdersPage() {
  const [role, setRole] = useState<string>('MD');
  const [pos, setPos] = useState<PurchaseOrderRow[]>([]);
  const [mrs, setMrs] = useState<ApprovedMrOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [poNumber, setPoNumber] = useState<string>('');
  const [selectedMrId, setSelectedMrId] = useState<string>('');
  const [projectName, setProjectName] = useState<string>('SAHAR APARTMENT');
  const [vendorName, setVendorName] = useState<string>('');
  const [materialDesc, setMaterialDesc] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [unit, setUnit] = useState<string>('Bags');
  const [rate, setRate] = useState<string>('');

  const generatePoNumber = () => {
    const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const rand = Math.floor(100 + Math.random() * 900);
    return `PO-UEPL-${stamp}-${rand}`;
  };

  const calculatedTotal = useMemo(() => {
    const q = Number(quantity);
    const r = Number(rate);
    if (!Number.isFinite(q) || !Number.isFinite(r) || q <= 0 || r <= 0) return 0;
    return Number((q * r).toFixed(2));
  }, [quantity, rate]);

  const liveRulePreview = useMemo(
    () => getApprovalRuleByValue(calculatedTotal),
    [calculatedTotal]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const cached = readLocalPos();

    try {
      const [poRes, mrRes] = await Promise.all([
        supabase
          .from('purchase_orders')
          .select('*')
          .order('id', { ascending: false }),
        supabase
          .from('material_requests')
          .select('*')
          .order('id', { ascending: false }),
      ]);

      if (!poRes.error && Array.isArray(poRes.data)) {
        const list = poRes.data as PurchaseOrderRow[];
        setPos(list);
        saveLocalPos(list);
      } else {
        setPos(cached);
      }

      if (!mrRes.error && Array.isArray(mrRes.data)) {
        setMrs(mrRes.data as ApprovedMrOption[]);
      }
    } catch {
      setPos(cached);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const active = getClientErpRole();
    if (active) setRole(String(active));
    setPoNumber(generatePoNumber());
    loadData();
  }, [loadData]);

  const handleSelectMr = (mrId: string) => {
    setSelectedMrId(mrId);
    const found = mrs.find((m) => String(m.id) === mrId);
    if (found) {
      if (found.project_name) setProjectName(found.project_name);
      setMaterialDesc(found.material_desc || found.material_name || '');
      if (found.quantity) setQuantity(String(found.quantity));
      if (found.unit) setUnit(found.unit);
    }
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const qtyNum = Number(quantity);
    const rateNum = Number(rate);
    const totalNum = Number((qtyNum * rateNum).toFixed(2));

    if (
      !vendorName.trim() ||
      !materialDesc.trim() ||
      !Number.isFinite(totalNum) ||
      totalNum <= 0
    ) {
      setErrorMsg('Please enter Vendor Name, Material Item, Quantity, and Rate.');
      setSubmitting(false);
      return;
    }

    const rule = getApprovalRuleByValue(totalNum);
    const linkedMr = mrs.find((m) => String(m.id) === selectedMrId);
    const linkedMrCode = linkedMr?.mr_number || linkedMr?.mr_no || null;

    const payload: Record<string, unknown> = {
      po_number: poNumber.trim(),
      mr_number: linkedMrCode,
      project_name: projectName.trim() || 'SAHAR APARTMENT',
      vendor_name: vendorName.trim(),
      material_desc: materialDesc.trim(),
      quantity: qtyNum,
      unit,
      rate: rateNum,
      total_amount: totalNum,
      amount: totalNum,
      approval_tier: rule.tier,
      required_approver_role: rule.approverRole,
      approved_by_role: rule.approverRole,
      approval_remarks: rule.remarks,
      status: rule.status,
    };

    try {
      let { data, error } = await supabase
        .from('purchase_orders')
        .insert([payload])
        .select('*');

      if (error && error.message.includes('column')) {
        const minimalPayload = {
          po_number: poNumber.trim(),
          vendor_name: vendorName.trim(),
          total_amount: totalNum,
          status: rule.status,
        };
        const retry = await supabase
          .from('purchase_orders')
          .insert([minimalPayload])
          .select('*');
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        setErrorMsg(`Database save failed: ${error.message}`);
        return;
      }

      const savedRow: PurchaseOrderRow =
        Array.isArray(data) && data.length > 0
          ? (data[0] as PurchaseOrderRow)
          : ({ ...payload, id: Date.now() } as PurchaseOrderRow);

      const nextList = [
        savedRow,
        ...pos.filter((p) => String(p.id) !== String(savedRow.id)),
      ];
      setPos(nextList);
      saveLocalPos(nextList);

      setStatusMsg(
        `PO ${poNumber} (INR ${totalNum.toLocaleString('en-IN')}) saved — Approver: ${
          savedRow.approved_by_role || rule.approverRole
        } (${savedRow.status || rule.status}).`
      );
      setVendorName('');
      setMaterialDesc('');
      setQuantity('');
      setRate('');
      setSelectedMrId('');
      setPoNumber(generatePoNumber());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create PO.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVpApprove = async (row: PurchaseOrderRow) => {
    setStatusMsg(null);
    const updated = pos.map((p) =>
      String(p.id) === String(row.id)
        ? {
            ...p,
            status: 'APPROVED',
            approved_by_role: 'VP_PROCUREMENT',
            approval_remarks: 'Approved by VP Procurement',
          }
        : p
    );
    setPos(updated);
    saveLocalPos(updated);

    try {
      await supabase
        .from('purchase_orders')
        .update({
          status: 'APPROVED',
          approved_by_role: 'VP_PROCUREMENT',
          approval_remarks: 'Approved by VP Procurement',
        })
        .eq('id', row.id);
    } catch {}

    setStatusMsg(
      `PO ${row.po_number || `#${row.id}`} approved by VP Procurement.`
    );
  };

  const formatINR = (val?: number | null) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Number(val || 0));

  return (
    <div className="min-h-screen bg-[#faf7f2] text-stone-900 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-amber-700 text-xs font-extrabold uppercase tracking-widest">
              <ShoppingCart className="w-4 h-4" />
              Procurement &amp; Value-Based Approval Trigger
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight mt-1">
              Purchase Orders (PO) — UNIVERSAL ENGICON PVT LTD
            </h1>
            <p className="text-xs text-stone-600 mt-1">
              Active Role: <span className="font-extrabold text-stone-900">{role}</span> •
              ≤ ₹20,000: Purchase Officer / Material Engineer • ₹20,001–₹5,00,000: Purchase Manager • &gt; ₹5,00,000: VP Procurement
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/mr"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold uppercase shadow-[0_3px_0_#92400e]"
            >
              View MRs
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4efe6] hover:bg-stone-200 text-stone-900 border border-stone-300 text-xs font-extrabold uppercase shadow-[0_3px_0_#d6cfc2] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Approval Slab Summary Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-[11px] font-extrabold uppercase text-emerald-800">
              Slab 1: Up to INR 20,000
            </div>
            <div className="text-sm font-extrabold text-stone-900 mt-1">
              Purchase Officer / Material Engineer
            </div>
            <div className="text-xs text-stone-600 mt-0.5">
              Direct Auto-Approved at PO creation
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-[11px] font-extrabold uppercase text-amber-800">
              Slab 2: INR 20,001 to INR 5,00,000
            </div>
            <div className="text-sm font-extrabold text-stone-900 mt-1">
              Purchase Manager
            </div>
            <div className="text-xs text-stone-600 mt-0.5">
              Direct Auto-Approved by Purchase Manager
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-[11px] font-extrabold uppercase text-rose-800">
              Slab 3: Above INR 5,00,000
            </div>
            <div className="text-sm font-extrabold text-stone-900 mt-1">
              VP Procurement
            </div>
            <div className="text-xs text-stone-600 mt-0.5">
              Routed to VP Procurement for sign-off
            </div>
          </div>
        </div>

        {/* Create PO Form */}
        <form
          onSubmit={handleCreatePo}
          className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8] space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
              Generate Purchase Order (Auto-Routed by Value)
            </h2>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f4efe6] border border-stone-300 text-xs font-extrabold text-stone-900">
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              Total: {formatINR(calculatedTotal)} → {liveRulePreview.approverRole} (
              {liveRulePreview.status})
            </div>
          </div>

          {statusMsg && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                PO Number *
              </label>
              <input
                type="text"
                required
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Link Material Indent (MR)
              </label>
              <select
                value={selectedMrId}
                onChange={(e) => handleSelectMr(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900"
              >
                <option value="">-- Optional: Pick MR --</option>
                {mrs.map((m) => (
                  <option key={String(m.id)} value={String(m.id)}>
                    {m.mr_number || m.mr_no || `#${m.id}`} —{' '}
                    {m.material_desc || m.material_name || 'Material'} ({m.project_name || 'Site'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Project / Site *
              </label>
              <input
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Vendor / Supplier Name *
              </label>
              <input
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="e.g. UltraTech Cement Agency"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Material Description *
              </label>
              <input
                type="text"
                required
                value={materialDesc}
                onChange={(e) => setMaterialDesc(e.target.value)}
                placeholder="e.g. OPC 43 Grade Cement"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Quantity *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="100"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Unit (UOM)
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900"
              >
                <option value="Bags">Bags</option>
                <option value="MT">MT</option>
                <option value="Cum">Cum</option>
                <option value="Sqft">Sqft</option>
                <option value="Nos">Nos</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Unit Rate (INR) *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="380"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-[#faf7f2] font-extrabold text-sm shadow-[0_4px_0_#44403c] cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {submitting ? 'Creating PO...' : 'Create PO & Apply Approval Trigger'}
          </button>
        </form>

        {/* PO Register Table */}
        <div className="bg-white border border-stone-200 rounded-2xl shadow-[0_4px_0_#e7e2d8] overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200 bg-[#f7f3eb]">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
              Purchase Orders &amp; Approval Authority ({pos.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#faf7f2] text-stone-600 uppercase border-b border-stone-200">
                  <th className="py-3.5 px-4 font-extrabold">PO No.</th>
                  <th className="py-3.5 px-4 font-extrabold">Project &amp; Vendor</th>
                  <th className="py-3.5 px-4 font-extrabold">Material</th>
                  <th className="py-3.5 px-4 text-right font-extrabold">PO Value</th>
                  <th className="py-3.5 px-4 font-extrabold">Approval Authority</th>
                  <th className="py-3.5 px-4 font-extrabold">Status</th>
                  <th className="py-3.5 px-4 text-right font-extrabold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {pos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-stone-500">
                      {loading
                        ? 'Loading purchase orders...'
                        : 'No Purchase Orders yet. Create your first PO above.'}
                    </td>
                  </tr>
                ) : (
                  pos.map((row) => {
                    const val = Number(row.total_amount ?? row.amount ?? 0);
                    const fallbackRule = getApprovalRuleByValue(val);
                    const approver =
                      row.approved_by_role ||
                      row.required_approver_role ||
                      fallbackRule.approverRole;
                    const st = row.status || fallbackRule.status;
                    return (
                      <tr key={String(row.id)} className="hover:bg-[#faf7f2]">
                        <td className="py-3.5 px-4 font-extrabold text-stone-900">
                          {row.po_number || `#${row.id}`}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-stone-900">
                            {row.vendor_name || '-'}
                          </div>
                          <div className="text-[11px] text-stone-500">
                            {row.project_name || 'SAHAR APARTMENT'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-stone-800">
                          {row.material_desc || '-'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold text-stone-900">
                          {formatINR(val)}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-stone-800">
                          {approver}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-md font-extrabold ${
                              st === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {st !== 'APPROVED' ? (
                            <button
                              type="button"
                              onClick={() => handleVpApprove(row)}
                              className="px-3 py-1.5 rounded-lg bg-stone-900 text-[#faf7f2] font-bold text-[11px] cursor-pointer"
                            >
                              VP Procurement Approve
                            </button>
                          ) : (
                            <span className="text-[11px] font-semibold text-emerald-800">
                              Signed Off
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}