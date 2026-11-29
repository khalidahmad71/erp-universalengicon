'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Landmark,
  ShieldCheck,
  Lock,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Search,
  RefreshCw,
  Printer,
  IndianRupee,
  Building2,
  FileSpreadsheet,
  X,
  Eye,
} from 'lucide-react';

type ErpRole =
  | 'ACCOUNTANT'
  | 'MD'
  | 'SITE_ENGINEER'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'STORE_MANAGER';

interface PORecord {
  id: string;
  po_number: string;
  po_date: string;
  project_id: string;
  project_name: string;
  vendor_id: string;
  vendor_name: string;
  vendor_gstin: string;
  grand_total: number;
  status: string;
  grn_status: string;
}

interface GRNRecord {
  id: string;
  grn_number: string;
  grn_date: string;
  po_id: string;
  po_number: string;
  project_id: string;
  project_name: string;
  vendor_id: string;
  vendor_name: string;
  vendor_gstin: string;
  invoice_number: string;
  challan_number: string;
  qc_status: string;
  taxable_value: number;
  gst_amount: number;
  total_value: number;
}

interface VendorPaymentRecord {
  id: string;
  voucher_no: string;
  payment_date: string;
  po_id: string;
  po_number: string;
  grn_id: string;
  grn_number: string;
  project_name: string;
  vendor_name: string;
  vendor_gstin: string;
  payment_mode: string;
  bank_account: string;
  utr_cheque_no: string;
  gross_paid: number;
  tds_deducted: number;
  net_paid: number;
  released_by: string;
  released_by_role: string;
  remarks: string;
  created_at: string;
}

interface LedgerEntry {
  id: string;
  entry_date: string;
  voucher_no: string;
  voucher_type: string;
  account_head: string;
  party_name: string;
  project_name: string;
  reference_no: string;
  debit_amount: number;
  credit_amount: number;
  narration: string;
}

interface GateRow {
  gateKey: string;
  gateStatus: 'READY_TO_PAY' | 'LOCKED_NO_GRN' | 'LOCKED_UNAPPROVED_PO' | 'SETTLED';
  gateReason: string;
  po: PORecord;
  grn: GRNRecord | null;
  verifiedPayable: number;
  alreadyPaid: number;
  balancePayable: number;
  latestUTR: string;
}

const ROLE_LABELS: Record<ErpRole, string> = {
  ACCOUNTANT: 'Finance & GST Accountant (Payment Release Authority)',
  MD: 'Managing Director (Full Treasury & Payment Authority)',
  SITE_ENGINEER: 'Site Engineer (View-Only Payment Status Check)',
  PURCHASE_MANAGER: 'Purchase Manager (View-Only)',
  VP_PROCUREMENT: 'VP Procurement (View-Only)',
  PURCHASE_OFFICER: 'Purchase Officer (View-Only)',
  STORE_MANAGER: 'Central Store Manager (View-Only)',
};

const BANK_ACCOUNTS = [
  'HDFC Bank Current A/c - Patna',
  'SBI Corporate Project A/c - Patna',
  'ICICI Bank Escrow / Treasury A/c',
  'Petty Cash / Site Treasury Imprest',
];

const PAYMENT_MODES = ['NEFT/RTGS', 'Cheque', 'UPI', 'Cash/Treasury'];

function canReleasePayment(role: ErpRole): boolean {
  return role === 'ACCOUNTANT' || role === 'MD';
}

