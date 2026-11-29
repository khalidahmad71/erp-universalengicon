'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  HardHat,
  Ruler,
  FileSpreadsheet,
  Receipt,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Printer,
  Building2,
  ShieldCheck,
  Lock,
  X,
  Calculator,
} from 'lucide-react';

type ErpRole =
  | 'MD'
  | 'ACCOUNTANT'
  | 'SITE_ENGINEER'
  | 'PURCHASE_MANAGER'
  | 'VP_PROCUREMENT'
  | 'STORE_MANAGER';

interface BOQItem {
  id: string;
  project_id: string;
  project_name: string;
  boq_code: string;
  item_description: string;
  unit: string;
  total_boq_qty: number;
  unit_rate: number;
  executed_qty: number;
  billed_qty: number;
}

interface DprMbEntry {
  id: string;
  entry_date: string;
  mb_book_no: string;
  page_no: string;
  project_id: string;
  project_name: string;
  contractor_name: string;
  contractor_gstin: string;
  boq_item_id: string;
  boq_code: string;
  work_description: string;
  unit: string;
  nos: number;
  length_m: number;
  breadth_m: number;
  depth_m: number;
  executed_qty: number;
  unit_rate: number;
  work_value: number;
  status: 'VERIFIED_MB' | 'BILLED';
  ra_bill_no: string | null;
  recorded_by: string;
  remarks: string;
}

interface RABillRecord {
  id: string;
  ra_bill_number: string;
  bill_date: string;
  project_name: string;
  contractor_name: string;
  contractor_gstin: string;
  contractor_pan: string;
  work_order_ref: string;
  period_from: string;
  period_to: string;
  items: any[];
  current_gross_amount: number;
  gst_type: 'CGST_SGST' | 'IGST';
  gst_rate: number;
  gst_amount: number;
  total_with_gst: number;
  retention_percent: number;
  retention_amount: number;
  tds_percent: number;
  tds_amount: number;
  net_payable: number;
  status: string;
  certified_by: string;
  remarks: string;
}

interface MasterOption {
  id: string;
  name: string;
  gstin?: string;
}

const ROLE_LABELS: Record<ErpRole, string> = {
  MD: 'Managing Director (Full BOQ, MB & RA Bill Certification)',
  ACCOUNTANT: 'Finance & Billing Accountant (Certify RA Bills & Post Ledger)',
  SITE_ENGINEER: 'Site Engineer (Log DPR & Measurement Book Only)',
  PURCHASE_MANAGER: 'Contracts & Purchase Manager (BOQ & RA Bill Certification)',
  VP_PROCUREMENT: 'VP Contracts & Procurement (Full Access)',
  STORE_MANAGER: 'Store Manager (View-Only)',
};

const WORK_UNITS = ['Cum', 'Sqm', 'Sqft', 'Rmt', 'MT', 'Kg', 'Nos', 'Bag', 'Point', 'LS'];

function canCertifyRABill(role: ErpRole): boolean {
  return ['MD', 'ACCOUNTANT', 'PURCHASE_MANAGER', 'VP_PROCUREMENT'].includes(role);
}

function canLogDPR(role: ErpRole): boolean {
  return ['MD', 'SITE_ENGINEER', 'PURCHASE_MANAGER', 'VP_PROCUREMENT', 'ACCOUNTANT'].includes(role);
}

