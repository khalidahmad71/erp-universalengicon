'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  BadgeIndianRupee,
  Building2,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  HardHat,
  Home,
  Landmark,
  Percent,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

interface LedgerRow {
  id?: string;
  voucher_no: string;
  entry_date: string;
  project_name: string;
  account_head: string;
  debit_amount: number;
  credit_amount: number;
  narration: string;
  division?: string;
  created_at?: string;
}

interface TrialBalanceItem {
  account_head: string;
  division: 'EPC_INFRA' | 'REAL_ESTATE';
  total_debit: number;
  total_credit: number;
  net_balance: number;
  balance_type: 'DR' | 'CR';
}

const formatINR = (val: number | string | null | undefined): string => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
};

const formatDateIN = (raw: string | null | undefined): string => {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const round2 = (val: number): number => Number((Number(val || 0)).toFixed(2));

function classifyDivision(row: LedgerRow): 'EPC_INFRA' | 'REAL_ESTATE' {
  const explicit = String(row.division || '').toUpperCase();
  if (explicit === 'REAL_ESTATE') return 'REAL_ESTATE';
  if (explicit === 'EPC_INFRA') return 'EPC_INFRA';

  const head = String(row.account_head || '').toLowerCase();
  if (
    head.includes('rera') ||
    head.includes('escrow') ||
    head.includes('allottee') ||
    head.includes('clp') ||
    head.includes('70%') ||
    head.includes('30%')
  ) {
    return 'REAL_ESTATE';
  }
  return 'EPC_INFRA';
}

export default function MasterFinanceDashboardPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    return createClient(url, key);
  }, []);

  const [activeDivision, setActiveDivision] = useState<
    'EPC_INFRA' | 'REAL_ESTATE' | 'CONSOLIDATED'
  >('EPC_INFRA');
  const [ledgerRows, setLedgerRows] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Modal 1: Govt EPC Client Payment Advice Settlement
  const [adviceModalOpen, setAdviceModalOpen] = useState<boolean>(false);
  const [advProject, setAdvProject] = useState<string>('');
  const [advClientName, setAdvClientName] = useState<string>('');
  const [advRefNo, setAdvRefNo] = useState<string>('');
  const [advDate, setAdvDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [advBankReceived, setAdvBankReceived] = useState<string>('');
  const [advLabourCess, setAdvLabourCess] = useState<string>('0');
  const [advRoyaltyDeducted, setAdvRoyaltyDeducted] = useState<string>('0');

  // Modal 2: RERA 70% Escrow Certified Withdrawal
  const [reraModalOpen, setReraModalOpen] = useState<boolean>(false);
  const [reraProject, setReraProject] = useState<string>('');
  const [reraDate, setReraDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [reraAmount, setReraAmount] = useState<string>('');
  const [reraCertRef, setReraCertRef] = useState<string>('');
  const [reraPurpose, setReraPurpose] = useState<string>(
    'Construction & Site Development Reimbursement (Architect/Eng/CA Certified)'
  );

  // Modal 3: RERA 70:30 Customer Receipt Split
  const [reraReceiptOpen, setReraReceiptOpen] = useState<boolean>(false);
  const [rrProject, setRrProject] = useState<string>('');
  const [rrAllottee, setRrAllottee] = useState<string>('');
  const [rrUnit, setRrUnit] = useState<string>('');
  const [rrDate, setRrDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [rrAmount, setRrAmount] = useState<string>('');
  const [rrRef, setRrRef] = useState<string>('');

  // Modal 4: Subcontractor RA Bill Auto-Deductions
  const [raModalOpen, setRaModalOpen] = useState<boolean>(false);
  const [raProject, setRaProject] = useState<string>('');
  const [raContractor, setRaContractor] = useState<string>('');
  const [raBillNo, setRaBillNo] = useState<string>('');
  const [raDate, setRaDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [raGrossWork, setRaGrossWork] = useState<string>('');
  const [raRetentionPct, setRaRetentionPct] = useState<string>('5');
  const [raTdsPct, setRaTdsPct] = useState<string>('2');
  const [raGstTdsPct, setRaGstTdsPct] = useState<string>('0');
  const [raCessPct, setRaCessPct] = useState<string>('1');
  const [raMobRecovery, setRaMobRecovery] = useState<string>('0');
  const [raMatRecovery, setRaMatRecovery] = useState<string>('0');
  const [raLdPenalty, setRaLdPenalty] = useState<string>('0');

  // Modal 5: Ind AS 115 POCM Revenue Recognition
  const [pocmModalOpen, setPocmModalOpen] = useState<boolean>(false);
  const [pocmProject, setPocmProject] = useState<string>('');
  const [pocmDate, setPocmDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [pocmContractVal, setPocmContractVal] = useState<string>('');
  const [pocmEstCost, setPocmEstCost] = useState<string>('');
  const [pocmCostIncurred, setPocmCostIncurred] = useState<string>('');
  const [pocmBilledToDate, setPocmBilledToDate] = useState<string>('0');

  // Modal 6: GST / Sec 17(5) Blocked ITC / RCM Entry
  const [gstModalOpen, setGstModalOpen] = useState<boolean>(false);
  const [gstMode, setGstMode] = useState<'RCM' | 'ITC_BLOCKED_17_5'>('RCM');
  const [gstDivision, setGstDivision] = useState<'EPC_INFRA' | 'REAL_ESTATE'>(
    'EPC_INFRA'
  );
  const [gstProject, setGstProject] = useState<string>('');
  const [gstVendor, setGstVendor] = useState<string>('');
  const [gstDate, setGstDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [gstTaxableVal, setGstTaxableVal] = useState<string>('');
  const [gstRatePct, setGstRatePct] = useState<string>('5');
  const [gstRefNo, setGstRefNo] = useState<string>('');

  // Modal 7: Manual Balanced Journal Voucher (JV)
  const [jvModalOpen, setJvModalOpen] = useState<boolean>(false);
  const [jvDivision, setJvDivision] = useState<'EPC_INFRA' | 'REAL_ESTATE'>(
    'EPC_INFRA'
  );
  const [jvCostType, setJvCostType] = useState<'WIP_DIRECT' | 'HO_OVERHEAD'>(
    'WIP_DIRECT'
  );
  const [jvProject, setJvProject] = useState<string>('');
  const [jvDate, setJvDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [jvDebitHead, setJvDebitHead] = useState<string>('');
  const [jvCreditHead, setJvCreditHead] = useState<string>('');
  const [jvAmount, setJvAmount] = useState<string>('');
  const [jvNarration, setJvNarration] = useState<string>('');

  // Modal 8: 3-Way Match Verification (PO = GRN/SES = Vendor Bill)
  const [matchModalOpen, setMatchModalOpen] = useState<boolean>(false);
  const [mPoNo, setMPoNo] = useState<string>('');
  const [mPoQty, setMPoQty] = useState<string>('');
  const [mPoRate, setMPoRate] = useState<string>('');
  const [mGrnQty, setMGrnQty] = useState<string>('');
  const [mBillQty, setMBillQty] = useState<string>('');
  const [mBillRate, setMBillRate] = useState<string>('');

  const showToast = useCallback(
    (type: 'success' | 'error', text: string) => {
      setToast({ type, text });
      setTimeout(() => setToast(null), 6000);
    },
    []
  );

  const fetchLedger = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('finance_ledger')
        .select('*')
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) {
        throw new Error(error.message);
      }

      const normalized: LedgerRow[] = (data || []).map(
        (r: Record<string, unknown>) => {
          const base: LedgerRow = {
            id: String(r.id || ''),
            voucher_no: String(r.voucher_no || '-'),
            entry_date: String(
              r.entry_date || String(r.created_at || '').slice(0, 10)
            ),
            project_name: String(r.project_name || 'General Corporate'),
            account_head: String(r.account_head || 'Unclassified Account'),
            debit_amount: Number(r.debit_amount || 0),
            credit_amount: Number(r.credit_amount || 0),
            narration: String(r.narration || ''),
            division: r.division ? String(r.division) : undefined,
            created_at: r.created_at ? String(r.created_at) : undefined,
          };
          base.division = classifyDivision(base);
          return base;
        }
      );

      setLedgerRows(normalized);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Finance ledger load karne mein error aaya.';
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [supabase, showToast]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  // Division-filtered rows
  const epcRows = useMemo(
    () => ledgerRows.filter((r) => classifyDivision(r) === 'EPC_INFRA'),
    [ledgerRows]
  );

  const realEstateRows = useMemo(
    () => ledgerRows.filter((r) => classifyDivision(r) === 'REAL_ESTATE'),
    [ledgerRows]
  );

  const visibleRows = useMemo(() => {
    const base =
      activeDivision === 'EPC_INFRA'
        ? epcRows
        : activeDivision === 'REAL_ESTATE'
        ? realEstateRows
        : ledgerRows;

    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (r) =>
        r.voucher_no.toLowerCase().includes(q) ||
        r.project_name.toLowerCase().includes(q) ||
        r.account_head.toLowerCase().includes(q) ||
        r.narration.toLowerCase().includes(q)
    );
  }, [activeDivision, epcRows, realEstateRows, ledgerRows, searchQuery]);

  // EPC Infra KPIs
  const epcMetrics = useMemo(() => {
    let epcRevenue = 0;
    let projectWipCost = 0;
    let hoOverheads = 0;
    let gstTdsSec51 = 0;
    let itTds194cReceivable = 0;
    let itTds194cPayable = 0;
    let retentionHeldPayable = 0;
    let clientDebtorsNet = 0;
    let unbilledRevenue = 0;
    let rcmPayable = 0;

    epcRows.forEach((r) => {
      const h = r.account_head.toLowerCase();
      if (h.includes('epc') && h.includes('revenue')) {
        epcRevenue += r.credit_amount - r.debit_amount;
      }
      if (
        h.includes('wip') ||
        h.includes('sub-contractor direct') ||
        h.includes('site daily')
      ) {
        projectWipCost += r.debit_amount - r.credit_amount;
      }
      if (h.includes('ho overhead') || h.includes('head office')) {
        hoOverheads += r.debit_amount - r.credit_amount;
      }
      if (h.includes('u/s 51') || h.includes('gst tds')) {
        gstTdsSec51 += r.debit_amount - r.credit_amount;
      }
      if (h.includes('26as') || h.includes('income tax tds receivable')) {
        itTds194cReceivable += r.debit_amount - r.credit_amount;
      }
      if (h.includes('tds payable u/s 194c')) {
        itTds194cPayable += r.credit_amount - r.debit_amount;
      }
      if (h.includes('retention money payable')) {
        retentionHeldPayable += r.credit_amount - r.debit_amount;
      }
      if (h.startsWith('sundry debtors')) {
        clientDebtorsNet += r.debit_amount - r.credit_amount;
      }
      if (h.includes('unbilled revenue') || h.includes('contract asset')) {
        unbilledRevenue += r.debit_amount - r.credit_amount;
      }
      if (h.includes('rcm')) {
        rcmPayable += r.credit_amount - r.debit_amount;
      }
    });

    return {
      epcRevenue,
      projectWipCost,
      hoOverheads,
      gstTdsSec51,
      itTds194cReceivable,
      itTds194cPayable,
      retentionHeldPayable,
      clientDebtorsNet,
      unbilledRevenue,
      rcmPayable,
    };
  }, [epcRows]);

  // Real Estate RERA 70:30 KPIs
  const reMetrics = useMemo(() => {
    let reraEscrow70 = 0;
    let operating30 = 0;
    let customerCollections = 0;

    realEstateRows.forEach((r) => {
      const h = r.account_head.toLowerCase();
      if (h.includes('70%') && h.includes('escrow')) {
        reraEscrow70 += r.debit_amount - r.credit_amount;
      } else if (h.includes('30%') && h.includes('operating')) {
        operating30 += r.debit_amount - r.credit_amount;
      } else if (
        h.includes('customer') ||
        h.includes('allottee') ||
        h.includes('clp')
      ) {
        customerCollections += r.credit_amount - r.debit_amount;
      }
    });

    return {
      reraEscrow70,
      operating30,
      customerCollections,
    };
  }, [realEstateRows]);

  // Consolidated Trial Balance
  const trialBalance = useMemo(() => {
    const map = new Map<string, TrialBalanceItem>();
    visibleRows.forEach((r) => {
      const div = classifyDivision(r);
      const key = `${div}::${r.account_head}`;
      const existing = map.get(key) || {
        account_head: r.account_head,
        division: div,
        total_debit: 0,
        total_credit: 0,
        net_balance: 0,
        balance_type: 'DR' as const,
      };
      existing.total_debit += Number(r.debit_amount || 0);
      existing.total_credit += Number(r.credit_amount || 0);
      const diff = existing.total_debit - existing.total_credit;
      existing.net_balance = Math.abs(diff);
      existing.balance_type = diff >= 0 ? 'DR' : 'CR';
      map.set(key, existing);
    });

    const list = Array.from(map.values()).sort((a, b) =>
      a.account_head.localeCompare(b.account_head)
    );
    const sumDr = list.reduce((s, i) => s + i.total_debit, 0);
    const sumCr = list.reduce((s, i) => s + i.total_credit, 0);
    return { list, sumDr, sumCr, diff: Math.abs(sumDr - sumCr) };
  }, [visibleRows]);

  // Live RA Bill Auto-Deduction Preview
  const raCalc = useMemo(() => {
    const gross = Number(raGrossWork || 0);
    const retention = round2((gross * Number(raRetentionPct || 0)) / 100);
    const tds194c = round2((gross * Number(raTdsPct || 0)) / 100);
    const gstTds = round2((gross * Number(raGstTdsPct || 0)) / 100);
    const cess = round2((gross * Number(raCessPct || 0)) / 100);
    const mob = round2(Number(raMobRecovery || 0));
    const mat = round2(Number(raMatRecovery || 0));
    const ld = round2(Number(raLdPenalty || 0));
    const totalDed = round2(retention + tds194c + gstTds + cess + mob + mat + ld);
    const netPayable = round2(gross - totalDed);
    return { gross, retention, tds194c, gstTds, cess, mob, mat, ld, totalDed, netPayable };
  }, [raGrossWork, raRetentionPct, raTdsPct, raGstTdsPct, raCessPct, raMobRecovery, raMatRecovery, raLdPenalty]);

  // Live POCM Calculation
  const pocmCalc = useMemo(() => {
    const cv = Number(pocmContractVal || 0);
    const ec = Number(pocmEstCost || 0);
    const ci = Number(pocmCostIncurred || 0);
    const billed = Number(pocmBilledToDate || 0);
    const pct = ec > 0 ? Math.min(100, (ci / ec) * 100) : 0;
    const revToRecognize = round2((pct / 100) * cv);
    const contractDiff = round2(revToRecognize - billed);
    const isOnerous = ec > cv && cv > 0;
    const onerousLoss = isOnerous ? round2(ec - cv) : 0;
    return { cv, ec, ci, billed, pct, revToRecognize, contractDiff, isOnerous, onerousLoss };
  }, [pocmContractVal, pocmEstCost, pocmCostIncurred, pocmBilledToDate]);

  // Live 3-Way Match Status
  const matchStatus = useMemo(() => {
    const pq = Number(mPoQty || 0);
    const pr = Number(mPoRate || 0);
    const gq = Number(mGrnQty || 0);
    const bq = Number(mBillQty || 0);
    const br = Number(mBillRate || 0);
    if (!pq || !pr || !gq || !bq || !br) return { state: 'PENDING', text: 'Enter all quantities & rates' };
    const qtyOk = bq <= gq && gq <= pq;
    const rateOk = br <= pr;
    const approvalLevel =
      pq * pr <= 20000
        ? 'Purchase Officer'
        : pq * pr <= 500000
        ? 'Purchase Manager'
        : 'VP Procurement (MD Visibility)';
    if (qtyOk && rateOk) {
      return {
        state: 'MATCHED',
        text: `3-Way Match OK • Total PO Value: ${formatINR(pq * pr)} • Approver: ${approvalLevel}`,
      };
    }
    return {
      state: 'MISMATCH',
      text: `Blocked: ${!qtyOk ? 'Bill Qty > GRN/PO Qty. ' : ''}${!rateOk ? 'Bill Rate > PO Rate.' : ''}`,
    };
  }, [mPoQty, mPoRate, mGrnQty, mBillQty, mBillRate]);

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['Date', 'Voucher No', 'Division', 'Project', 'Account Head', 'Debit', 'Credit', 'Narration'];
    const lines = visibleRows.map((r) =>
      [
        r.entry_date,
        r.voucher_no,
        classifyDivision(r),
        `"${(r.project_name || '').replace(/"/g, '""')}"`,
        `"${(r.account_head || '').replace(/"/g, '""')}"`,
        r.debit_amount,
        r.credit_amount,
        `"${(r.narration || '').replace(/"/g, '""')}"`,
      ].join(',')
    );
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `UEPL_Finance_Ledger_${activeDivision}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Submit 1: Govt Client Payment Advice Settlement
  const handlePostClientAdvice = async (e: React.FormEvent) => {
    e.preventDefault();
    const bankAmt = round2(Number(advBankReceived || 0));
    const cessAmt = round2(Number(advLabourCess || 0));
    const royaltyAmt = round2(Number(advRoyaltyDeducted || 0));
    const totalSettled = round2(bankAmt + cessAmt + royaltyAmt);

    if (!advProject.trim() || !advClientName.trim() || totalSettled <= 0) {
      showToast('error', 'Project, Client Name aur Bank Receipt amount bharna zaroori hai.');
      return;
    }

    setSaving(true);
    const voucherNo = `UEPL-RCP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const entries: Array<Record<string, unknown>> = [];

    if (bankAmt > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: advDate,
        project_name: advProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'Bank Account - EPC Current A/c',
        debit_amount: bankAmt,
        credit_amount: 0,
        narration: `Govt Payment Advice UTR ${advRefNo} | Net Bank Credit from ${advClientName.trim()}`,
      });
    }
    if (cessAmt > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: advDate,
        project_name: advProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'BOCW Labour Cess Expense (1% Govt Deduction)',
        debit_amount: cessAmt,
        credit_amount: 0,
        narration: `1% BOCW Labour Cess deducted in Payment Advice ${advRefNo} | ${advClientName.trim()}`,
      });
    }
    if (royaltyAmt > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: advDate,
        project_name: advProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'Mining & Earth Royalty Deduction (Govt Dept)',
        debit_amount: royaltyAmt,
        credit_amount: 0,
        narration: `Royalty deducted in Payment Advice ${advRefNo} | ${advClientName.trim()}`,
      });
    }
    entries.push({
      voucher_no: voucherNo,
      entry_date: advDate,
      project_name: advProject.trim(),
      division: 'EPC_INFRA',
      account_head: `Sundry Debtors - ${advClientName.trim()}`,
      debit_amount: 0,
      credit_amount: totalSettled,
      narration: `Invoice Settlement via Payment Advice ${advRefNo} (Bank: ${bankAmt} + Cess: ${cessAmt} + Royalty: ${royaltyAmt})`,
    });

    const { error } = await supabase.from('finance_ledger').insert(entries);
    setSaving(false);
    if (error) {
      showToast('error', `Payment Advice Error: ${error.message}`);
      return;
    }
    showToast('success', `Payment Advice ${voucherNo} (${formatINR(totalSettled)}) EPC Ledger mein settle ho gaya.`);
    setAdviceModalOpen(false);
    setAdvBankReceived('');
    setAdvLabourCess('0');
    setAdvRoyaltyDeducted('0');
    setAdvRefNo('');
    await fetchLedger();
  };

  // Submit 2: RERA 70% Escrow Certified Withdrawal
  const handlePostReraWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = round2(Number(reraAmount || 0));
    if (!reraProject.trim() || !reraCertRef.trim() || amt <= 0) {
      showToast('error', 'Project Name, Architect/Engineer/CA Certificate Ref aur Amount zaroori hai.');
      return;
    }

    setSaving(true);
    const voucherNo = `RERA-WD-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const entries = [
      {
        voucher_no: voucherNo,
        entry_date: reraDate,
        project_name: reraProject.trim(),
        division: 'REAL_ESTATE',
        account_head: 'Bank - 30% Operating & Construction A/c',
        debit_amount: amt,
        credit_amount: 0,
        narration: `RERA Sec 4(2)(l)(D) Certified Withdrawal | Cert Ref: ${reraCertRef.trim()} | ${reraPurpose}`,
      },
      {
        voucher_no: voucherNo,
        entry_date: reraDate,
        project_name: reraProject.trim(),
        division: 'REAL_ESTATE',
        account_head: 'Bank - 70% RERA Designated Escrow A/c',
        debit_amount: 0,
        credit_amount: amt,
        narration: `RERA 70% Escrow Withdrawal against Architect/Eng/CA Cert ${reraCertRef.trim()}`,
      },
    ];

    const { error } = await supabase.from('finance_ledger').insert(entries);
    setSaving(false);
    if (error) {
      showToast('error', `RERA Withdrawal Error: ${error.message}`);
      return;
    }
    showToast('success', `RERA Certified Withdrawal ${voucherNo} (${formatINR(amt)}) post ho gaya.`);
    setReraModalOpen(false);
    setReraAmount('');
    setReraCertRef('');
    await fetchLedger();
  };

  // Submit 3: RERA 70:30 Customer Receipt Split
  const handlePostReraReceiptSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = round2(Number(rrAmount || 0));
    if (!rrProject.trim() || !rrAllottee.trim() || total <= 0) {
      showToast('error', 'Project, Allottee Name aur valid Receipt Amount zaroori hai.');
      return;
    }
    const escrow70 = round2(total * 0.7);
    const operating30 = round2(total - escrow70);

    setSaving(true);
    const voucherNo = `RERA-RCP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const entries = [
      {
        voucher_no: voucherNo,
        entry_date: rrDate,
        project_name: rrProject.trim(),
        division: 'REAL_ESTATE',
        account_head: 'Bank - 70% RERA Designated Escrow A/c',
        debit_amount: escrow70,
        credit_amount: 0,
        narration: `70% RERA Escrow Split | Allottee: ${rrAllottee.trim()} ${rrUnit ? `(${rrUnit})` : ''} | Ref: ${rrRef}`,
      },
      {
        voucher_no: voucherNo,
        entry_date: rrDate,
        project_name: rrProject.trim(),
        division: 'REAL_ESTATE',
        account_head: 'Bank - 30% Operating & Construction A/c',
        debit_amount: operating30,
        credit_amount: 0,
        narration: `30% Operating Split | Allottee: ${rrAllottee.trim()} ${rrUnit ? `(${rrUnit})` : ''} | Ref: ${rrRef}`,
      },
      {
        voucher_no: voucherNo,
        entry_date: rrDate,
        project_name: rrProject.trim(),
        division: 'REAL_ESTATE',
        account_head: `Customer / Allottee CLP Advance - ${rrAllottee.trim()}`,
        debit_amount: 0,
        credit_amount: total,
        narration: `RERA 70:30 Customer Collection (${rrRef}) | Unit: ${rrUnit || 'N/A'}`,
      },
    ];

    const { error } = await supabase.from('finance_ledger').insert(entries);
    setSaving(false);
    if (error) {
      showToast('error', `RERA Receipt Split Error: ${error.message}`);
      return;
    }
    showToast('success', `RERA 70:30 Split posted: 70% (${formatINR(escrow70)}) + 30% (${formatINR(operating30)})`);
    setReraReceiptOpen(false);
    setRrAmount('');
    setRrRef('');
    await fetchLedger();
  };

  // Submit 4: Subcontractor RA Bill Auto-Deductions
  const handlePostRaBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!raProject.trim() || !raContractor.trim() || raCalc.gross <= 0 || raCalc.netPayable < 0) {
      showToast('error', 'Project, Contractor Name aur valid Gross Work amount bharein (Net negative nahi hona chahiye).');
      return;
    }

    setSaving(true);
    const voucherNo = `UEPL-RA-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const entries: Array<Record<string, unknown>> = [
      {
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'Sub-Contractor Direct WIP Expense',
        debit_amount: raCalc.gross,
        credit_amount: 0,
        narration: `RA Bill ${raBillNo} Gross Certified Work | ${raContractor.trim()}`,
      },
    ];
    if (raCalc.retention > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: `Retention Money Payable - ${raContractor.trim()}`,
        debit_amount: 0,
        credit_amount: raCalc.retention,
        narration: `Retention (${raRetentionPct}%) held on RA Bill ${raBillNo}`,
      });
    }
    if (raCalc.tds194c > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'TDS Payable u/s 194C',
        debit_amount: 0,
        credit_amount: raCalc.tds194c,
        narration: `IT TDS (${raTdsPct}%) u/s 194C on RA Bill ${raBillNo} | ${raContractor.trim()}`,
      });
    }
    if (raCalc.gstTds > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'GST TDS Payable u/s 51 (2%)',
        debit_amount: 0,
        credit_amount: raCalc.gstTds,
        narration: `GST TDS (${raGstTdsPct}%) on RA Bill ${raBillNo}`,
      });
    }
    if (raCalc.cess > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'BOCW Labour Cess Payable',
        debit_amount: 0,
        credit_amount: raCalc.cess,
        narration: `Labour Cess (${raCessPct}%) on RA Bill ${raBillNo}`,
      });
    }
    if (raCalc.mob > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: `Mobilization Advance Recovery - ${raContractor.trim()}`,
        debit_amount: 0,
        credit_amount: raCalc.mob,
        narration: `Mobilization Advance recovery on RA Bill ${raBillNo}`,
      });
    }
    if (raCalc.mat > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'Free-Issue Material Recovery (WIP Credit)',
        debit_amount: 0,
        credit_amount: raCalc.mat,
        narration: `Material recovery on RA Bill ${raBillNo} | ${raContractor.trim()}`,
      });
    }
    if (raCalc.ld > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: 'Liquidated Damages (LD) Recovery Income',
        debit_amount: 0,
        credit_amount: raCalc.ld,
        narration: `Delay LD penalty deducted on RA Bill ${raBillNo}`,
      });
    }
    if (raCalc.netPayable > 0) {
      entries.push({
        voucher_no: voucherNo,
        entry_date: raDate,
        project_name: raProject.trim(),
        division: 'EPC_INFRA',
        account_head: `Sundry Creditors - ${raContractor.trim()}`,
        debit_amount: 0,
        credit_amount: raCalc.netPayable,
        narration: `Net Payable after deductions on RA Bill ${raBillNo}`,
      });
    }

    const { error } = await supabase.from('finance_ledger').insert(entries);
    setSaving(false);
    if (error) {
      showToast('error', `RA Bill Error: ${error.message}`);
      return;
    }
    showToast('success', `RA Bill ${voucherNo} posted (Gross: ${formatINR(raCalc.gross)}, Net Payable: ${formatINR(raCalc.netPayable)})`);
    setRaModalOpen(false);
    setRaGrossWork('');
    setRaBillNo('');
    await fetchLedger();
  };

  // Submit 5: Ind AS 115 POCM Revenue Recognition
  const handlePostPocm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pocmProject.trim() || pocmCalc.cv <= 0 || pocmCalc.ec <= 0) {
      showToast('error', 'Project, Contract Value aur Estimated Cost zaroori hai.');
      return;
    }

    setSaving(true);
    const voucherNo = `UEPL-POCM-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const entries: Array<Record<string, unknown>> = [];

    if (pocmCalc.contractDiff > 0) {
      entries.push(
        {
          voucher_no: voucherNo,
          entry_date: pocmDate,
          project_name: pocmProject.trim(),
          division: 'EPC_INFRA',
          account_head: 'Unbilled Revenue (Contract Asset - Ind AS 115)',
          debit_amount: pocmCalc.contractDiff,
          credit_amount: 0,
          narration: `POCM ${pocmCalc.pct.toFixed(2)}% | Earned: ${pocmCalc.revToRecognize} vs Billed: ${pocmCalc.billed}`,
        },
        {
          voucher_no: voucherNo,
          entry_date: pocmDate,
          project_name: pocmProject.trim(),
          division: 'EPC_INFRA',
          account_head: 'EPC Contract Revenue (Ind AS 115)',
          debit_amount: 0,
          credit_amount: pocmCalc.contractDiff,
          narration: `POCM Revenue Recognized @ ${pocmCalc.pct.toFixed(2)}%`,
        }
      );
    } else if (pocmCalc.contractDiff < 0) {
      const amt = Math.abs(pocmCalc.contractDiff);
      entries.push(
        {
          voucher_no: voucherNo,
          entry_date: pocmDate,
          project_name: pocmProject.trim(),
          division: 'EPC_INFRA',
          account_head: 'EPC Contract Revenue (Adjustment)',
          debit_amount: amt,
          credit_amount: 0,
          narration: `Unearned excess billing adjustment | POCM ${pocmCalc.pct.toFixed(2)}%`,
        },
        {
          voucher_no: voucherNo,
          entry_date: pocmDate,
          project_name: pocmProject.trim(),
          division: 'EPC_INFRA',
          account_head: 'Unearned Revenue (Contract Liability)',
          debit_amount: 0,
          credit_amount: amt,
          narration: `Over-billed liability u/s Ind AS 115`,
        }
      );
    }

    if (pocmCalc.isOnerous && pocmCalc.onerousLoss > 0) {
      entries.push(
        {
          voucher_no: voucherNo,
          entry_date: pocmDate,
          project_name: pocmProject.trim(),
          division: 'EPC_INFRA',
          account_head: 'Onerous Contract Loss Expense (P&L)',
          debit_amount: pocmCalc.onerousLoss,
          credit_amount: 0,
          narration: `Expected Loss Provision (Est Cost > Contract Value)`,
        },
        {
          voucher_no: voucherNo,
          entry_date: pocmDate,
          project_name: pocmProject.trim(),
          division: 'EPC_INFRA',
          account_head: 'Provision for Onerous Contracts',
          debit_amount: 0,
          credit_amount: pocmCalc.onerousLoss,
          narration: `Ind AS 115/37 Loss Provision`,
        }
      );
    }

    if (entries.length === 0) {
      setSaving(false);
      showToast('error', 'No adjustment difference to post.');
      return;
    }

    const { error } = await supabase.from('finance_ledger').insert(entries);
    setSaving(false);
    if (error) {
      showToast('error', `POCM Error: ${error.message}`);
      return;
    }
    showToast('success', `Ind AS 115 POCM entry ${voucherNo} posted successfully.`);
    setPocmModalOpen(false);
    await fetchLedger();
  };

  // Submit 6: GST / Sec 17(5) Blocked ITC / RCM Entry
  const handlePostGstRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const taxable = round2(Number(gstTaxableVal || 0));
    const taxAmt = round2((taxable * Number(gstRatePct || 0)) / 100);
    if (!gstProject.trim() || !gstVendor.trim() || taxable <= 0 || taxAmt <= 0) {
      showToast('error', 'Project, Vendor, Taxable Value aur GST % zaroori hai.');
      return;
    }

    setSaving(true);
    const voucherNo = `UEPL-GST-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const entries =
      gstMode === 'RCM'
        ? [
            {
              voucher_no: voucherNo,
              entry_date: gstDate,
              project_name: gstProject.trim(),
              division: gstDivision,
              account_head:
                gstDivision === 'REAL_ESTATE'
                  ? 'Project WIP Cost (RCM GST Capitalized)'
                  : 'Input GST Credit Receivable (RCM)',
              debit_amount: taxAmt,
              credit_amount: 0,
              narration: `RCM ${gstRatePct}% on ${gstVendor.trim()} | Ref: ${gstRefNo}`,
            },
            {
              voucher_no: voucherNo,
              entry_date: gstDate,
              project_name: gstProject.trim(),
              division: gstDivision,
              account_head: 'RCM GST Liability Payable',
              debit_amount: 0,
              credit_amount: taxAmt,
              narration: `Reverse Charge Liability (${gstVendor.trim()}) | Ref: ${gstRefNo}`,
            },
          ]
        : [
            {
              voucher_no: voucherNo,
              entry_date: gstDate,
              project_name: gstProject.trim(),
              division: gstDivision,
              account_head: 'Project WIP Cost (Sec 17(5) Blocked ITC)',
              debit_amount: taxAmt,
              credit_amount: 0,
              narration: `Blocked ITC u/s 17(5) capitalized to project cost | ${gstVendor.trim()} | Ref: ${gstRefNo}`,
            },
            {
              voucher_no: voucherNo,
              entry_date: gstDate,
              project_name: gstProject.trim(),
              division: gstDivision,
              account_head: `Sundry Creditors - ${gstVendor.trim()}`,
              debit_amount: 0,
              credit_amount: taxAmt,
              narration: `GST portion of invoice capitalized (${gstRefNo})`,
            },
          ];

    const { error } = await supabase.from('finance_ledger').insert(entries);
    setSaving(false);
    if (error) {
      showToast('error', `GST/RCM Error: ${error.message}`);
      return;
    }
    showToast('success', `${gstMode === 'RCM' ? 'RCM' : 'Sec 17(5) Blocked ITC'} entry ${voucherNo} posted.`);
    setGstModalOpen(false);
    setGstTaxableVal('');
    setGstRefNo('');
    await fetchLedger();
  };

  // Submit 7: Manual Balanced Journal Voucher
  const handlePostManualJV = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = round2(Number(jvAmount || 0));
    if (!jvProject.trim() || !jvDebitHead.trim() || !jvCreditHead.trim() || amt <= 0) {
      showToast('error', 'Sabhi required fields aur valid amount bharein.');
      return;
    }

    const prefix = jvCostType === 'HO_OVERHEAD' ? '[HO Overhead] ' : '[WIP Direct] ';
    setSaving(true);
    const voucherNo = `UEPL-JV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    const entries = [
      {
        voucher_no: voucherNo,
        entry_date: jvDate,
        project_name: jvProject.trim(),
        division: jvDivision,
        account_head: `${prefix}${jvDebitHead.trim()}`,
        debit_amount: amt,
        credit_amount: 0,
        narration: jvNarration.trim() || `Manual Journal Entry (${voucherNo})`,
      },
      {
        voucher_no: voucherNo,
        entry_date: jvDate,
        project_name: jvProject.trim(),
        division: jvDivision,
        account_head: jvCreditHead.trim(),
        debit_amount: 0,
        credit_amount: amt,
        narration: jvNarration.trim() || `Manual Journal Entry (${voucherNo})`,
      },
    ];

    const { error } = await supabase.from('finance_ledger').insert(entries);
    setSaving(false);
    if (error) {
      showToast('error', `JV Error: ${error.message}`);
      return;
    }
    showToast('success', `Balanced Journal Voucher ${voucherNo} post ho gaya.`);
    setJvModalOpen(false);
    setJvAmount('');
    setJvNarration('');
    await fetchLedger();
  };

  return (
    <div className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Top Corporate Header */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-300 bg-slate-900 p-5 text-white shadow lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Landmark className="h-4 w-4" />
              UNIVERSAL ENGICON PVT LTD • FULL EPC &amp; REAL ESTATE ACCOUNTING
            </div>
            <h1 className="mt-1 text-2xl font-extrabold">
              EPC Infra Finance, RERA Escrow &amp; Consolidated Trial Balance
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Ind AS 115 POCM • WIP vs HO Overheads • 3-Way Match • RA Bill Auto-Deductions • GST Sec 17(5)/RCM • RERA 70:30
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAdviceModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow hover:bg-amber-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Payment Advice
            </button>
            <button
              type="button"
              onClick={() => setRaModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow hover:bg-sky-400"
            >
              <Calculator className="h-3.5 w-3.5" />
              RA Bill Deductions
            </button>
            <button
              type="button"
              onClick={() => setPocmModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-500 px-3 py-2 text-xs font-extrabold text-white shadow hover:bg-violet-400"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Ind AS 115 POCM
            </button>
            <button
              type="button"
              onClick={() => setGstModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-orange-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow hover:bg-orange-400"
            >
              <Percent className="h-3.5 w-3.5" />
              GST / RCM / 17(5)
            </button>
            <button
              type="button"
              onClick={() => setMatchModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              3-Way Match
            </button>
            <button
              type="button"
              onClick={() => setReraReceiptOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow hover:bg-emerald-400"
            >
              <Building2 className="h-3.5 w-3.5" />
              RERA 70:30 Receipt
            </button>
            <button
              type="button"
              onClick={() => setReraModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-extrabold text-white shadow hover:bg-emerald-600"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              RERA 70% Withdrawal
            </button>
            <button
              type="button"
              onClick={() => setJvModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-amber-400" />
              + JV
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 print:hidden"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 print:hidden"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={fetchLedger}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 print:hidden"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Toast Alert */}
        {toast && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm font-bold shadow-sm ${
              toast.type === 'success'
                ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                : 'border-rose-400 bg-rose-50 text-rose-900'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* 3-Division Switcher Tabs */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-300 bg-white p-3.5 shadow-sm lg:flex-row lg:items-center print:hidden">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveDivision('EPC_INFRA')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide transition ${
                activeDivision === 'EPC_INFRA'
                  ? 'bg-slate-900 text-amber-400 shadow'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <HardHat className="h-4 w-4" />
              1. EPC &amp; Infra Finance ({epcRows.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveDivision('REAL_ESTATE')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide transition ${
                activeDivision === 'REAL_ESTATE'
                  ? 'bg-emerald-900 text-emerald-300 shadow'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Home className="h-4 w-4" />
              2. Real Estate &amp; RERA Escrow ({realEstateRows.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveDivision('CONSOLIDATED')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide transition ${
                activeDivision === 'CONSOLIDATED'
                  ? 'bg-blue-900 text-white shadow'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Scale className="h-4 w-4" />
              3. Consolidated Trial Balance ({ledgerRows.length})
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search voucher, project, account..."
              className="w-full rounded-lg border-2 border-slate-300 bg-slate-50 py-1.5 pl-9 pr-3 text-xs font-semibold outline-none focus:border-slate-900 lg:w-64"
            />
          </div>
        </div>

        {/* KPI CARDS FOR TAB 1: EPC & INFRA FINANCE */}
        {activeDivision === 'EPC_INFRA' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-slate-500">
                Certified EPC Revenue (Ind AS 115)
              </div>
              <div className="mt-1.5 text-xl font-black font-mono text-slate-900">
                {formatINR(epcMetrics.epcRevenue)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Unbilled Revenue: <strong>{formatINR(epcMetrics.unbilledRevenue)}</strong>
              </div>
            </div>

            <div className="rounded-xl border-2 border-blue-200 bg-blue-50/50 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-blue-900">
                Project WIP vs HO Overheads
              </div>
              <div className="mt-1.5 text-xl font-black font-mono text-blue-800">
                {formatINR(epcMetrics.projectWipCost)}
              </div>
              <div className="mt-1 text-[11px] text-blue-700">
                HO Overheads (P&amp;L): <strong>{formatINR(epcMetrics.hoOverheads)}</strong>
              </div>
            </div>

            <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-emerald-900">
                GST TDS u/s 51 &amp; IT TDS 26AS
              </div>
              <div className="mt-1.5 text-xl font-black font-mono text-emerald-800">
                {formatINR(epcMetrics.gstTdsSec51)}
              </div>
              <div className="mt-1 text-[11px] text-emerald-700">
                26AS Credit: <strong>{formatINR(epcMetrics.itTds194cReceivable)}</strong>
              </div>
            </div>

            <div className="rounded-xl border-2 border-amber-300 bg-amber-50/60 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-amber-900">
                Retention, 194C &amp; RCM Payable
              </div>
              <div className="mt-1.5 text-xl font-black font-mono text-amber-900">
                {formatINR(epcMetrics.retentionHeldPayable)}
              </div>
              <div className="mt-1 text-[11px] text-amber-800">
                194C: <strong>{formatINR(epcMetrics.itTds194cPayable)}</strong> • RCM:{' '}
                <strong>{formatINR(epcMetrics.rcmPayable)}</strong>
              </div>
            </div>
          </div>
        )}

        {/* KPI CARDS FOR TAB 2: REAL ESTATE & RERA 70:30 ESCROW */}
        {activeDivision === 'REAL_ESTATE' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase text-emerald-900">
                  70% RERA Designated Escrow A/c
                </span>
                <ShieldCheck className="h-5 w-5 text-emerald-700" />
              </div>
              <div className="mt-2 text-2xl font-black font-mono text-emerald-950">
                {formatINR(reMetrics.reraEscrow70)}
              </div>
              <p className="mt-1 text-xs text-emerald-800">
                Strictly restricted for land &amp; construction cost u/s 4(2)(l)(D)
              </p>
            </div>

            <div className="rounded-xl border-2 border-slate-300 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase text-slate-600">
                  30% Company Operating A/c
                </span>
                <BadgeIndianRupee className="h-5 w-5 text-blue-700" />
              </div>
              <div className="mt-2 text-2xl font-black font-mono text-slate-900">
                {formatINR(reMetrics.operating30)}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Available for overheads, marketing &amp; corporate expenses
              </p>
            </div>

            <div className="rounded-xl border-2 border-amber-300 bg-amber-50/60 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase text-amber-900">
                  Total Allottee / CLP Credits
                </span>
                <Building2 className="h-5 w-5 text-amber-700" />
              </div>
              <div className="mt-2 text-2xl font-black font-mono text-amber-950">
                {formatINR(reMetrics.customerCollections)}
              </div>
              <p className="mt-1 text-xs text-amber-800">
                All Real Estate Project Collections
              </p>
            </div>
          </div>
        )}

        {/* KPI CARDS FOR TAB 3: CONSOLIDATED TRIAL BALANCE */}
        {activeDivision === 'CONSOLIDATED' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
              <div className="text-xs font-extrabold uppercase text-slate-500">
                Total Consolidated Debits (Dr)
              </div>
              <div className="mt-1 text-2xl font-black font-mono text-slate-900">
                {formatINR(trialBalance.sumDr)}
              </div>
            </div>
            <div className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
              <div className="text-xs font-extrabold uppercase text-slate-500">
                Total Consolidated Credits (Cr)
              </div>
              <div className="mt-1 text-2xl font-black font-mono text-slate-900">
                {formatINR(trialBalance.sumCr)}
              </div>
            </div>
            <div
              className={`rounded-xl border-2 p-4 shadow-sm ${
                trialBalance.diff < 1
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                  : 'border-rose-400 bg-rose-50 text-rose-950'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-extrabold uppercase">
                <span>Double-Entry Integrity Status</span>
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div className="mt-1 text-xl font-black font-mono">
                {trialBalance.diff < 1
                  ? 'BALANCED (Diff: ₹0.00)'
                  : `Difference: ${formatINR(trialBalance.diff)}`}
              </div>
            </div>
          </div>
        )}

        {/* ACCOUNT HEAD SUMMARY (TRIAL BALANCE TABLE) */}
        <div className="overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-sm">
          <div className="flex items-center justify-between bg-slate-800 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white">
            <span>
              Account Head Summary —{' '}
              {activeDivision === 'EPC_INFRA'
                ? 'EPC & Infrastructure Division'
                : activeDivision === 'REAL_ESTATE'
                ? 'Real Estate & RERA Division'
                : 'Consolidated Company Trial Balance'}
            </span>
            <span>{trialBalance.list.length} Ledger Heads</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-slate-300 bg-slate-100 font-extrabold uppercase text-slate-700">
                  <th className="border-r p-3">Division</th>
                  <th className="border-r p-3">Account Head</th>
                  <th className="border-r p-3 text-right">Total Debit (₹)</th>
                  <th className="border-r p-3 text-right">Total Credit (₹)</th>
                  <th className="p-3 text-right">Net Closing Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      Loading ledger balances...
                    </td>
                  </tr>
                ) : trialBalance.list.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      Is division mein abhi koi ledger entry nahi hai.
                    </td>
                  </tr>
                ) : (
                  trialBalance.list.map((item) => (
                    <tr key={`${item.division}-${item.account_head}`} className="hover:bg-slate-50">
                      <td className="border-r p-3">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${
                            item.division === 'REAL_ESTATE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {item.division === 'REAL_ESTATE' ? 'REAL ESTATE' : 'EPC INFRA'}
                        </span>
                      </td>
                      <td className="border-r p-3 font-bold text-slate-900">{item.account_head}</td>
                      <td className="border-r p-3 text-right font-mono">{formatINR(item.total_debit)}</td>
                      <td className="border-r p-3 text-right font-mono">{formatINR(item.total_credit)}</td>
                      <td
                        className={`p-3 text-right font-mono font-extrabold ${
                          item.balance_type === 'DR' ? 'text-blue-800' : 'text-emerald-800'
                        }`}
                      >
                        {formatINR(item.net_balance)} {item.balance_type}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* VOUCHER REGISTER TABLE */}
        <div className="overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-sm">
          <div className="flex items-center justify-between bg-slate-900 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-amber-400">
            <span>Detailed Voucher Entries ({visibleRows.length})</span>
            <span className="text-slate-300">Double-Entry General Ledger</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-slate-300 bg-slate-100 font-extrabold uppercase text-slate-700">
                  <th className="border-r p-3">Date &amp; Voucher</th>
                  <th className="border-r p-3">Project / Site</th>
                  <th className="border-r p-3">Account Head &amp; Narration</th>
                  <th className="border-r p-3 text-right">Debit (₹)</th>
                  <th className="p-3 text-right">Credit (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      Koi voucher entry nahi mili.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((r, idx) => (
                    <tr key={r.id || `${r.voucher_no}-${idx}`} className="hover:bg-slate-50">
                      <td className="border-r p-3">
                        <div className="font-mono font-extrabold text-slate-900">{r.voucher_no}</div>
                        <div className="text-[11px] text-slate-500">{formatDateIN(r.entry_date)}</div>
                      </td>
                      <td className="border-r p-3 font-semibold text-slate-800">{r.project_name}</td>
                      <td className="border-r p-3">
                        <div className="font-bold text-slate-900">{r.account_head}</div>
                        <div className="text-[11px] text-slate-500">{r.narration}</div>
                      </td>
                      <td className="border-r p-3 text-right font-mono font-bold text-blue-800">
                        {r.debit_amount > 0 ? formatINR(r.debit_amount) : '-'}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-800">
                        {r.credit_amount > 0 ? formatINR(r.credit_amount) : '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL 1: GOVT EPC CLIENT PAYMENT ADVICE SETTLEMENT */}
      {adviceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-2 border-slate-300 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">Govt Client Payment Advice Reconciliation</h2>
              <button type="button" onClick={() => setAdviceModalOpen(false)} className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <form onSubmit={handlePostClientAdvice} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">EPC Project *</label>
                  <input type="text" required value={advProject} onChange={(e) => setAdvProject(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Receipt Date *</label>
                  <input type="date" required value={advDate} onChange={(e) => setAdvDate(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Client / Dept Name *</label>
                  <input type="text" required value={advClientName} onChange={(e) => setAdvClientName(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">UTR / Advice Ref *</label>
                  <input type="text" required value={advRefNo} onChange={(e) => setAdvRefNo(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3">
                <div>
                  <label className="mb-1 block font-bold text-emerald-900">Net Bank Credit (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={advBankReceived} onChange={(e) => setAdvBankReceived(e.target.value)} className="w-full rounded border-2 border-emerald-500 bg-white px-2.5 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-amber-900">1% BOCW Cess (₹)</label>
                  <input type="number" step="0.01" min="0" value={advLabourCess} onChange={(e) => setAdvLabourCess(e.target.value)} className="w-full rounded border-2 border-slate-300 bg-white px-2.5 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-amber-900">Royalty (₹)</label>
                  <input type="number" step="0.01" min="0" value={advRoyaltyDeducted} onChange={(e) => setAdvRoyaltyDeducted(e.target.value)} className="w-full rounded border-2 border-slate-300 bg-white px-2.5 py-2 font-mono" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAdviceModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-5 py-2 font-extrabold text-amber-400">{saving ? 'Posting...' : 'Post Payment Advice'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: RERA 70% ESCROW CERTIFIED WITHDRAWAL */}
      {reraModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-2 border-emerald-400 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">70% RERA Escrow Certified Withdrawal</h2>
              <button type="button" onClick={() => setReraModalOpen(false)} className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <form onSubmit={handlePostReraWithdrawal} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">RERA Project *</label>
                  <input type="text" required value={reraProject} onChange={(e) => setReraProject(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-bold" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Withdrawal Date *</label>
                  <input type="date" required value={reraDate} onChange={(e) => setReraDate(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Withdrawal Amount (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={reraAmount} onChange={(e) => setReraAmount(e.target.value)} className="w-full rounded border-2 border-emerald-600 bg-emerald-50 px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Eng / Architect / CA Cert No *</label>
                  <input type="text" required value={reraCertRef} onChange={(e) => setReraCertRef(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase">Purpose / Stage</label>
                <input type="text" value={reraPurpose} onChange={(e) => setReraPurpose(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setReraModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-emerald-800 px-5 py-2 font-extrabold text-white">{saving ? 'Posting...' : 'Post Certified Withdrawal'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: RERA 70:30 CUSTOMER RECEIPT SPLIT */}
      {reraReceiptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-2 border-emerald-500 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">Customer Receipt (Auto 70% Escrow / 30% Operating)</h2>
              <button type="button" onClick={() => setReraReceiptOpen(false)} className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <form onSubmit={handlePostReraReceiptSplit} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">RERA Project *</label>
                  <input type="text" required value={rrProject} onChange={(e) => setRrProject(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Receipt Date *</label>
                  <input type="date" required value={rrDate} onChange={(e) => setRrDate(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Allottee Name *</label>
                  <input type="text" required value={rrAllottee} onChange={(e) => setRrAllottee(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Unit / Flat No</label>
                  <input type="text" value={rrUnit} onChange={(e) => setRrUnit(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Total Receipt (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={rrAmount} onChange={(e) => setRrAmount(e.target.value)} className="w-full rounded border-2 border-emerald-600 px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">UTR / Cheque Ref *</label>
                  <input type="text" required value={rrRef} onChange={(e) => setRrRef(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
              </div>
              {Number(rrAmount || 0) > 0 && (
                <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 font-mono text-[11px] font-bold text-emerald-950">
                  70% RERA Escrow: {formatINR(round2(Number(rrAmount) * 0.7))} | 30% Operating: {formatINR(round2(Number(rrAmount) - round2(Number(rrAmount) * 0.7)))}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setReraReceiptOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-emerald-800 px-5 py-2 font-extrabold text-white">{saving ? 'Posting...' : 'Post 70:30 Split'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: SUBCONTRACTOR RA BILL AUTO-DEDUCTIONS */}
      {raModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border-2 border-sky-400 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">Subcontractor RA Bill Auto-Deductions Poster</h2>
              <button type="button" onClick={() => setRaModalOpen(false)} className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <form onSubmit={handlePostRaBill} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Project *</label>
                  <input type="text" required value={raProject} onChange={(e) => setRaProject(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Subcontractor *</label>
                  <input type="text" required value={raContractor} onChange={(e) => setRaContractor(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">RA Bill No *</label>
                  <input type="text" required value={raBillNo} onChange={(e) => setRaBillNo(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Gross Certified Work (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={raGrossWork} onChange={(e) => setRaGrossWork(e.target.value)} className="w-full rounded border-2 border-sky-500 px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Bill Date *</label>
                  <input type="date" required value={raDate} onChange={(e) => setRaDate(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 rounded-lg border bg-slate-50 p-3">
                <div>
                  <label className="mb-1 block font-bold">Retention %</label>
                  <input type="number" step="0.01" min="0" value={raRetentionPct} onChange={(e) => setRaRetentionPct(e.target.value)} className="w-full rounded border bg-white px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">194C TDS %</label>
                  <input type="number" step="0.01" min="0" value={raTdsPct} onChange={(e) => setRaTdsPct(e.target.value)} className="w-full rounded border bg-white px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">GST TDS %</label>
                  <input type="number" step="0.01" min="0" value={raGstTdsPct} onChange={(e) => setRaGstTdsPct(e.target.value)} className="w-full rounded border bg-white px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Labour Cess %</label>
                  <input type="number" step="0.01" min="0" value={raCessPct} onChange={(e) => setRaCessPct(e.target.value)} className="w-full rounded border bg-white px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Mob. Adv Rec (₹)</label>
                  <input type="number" step="0.01" min="0" value={raMobRecovery} onChange={(e) => setRaMobRecovery(e.target.value)} className="w-full rounded border bg-white px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Material Rec (₹)</label>
                  <input type="number" step="0.01" min="0" value={raMatRecovery} onChange={(e) => setRaMatRecovery(e.target.value)} className="w-full rounded border bg-white px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">LD Penalty (₹)</label>
                  <input type="number" step="0.01" min="0" value={raLdPenalty} onChange={(e) => setRaLdPenalty(e.target.value)} className="w-full rounded border bg-white px-2 py-1.5 font-mono" />
                </div>
              </div>
              <div className="rounded-lg border border-sky-300 bg-sky-50 p-3 font-mono text-[11px] font-bold text-sky-950">
                Total Deductions: {formatINR(raCalc.totalDed)} | Net Payable: {formatINR(raCalc.netPayable)}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRaModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-sky-700 px-5 py-2 font-extrabold text-white">{saving ? 'Posting...' : 'Post Balanced RA Bill'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: IND AS 115 POCM REVENUE RECOGNITION */}
      {pocmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-2 border-violet-400 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">Ind AS 115 — POCM Revenue &amp; Unbilled Asset</h2>
              <button type="button" onClick={() => setPocmModalOpen(false)} className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <form onSubmit={handlePostPocm} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Project *</label>
                  <input type="text" required value={pocmProject} onChange={(e) => setPocmProject(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Date *</label>
                  <input type="date" required value={pocmDate} onChange={(e) => setPocmDate(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Total Contract Value (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={pocmContractVal} onChange={(e) => setPocmContractVal(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Total Estimated Cost (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={pocmEstCost} onChange={(e) => setPocmEstCost(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Cost Incurred to Date (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={pocmCostIncurred} onChange={(e) => setPocmCostIncurred(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Already Billed to Date (₹)</label>
                  <input type="number" step="0.01" min="0" value={pocmBilledToDate} onChange={(e) => setPocmBilledToDate(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
              </div>
              <div className="rounded-lg border border-violet-300 bg-violet-50 p-3 font-mono text-[11px] font-bold text-violet-950">
                Completion: {pocmCalc.pct.toFixed(2)}% | Earned Rev: {formatINR(pocmCalc.revToRecognize)} |{' '}
                {pocmCalc.contractDiff >= 0 ? 'Unbilled Asset' : 'Unearned Liability'}: {formatINR(Math.abs(pocmCalc.contractDiff))}
                {pocmCalc.isOnerous ? ` | Onerous Loss Provision: ${formatINR(pocmCalc.onerousLoss)}` : ''}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPocmModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-violet-700 px-5 py-2 font-extrabold text-white">{saving ? 'Posting...' : 'Post POCM Entry'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: GST / RCM / SEC 17(5) BLOCKED ITC */}
      {gstModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-2 border-orange-400 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">GST Rule Entry (RCM / Sec 17(5) Blocked ITC)</h2>
              <button type="button" onClick={() => setGstModalOpen(false)} className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <form onSubmit={handlePostGstRule} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Rule Type *</label>
                  <select value={gstMode} onChange={(e) => setGstMode(e.target.value as 'RCM' | 'ITC_BLOCKED_17_5')} className="w-full rounded border-2 border-slate-300 bg-white px-3 py-2 font-bold">
                    <option value="RCM">RCM (GTA / Legal / Security)</option>
                    <option value="ITC_BLOCKED_17_5">Sec 17(5) Blocked ITC (Capitalize)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Division *</label>
                  <select value={gstDivision} onChange={(e) => setGstDivision(e.target.value as 'EPC_INFRA' | 'REAL_ESTATE')} className="w-full rounded border-2 border-slate-300 bg-white px-3 py-2 font-bold">
                    <option value="EPC_INFRA">EPC &amp; Infra</option>
                    <option value="REAL_ESTATE">Real Estate</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Project *</label>
                  <input type="text" required value={gstProject} onChange={(e) => setGstProject(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Vendor *</label>
                  <input type="text" required value={gstVendor} onChange={(e) => setGstVendor(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Taxable Value (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={gstTaxableVal} onChange={(e) => setGstTaxableVal(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">GST Rate % *</label>
                  <input type="number" step="0.01" min="0" required value={gstRatePct} onChange={(e) => setGstRatePct(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Invoice / Ref No</label>
                  <input type="text" value={gstRefNo} onChange={(e) => setGstRefNo(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Entry Date *</label>
                  <input type="date" required value={gstDate} onChange={(e) => setGstDate(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setGstModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-orange-600 px-5 py-2 font-extrabold text-white">{saving ? 'Posting...' : 'Post GST Rule Entry'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 7: MANUAL BALANCED JOURNAL VOUCHER */}
      {jvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-2 border-slate-300 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">Post Balanced Journal Voucher (JV)</h2>
              <button type="button" onClick={() => setJvModalOpen(false)} className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <form onSubmit={handlePostManualJV} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Division *</label>
                  <select value={jvDivision} onChange={(e) => setJvDivision(e.target.value as 'EPC_INFRA' | 'REAL_ESTATE')} className="w-full rounded border-2 border-slate-300 bg-white px-3 py-2 font-bold">
                    <option value="EPC_INFRA">1. EPC &amp; Infrastructure</option>
                    <option value="REAL_ESTATE">2. Real Estate &amp; RERA</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Cost Classification *</label>
                  <select value={jvCostType} onChange={(e) => setJvCostType(e.target.value as 'WIP_DIRECT' | 'HO_OVERHEAD')} className="w-full rounded border-2 border-slate-300 bg-white px-3 py-2 font-bold">
                    <option value="WIP_DIRECT">Direct Project WIP (Capitalize)</option>
                    <option value="HO_OVERHEAD">HO Overhead (P&amp;L Expense)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Project Name *</label>
                  <input type="text" required value={jvProject} onChange={(e) => setJvProject(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Amount (₹) *</label>
                  <input type="number" step="0.01" min="0" required value={jvAmount} onChange={(e) => setJvAmount(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono font-bold" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase text-blue-900">Debit Account Head (Dr) *</label>
                <input type="text" required value={jvDebitHead} onChange={(e) => setJvDebitHead(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase text-emerald-900">Credit Account Head (Cr) *</label>
                <input type="text" required value={jvCreditHead} onChange={(e) => setJvCreditHead(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase">Narration</label>
                <input type="text" value={jvNarration} onChange={(e) => setJvNarration(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setJvModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-5 py-2 font-extrabold text-amber-400">{saving ? 'Posting...' : 'Post Balanced JV'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 8: 3-WAY MATCH VERIFICATION */}
      {matchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-2 border-slate-300 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">3-Way Match Check (PO = GRN/SES = Invoice)</h2>
              <button type="button" onClick={() => setMatchModalOpen(false)} className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold uppercase">PO Reference No</label>
                <input type="text" value={mPoNo} onChange={(e) => setMPoNo(e.target.value)} className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold">PO Ordered Qty</label>
                  <input type="number" step="0.01" min="0" value={mPoQty} onChange={(e) => setMPoQty(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">PO Approved Rate (₹)</label>
                  <input type="number" step="0.01" min="0" value={mPoRate} onChange={(e) => setMPoRate(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">GRN / SES Accepted Qty</label>
                  <input type="number" step="0.01" min="0" value={mGrnQty} onChange={(e) => setMGrnQty(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Vendor Bill Qty</label>
                  <input type="number" step="0.01" min="0" value={mBillQty} onChange={(e) => setMBillQty(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Vendor Bill Rate (₹)</label>
                  <input type="number" step="0.01" min="0" value={mBillRate} onChange={(e) => setMBillRate(e.target.value)} className="w-full rounded border px-3 py-2 font-mono" />
                </div>
              </div>
              <div
                className={`rounded-lg border p-3 font-bold ${
                  matchStatus.state === 'MATCHED'
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                    : matchStatus.state === 'MISMATCH'
                    ? 'border-rose-400 bg-rose-50 text-rose-900'
                    : 'border-slate-300 bg-slate-50 text-slate-700'
                }`}
              >
                {matchStatus.text}
              </div>
              <div className="flex justify-end pt-2">
                <button type="button" onClick={() => setMatchModalOpen(false)} className="rounded-lg bg-slate-900 px-5 py-2 font-extrabold text-amber-400">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}