export default function FinancePaymentGatePage() {
  const [currentRole, setCurrentRole] = useState<ErpRole>('ACCOUNTANT');
  const [activeTab, setActiveTab] = useState<'PAYMENT_GATE' | 'VOUCHERS' | 'LEDGER'>(
    'PAYMENT_GATE'
  );

  const [poList, setPoList] = useState<PORecord[]>([]);
  const [grnList, setGrnList] = useState<GRNRecord[]>([]);
  const [payments, setPayments] = useState<VendorPaymentRecord[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [gateFilter, setGateFilter] = useState<'ALL' | 'READY_TO_PAY' | 'LOCKED' | 'SETTLED'>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Payment Release Modal State
  const [selectedGateRow, setSelectedGateRow] = useState<GateRow | null>(null);
  const [payForm, setPayForm] = useState({
    voucher_no: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_mode: 'NEFT/RTGS',
    bank_account: BANK_ACCOUNTS[0],
    utr_cheque_no: '',
    gross_paid: 0,
    tds_deducted: 0,
    released_by: 'Finance & Accounts Officer',
    remarks: '',
  });

  // A4 Print Voucher Modal State
  const [printVoucher, setPrintVoucher] = useState<VendorPaymentRecord | null>(null);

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

  const fetchFinanceData = async () => {
    setLoading(true);
    setErrorMsg(null);

    const [poRes, grnRes, payRes, ledRes] = await Promise.all([
      supabase.from('purchase_orders').select('*').order('created_at', { ascending: false }),
      supabase.from('goods_receipt_notes').select('*').order('created_at', { ascending: false }),
      supabase.from('vendor_payments').select('*').order('created_at', { ascending: false }),
      supabase.from('finance_ledger').select('*').order('created_at', { ascending: false }),
    ]);

    if (poRes.error) {
      setErrorMsg(`Data load error: ${poRes.error.message}`);
    } else {
      setPoList(
        ((poRes.data as any[]) || []).map((r) => ({
          id: String(r.id),
          po_number: String(r.po_number || ''),
          po_date: String(r.po_date || ''),
          project_id: String(r.project_id || ''),
          project_name: String(r.project_name || ''),
          vendor_id: String(r.vendor_id || ''),
          vendor_name: String(r.vendor_name || ''),
          vendor_gstin: String(r.vendor_gstin || ''),
          grand_total: Number(r.grand_total ?? 0),
          status: String(r.status || 'PENDING_APPROVAL'),
          grn_status: String(r.grn_status || 'PENDING'),
        }))
      );
    }

    if (!grnRes.error && grnRes.data) {
      setGrnList(
        (grnRes.data as any[]).map((g) => ({
          id: String(g.id),
          grn_number: String(g.grn_number || ''),
          grn_date: String(g.grn_date || ''),
          po_id: String(g.po_id || ''),
          po_number: String(g.po_number || ''),
          project_id: String(g.project_id || ''),
          project_name: String(g.project_name || ''),
          vendor_id: String(g.vendor_id || ''),
          vendor_name: String(g.vendor_name || ''),
          vendor_gstin: String(g.vendor_gstin || ''),
          invoice_number: String(g.invoice_number || ''),
          challan_number: String(g.challan_number || ''),
          qc_status: String(g.qc_status || 'PASSED'),
          taxable_value: Number(g.taxable_value ?? 0),
          gst_amount: Number(g.gst_amount ?? 0),
          total_value: Number(g.total_value ?? 0),
        }))
      );
    }

    if (!payRes.error && payRes.data) {
      setPayments(
        (payRes.data as any[]).map((p) => ({
          id: String(p.id),
          voucher_no: String(p.voucher_no || ''),
          payment_date: String(p.payment_date || ''),
          po_id: String(p.po_id || ''),
          po_number: String(p.po_number || ''),
          grn_id: String(p.grn_id || ''),
          grn_number: String(p.grn_number || ''),
          project_name: String(p.project_name || ''),
          vendor_name: String(p.vendor_name || ''),
          vendor_gstin: String(p.vendor_gstin || ''),
          payment_mode: String(p.payment_mode || 'NEFT/RTGS'),
          bank_account: String(p.bank_account || ''),
          utr_cheque_no: String(p.utr_cheque_no || ''),
          gross_paid: Number(p.gross_paid ?? 0),
          tds_deducted: Number(p.tds_deducted ?? 0),
          net_paid: Number(p.net_paid ?? 0),
          released_by: String(p.released_by || ''),
          released_by_role: String(p.released_by_role || ''),
          remarks: String(p.remarks || ''),
          created_at: String(p.created_at || ''),
        }))
      );
    }

    if (!ledRes.error && ledRes.data) {
      setLedger(
        (ledRes.data as any[]).map((l) => ({
          id: String(l.id),
          entry_date: String(l.entry_date || ''),
          voucher_no: String(l.voucher_no || ''),
          voucher_type: String(l.voucher_type || ''),
          account_head: String(l.account_head || ''),
          party_name: String(l.party_name || ''),
          project_name: String(l.project_name || ''),
          reference_no: String(l.reference_no || ''),
          debit_amount: Number(l.debit_amount ?? 0),
          credit_amount: Number(l.credit_amount ?? 0),
          narration: String(l.narration || ''),
        }))
      );
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchFinanceData();
  }, []);

  // Build 3-Way Match Gate Matrix (PO + GRN + Paid Status)
  const gateRows = useMemo<GateRow[]>(() => {
    const rows: GateRow[] = [];

    poList.forEach((po) => {
      const matchingGRNs = grnList.filter(
        (g) => g.po_id === po.id || g.po_number === po.po_number
      );

      // Case A: PO is NOT APPROVED -> Gate Locked
      if (po.status !== 'APPROVED') {
        rows.push({
          gateKey: `po-${po.id}`,
          gateStatus: 'LOCKED_UNAPPROVED_PO',
          gateReason: `PO Status is ${po.status} (Approval Required)`,
          po,
          grn: null,
          verifiedPayable: 0,
          alreadyPaid: 0,
          balancePayable: 0,
          latestUTR: '-',
        });
        return;
      }

      // Case B: PO is APPROVED, but NO GRN received yet -> Gate Locked
      if (matchingGRNs.length === 0) {
        rows.push({
          gateKey: `po-nogrn-${po.id}`,
          gateStatus: 'LOCKED_NO_GRN',
          gateReason: 'PO Approved, Awaiting Store GRN Verification',
          po,
          grn: null,
          verifiedPayable: 0,
          alreadyPaid: 0,
          balancePayable: 0,
          latestUTR: '-',
        });
        return;
      }

      // Case C: PO APPROVED + GRN(s) exist -> Evaluate per GRN
      matchingGRNs.forEach((grn) => {
        const grnPayments = payments.filter(
          (p) => p.grn_id === grn.id || p.grn_number === grn.grn_number
        );
        const alreadyPaid = Number(
          grnPayments.reduce((sum, p) => sum + p.gross_paid, 0).toFixed(2)
        );
        const verifiedPayable = Number(grn.total_value.toFixed(2));
        const balancePayable = Math.max(0, Number((verifiedPayable - alreadyPaid).toFixed(2)));
        const latestUTR =
          grnPayments.length > 0
            ? `${grnPayments[0].payment_mode}: ${grnPayments[0].utr_cheque_no || grnPayments[0].voucher_no}`
            : '-';

        const isQcValid = grn.qc_status === 'PASSED' || grn.qc_status === 'CONDITIONAL';

        if (!isQcValid) {
          rows.push({
            gateKey: `grn-qc-${grn.id}`,
            gateStatus: 'LOCKED_NO_GRN',
            gateReason: `GRN QC Status is ${grn.qc_status}`,
            po,
            grn,
            verifiedPayable,
            alreadyPaid,
            balancePayable,
            latestUTR,
          });
        } else if (balancePayable <= 0.5) {
          rows.push({
            gateKey: `grn-settled-${grn.id}`,
            gateStatus: 'SETTLED',
            gateReason: '100% Paid against Verified GRN',
            po,
            grn,
            verifiedPayable,
            alreadyPaid,
            balancePayable: 0,
            latestUTR,
          });
        } else {
          rows.push({
            gateKey: `grn-open-${grn.id}`,
            gateStatus: 'READY_TO_PAY',
            gateReason: 'PO Approved + GRN Verified',
            po,
            grn,
            verifiedPayable,
            alreadyPaid,
            balancePayable,
            latestUTR,
          });
        }
      });
    });

    return rows;
  }, [poList, grnList, payments]);

  const openPaymentModal = (row: GateRow) => {
    if (!canReleasePayment(currentRole)) {
      setErrorMsg(
        `Access Restricted: Role ${currentRole} ko payment release karne ki permission nahi hai.`
      );
      return;
    }
    if (row.gateStatus !== 'READY_TO_PAY' || !row.grn) {
      setErrorMsg(`Payment Gate Locked: ${row.gateReason}`);
      return;
    }

    const nextSeq = String(payments.length + 1).padStart(3, '0');
    setSelectedGateRow(row);
    setPayForm({
      voucher_no: `UEPL/PV/2026-27/${nextSeq}`,
      payment_date: new Date().toISOString().split('T')[0],
      payment_mode: 'NEFT/RTGS',
      bank_account: BANK_ACCOUNTS[0],
      utr_cheque_no: '',
      gross_paid: row.balancePayable,
      tds_deducted: 0,
      released_by: currentRole === 'MD' ? 'Managing Director' : 'Finance & Accounts Officer',
      remarks: '',
    });
  };

  const netBankOutflow = useMemo(() => {
    const gross = Number(payForm.gross_paid) || 0;
    const tds = Number(payForm.tds_deducted) || 0;
    return Math.max(0, Number((gross - tds).toFixed(2)));
  }, [payForm.gross_paid, payForm.tds_deducted]);

  const handleReleasePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGateRow || !selectedGateRow.grn) return;

    if (!canReleasePayment(currentRole)) {
      setErrorMsg(`Role ${currentRole} is not authorized to release vendor payments.`);
      return;
    }

    const gross = Number(payForm.gross_paid) || 0;
    const tds = Number(payForm.tds_deducted) || 0;

    if (gross <= 0 || gross > selectedGateRow.balancePayable + 0.5) {
      setErrorMsg(
        `Gross settlement amount ₹1 se ₹${selectedGateRow.balancePayable.toLocaleString('en-IN')} ke beech hona chahiye.`
      );
      return;
    }
    if (tds < 0 || tds > gross) {
      setErrorMsg('TDS amount gross settlement amount se zyada nahi ho sakta.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.rpc('post_vendor_payment', {
      p_voucher_no: payForm.voucher_no.trim(),
      p_payment_date: payForm.payment_date,
      p_po_id: selectedGateRow.po.id,
      p_po_number: selectedGateRow.po.po_number,
      p_grn_id: selectedGateRow.grn.id,
      p_grn_number: selectedGateRow.grn.grn_number,
      p_project_id: selectedGateRow.po.project_id || '',
      p_project_name: selectedGateRow.po.project_name,
      p_vendor_id: selectedGateRow.po.vendor_id || '',
      p_vendor_name: selectedGateRow.po.vendor_name,
      p_vendor_gstin: selectedGateRow.po.vendor_gstin || '',
      p_payment_mode: payForm.payment_mode,
      p_bank_account: payForm.bank_account,
      p_utr_cheque_no: payForm.utr_cheque_no.trim().toUpperCase(),
      p_gross_paid: gross,
      p_tds_deducted: tds,
      p_net_paid: netBankOutflow,
      p_released_by: payForm.released_by.trim(),
      p_released_by_role: currentRole,
      p_remarks: payForm.remarks.trim(),
    });

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Payment Gate Rejected: ${error.message}`);
    } else {
      const vNo = payForm.voucher_no;
      setSelectedGateRow(null);
      showToast(
        `${vNo} release ho gaya — Bank/Treasury voucher aur Finance Ledger double-entry update ho gayi.`
      );
      fetchFinanceData();
    }
  };

  // KPI Metrics
  const kpis = useMemo(() => {
    const readyRows = gateRows.filter((r) => r.gateStatus === 'READY_TO_PAY');
    const lockedRows = gateRows.filter(
      (r) => r.gateStatus === 'LOCKED_NO_GRN' || r.gateStatus === 'LOCKED_UNAPPROVED_PO'
    );
    const totalPayableBalance = readyRows.reduce((s, r) => s + r.balancePayable, 0);
    const totalDisbursed = payments.reduce((s, p) => s + p.net_paid, 0);

    return {
      readyCount: readyRows.length,
      totalPayableBalance,
      lockedCount: lockedRows.length,
      totalDisbursed,
    };
  }, [gateRows, payments]);

  const filteredGateRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gateRows.filter((row) => {
      const matchesFilter =
        gateFilter === 'ALL'
          ? true
          : gateFilter === 'LOCKED'
          ? row.gateStatus === 'LOCKED_NO_GRN' || row.gateStatus === 'LOCKED_UNAPPROVED_PO'
          : row.gateStatus === gateFilter;

      const matchesSearch =
        !q ||
        row.po.po_number.toLowerCase().includes(q) ||
        (row.grn?.grn_number || '').toLowerCase().includes(q) ||
        row.po.vendor_name.toLowerCase().includes(q) ||
        row.po.project_name.toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [gateRows, gateFilter, searchQuery]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (!q) return true;
      return (
        p.voucher_no.toLowerCase().includes(q) ||
        p.vendor_name.toLowerCase().includes(q) ||
        p.po_number.toLowerCase().includes(q) ||
        p.grn_number.toLowerCase().includes(q) ||
        p.utr_cheque_no.toLowerCase().includes(q)
      );
    });
  }, [payments, searchQuery]);

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledger.filter((l) => {
      if (!q) return true;
      return (
        l.voucher_no.toLowerCase().includes(q) ||
        l.account_head.toLowerCase().includes(q) ||
        l.party_name.toLowerCase().includes(q) ||
        l.reference_no.toLowerCase().includes(q)
      );
    });
  }, [ledger, searchQuery]);

  const ledgerTotals = useMemo(() => {
    const debit = filteredLedger.reduce((s, l) => s + l.debit_amount, 0);
    const credit = filteredLedger.reduce((s, l) => s + l.credit_amount, 0);
    return { debit, credit };
  }, [filteredLedger]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      {/* Top Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-700 text-white rounded-lg shadow-sm">
            <Landmark className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Finance, Treasury &amp; Vendor Payment Gate
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • 3-Way Match Enforcement (Approved PO + Verified GRN → Bank/Treasury Release)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Role Authority Switcher */}
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg">
            <span className="text-xs font-bold text-slate-600 uppercase">Active Role:</span>
            <select
              value={currentRole}
              onChange={(e) => setCurrentRole(e.target.value as ErpRole)}
              className="text-xs font-bold text-blue-800 bg-transparent focus:outline-none"
            >
              {(Object.keys(ROLE_LABELS) as ErpRole[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={fetchFinanceData}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Sync Ledger
          </button>
        </div>
      </div>

      {/* Site Engineer View-Only Payment Check Banner */}
      {currentRole === 'SITE_ENGINEER' && (
        <div className="mb-5 bg-blue-50 border border-blue-300 text-blue-950 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
          <Eye className="w-5 h-5 text-blue-700 shrink-0" />
          <div>
            <strong>Site Engineer — View-Only Payment Check Mode:</strong> Aap site vendors ke payments ka live status, UTR/Cheque number, aur pending GRN payables check kar sakte hain. Fund release aur Bank Voucher posting sirf <strong>Accountant / MD</strong> ke paas locked hai.
          </div>
        </div>
      )}

      {!canReleasePayment(currentRole) && currentRole !== 'SITE_ENGINEER' && (
        <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-900 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <strong>View-Only Access ({currentRole}):</strong> Payment release karne ka adhikar sirf Finance &amp; Accounts Department aur Managing Director ke paas hai.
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
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700">Gate Open (Ready to Pay)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{kpis.readyCount} Bills</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Payable: ₹{kpis.totalPayableBalance.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-rose-700">Gate Locked (Blocked)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{kpis.lockedCount} POs</p>
          <p className="text-xs text-slate-500 mt-0.5">Missing PO Approval or GRN</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-blue-700">Bank / Treasury Disbursed</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            ₹{kpis.totalDisbursed.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">{payments.length} Payment Vouchers</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-indigo-700">Ledger Double-Entry</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{ledger.length} Entries</p>
          <p className="text-xs text-slate-500 mt-0.5">GRN + GST + Bank + TDS Synced</p>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab('PAYMENT_GATE')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                activeTab === 'PAYMENT_GATE'
                  ? 'bg-blue-700 text-white shadow-[0_2px_0_0_#1e3a8a]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              3-Way Match Payment Gate ({gateRows.length})
            </button>

            <button
              onClick={() => setActiveTab('VOUCHERS')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                activeTab === 'VOUCHERS'
                  ? 'bg-blue-700 text-white shadow-[0_2px_0_0_#1e3a8a]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <IndianRupee className="w-4 h-4" />
              Bank &amp; Treasury Vouchers ({payments.length})
            </button>

            <button
              onClick={() => setActiveTab('LEDGER')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                activeTab === 'LEDGER'
                  ? 'bg-blue-700 text-white shadow-[0_2px_0_0_#1e3a8a]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Finance &amp; GST Ledger ({ledger.length})
            </button>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PO, GRN, vendor, UTR..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* TAB 1: 3-WAY MATCH VENDOR PAYMENT GATE */}
        {activeTab === 'PAYMENT_GATE' && (
          <div>
            {/* Filter Pills */}
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-500 uppercase mr-1">Gate Filter:</span>
              {[
                { key: 'ALL', label: 'All Records' },
                { key: 'READY_TO_PAY', label: 'Gate Open (Ready to Pay)' },
                { key: 'LOCKED', label: 'Gate Locked (Blocked)' },
                { key: 'SETTLED', label: 'Paid / Settled' },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setGateFilter(f.key as any)}
                  className={`px-3 py-1 rounded-full font-semibold transition-colors ${
                    gateFilter === f.key
                      ? 'bg-slate-800 text-white'
                      : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              {loading ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  Verifying 3-Way Match Gate (PO + GRN + Payments)...
                </div>
              ) : filteredGateRows.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  Abhi koi PO ya GRN record nahi hai. PO approve hone aur Store GRN verify hone par payment gate yahan show hoga.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                      <th className="py-3.5 px-4">Vendor &amp; Project</th>
                      <th className="py-3.5 px-4">1. PO Status</th>
                      <th className="py-3.5 px-4">2. Store GRN</th>
                      <th className="py-3.5 px-4 text-right">GRN Payable (₹)</th>
                      <th className="py-3.5 px-4 text-right">Paid / Balance (₹)</th>
                      <th className="py-3.5 px-4">3. Payment Gate</th>
                      <th className="py-3.5 px-4 text-right">Action / Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredGateRows.map((row) => (
                      <tr key={row.gateKey} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{row.po.vendor_name}</div>
                          <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3" />
                            {row.po.project_name}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-indigo-700 text-xs">
                            {row.po.po_number}
                          </div>
                          {row.po.status === 'APPROVED' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" /> APPROVED
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                              <XCircle className="w-3 h-3" /> {row.po.status}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {row.grn ? (
                            <div>
                              <div className="font-semibold text-emerald-700 text-xs">
                                {row.grn.grn_number}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                QC: {row.grn.qc_status}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                              <Clock className="w-3 h-3" /> No GRN Yet
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right font-semibold text-slate-800">
                          {row.verifiedPayable > 0
                            ? `₹${row.verifiedPayable.toLocaleString('en-IN')}`
                            : '-'}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          {row.verifiedPayable > 0 ? (
                            <div>
                              <div className="text-xs text-emerald-700 font-semibold">
                                Paid: ₹{row.alreadyPaid.toLocaleString('en-IN')}
                              </div>
                              <div className="text-xs font-bold text-slate-900">
                                Bal: ₹{row.balancePayable.toLocaleString('en-IN')}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Blocked</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {row.gateStatus === 'READY_TO_PAY' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">
                              <ShieldCheck className="w-3.5 h-3.5" /> Gate Open — Ready
                            </span>
                          )}
                          {row.gateStatus === 'SETTLED' && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-blue-100 text-blue-800">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Paid &amp; Settled
                              </span>
                              <div className="text-[11px] text-slate-600 mt-1 font-medium">
                                {row.latestUTR}
                              </div>
                            </div>
                          )}
                          {(row.gateStatus === 'LOCKED_NO_GRN' ||
                            row.gateStatus === 'LOCKED_UNAPPROVED_PO') && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-rose-100 text-rose-800">
                                <Lock className="w-3 h-3" /> Gate Locked
                              </span>
                              <div className="text-[11px] text-rose-700 mt-0.5">
                                {row.gateReason}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          {row.gateStatus === 'READY_TO_PAY' ? (
                            canReleasePayment(currentRole) ? (
                              <button
                                onClick={() => openPaymentModal(row)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-lg shadow-[0_2px_0_0_#1e3a8a] hover:bg-blue-800 transition-all"
                              >
                                <IndianRupee className="w-3.5 h-3.5" />
                                Release Payment
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-300 rounded-lg">
                                <Eye className="w-3.5 h-3.5" /> Ready (Finance Queue)
                              </span>
                            )
                          ) : row.gateStatus === 'SETTLED' ? (
                            <span className="text-xs font-semibold text-blue-700">
                              Verified Paid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                              <Lock className="w-3.5 h-3.5" /> Blocked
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
        )}

        {/* TAB 2: BANK & TREASURY PAYMENT VOUCHERS */}
        {activeTab === 'VOUCHERS' && (
          <div className="overflow-x-auto">
            {filteredPayments.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Abhi tak koi vendor payment voucher release nahi hua hai.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3.5 px-4">Voucher &amp; Date</th>
                    <th className="py-3.5 px-4">Vendor &amp; Linked GRN/PO</th>
                    <th className="py-3.5 px-4">Bank / Treasury &amp; UTR</th>
                    <th className="py-3.5 px-4 text-right">Gross (₹)</th>
                    <th className="py-3.5 px-4 text-right">TDS (₹)</th>
                    <th className="py-3.5 px-4 text-right">Net Paid (₹)</th>
                    <th className="py-3.5 px-4 text-right">Voucher</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-blue-700">{p.voucher_no}</div>
                        <div className="text-xs text-slate-500">{p.payment_date}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{p.vendor_name}</div>
                        <div className="text-xs text-slate-500">
                          GRN: {p.grn_number} • PO: {p.po_number}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-semibold text-slate-800">{p.bank_account}</div>
                        <div className="text-indigo-700 font-medium">
                          {p.payment_mode} • Ref: {p.utr_cheque_no || '-'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        ₹{p.gross_paid.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right text-amber-700">
                        {p.tds_deducted > 0 ? `₹${p.tds_deducted.toLocaleString('en-IN')}` : '-'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-emerald-700">
                        ₹{p.net_paid.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setPrintVoucher(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
                        >
                          <Printer className="w-3.5 h-3.5" /> A4 Voucher
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 3: DOUBLE-ENTRY FINANCE & GST LEDGER */}
        {activeTab === 'LEDGER' && (
          <div>
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
              <span className="font-bold text-slate-600 uppercase">
                Double-Entry General &amp; GST Ledger
              </span>
              <div className="flex items-center gap-4 font-bold">
                <span className="text-slate-800">
                  Total Debit: ₹{ledgerTotals.debit.toLocaleString('en-IN')}
                </span>
                <span className="text-slate-800">
                  Total Credit: ₹{ledgerTotals.credit.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              {filteredLedger.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  Finance Ledger abhi empty hai. GRN aur Vendor Payment post hote hi entries yahan automatically dikhengi.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                      <th className="py-3 px-4">Date &amp; Voucher</th>
                      <th className="py-3 px-4">Account Head</th>
                      <th className="py-3 px-4">Party / Project</th>
                      <th className="py-3 px-4">Narration</th>
                      <th className="py-3 px-4 text-right">Debit (₹)</th>
                      <th className="py-3 px-4 text-right">Credit (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredLedger.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800">{l.voucher_no}</div>
                          <div className="text-slate-500">{l.entry_date}</div>
                        </td>
                        <td className="py-3 px-4 font-bold text-indigo-900">{l.account_head}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold">{l.party_name || '-'}</div>
                          <div className="text-slate-500">{l.project_name || '-'}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs">{l.narration}</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900">
                          {l.debit_amount > 0 ? l.debit_amount.toLocaleString('en-IN') : '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-700">
                          {l.credit_amount > 0 ? l.credit_amount.toLocaleString('en-IN') : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      {/* RELEASE VENDOR PAYMENT MODAL */}
      {selectedGateRow && selectedGateRow.grn && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Release Vendor Payment — {selectedGateRow.po.vendor_name}
                </h2>
                <p className="text-xs text-slate-500">
                  PO: {selectedGateRow.po.po_number} • Verified GRN:{' '}
                  {selectedGateRow.grn.grn_number}
                </p>
              </div>
              <button
                onClick={() => setSelectedGateRow(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReleasePayment} className="p-5 space-y-4">
              {/* 3-Way Match Verified Banner */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-xs text-emerald-950 flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>
                    3-Way Match Passed: PO Approved + GRN QC {selectedGateRow.grn.qc_status}
                  </span>
                </div>
                <span className="font-bold">
                  Max Payable: ₹{selectedGateRow.balancePayable.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Payment Voucher No.
                  </label>
                  <input
                    required
                    type="text"
                    value={payForm.voucher_no}
                    onChange={(e) => setPayForm({ ...payForm, voucher_no: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-bold text-blue-700 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Payment Date
                  </label>
                  <input
                    required
                    type="date"
                    value={payForm.payment_date}
                    onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Bank / Treasury Account
                  </label>
                  <select
                    value={payForm.bank_account}
                    onChange={(e) => setPayForm({ ...payForm, bank_account: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {BANK_ACCOUNTS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={payForm.payment_mode}
                    onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  UTR Number / Cheque No. / Transaction Ref *
                </label>
                <input
                  required
                  type="text"
                  value={payForm.utr_cheque_no}
                  onChange={(e) => setPayForm({ ...payForm, utr_cheque_no: e.target.value })}
                  placeholder="HDFCN26333984512 / CHQ-004821"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Gross Bill Settlement (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    max={selectedGateRow.balancePayable}
                    step="any"
                    value={payForm.gross_paid}
                    onChange={(e) =>
                      setPayForm({ ...payForm, gross_paid: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-bold border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    TDS Deducted (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={payForm.tds_deducted}
                    onChange={(e) =>
                      setPayForm({ ...payForm, tds_deducted: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-emerald-800 uppercase mb-1">
                    Net Bank Outflow (₹)
                  </label>
                  <div className="px-3 py-2 text-sm font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg">
                    ₹{netBankOutflow.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Treasury / Audit Remarks
                </label>
                <input
                  type="text"
                  value={payForm.remarks}
                  onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })}
                  placeholder="Bill verified with GRN & weighbridge slip..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedGateRow(null)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg shadow-[0_3px_0_0_#1e3a8a] hover:bg-blue-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Posting Voucher...' : 'Release Payment & Post Ledger'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 PRINTABLE PAYMENT VOUCHER MODAL */}
      {printVoucher && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden">
            <div className="p-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-sm font-bold text-slate-800">
                A4 Bank / Treasury Payment Voucher
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                >
                  <Printer className="w-4 h-4" /> Print / Save A4 Voucher
                </button>
                <button
                  onClick={() => setPrintVoucher(null)}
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
                    Finance, Accounts &amp; Treasury Division
                  </p>
                  <p className="text-[11px] text-slate-600">Head Office: Patna, Bihar, India</p>
                </div>
                <div className="text-right">
                  <div className="text-base font-extrabold uppercase text-blue-800">
                    PAYMENT VOUCHER
                  </div>
                  <div className="font-bold mt-1">Voucher No: {printVoucher.voucher_no}</div>
                  <div>Date: {printVoucher.payment_date}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border border-slate-300 rounded p-3">
                <div>
                  <div className="font-bold uppercase text-slate-500 text-[10px] mb-1">
                    Paid To (Vendor)
                  </div>
                  <div className="font-bold text-sm">{printVoucher.vendor_name}</div>
                  {printVoucher.vendor_gstin && <div>GSTIN: {printVoucher.vendor_gstin}</div>}
                  <div>Project: {printVoucher.project_name}</div>
                </div>
                <div className="border-l border-slate-300 pl-4">
                  <div className="font-bold uppercase text-slate-500 text-[10px] mb-1">
                    Treasury &amp; 3-Way Match Reference
                  </div>
                  <div>Bank A/c: {printVoucher.bank_account}</div>
                  <div>
                    Mode: {printVoucher.payment_mode} • Ref: {printVoucher.utr_cheque_no}
                  </div>
                  <div>
                    PO: {printVoucher.po_number} | GRN: {printVoucher.grn_number}
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-400">
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="border border-slate-400 py-2 px-3 text-left">Particulars</th>
                    <th className="border border-slate-400 py-2 px-3 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 py-2 px-3">
                      Gross Settlement against Verified GRN ({printVoucher.grn_number}) &amp; PO (
                      {printVoucher.po_number})
                    </td>
                    <td className="border border-slate-400 py-2 px-3 text-right font-semibold">
                      ₹{printVoucher.gross_paid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 py-2 px-3">Less: TDS Deducted</td>
                    <td className="border border-slate-400 py-2 px-3 text-right text-rose-700">
                      -₹
                      {printVoucher.tds_deducted.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                  <tr className="bg-slate-50 font-extrabold text-sm">
                    <td className="border border-slate-400 py-2 px-3">
                      Net Amount Disbursed via {printVoucher.payment_mode}
                    </td>
                    <td className="border border-slate-400 py-2 px-3 text-right">
                      ₹{printVoucher.net_paid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="pt-10 border-t border-slate-300 flex items-end justify-between">
                <div>
                  <div className="mt-6 border-t border-slate-700 pt-1 text-[11px]">
                    Prepared By ({printVoucher.released_by})
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold">For UNIVERSAL ENGICON PVT LTD</div>
                  <div className="mt-6 border-t border-slate-700 pt-1 text-[11px]">
                    Authorized Signatory / Managing Director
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