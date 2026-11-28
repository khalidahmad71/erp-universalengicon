'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Wallet,
  PlusCircle,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  IndianRupee,
  FolderKanban,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getClientErpRole } from '@/lib/erp-session';
import type { ErpRole } from '@/lib/rbac';

type PaymentCategory = 'Labor' | 'Staff' | 'Vendor' | 'Petty Cash';
type PaymentMode = 'UPI' | 'Cash' | 'NEFT' | 'Cheque';

interface ProjectItem {
  id: number | string;
  name?: string | null;
  project_name?: string | null;
  site_name?: string | null;
}

interface SitePaymentRow {
  id: number | string;
  project_id?: number | null;
  project_name: string;
  category: PaymentCategory | string;
  payee_name: string;
  payment_mode: PaymentMode | string;
  reference_no?: string | null;
  amount: number;
  payment_date: string;
  remarks?: string | null;
  created_at?: string | null;
}

const SITE_PAYMENTS_CACHE_KEY = 'ue_site_daily_payments_v1';

function readCachedPayments(): SitePaymentRow[] {
  try {
    const raw = localStorage.getItem(SITE_PAYMENTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SitePaymentRow[]) : [];
  } catch {
    return [];
  }
}

function writeCachedPayments(rows: SitePaymentRow[]) {
  try {
    localStorage.setItem(SITE_PAYMENTS_CACHE_KEY, JSON.stringify(rows));
  } catch {}
}