export default function ContractorRABillingPage() {
  const [currentRole, setCurrentRole] = useState<ErpRole>('MD');
  const [activeTab, setActiveTab] = useState<'DPR_MB' | 'GENERATE_RA' | 'RA_REGISTER' | 'BOQ'>(
    'DPR_MB'
  );

  const [boqList, setBoqList] = useState<BOQItem[]>([]);
  const [mbEntries, setMbEntries] = useState<DprMbEntry[]>([]);
  const [raBills, setRaBills] = useState<RABillRecord[]>([]);
  const [projects, setProjects] = useState<MasterOption[]>([]);
  const [vendors, setVendors] = useState<MasterOption[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add BOQ Modal State
  const [showBoqModal, setShowBoqModal] = useState<boolean>(false);
  const [boqForm, setBoqForm] = useState({
    project_id: '',
    project_name: '',
    boq_code: '',
    item_description: '',
    unit: 'Cum',
    total_boq_qty: '',
    unit_rate: '',
  });

  // DPR / Measurement Book Entry Form State
  const [mbForm, setMbForm] = useState({
    entry_date: new Date().toISOString().split('T')[0],
    mb_book_no: 'MB-01',
    page_no: '',
    project_name: '',
    contractor_name: '',
    contractor_gstin: '',
    boq_item_id: '',
    boq_code: '',
    work_description: '',
    unit: 'Cum',
    nos: '1',
    length_m: '',
    breadth_m: '',
    depth_m: '',
    direct_qty: '',
    unit_rate: '',
    remarks: '',
  });

  // RA Bill Builder State
  const [raContractorFilter, setRaContractorFilter] = useState<string>('');
  const [selectedMbIds, setSelectedMbIds] = useState<string[]>([]);
  const [raForm, setRaForm] = useState({
    ra_bill_number: '',
    bill_date: new Date().toISOString().split('T')[0],
    contractor_gstin: '',
    contractor_pan: '',
    work_order_ref: '',
    period_from: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .split('T')[0],
    period_to: new Date().toISOString().split('T')[0],
    gst_type: 'CGST_SGST' as 'CGST_SGST' | 'IGST',
    gst_rate: 18,
    retention_percent: 5,
    tds_percent: 2,
    remarks: '',
  });

  // A4 Print Modal
  const [printBill, setPrintBill] = useState<RABillRecord | null>(null);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  useEffect(() => {
    try {
      const saved =
        typeof window !== 'undefined' ? (localStorage.getItem('erp_role') as ErpRole | null) : null;
      if (saved && ROLE_LABELS[saved]) {
        setCurrentRole(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchAllBillingData = async () => {
    setLoading(true);
    setErrorMsg(null);

    const [boqRes, mbRes, raRes, projRes, vendRes] = await Promise.all([
      supabase.from('boq_items').select('*').order('boq_code', { ascending: true }),
      supabase.from('dpr_mb_entries').select('*').order('created_at', { ascending: false }),
      supabase.from('contractor_ra_bills').select('*').order('created_at', { ascending: false }),
      supabase.from('projects').select('id, name').order('name', { ascending: true }),
      supabase.from('vendors').select('*').order('name', { ascending: true }),
    ]);

    if (!boqRes.error && boqRes.data) {
      setBoqList(
        (boqRes.data as any[]).map((b) => ({
          id: String(b.id),
          project_id: String(b.project_id || ''),
          project_name: String(b.project_name || ''),
          boq_code: String(b.boq_code || ''),
          item_description: String(b.item_description || ''),
          unit: String(b.unit || 'Cum'),
          total_boq_qty: Number(b.total_boq_qty ?? 0),
          unit_rate: Number(b.unit_rate ?? 0),
          executed_qty: Number(b.executed_qty ?? 0),
          billed_qty: Number(b.billed_qty ?? 0),
        }))
      );
    }

    if (!mbRes.error && mbRes.data) {
      setMbEntries(
        (mbRes.data as any[]).map((m) => ({
          id: String(m.id),
          entry_date: String(m.entry_date || ''),
          mb_book_no: String(m.mb_book_no || 'MB-01'),
          page_no: String(m.page_no || ''),
          project_id: String(m.project_id || ''),
          project_name: String(m.project_name || ''),
          contractor_name: String(m.contractor_name || ''),
          contractor_gstin: String(m.contractor_gstin || ''),
          boq_item_id: String(m.boq_item_id || ''),
          boq_code: String(m.boq_code || ''),
          work_description: String(m.work_description || ''),
          unit: String(m.unit || 'Cum'),
          nos: Number(m.nos ?? 1),
          length_m: Number(m.length_m ?? 0),
          breadth_m: Number(m.breadth_m ?? 0),
          depth_m: Number(m.depth_m ?? 0),
          executed_qty: Number(m.executed_qty ?? 0),
          unit_rate: Number(m.unit_rate ?? 0),
          work_value: Number(m.work_value ?? 0),
          status: (m.status === 'BILLED' ? 'BILLED' : 'VERIFIED_MB') as 'VERIFIED_MB' | 'BILLED',
          ra_bill_no: m.ra_bill_no || null,
          recorded_by: String(m.recorded_by || 'Site Engineer'),
          remarks: String(m.remarks || ''),
        }))
      );
    }

    if (!raRes.error && raRes.data) {
      const normalizedBills = (raRes.data as any[]).map((r) => ({
        id: String(r.id),
        ra_bill_number: String(r.ra_bill_number || ''),
        bill_date: String(r.bill_date || ''),
        project_name: String(r.project_name || ''),
        contractor_name: String(r.contractor_name || ''),
        contractor_gstin: String(r.contractor_gstin || ''),
        contractor_pan: String(r.contractor_pan || ''),
        work_order_ref: String(r.work_order_ref || ''),
        period_from: String(r.period_from || ''),
        period_to: String(r.period_to || ''),
        items: Array.isArray(r.items) ? r.items : [],
        current_gross_amount: Number(r.current_gross_amount ?? 0),
        gst_type: (r.gst_type === 'IGST' ? 'IGST' : 'CGST_SGST') as 'CGST_SGST' | 'IGST',
        gst_rate: Number(r.gst_rate ?? 18),
        gst_amount: Number(r.gst_amount ?? 0),
        total_with_gst: Number(r.total_with_gst ?? 0),
        retention_percent: Number(r.retention_percent ?? 5),
        retention_amount: Number(r.retention_amount ?? 0),
        tds_percent: Number(r.tds_percent ?? 2),
        tds_amount: Number(r.tds_amount ?? 0),
        net_payable: Number(r.net_payable ?? 0),
        status: String(r.status || 'CERTIFIED_POSTED'),
        certified_by: String(r.certified_by || ''),
        remarks: String(r.remarks || ''),
      }));
      setRaBills(normalizedBills);
      const nextSeq = String(normalizedBills.length + 1).padStart(3, '0');
      setRaForm((prev) => ({
        ...prev,
        ra_bill_number: `UEPL/RA/2026-27/${nextSeq}`,
      }));
    }

    if (!projRes.error && projRes.data) {
      setProjects(
        projRes.data.map((p: any) => ({
          id: String(p.id),
          name: String(p.name || p.project_name || 'Project'),
        }))
      );
    }

    if (!vendRes.error && vendRes.data) {
      setVendors(
        vendRes.data.map((v: any) => ({
          id: String(v.id),
          name: String(v.name || v.vendor_name || 'Contractor'),
          gstin: String(v.gstin || v.gst_number || ''),
        }))
      );
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchAllBillingData();
  }, []);

  // Auto-calculate Measurement Book Quantity from Dimensions (Nos * L * B * D) or Direct Qty
  const computedMbQty = useMemo(() => {
    if (mbForm.direct_qty && Number(mbForm.direct_qty) > 0) {
      return Number(Number(mbForm.direct_qty).toFixed(3));
    }
    const nos = Number(mbForm.nos) || 1;
    const l = Number(mbForm.length_m) || 0;
    const b = Number(mbForm.breadth_m) || 0;
    const d = Number(mbForm.depth_m) || 0;

    if (l > 0 && b > 0 && d > 0) return Number((nos * l * b * d).toFixed(3));
    if (l > 0 && b > 0) return Number((nos * l * b).toFixed(3));
    if (l > 0) return Number((nos * l).toFixed(3));
    return 0;
  }, [mbForm.nos, mbForm.length_m, mbForm.breadth_m, mbForm.depth_m, mbForm.direct_qty]);

  const computedMbValue = useMemo(() => {
    const rate = Number(mbForm.unit_rate) || 0;
    return Number((computedMbQty * rate).toFixed(2));
  }, [computedMbQty, mbForm.unit_rate]);

  // Select BOQ item inside DPR/MB form to auto-fill description, unit, rate, project
  const handleSelectBoqForMB = (boqId: string) => {
    const found = boqList.find((b) => b.id === boqId);
    if (!found) {
      setMbForm((prev) => ({ ...prev, boq_item_id: '', boq_code: '' }));
      return;
    }
    setMbForm((prev) => ({
      ...prev,
      boq_item_id: found.id,
      boq_code: found.boq_code,
      project_name: found.project_name,
      work_description: found.item_description,
      unit: found.unit,
      unit_rate: String(found.unit_rate),
    }));
  };

  // Save BOQ Item
  const handleCreateBOQ = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boqForm.project_name.trim() || !boqForm.boq_code.trim() || !boqForm.item_description.trim()) {
      setErrorMsg('Project, BOQ Code aur Work Description zaroori hain.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.from('boq_items').insert([
      {
        project_id: boqForm.project_id,
        project_name: boqForm.project_name.trim(),
        boq_code: boqForm.boq_code.trim().toUpperCase(),
        item_description: boqForm.item_description.trim(),
        unit: boqForm.unit,
        total_boq_qty: Number(boqForm.total_boq_qty) || 0,
        unit_rate: Number(boqForm.unit_rate) || 0,
        executed_qty: 0,
        billed_qty: 0,
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`BOQ save error: ${error.message}`);
    } else {
      setShowBoqModal(false);
      setBoqForm({
        project_id: '',
        project_name: '',
        boq_code: '',
        item_description: '',
        unit: 'Cum',
        total_boq_qty: '',
        unit_rate: '',
      });
      showToast('BOQ Item master mein save ho gaya.');
      fetchAllBillingData();
    }
  };

  // Record DPR / MB Entry
  const handleRecordDprMb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canLogDPR(currentRole)) {
      setErrorMsg(`Role ${currentRole} ko DPR/MB record karne ki permission nahi hai.`);
      return;
    }
    if (!mbForm.project_name.trim() || !mbForm.contractor_name.trim() || !mbForm.work_description.trim()) {
      setErrorMsg('Project, Contractor Name aur Work Description zaroori hain.');
      return;
    }
    if (computedMbQty <= 0) {
      setErrorMsg('Valid measurement dimensions ya direct executed quantity enter karein.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const rate = Number(mbForm.unit_rate) || 0;

    const { error } = await supabase.from('dpr_mb_entries').insert([
      {
        entry_date: mbForm.entry_date,
        mb_book_no: mbForm.mb_book_no.trim() || 'MB-01',
        page_no: mbForm.page_no.trim(),
        project_name: mbForm.project_name.trim(),
        contractor_name: mbForm.contractor_name.trim(),
        contractor_gstin: mbForm.contractor_gstin.trim().toUpperCase(),
        boq_item_id: mbForm.boq_item_id || null,
        boq_code: mbForm.boq_code.trim(),
        work_description: mbForm.work_description.trim(),
        unit: mbForm.unit,
        nos: Number(mbForm.nos) || 1,
        length_m: Number(mbForm.length_m) || 0,
        breadth_m: Number(mbForm.breadth_m) || 0,
        depth_m: Number(mbForm.depth_m) || 0,
        executed_qty: computedMbQty,
        unit_rate: rate,
        work_value: computedMbValue,
        status: 'VERIFIED_MB',
        recorded_by: currentRole,
        remarks: mbForm.remarks.trim(),
      },
    ]);

    if (!error && mbForm.boq_item_id) {
      const targetBoq = boqList.find((b) => b.id === mbForm.boq_item_id);
      if (targetBoq) {
        await supabase
          .from('boq_items')
          .update({ executed_qty: Number((targetBoq.executed_qty + computedMbQty).toFixed(3)) })
          .eq('id', targetBoq.id);
      }
    }

    setSubmitting(false);

    if (error) {
      setErrorMsg(`DPR/MB save error: ${error.message}`);
    } else {
      setMbForm((prev) => ({
        ...prev,
        page_no: '',
        length_m: '',
        breadth_m: '',
        depth_m: '',
        direct_qty: '',
        remarks: '',
      }));
      showToast(
        `DPR/MB Entry (${computedMbQty} ${mbForm.unit}) record ho gayi aur RA Billing queue mein ready hai.`
      );
      fetchAllBillingData();
    }
  };

  // Unbilled Verified MB Entries
  const unbilledMbList = useMemo(() => {
    return mbEntries.filter((m) => m.status === 'VERIFIED_MB');
  }, [mbEntries]);

  const uniqueUnbilledContractors = useMemo(() => {
    return Array.from(new Set(unbilledMbList.map((m) => m.contractor_name)));
  }, [unbilledMbList]);

  const eligibleMbForRA = useMemo(() => {
    if (!raContractorFilter) return unbilledMbList;
    return unbilledMbList.filter((m) => m.contractor_name === raContractorFilter);
  }, [unbilledMbList, raContractorFilter]);

  const toggleSelectMb = (id: string) => {
    setSelectedMbIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Live RA Bill Tax, Retention & TDS Computation
  const raCalculation = useMemo(() => {
    const selectedRows = eligibleMbForRA.filter((m) => selectedMbIds.includes(m.id));
    const gross = Number(
      selectedRows.reduce((s, r) => s + r.work_value, 0).toFixed(2)
    );
    const gstAmount = Number(((gross * Number(raForm.gst_rate)) / 100).toFixed(2));
    const totalWithGst = Number((gross + gstAmount).toFixed(2));
    const retentionAmount = Number(
      ((gross * Number(raForm.retention_percent)) / 100).toFixed(2)
    );
    const tdsAmount = Number(((gross * Number(raForm.tds_percent)) / 100).toFixed(2));
    const netPayable = Math.max(
      0,
      Number((totalWithGst - retentionAmount - tdsAmount).toFixed(2))
    );

    return {
      selectedRows,
      gross,
      gstAmount,
      totalWithGst,
      retentionAmount,
      tdsAmount,
      netPayable,
    };
  }, [eligibleMbForRA, selectedMbIds, raForm.gst_rate, raForm.retention_percent, raForm.tds_percent]);

  const handleCertifyAndPostRABill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCertifyRABill(currentRole)) {
      setErrorMsg(
        `Access Restricted: Role ${currentRole} ko Contractor RA Bill certify/post karne ki permission nahi hai.`
      );
      return;
    }
    if (raCalculation.selectedRows.length === 0) {
      setErrorMsg('RA Bill generate karne ke liye kam se kam ek unbilled MB entry select karein.');
      return;
    }

    const contractorsInSelection = Array.from(
      new Set(raCalculation.selectedRows.map((r) => r.contractor_name))
    );
    if (contractorsInSelection.length > 1) {
      setErrorMsg('Ek RA Bill mein sirf ek hi Contractor ki MB entries select karein.');
      return;
    }

    const primaryRow = raCalculation.selectedRows[0];

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.rpc('post_contractor_ra_bill', {
      p_ra_bill_number: raForm.ra_bill_number.trim(),
      p_bill_date: raForm.bill_date,
      p_project_id: primaryRow.project_id || '',
      p_project_name: primaryRow.project_name,
      p_contractor_name: primaryRow.contractor_name,
      p_contractor_gstin:
        raForm.contractor_gstin.trim().toUpperCase() || primaryRow.contractor_gstin || '',
      p_contractor_pan: raForm.contractor_pan.trim().toUpperCase(),
      p_work_order_ref: raForm.work_order_ref.trim(),
      p_period_from: raForm.period_from,
      p_period_to: raForm.period_to,
      p_mb_ids: raCalculation.selectedRows.map((r) => r.id),
      p_items: raCalculation.selectedRows,
      p_current_gross_amount: raCalculation.gross,
      p_gst_type: raForm.gst_type,
      p_gst_rate: Number(raForm.gst_rate),
      p_gst_amount: raCalculation.gstAmount,
      p_total_with_gst: raCalculation.totalWithGst,
      p_retention_percent: Number(raForm.retention_percent),
      p_retention_amount: raCalculation.retentionAmount,
      p_tds_percent: Number(raForm.tds_percent),
      p_tds_amount: raCalculation.tdsAmount,
      p_net_payable: raCalculation.netPayable,
      p_certified_by: currentRole === 'MD' ? 'Managing Director' : 'Billing & Accounts Officer',
      p_certified_by_role: currentRole,
      p_remarks: raForm.remarks.trim(),
    });

    setSubmitting(false);

    if (error) {
      setErrorMsg(`RA Bill Certification Error: ${error.message}`);
    } else {
      const billNo = raForm.ra_bill_number;
      setSelectedMbIds([]);
      showToast(
        `${billNo} certify ho gaya — MB entries locked, Retention/TDS booked aur Finance Ledger update ho gaya.`
      );
      setActiveTab('RA_REGISTER');
      fetchAllBillingData();
    }
  };

  const kpis = useMemo(() => {
    const unbilledValue = unbilledMbList.reduce((s, m) => s + m.work_value, 0);
    const totalCertifiedGross = raBills.reduce((s, b) => s + b.current_gross_amount, 0);
    const totalRetentionHeld = raBills.reduce((s, b) => s + b.retention_amount, 0);
    return {
      unbilledCount: unbilledMbList.length,
      unbilledValue,
      totalCertifiedGross,
      totalRetentionHeld,
    };
  }, [unbilledMbList, raBills]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-600 text-white rounded-lg shadow-sm">
            <HardHat className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Contractor RA Billing, DPR &amp; BOQ Sync
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • DPR &amp; Measurement Book → RA Bill (GST, Retention, TDS 194C) → Finance Ledger
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg">
            <span className="text-xs font-bold text-slate-600 uppercase">Active Role:</span>
            <select
              value={currentRole}
              onChange={(e) => setCurrentRole(e.target.value as ErpRole)}
              className="text-xs font-bold text-amber-900 bg-transparent focus:outline-none"
            >
              {(Object.keys(ROLE_LABELS) as ErpRole[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={fetchAllBillingData}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Sync Data
          </button>
        </div>
      </div>

      {/* Site Engineer Policy Banner */}
      {currentRole === 'SITE_ENGINEER' && (
        <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-950 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
          <Ruler className="w-5 h-5 text-amber-700 shrink-0" />
          <div>
            <strong>Site Engineer Execution Mode:</strong> Aap daily site work progress (DPR) aur Measurement Book (MB) quantities record kar sakte hain. Final RA Bill certification aur Finance Ledger posting <strong>Billing / Accounts / MD</strong> ke paas locked hai.
          </div>
        </div>
      )}

      {/* Alerts */}
      {errorMsg && (
        <div className="mb-4 flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-amber-700">Unbilled Verified MB</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{kpis.unbilledCount} Entries</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Work Value: ₹{kpis.unbilledValue.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700">Certified RA Bills</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{raBills.length} Bills</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Gross Work: ₹{kpis.totalCertifiedGross.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-indigo-700">Retention Security Held</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            ₹{kpis.totalRetentionHeld.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Booked in Retention Liability</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-blue-700">BOQ Line Items</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{boqList.length} Items</p>
          <p className="text-xs text-slate-500 mt-0.5">Linked with DPR &amp; RA Billing</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { key: 'DPR_MB', label: '1. DPR & Measurement Book (MB)', icon: Ruler },
          {
            key: 'GENERATE_RA',
            label: `2. Certify Contractor RA Bill (${unbilledMbList.length})`,
            icon: Calculator,
          },
          { key: 'RA_REGISTER', label: `3. Certified RA Bills (${raBills.length})`, icon: Receipt },
          { key: 'BOQ', label: `4. BOQ & Execution Progress (${boqList.length})`, icon: FileSpreadsheet },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key as any)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                active
                  ? 'bg-amber-600 text-white shadow-[0_3px_0_0_#92400e]'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DPR & MEASUREMENT BOOK ENTRY */}
      {activeTab === 'DPR_MB' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form
            onSubmit={handleRecordDprMb}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 h-fit"
          >
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Record DPR &amp; Measurement Book Entry
              </h2>
              <p className="text-xs text-slate-500">
                Dimensions (Nos × L × B × D) ya direct executed quantity enter karein
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Date</label>
                <input
                  required
                  type="date"
                  value={mbForm.entry_date}
                  onChange={(e) => setMbForm({ ...mbForm, entry_date: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  MB Book No
                </label>
                <input
                  type="text"
                  value={mbForm.mb_book_no}
                  onChange={(e) => setMbForm({ ...mbForm, mb_book_no: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Page No
                </label>
                <input
                  type="text"
                  value={mbForm.page_no}
                  onChange={(e) => setMbForm({ ...mbForm, page_no: e.target.value })}
                  placeholder="P-14"
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {boqList.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Link BOQ Item (Auto-fills Rate &amp; Unit)
                </label>
                <select
                  value={mbForm.boq_item_id}
                  onChange={(e) => handleSelectBoqForMB(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Select BOQ Item (Optional) --</option>
                  {boqList.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.boq_code} — {b.item_description} (₹{b.unit_rate}/{b.unit})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Project / Site *
                </label>
                {projects.length > 0 && (
                  <select
                    value={mbForm.project_name}
                    onChange={(e) => setMbForm({ ...mbForm, project_name: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white mb-1.5"
                  >
                    <option value="">-- Select Site --</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  required
                  type="text"
                  value={mbForm.project_name}
                  onChange={(e) => setMbForm({ ...mbForm, project_name: e.target.value })}
                  placeholder="Project / Site Name"
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Sub-Contractor Name *
                </label>
                {vendors.length > 0 && (
                  <select
                    onChange={(e) => {
                      const v = vendors.find((x) => x.name === e.target.value);
                      setMbForm({
                        ...mbForm,
                        contractor_name: e.target.value,
                        contractor_gstin: v?.gstin || mbForm.contractor_gstin,
                      });
                    }}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white mb-1.5"
                  >
                    <option value="">-- Select Contractor --</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.name}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  required
                  type="text"
                  value={mbForm.contractor_name}
                  onChange={(e) => setMbForm({ ...mbForm, contractor_name: e.target.value })}
                  placeholder="Contractor Agency Name"
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Work Item Description *
              </label>
              <input
                required
                type="text"
                value={mbForm.work_description}
                onChange={(e) => setMbForm({ ...mbForm, work_description: e.target.value })}
                placeholder="e.g. M25 RCC Slab Casting / Brick Masonry"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            {/* Measurement Dimensions */}
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2.5">
              <div className="text-[11px] font-bold uppercase text-slate-600">
                Measurement Sheet (Nos × L × B × D) OR Direct Qty
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Nos</label>
                  <input
                    type="number"
                    step="any"
                    value={mbForm.nos}
                    onChange={(e) => setMbForm({ ...mbForm, nos: e.target.value })}
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Length (m)</label>
                  <input
                    type="number"
                    step="any"
                    value={mbForm.length_m}
                    onChange={(e) => setMbForm({ ...mbForm, length_m: e.target.value })}
                    placeholder="0"
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Breadth (m)</label>
                  <input
                    type="number"
                    step="any"
                    value={mbForm.breadth_m}
                    onChange={(e) => setMbForm({ ...mbForm, breadth_m: e.target.value })}
                    placeholder="0"
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Depth (m)</label>
                  <input
                    type="number"
                    step="any"
                    value={mbForm.depth_m}
                    onChange={(e) => setMbForm({ ...mbForm, depth_m: e.target.value })}
                    placeholder="0"
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">
                    Or Direct Qty
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={mbForm.direct_qty}
                    onChange={(e) => setMbForm({ ...mbForm, direct_qty: e.target.value })}
                    placeholder="Override"
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Unit</label>
                  <select
                    value={mbForm.unit}
                    onChange={(e) => setMbForm({ ...mbForm, unit: e.target.value })}
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  >
                    {WORK_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">BOQ Rate (₹)</label>
                  <input
                    required
                    type="number"
                    step="any"
                    value={mbForm.unit_rate}
                    onChange={(e) => setMbForm({ ...mbForm, unit_rate: e.target.value })}
                    placeholder="0"
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold">
                <span>
                  Computed Qty: {computedMbQty} {mbForm.unit}
                </span>
                <span className="text-amber-800">
                  Work Value: ₹{computedMbValue.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !canLogDPR(currentRole)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-amber-600 rounded-lg shadow-[0_3px_0_0_#92400e] hover:bg-amber-700 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Saving MB Entry...' : 'Verify & Post to Measurement Book'}
            </button>
          </form>

          {/* Measurement Book Register */}
          <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Site Measurement Book (MB) &amp; DPR Log ({mbEntries.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              {mbEntries.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  Abhi koi DPR / MB measurement entry record nahi hui hai.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                      <th className="py-3 px-3">Date &amp; MB Ref</th>
                      <th className="py-3 px-3">Contractor &amp; Site</th>
                      <th className="py-3 px-3">Work Item</th>
                      <th className="py-3 px-3 text-right">Qty</th>
                      <th className="py-3 px-3 text-right">Value (₹)</th>
                      <th className="py-3 px-3">Billing Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {mbEntries.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-800">{m.entry_date}</div>
                          <div className="text-slate-500">
                            {m.mb_book_no} {m.page_no ? `(${m.page_no})` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{m.contractor_name}</div>
                          <div className="text-slate-500">{m.project_name}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-800">{m.work_description}</div>
                          {m.boq_code && (
                            <span className="text-[10px] font-bold text-indigo-700">
                              BOQ: {m.boq_code}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold">
                          {m.executed_qty} {m.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-bold">
                          ₹{m.work_value.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          {m.status === 'BILLED' ? (
                            <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
                              Billed ({m.ra_bill_no})
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-800">
                              Verified MB (Unbilled)
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CERTIFY CONTRACTOR RA BILL */}
      {activeTab === 'GENERATE_RA' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Generate &amp; Certify Contractor Running Account (RA) Bill
              </h2>
              <p className="text-xs text-slate-500">
                Verified MB measurements select karein — GST, Retention aur TDS Sec 194C calculation ke saath Finance Ledger mein post hoga
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600 uppercase">Filter Contractor:</span>
              <select
                value={raContractorFilter}
                onChange={(e) => {
                  setRaContractorFilter(e.target.value);
                  setSelectedMbIds([]);
                }}
                className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- All Unbilled Contractors --</option>
                {uniqueUnbilledContractors.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!canCertifyRABill(currentRole) && (
            <div className="bg-rose-50 border border-rose-200 text-rose-900 p-3.5 rounded-lg text-xs flex items-center gap-2.5">
              <Lock className="w-5 h-5 text-rose-600 shrink-0" />
              <span>
                <strong>Certification Locked:</strong> Role {currentRole} ko RA Bill certify karke Finance Ledger mein post karne ka adhikar nahi hai.
              </span>
            </div>
          )}

          {/* Unbilled MB Selection Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-100 px-4 py-2.5 text-xs font-bold uppercase text-slate-700 border-b border-slate-200">
              Select Verified Measurement Book (MB) Entries for Current RA Bill
            </div>
            {eligibleMbForRA.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Abhi koi unbilled Verified MB entry available nahi hai. Pehle Tab 1 se DPR/MB record karein.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                      <th className="py-2.5 px-3 text-center">Select</th>
                      <th className="py-2.5 px-3">Date / MB</th>
                      <th className="py-2.5 px-3">Contractor</th>
                      <th className="py-2.5 px-3">Work Description</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Rate (₹)</th>
                      <th className="py-2.5 px-3 text-right">Gross Value (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {eligibleMbForRA.map((m) => {
                      const checked = selectedMbIds.includes(m.id);
                      return (
                        <tr
                          key={m.id}
                          onClick={() => toggleSelectMb(m.id)}
                          className={`cursor-pointer ${
                            checked ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              className="rounded border-slate-300 text-amber-600"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            {m.entry_date} ({m.mb_book_no})
                          </td>
                          <td className="py-2.5 px-3 font-semibold">{m.contractor_name}</td>
                          <td className="py-2.5 px-3">{m.work_description}</td>
                          <td className="py-2.5 px-3 text-right">
                            {m.executed_qty} {m.unit}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {m.unit_rate.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold">
                            ₹{m.work_value.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* RA Bill Statutory Deductions & Certification Form */}
          <form onSubmit={handleCertifyAndPostRABill} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  RA Bill Number
                </label>
                <input
                  required
                  type="text"
                  value={raForm.ra_bill_number}
                  onChange={(e) => setRaForm({ ...raForm, ra_bill_number: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-bold text-amber-800 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Bill Certification Date
                </label>
                <input
                  required
                  type="date"
                  value={raForm.bill_date}
                  onChange={(e) => setRaForm({ ...raForm, bill_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Contractor PAN (For Sec 194C)
                </label>
                <input
                  type="text"
                  value={raForm.contractor_pan}
                  onChange={(e) => setRaForm({ ...raForm, contractor_pan: e.target.value })}
                  placeholder="AABCU9603R"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Work Order Ref No.
                </label>
                <input
                  type="text"
                  value={raForm.work_order_ref}
                  onChange={(e) => setRaForm({ ...raForm, work_order_ref: e.target.value })}
                  placeholder="UEPL/WO/2026/04"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  GST Type
                </label>
                <select
                  value={raForm.gst_type}
                  onChange={(e) =>
                    setRaForm({ ...raForm, gst_type: e.target.value as 'CGST_SGST' | 'IGST' })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="CGST_SGST">CGST + SGST</option>
                  <option value="IGST">IGST</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  GST Slab (%)
                </label>
                <select
                  value={raForm.gst_rate}
                  onChange={(e) => setRaForm({ ...raForm, gst_rate: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value={0}>0% (Unregistered / Exempt)</option>
                  <option value={12}>12% Works Contract</option>
                  <option value={18}>18% Works Contract</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Retention Deduction (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="20"
                  value={raForm.retention_percent}
                  onChange={(e) =>
                    setRaForm({ ...raForm, retention_percent: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  TDS u/s 194C (%)
                </label>
                <select
                  value={raForm.tds_percent}
                  onChange={(e) => setRaForm({ ...raForm, tds_percent: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value={0}>0% (Exempt / Nil)</option>
                  <option value={1}>1% (Individual / HUF Contractor)</option>
                  <option value={2}>2% (Company / Firm Contractor)</option>
                </select>
              </div>
            </div>

            {/* Financial Abstract Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block">Gross Work Done</span>
                <strong className="text-base text-slate-900">
                  ₹{raCalculation.gross.toLocaleString('en-IN')}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Add: GST ({raForm.gst_rate}%)</span>
                <strong className="text-base text-indigo-700">
                  +₹{raCalculation.gstAmount.toLocaleString('en-IN')}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">
                  Less: Retention ({raForm.retention_percent}%)
                </span>
                <strong className="text-base text-rose-700">
                  -₹{raCalculation.retentionAmount.toLocaleString('en-IN')}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Less: TDS ({raForm.tds_percent}%)</span>
                <strong className="text-base text-rose-700">
                  -₹{raCalculation.tdsAmount.toLocaleString('en-IN')}
                </strong>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                <span className="text-emerald-800 font-bold block">Net Payable to Contractor</span>
                <strong className="text-lg text-emerald-900">
                  ₹{raCalculation.netPayable.toLocaleString('en-IN')}
                </strong>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  submitting ||
                  !canCertifyRABill(currentRole) ||
                  raCalculation.selectedRows.length === 0
                }
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-600 rounded-lg shadow-[0_3px_0_0_#065f46] hover:bg-emerald-700 disabled:opacity-40"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting
                  ? 'Posting RA Bill & Ledger...'
                  : 'Certify RA Bill & Post to Finance Ledger'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: CERTIFIED RA BILL REGISTER */}
      {activeTab === 'RA_REGISTER' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 font-bold text-slate-900">
            Certified Contractor RA Bills ({raBills.length})
          </div>
          {raBills.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Abhi tak koi Contractor RA Bill certify nahi hua hai.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                    <th className="py-3.5 px-4">RA Bill No &amp; Date</th>
                    <th className="py-3.5 px-4">Contractor &amp; Project</th>
                    <th className="py-3.5 px-4 text-right">Gross + GST (₹)</th>
                    <th className="py-3.5 px-4 text-right">Retention &amp; TDS (₹)</th>
                    <th className="py-3.5 px-4 text-right">Net Payable (₹)</th>
                    <th className="py-3.5 px-4 text-right">A4 Abstract</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {raBills.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-amber-800">{b.ra_bill_number}</div>
                        <div className="text-slate-500">{b.bill_date}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{b.contractor_name}</div>
                        <div className="text-slate-500">{b.project_name}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-semibold">
                          ₹{b.total_with_gst.toLocaleString('en-IN')}
                        </div>
                        <div className="text-slate-500">
                          Base ₹{b.current_gross_amount.toLocaleString('en-IN')} + GST ₹
                          {b.gst_amount.toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right text-rose-700">
                        <div>Ret: -₹{b.retention_amount.toLocaleString('en-IN')}</div>
                        <div>TDS: -₹{b.tds_amount.toLocaleString('en-IN')}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-emerald-700">
                        ₹{b.net_payable.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setPrintBill(b)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100"
                        >
                          <Printer className="w-3.5 h-3.5" /> A4 RA Bill
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BOQ MASTER & EXECUTION PROGRESS */}
      {activeTab === 'BOQ' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Project BOQ Master &amp; Cumulative Execution Progress
            </h2>
            <button
              onClick={() => setShowBoqModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" /> Add BOQ Item
            </button>
          </div>

          <div className="overflow-x-auto">
            {boqList.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Abhi koi BOQ item add nahi hai. &ldquo;Add BOQ Item&rdquo; button se sanctioned BOQ items add karein.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">BOQ Code</th>
                    <th className="py-3 px-4">Project &amp; Work Description</th>
                    <th className="py-3 px-4 text-right">Sanctioned Qty</th>
                    <th className="py-3 px-4 text-right">Executed (MB)</th>
                    <th className="py-3 px-4 text-right">Billed (RA)</th>
                    <th className="py-3 px-4 text-right">Rate (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {boqList.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-indigo-700">{b.boq_code}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{b.item_description}</div>
                        <div className="text-slate-500">{b.project_name}</div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {b.total_boq_qty} {b.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-amber-700">
                        {b.executed_qty} {b.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                        {b.billed_qty} {b.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-bold">
                        ₹{b.unit_rate.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ADD BOQ ITEM MODAL */}
      {showBoqModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Sanctioned BOQ Item</h3>
              <button onClick={() => setShowBoqModal(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleCreateBOQ} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Project / Site Name *
                </label>
                <input
                  required
                  type="text"
                  value={boqForm.project_name}
                  onChange={(e) => setBoqForm({ ...boqForm, project_name: e.target.value })}
                  placeholder="Project Name"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    BOQ Item Code *
                  </label>
                  <input
                    required
                    type="text"
                    value={boqForm.boq_code}
                    onChange={(e) => setBoqForm({ ...boqForm, boq_code: e.target.value })}
                    placeholder="BOQ-CIV-01"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Unit
                  </label>
                  <select
                    value={boqForm.unit}
                    onChange={(e) => setBoqForm({ ...boqForm, unit: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {WORK_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Work Description *
                </label>
                <input
                  required
                  type="text"
                  value={boqForm.item_description}
                  onChange={(e) => setBoqForm({ ...boqForm, item_description: e.target.value })}
                  placeholder="Earthwork Excavation / RCC M25"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Total BOQ Quantity *
                  </label>
                  <input
                    required
                    type="number"
                    step="any"
                    value={boqForm.total_boq_qty}
                    onChange={(e) => setBoqForm({ ...boqForm, total_boq_qty: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Contract Rate (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="any"
                    value={boqForm.unit_rate}
                    onChange={(e) => setBoqForm({ ...boqForm, unit_rate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowBoqModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
                >
                  Save BOQ Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 PRINTABLE CONTRACTOR RA BILL MODAL */}
      {printBill && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden">
            <div className="p-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-sm font-bold text-slate-800">
                A4 Contractor Running Account (RA) Bill Certificate
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-amber-600 rounded-lg hover:bg-amber-700"
                >
                  <Printer className="w-4 h-4" /> Print / Save A4 RA Bill
                </button>
                <button
                  onClick={() => setPrintBill(null)}
                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 text-slate-900 text-xs">
              <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
                <div>
                  <h1 className="text-xl font-extrabold tracking-wide">
                    UNIVERSAL ENGICON PVT LTD
                  </h1>
                  <p className="text-[11px] text-slate-600 font-medium">
                    Civil Construction, Infrastructure &amp; Real Estate Developers
                  </p>
                  <p className="text-[11px] text-slate-600">Head Office: Patna, Bihar, India</p>
                </div>
                <div className="text-right">
                  <div className="text-base font-extrabold uppercase text-amber-800">
                    CONTRACTOR RA BILL CERTIFICATE
                  </div>
                  <div className="font-bold mt-1">Bill No: {printBill.ra_bill_number}</div>
                  <div>Date: {printBill.bill_date}</div>
                  {printBill.work_order_ref && <div>WO Ref: {printBill.work_order_ref}</div>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border border-slate-300 rounded p-3">
                <div>
                  <div className="font-bold uppercase text-slate-500 text-[10px] mb-1">
                    Sub-Contractor Details
                  </div>
                  <div className="font-bold text-sm">{printBill.contractor_name}</div>
                  {printBill.contractor_gstin && <div>GSTIN: {printBill.contractor_gstin}</div>}
                  {printBill.contractor_pan && <div>PAN: {printBill.contractor_pan}</div>}
                </div>
                <div className="border-l border-slate-300 pl-4">
                  <div className="font-bold uppercase text-slate-500 text-[10px] mb-1">
                    Project &amp; Measurement Period
                  </div>
                  <div className="font-bold text-sm">{printBill.project_name}</div>
                  <div>
                    Period: {printBill.period_from} to {printBill.period_to}
                  </div>
                  <div>Certified By: {printBill.certified_by}</div>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-400">
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="border border-slate-400 py-2 px-2 text-center">#</th>
                    <th className="border border-slate-400 py-2 px-2 text-left">
                      Work Description &amp; MB Ref
                    </th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Executed Qty</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Rate (₹)</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {printBill.items.map((it: any, idx: number) => (
                    <tr key={idx}>
                      <td className="border border-slate-400 py-1.5 px-2 text-center">{idx + 1}</td>
                      <td className="border border-slate-400 py-1.5 px-2">
                        {it.work_description} ({it.mb_book_no})
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right">
                        {it.executed_qty} {it.unit}
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right">
                        {Number(it.unit_rate).toLocaleString('en-IN')}
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right font-semibold">
                        {Number(it.work_value).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end">
                <div className="w-72 border border-slate-400 p-3 space-y-1">
                  <div className="flex justify-between">
                    <span>Gross Work Value:</span>
                    <strong>₹{printBill.current_gross_amount.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Add: GST ({printBill.gst_rate}%):</span>
                    <strong>+₹{printBill.gst_amount.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between text-rose-700">
                    <span>Less: Retention ({printBill.retention_percent}%):</span>
                    <span>-₹{printBill.retention_amount.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-rose-700">
                    <span>Less: TDS u/s 194C ({printBill.tds_percent}%):</span>
                    <span>-₹{printBill.tds_amount.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-400 pt-1 text-sm font-extrabold">
                    <span>Net Payable:</span>
                    <span>₹{printBill.net_payable.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="pt-8 border-t border-slate-300 flex items-end justify-between">
                <div>
                  <div className="mt-6 border-t border-slate-700 pt-1 text-[11px]">
                    Billing Engineer / Site In-Charge
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold">For UNIVERSAL ENGICON PVT LTD</div>
                  <div className="mt-6 border-t border-slate-700 pt-1 text-[11px]">
                    Accounts &amp; Managing Director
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