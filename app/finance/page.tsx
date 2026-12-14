'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  BadgeIndianRupee,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  HardHat,
  Home,
  Landmark,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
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

function classifyDivision(row: LedgerRow): 'EPC_INFRA' | 'REAL_ESTATE' {
  const explicit = String(row.division || '').toUpperCase();
  if (explicit === 'REAL_ESTATE') return 'REAL_ESTATE';
  if (explicit === 'EPC_INFRA') return 'EPC_INFRA';

  const proj = String(row.project_name || '').toLowerCase();
  const head = String(row.account_head || '').toLowerCase();
  if (
    proj.includes('sahar') ||
    head.includes('rera') ||
    head.includes('escrow') ||
    head.includes('allottee') ||
    head.includes('clp')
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

  // Modal 2: RERA 70% Escrow Withdrawal Entry (Engineer/Architect/CA Certified)
  const [reraModalOpen, setReraModalOpen] = useState<boolean>(false);
  const [reraProject, setReraProject] = useState<string>('Sahar Apartment');
  const [reraDate, setReraDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [reraAmount, setReraAmount] = useState<string>('');
  const [reraCertRef, setReraCertRef] = useState<string>('');
  const [reraPurpose, setReraPurpose] = useState<string>(
    'Construction & Site Development Reimbursement (Architect/Eng/CA Certified)'
  );

  // Modal 3: Manual Journal Voucher (JV)
  const [jvModalOpen, setJvModalOpen] = useState<boolean>(false);
  const [jvDivision, setJvDivision] = useState<'EPC_INFRA' | 'REAL_ESTATE'>(
    'EPC_INFRA'
  );
  const [jvProject, setJvProject] = useState<string>('');
  const [jvDate, setJvDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [jvDebitHead, setJvDebitHead] = useState<string>('');
  const [jvCreditHead, setJvCreditHead] = useState<string>('');
  const [jvAmount, setJvAmount] = useState<string>('');
  const [jvNarration, setJvNarration] = useState<string>('');

  const showToast = useCallback(
    (type: 'success' | 'error', text: string) => {
      setToast({ type, text });
      setTimeout(() => setToast(null), 5500);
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
    let subContractorCost = 0;
    let gstTdsSec51 = 0;
    let itTds194cReceivable = 0;
    let itTds194cPayable = 0;
    let retentionHeldPayable = 0;
    let clientDebtorsNet = 0;

    epcRows.forEach((r) => {
      const h = r.account_head.toLowerCase();
      if (h.includes('epc') && h.includes('revenue')) {
        epcRevenue += r.credit_amount - r.debit_amount;
      }
      if (h.includes('sub-contractor direct') || h.includes('site daily')) {
        subContractorCost += r.debit_amount - r.credit_amount;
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
    });

    return {
      epcRevenue,
      subContractorCost,
      gstTdsSec51,
      itTds194cReceivable,
      itTds194cPayable,
      retentionHeldPayable,
      clientDebtorsNet,
    };
  }, [epcRows]);

  // Real Estate RERA 70:30 KPIs
  const reMetrics = useMemo(() => {
    let reraEscrow70 = 0;
    let operating30 = 0;
    let customerCollections = 0;

    realEstateRows.forEach((r) => {
      const h = r.account_head.toLowerCase();
      if (h.includes('70%') || h.includes('rera') || h.includes('escrow')) {
        reraEscrow70 += r.debit_amount - r.credit_amount;
      }
      if (h.includes('30%') || h.includes('operating')) {
        operating30 += r.debit_amount - r.credit_amount;
      }
      if (h.includes('customer') || h.includes('allottee') || h.includes('clp')) {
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

  // Submit Govt Client Payment Advice Settlement
  const handlePostClientAdvice = async (e: React.FormEvent) => {
    e.preventDefault();
    const bankAmt = Number(advBankReceived || 0);
    const cessAmt = Number(advLabourCess || 0);
    const royaltyAmt = Number(advRoyaltyDeducted || 0);
    const totalSettled = Math.round((bankAmt + cessAmt + royaltyAmt) * 100) / 100;

    if (!advProject.trim() || !advClientName.trim() || totalSettled <= 0) {
      showToast('error', 'Project, Client Name aur Bank Receipt amount bharna zaroori hai.');
      return;
    }

    setSaving(true);
    const voucherNo = `UEPL-RCP-${new Date().getFullYear()}-${Math.floor(
      100 + Math.random() * 900
    )}`;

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

    showToast(
      'success',
      `Payment Advice ${voucherNo} (${formatINR(totalSettled)}) EPC Ledger mein settle ho gaya.`
    );
    setAdviceModalOpen(false);
    setAdvBankReceived('');
    setAdvLabourCess('0');
    setAdvRoyaltyDeducted('0');
    setAdvRefNo('');
    await fetchLedger();
  };

  // Submit RERA 70% Escrow Certified Withdrawal
  const handlePostReraWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(reraAmount || 0);
    if (!reraProject.trim() || !reraCertRef.trim() || amt <= 0) {
      showToast(
        'error',
        'Project Name, Architect/Engineer/CA Certificate Ref aur Amount zaroori hai.'
      );
      return;
    }

    setSaving(true);
    const voucherNo = `RERA-WD-${new Date().getFullYear()}-${Math.floor(
      100 + Math.random() * 900
    )}`;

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

    showToast(
      'success',
      `RERA Certified Withdrawal ${voucherNo} (${formatINR(amt)}) post ho gaya.`
    );
    setReraModalOpen(false);
    setReraAmount('');
    setReraCertRef('');
    await fetchLedger();
  };

  // Submit Manual Balanced Journal Voucher
  const handlePostManualJV = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(jvAmount || 0);
    if (
      !jvProject.trim() ||
      !jvDebitHead.trim() ||
      !jvCreditHead.trim() ||
      amt <= 0
    ) {
      showToast('error', 'Sabhi required fields aur valid amount bharein.');
      return;
    }

    setSaving(true);
    const voucherNo = `UEPL-JV-${new Date().getFullYear()}-${Math.floor(
      100 + Math.random() * 900
    )}`;

    const entries = [
      {
        voucher_no: voucherNo,
        entry_date: jvDate,
        project_name: jvProject.trim(),
        division: jvDivision,
        account_head: jvDebitHead.trim(),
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
              UNIVERSAL ENGICON PVT LTD • DIVISIONAL FINANCE &amp; GENERAL LEDGER
            </div>
            <h1 className="mt-1 text-2xl font-extrabold">
              EPC Infra Finance, RERA Escrow &amp; Consolidated Trial Balance
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Vertical-separated accounting: EPC Govt Contracts (Sec 51 GST TDS, 194C, Retention) vs Real Estate (RERA 70:30 Escrow).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAdviceModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow transition hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              Govt Payment Advice
            </button>

            <button
              type="button"
              onClick={() => setReraModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow transition hover:bg-emerald-400"
            >
              <ShieldCheck className="h-4 w-4" />
              RERA 70% Withdrawal
            </button>

            <button
              type="button"
              onClick={() => setJvModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-700"
            >
              <FileSpreadsheet className="h-4 w-4 text-amber-400" />
              + Journal Voucher
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-700 print:hidden"
            >
              <Printer className="h-4 w-4" />
              Print A4
            </button>

            <button
              type="button"
              onClick={fetchLedger}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-700 print:hidden"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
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
              3. Consolidated Company Trial Balance ({ledgerRows.length})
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
                Certified EPC Contract Revenue
              </div>
              <div className="mt-1.5 text-xl font-black font-mono text-slate-900">
                {formatINR(epcMetrics.epcRevenue)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Client Debtors Net: <strong>{formatINR(epcMetrics.clientDebtorsNet)}</strong>
              </div>
            </div>

            <div className="rounded-xl border-2 border-blue-200 bg-blue-50/50 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-blue-900">
                GST TDS Credit u/s 51 (2%)
              </div>
              <div className="mt-1.5 text-xl font-black font-mono text-blue-800">
                {formatINR(epcMetrics.gstTdsSec51)}
              </div>
              <div className="mt-1 text-[11px] text-blue-700">
                Electronic Cash Ledger (GSTR-7 Match)
              </div>
            </div>

            <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-emerald-900">
                IT TDS Credit (Form 26AS)
              </div>
              <div className="mt-1.5 text-xl font-black font-mono text-emerald-800">
                {formatINR(epcMetrics.itTds194cReceivable)}
              </div>
              <div className="mt-1 text-[11px] text-emerald-700">
                Deducted by Govt/PSU Clients
              </div>
            </div>

            <div className="rounded-xl border-2 border-amber-300 bg-amber-50/60 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-amber-900">
                Sub-Contractor Retention &amp; 194C
              </div>
              <div className="mt-1.5 text-xl font-black font-mono text-amber-900">
                {formatINR(epcMetrics.retentionHeldPayable)}
              </div>
              <div className="mt-1 text-[11px] text-amber-800">
                194C TDS Payable: <strong>{formatINR(epcMetrics.itTds194cPayable)}</strong>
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
                Sahar Apartment &amp; Real Estate Project Receipts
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
                    <tr
                      key={`${item.division}-${item.account_head}`}
                      className="hover:bg-slate-50"
                    >
                      <td className="border-r p-3">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${
                            item.division === 'REAL_ESTATE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {item.division === 'REAL_ESTATE'
                            ? 'REAL ESTATE'
                            : 'EPC INFRA'}
                        </span>
                      </td>
                      <td className="border-r p-3 font-bold text-slate-900">
                        {item.account_head}
                      </td>
                      <td className="border-r p-3 text-right font-mono">
                        {formatINR(item.total_debit)}
                      </td>
                      <td className="border-r p-3 text-right font-mono">
                        {formatINR(item.total_credit)}
                      </td>
                      <td
                        className={`p-3 text-right font-mono font-extrabold ${
                          item.balance_type === 'DR'
                            ? 'text-blue-800'
                            : 'text-emerald-800'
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
                        <div className="font-mono font-extrabold text-slate-900">
                          {r.voucher_no}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatDateIN(r.entry_date)}
                        </div>
                      </td>
                      <td className="border-r p-3 font-semibold text-slate-800">
                        {r.project_name}
                      </td>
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
              <div>
                <span className="text-[11px] font-extrabold uppercase text-amber-700">
                  EPC Infra Division • Client Bank Receipt
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Govt Client Payment Advice Reconciliation
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAdviceModalOpen(false)}
                className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePostClientAdvice} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">EPC Project *</label>
                  <input
                    type="text"
                    required
                    value={advProject}
                    onChange={(e) => setAdvProject(e.target.value)}
                    placeholder="Project / Package Name"
                    className="w-full rounded border-2 border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Receipt Date *</label>
                  <input
                    type="date"
                    required
                    value={advDate}
                    onChange={(e) => setAdvDate(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Client / Dept Name *</label>
                  <input
                    type="text"
                    required
                    value={advClientName}
                    onChange={(e) => setAdvClientName(e.target.value)}
                    placeholder="Exact Debtor Name"
                    className="w-full rounded border-2 border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">UTR / Advice Ref *</label>
                  <input
                    type="text"
                    required
                    value={advRefNo}
                    onChange={(e) => setAdvRefNo(e.target.value)}
                    placeholder="UTR / Treasury Ref"
                    className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3">
                <div>
                  <label className="mb-1 block font-bold text-emerald-900">
                    Net Bank Credit (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={advBankReceived}
                    onChange={(e) => setAdvBankReceived(e.target.value)}
                    className="w-full rounded border-2 border-emerald-500 bg-white px-2.5 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-amber-900">
                    1% BOCW Cess (₹)
                  </label>
                  <input
                    type="number"
                    value={advLabourCess}
                    onChange={(e) => setAdvLabourCess(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 bg-white px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-amber-900">
                    Royalty Deducted (₹)
                  </label>
                  <input
                    type="number"
                    value={advRoyaltyDeducted}
                    onChange={(e) => setAdvRoyaltyDeducted(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 bg-white px-2.5 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdviceModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-slate-900 px-5 py-2 font-extrabold text-amber-400"
                >
                  {saving ? 'Posting...' : 'Post Payment Advice'}
                </button>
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
              <div>
                <span className="text-[11px] font-extrabold uppercase text-emerald-700">
                  Real Estate Division • RERA Sec 4(2)(l)(D) Compliance
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">
                  70% RERA Escrow Certified Withdrawal
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setReraModalOpen(false)}
                className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePostReraWithdrawal} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">RERA Project *</label>
                  <input
                    type="text"
                    required
                    value={reraProject}
                    onChange={(e) => setReraProject(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Withdrawal Date *</label>
                  <input
                    type="date"
                    required
                    value={reraDate}
                    onChange={(e) => setReraDate(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">
                    Withdrawal Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={reraAmount}
                    onChange={(e) => setReraAmount(e.target.value)}
                    className="w-full rounded border-2 border-emerald-600 bg-emerald-50 px-3 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">
                    Eng / Architect / CA Cert No *
                  </label>
                  <input
                    type="text"
                    required
                    value={reraCertRef}
                    onChange={(e) => setReraCertRef(e.target.value)}
                    placeholder="Form-1 / Form-2 / Form-3 Ref"
                    className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold uppercase">Purpose / Stage</label>
                <input
                  type="text"
                  value={reraPurpose}
                  onChange={(e) => setReraPurpose(e.target.value)}
                  className="w-full rounded border-2 border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReraModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-800 px-5 py-2 font-extrabold text-white"
                >
                  {saving ? 'Posting...' : 'Post Certified Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: MANUAL BALANCED JOURNAL VOUCHER */}
      {jvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-2 border-slate-300 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">
                Post Balanced Journal Voucher (JV)
              </h2>
              <button
                type="button"
                onClick={() => setJvModalOpen(false)}
                className="rounded px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePostManualJV} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Division *</label>
                  <select
                    value={jvDivision}
                    onChange={(e) =>
                      setJvDivision(e.target.value as 'EPC_INFRA' | 'REAL_ESTATE')
                    }
                    className="w-full rounded border-2 border-slate-300 bg-white px-3 py-2 font-bold"
                  >
                    <option value="EPC_INFRA">1. EPC &amp; Infrastructure</option>
                    <option value="REAL_ESTATE">2. Real Estate &amp; RERA</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Voucher Date *</label>
                  <input
                    type="date"
                    required
                    value={jvDate}
                    onChange={(e) => setJvDate(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase">Project Name *</label>
                  <input
                    type="text"
                    required
                    value={jvProject}
                    onChange={(e) => setJvProject(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    value={jvAmount}
                    onChange={(e) => setJvAmount(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold uppercase text-blue-900">
                  Debit Account Head (Dr) *
                </label>
                <input
                  type="text"
                  required
                  value={jvDebitHead}
                  onChange={(e) => setJvDebitHead(e.target.value)}
                  placeholder="e.g. Site Office Overhead Expense"
                  className="w-full rounded border-2 border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold uppercase text-emerald-900">
                  Credit Account Head (Cr) *
                </label>
                <input
                  type="text"
                  required
                  value={jvCreditHead}
                  onChange={(e) => setJvCreditHead(e.target.value)}
                  placeholder="e.g. Bank Account - EPC Current A/c"
                  className="w-full rounded border-2 border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold uppercase">Narration</label>
                <input
                  type="text"
                  value={jvNarration}
                  onChange={(e) => setJvNarration(e.target.value)}
                  className="w-full rounded border-2 border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setJvModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-slate-900 px-5 py-2 font-extrabold text-amber-400"
                >
                  {saving ? 'Posting...' : 'Post Balanced JV'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}