export default function SiteDailyPaymentsPage() {
  const [role, setRole] = useState<ErpRole | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [payments, setPayments] = useState<SitePaymentRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [projectName, setProjectName] = useState<string>('');
  const [category, setCategory] = useState<PaymentCategory>('Labor');
  const [payeeName, setPayeeName] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [remarks, setRemarks] = useState<string>('');

  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterMode, setFilterMode] = useState<string>('ALL');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const cached = readCachedPayments();

    try {
      const [projRes, payRes] = await Promise.all([
        supabase.from('projects').select('*').order('id', { ascending: false }),
        supabase
          .from('site_daily_payments')
          .select('*')
          .order('id', { ascending: false }),
      ]);

      if (!projRes.error && Array.isArray(projRes.data)) {
        const cleanProj = (projRes.data as ProjectItem[]).filter(
          (p) => !(p.name || p.project_name || '').toLowerCase().includes('godrej zen')
        );
        setProjects(cleanProj);
      }

      if (payRes.error) {
        setErrorMsg(`Supabase load warning: ${payRes.error.message}`);
        setPayments(cached);
      } else if (Array.isArray(payRes.data)) {
        const cleanRows = (payRes.data as SitePaymentRow[]).filter(
          (r) => !(r.project_name || '').toLowerCase().includes('godrej zen')
        );
        setPayments(cleanRows);
        writeCachedPayments(cleanRows);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load site payments.');
      setPayments(cached);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setRole(getClientErpRole());
    loadData();
  }, [loadData]);

  const projectNames = useMemo(() => {
    const names = new Set<string>();
    for (const p of projects) {
      const label = String(p.name ?? p.project_name ?? p.site_name ?? '').trim();
      if (label && !label.toLowerCase().includes('godrej zen')) names.add(label);
    }
    for (const row of payments) {
      const label = String(row.project_name ?? '').trim();
      if (label && !label.toLowerCase().includes('godrej zen')) names.add(label);
    }
    return Array.from(names);
  }, [projects, payments]);

  const projectIdLookup = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of projects) {
      const label = String(p.name ?? p.project_name ?? p.site_name ?? '').trim();
      if (label && Number.isInteger(Number(p.id))) {
        map.set(label.toLowerCase(), Number(p.id));
      }
    }
    return map;
  }, [projects]);

  const filteredPayments = useMemo(() => {
    return payments.filter((row) => {
      const catOk = filterCategory === 'ALL' || row.category === filterCategory;
      const modeOk = filterMode === 'ALL' || row.payment_mode === filterMode;
      return catOk && modeOk;
    });
  }, [payments, filterCategory, filterMode]);

  const summary = useMemo(() => {
    const totalAmount = filteredPayments.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const laborTotal = payments
      .filter((r) => r.category === 'Labor')
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const vendorTotal = payments
      .filter((r) => r.category === 'Vendor')
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const staffPettyTotal = payments
      .filter((r) => r.category === 'Staff' || r.category === 'Petty Cash')
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);

    return { totalAmount, laborTotal, vendorTotal, staffPettyTotal };
  }, [filteredPayments, payments]);

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const cleanProject = projectName.trim();
    const cleanPayee = payeeName.trim();
    const amtNum = Number(amount);

    if (!cleanProject || !cleanPayee || !Number.isFinite(amtNum) || amtNum <= 0) {
      setErrorMsg('Please enter Project/Site, Payee Name, and a valid Amount greater than 0.');
      setSubmitting(false);
      return;
    }

    const matchedProjectId = projectIdLookup.get(cleanProject.toLowerCase()) ?? null;

    try {
      // Ensure project exists in projects master if manually typed
      if (matchedProjectId === null) {
        await supabase.from('projects').insert([
          {
            name: cleanProject,
            site_name: cleanProject,
            status: 'ACTIVE',
          },
        ]);
      }

      const payload = {
        project_id: matchedProjectId,
        project_name: cleanProject,
        category,
        payee_name: cleanPayee,
        payment_mode: paymentMode,
        reference_no: referenceNo.trim() || null,
        amount: amtNum,
        payment_date: paymentDate,
        remarks: remarks.trim() || null,
        created_by: role ?? 'SITE_ENGINEER',
      };

      const { data, error } = await supabase
        .from('site_daily_payments')
        .insert([payload])
        .select('*');

      if (error) {
        setErrorMsg(`Database save failed: ${error.message}`);
        return;
      }

      const savedRow: SitePaymentRow =
        Array.isArray(data) && data.length > 0
          ? (data[0] as SitePaymentRow)
          : { ...payload, id: Date.now(), created_at: new Date().toISOString() };

      const nextList = [savedRow, ...payments.filter((r) => String(r.id) !== String(savedRow.id))];
      setPayments(nextList);
      writeCachedPayments(nextList);

      try {
        await supabase.from('erp_audit_logs').insert([
          {
            action: 'SITE_PAYMENT_LOGGED',
            module: 'SITE_DAILY_PAYMENTS',
            performed_by: `Role: ${role ?? 'SITE_ENGINEER'}`,
            role_used: role ?? 'SITE_ENGINEER',
            details: `${cleanProject} | ${category} | ${cleanPayee} | ${paymentMode}: ₹${amtNum}`,
          },
        ]);
      } catch {}

      setStatusMsg(`Logged ₹${amtNum.toLocaleString('en-IN')} (${paymentMode}) for ${cleanPayee} on ${cleanProject}.`);
      setPayeeName('');
      setReferenceNo('');
      setAmount('');
      setRemarks('');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unexpected error saving payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);

  return (
    <div className="min-h-screen bg-[#faf7f2] text-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Card */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-amber-700 text-xs font-extrabold uppercase tracking-widest">
              <Wallet className="w-4 h-4" />
              Field &amp; Site Disbursement Tracker
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight mt-1">
              Site Daily Payments — UNIVERSAL ENGICON PVT LTD
            </h1>
            <p className="text-xs text-stone-600 mt-1">
              Active Role: <span className="font-bold text-stone-900">{role ?? 'SITE_ENGINEER'}</span> • Labor, Staff, Vendor &amp; Petty Cash via UPI, Cash, NEFT &amp; Cheque
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f4efe6] hover:bg-stone-200 text-stone-900 border border-stone-300 text-xs font-extrabold uppercase transition-all"
            >
              <FolderKanban className="w-4 h-4 text-amber-700" />
              Projects Master
            </Link>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-[#faf7f2] text-xs font-extrabold uppercase shadow-[0_3px_0_#44403c] transition-all cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_3px_0_#e7e2d8]">
            <div className="flex items-center justify-between text-xs font-bold text-stone-500">
              <span>Filtered Total</span>
              <IndianRupee className="w-4 h-4 text-amber-700" />
            </div>
            <div className="text-2xl font-extrabold text-stone-900 mt-2">
              {formatINR(summary.totalAmount)}
            </div>
            <div className="text-[11px] text-stone-600 mt-1">
              {filteredPayments.length} Entries
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-xs font-bold text-stone-500">Labor Payments</div>
            <div className="text-2xl font-extrabold text-stone-900 mt-2">
              {formatINR(summary.laborTotal)}
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold mt-1">Site Wages &amp; Hajri</div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-xs font-bold text-stone-500">Vendor Payments</div>
            <div className="text-2xl font-extrabold text-stone-900 mt-2">
              {formatINR(summary.vendorTotal)}
            </div>
            <div className="text-[11px] text-stone-600 mt-1">Suppliers &amp; Contractors</div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_3px_0_#e7e2d8]">
            <div className="text-xs font-bold text-stone-500">Staff &amp; Petty Cash</div>
            <div className="text-2xl font-extrabold text-stone-900 mt-2">
              {formatINR(summary.staffPettyTotal)}
            </div>
            <div className="text-[11px] text-stone-600 mt-1">Site Imprest &amp; Expenses</div>
          </div>
        </div>

        {/* Log Daily Payment Form */}
        <form
          onSubmit={handleCreatePayment}
          className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] space-y-4"
        >
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
            + Log Daily Site Payment
          </h2>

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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Project / Site *
              </label>
              <input
                type="text"
                list="site-payment-projects"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Select or enter project/site"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
              />
              <datalist id="site-payment-projects">
                {projectNames.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PaymentCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
              >
                <option value="Labor">Labor</option>
                <option value="Staff">Staff</option>
                <option value="Vendor">Vendor</option>
                <option value="Petty Cash">Petty Cash</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Payee Name *
              </label>
              <input
                type="text"
                required
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                placeholder="Worker / Staff / Vendor name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Amount (₹) *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-bold text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Payment Mode *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
              >
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="NEFT">NEFT</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                UTR / Cheque / Voucher Ref
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Optional reference number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Remarks
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Site work / bill note"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-extrabold text-sm shadow-[0_3px_0_#92400e] transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {submitting ? 'Saving Payment...' : 'Record Site Payment'}
          </button>
        </form>

        {/* Payments Ledger Table */}
        <div className="bg-white border border-stone-200 rounded-2xl shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200 bg-[#f7f3eb] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
              Recorded Site Payments ({filteredPayments.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-bold text-stone-800"
              >
                <option value="ALL">All Categories</option>
                <option value="Labor">Labor</option>
                <option value="Staff">Staff</option>
                <option value="Vendor">Vendor</option>
                <option value="Petty Cash">Petty Cash</option>
              </select>

              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-bold text-stone-800"
              >
                <option value="ALL">All Modes</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="NEFT">NEFT</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#faf7f2] text-stone-600 uppercase border-b border-stone-200">
                  <th className="py-3.5 px-4 font-extrabold">Date</th>
                  <th className="py-3.5 px-4 font-extrabold">Project / Site</th>
                  <th className="py-3.5 px-4 font-extrabold">Category</th>
                  <th className="py-3.5 px-4 font-extrabold">Payee</th>
                  <th className="py-3.5 px-4 font-extrabold">Mode &amp; Ref</th>
                  <th className="py-3.5 px-4 text-right font-extrabold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-stone-500">
                      {loading
                        ? 'Loading site payments...'
                        : 'No site payments recorded yet. Use the form above to log an entry.'}
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((row) => (
                    <tr key={String(row.id)} className="hover:bg-[#faf7f2]">
                      <td className="py-3.5 px-4 text-stone-700 font-medium">{row.payment_date}</td>
                      <td className="py-3.5 px-4 font-bold text-stone-900">{row.project_name}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 font-extrabold">
                          {row.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-stone-800 font-semibold">{row.payee_name}</td>
                      <td className="py-3.5 px-4 text-stone-600">
                        {row.payment_mode}
                        {row.reference_no ? ` • ${row.reference_no}` : ''}
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-emerald-700">
                        {formatINR(Number(row.amount || 0))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}