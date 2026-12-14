'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type CategoryType = 'DAILY_LABOR' | 'VENDOR' | 'DIESEL_MACHINERY' | 'PETTY_CASH' | 'MISC';
type ModeType = 'UPI' | 'CASH' | 'NEFT' | 'CHEQUE';

interface SitePayment {
  id: string;
  entry_date: string;
  project_name: string;
  category: CategoryType;
  payee_name: string;
  description: string | null;
  amount: number;
  payment_mode: ModeType;
  reference_no: string | null;
  paid_by: string;
  bill_available: boolean;
  recon_status: 'PENDING' | 'RECONCILED' | 'HOLD';
  voucher_no: string | null;
  created_at: string;
}

const CATEGORIES: { value: CategoryType; label: string }[] = [
  { value: 'DAILY_LABOR', label: 'Labor / Hajiri' },
  { value: 'VENDOR', label: 'Vendor / Material' },
  { value: 'DIESEL_MACHINERY', label: 'Diesel / Machine' },
  { value: 'PETTY_CASH', label: 'Petty Cash' },
  { value: 'MISC', label: 'Misc' },
];

const MODES: ModeType[] = ['UPI', 'CASH', 'NEFT', 'CHEQUE'];

export default function MobileSitePaymentsPage() {
  const [payments, setPayments] = useState<SitePayment[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reconcilingId, setReconcilingId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'RECONCILED'>('ALL');
  const [customSite, setCustomSite] = useState(false);

  // Form State
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [projectName, setProjectName] = useState('');
  const [category, setCategory] = useState<CategoryType>('DAILY_LABOR');
  const [payeeName, setPayeeName] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<ModeType>('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [billAvailable, setBillAvailable] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    const [{ data: payData }, { data: projData }] = await Promise.all([
      supabase
        .from('site_daily_payments')
        .select('*')
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('projects').select('name').order('name', { ascending: true }),
    ]);

    if (payData) setPayments(payData as SitePayment[]);
    if (projData && projData.length > 0) {
      const names = projData.map((p: { name: string }) => p.name).filter(Boolean);
      setProjects(names);
      if (!projectName && names.length > 0) setProjectName(names[0]);
    } else {
      setCustomSite(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!projectName.trim() || !payeeName.trim() || !paidBy.trim() || isNaN(numericAmount) || numericAmount <= 0) {
      alert('Kripya Site Name, Payee Name, Paid By aur valid Amount bharein.');
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from('site_daily_payments').insert([
      {
        entry_date: entryDate,
        project_name: projectName.trim(),
        category,
        payee_name: payeeName.trim(),
        description: description.trim() || null,
        amount: numericAmount,
        payment_mode: paymentMode,
        reference_no: referenceNo.trim() || null,
        paid_by: paidBy.trim(),
        bill_available: billAvailable,
        recon_status: 'PENDING',
      },
    ]);

    setSubmitting(false);
    if (error) {
      alert('Entry save karne mein error: ' + error.message);
      return;
    }

    // Reset entry fields (keep Date, Site & Paid By for fast next entry)
    setPayeeName('');
    setDescription('');
    setAmount('');
    setReferenceNo('');
    setBillAvailable(false);
    fetchData();
  };

  const handleReconcile = async (id: string) => {
    setReconcilingId(id);
    const { data, error } = await supabase.rpc('reconcile_site_payment', {
      p_payment_id: id,
    });
    setReconcilingId(null);

    if (error) {
      alert('ERP Reconciliation Error: ' + error.message);
      return;
    }
    alert(`ERP Reconciled! Voucher Generated: ${data}`);
    fetchData();
  };

  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    let todayTotal = 0;
    let pendingTotal = 0;
    let reconciledTotal = 0;

    payments.forEach((p) => {
      const amt = Number(p.amount) || 0;
      if (p.entry_date === todayStr) todayTotal += amt;
      if (p.recon_status === 'PENDING') pendingTotal += amt;
      if (p.recon_status === 'RECONCILED') reconciledTotal += amt;
    });
    return { todayTotal, pendingTotal, reconciledTotal };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    if (filterStatus === 'ALL') return payments;
    return payments.filter((p) => p.recon_status === filterStatus);
  }, [payments, filterStatus]);

  return (
    <div className="min-h-screen bg-slate-100 pb-12 text-slate-900">
      {/* Sticky Corporate Mobile Header */}
      <header className="sticky top-0 z-20 bg-[#1B365D] text-white px-4 py-3.5 shadow-md border-b-2 border-[#C59B27]">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#FACC15] uppercase">
              Universal Engicon Pvt. Ltd.
            </p>
            <h1 className="text-lg font-bold leading-tight">Daily Site Payment Entry</h1>
          </div>
          <a
            href="/"
            className="text-xs font-semibold bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded border border-white/30"
          >
            ERP Home
          </a>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-3 pt-4 space-y-4">
        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white p-2.5 rounded-lg border border-slate-300 shadow-sm">
            <p className="text-[11px] font-semibold text-slate-500 uppercase">Today Spend</p>
            <p className="text-sm font-extrabold text-[#1B365D] mt-0.5">
              ₹{stats.todayTotal.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-300 shadow-sm">
            <p className="text-[11px] font-semibold text-amber-800 uppercase">Pending Recon</p>
            <p className="text-sm font-extrabold text-amber-900 mt-0.5">
              ₹{stats.pendingTotal.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-emerald-50 p-2.5 rounded-lg border border-emerald-300 shadow-sm">
            <p className="text-[11px] font-semibold text-emerald-800 uppercase">ERP Posted</p>
            <p className="text-sm font-extrabold text-emerald-900 mt-0.5">
              ₹{stats.reconciledTotal.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Mobile Entry Form Card */}
        <form
          onSubmit={handleSaveEntry}
          className="bg-white rounded-xl border-2 border-slate-300 shadow-sm p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-bold text-[#1B365D] uppercase tracking-wide">
              + New Site Payment
            </h2>
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="text-xs font-semibold border border-slate-300 rounded px-2.5 py-1.5 bg-slate-50"
              required
            />
          </div>

          {/* Site / Project Selector */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">Project / Site Name *</label>
              {projects.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomSite(!customSite);
                    setProjectName('');
                  }}
                  className="text-[11px] font-semibold text-[#1B365D] underline"
                >
                  {customSite ? 'Select from ERP List' : '+ Type New Site'}
                </button>
              )}
            </div>
            {!customSite && projects.length > 0 ? (
              <select
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full h-11 px-3 text-sm font-medium border-2 border-slate-300 rounded-lg bg-white focus:border-[#1B365D] outline-none"
                required
              >
                {projects.map((proj) => (
                  <option key={proj} value={proj}>
                    {proj}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="e.g., Patna Site / Godrej Zen Estate Kolkata"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full h-11 px-3 text-sm border-2 border-slate-300 rounded-lg focus:border-[#1B365D] outline-none"
                required
              />
            )}
          </div>

          {/* Quick Category Buttons */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Expense Category *</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => {
                const active = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    className={`py-2.5 px-2 text-xs font-bold rounded-lg border-2 transition ${
                      active
                        ? 'bg-[#1B365D] text-white border-[#1B365D]'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payee & Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Payee / Mistri / Vendor *
              </label>
              <input
                type="text"
                placeholder="Name of person or party"
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                className="w-full h-11 px-3 text-sm border-2 border-slate-300 rounded-lg focus:border-[#1B365D] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-11 px-3 text-base font-bold text-[#1B365D] border-2 border-slate-300 rounded-lg focus:border-[#1B365D] outline-none"
                required
              />
            </div>
          </div>

          {/* Work Description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Work / Expense Detail
            </label>
            <input
              type="text"
              placeholder="e.g., 10 Mason + 15 Helper hajiri / 40L Diesel"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-11 px-3 text-sm border-2 border-slate-300 rounded-lg focus:border-[#1B365D] outline-none"
            />
          </div>

          {/* Payment Mode Pills */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Payment Mode *</label>
            <div className="grid grid-cols-4 gap-2">
              {MODES.map((m) => {
                const active = paymentMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMode(m)}
                    className={`py-2.5 text-xs font-bold rounded-lg border-2 transition ${
                      active
                        ? 'bg-[#C59B27] text-slate-950 border-[#1B365D]'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ref No & Paid By */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                UTR / Ref / Voucher No.
              </label>
              <input
                type="text"
                placeholder="UPI Ref or Cash Voucher"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                className="w-full h-11 px-3 text-sm border-2 border-slate-300 rounded-lg focus:border-[#1B365D] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Paid By (Site Staff) *
              </label>
              <input
                type="text"
                placeholder="Engineer / Supervisor Name"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="w-full h-11 px-3 text-sm border-2 border-slate-300 rounded-lg focus:border-[#1B365D] outline-none"
                required
              />
            </div>
          </div>

          {/* Bill Checkbox */}
          <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={billAvailable}
              onChange={(e) => setBillAvailable(e.target.checked)}
              className="w-5 h-5 accent-[#1B365D] rounded"
            />
            <span className="text-xs font-semibold text-slate-700">
              Physical Bill / Signed Muster Voucher Collected
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 bg-[#1B365D] hover:bg-[#142947] active:scale-[0.99] text-white font-bold text-sm rounded-lg shadow transition disabled:opacity-60"
          >
            {submitting ? 'Saving Entry...' : 'SAVE DAILY PAYMENT ENTRY'}
          </button>
        </form>

        {/* Entries List & One-Click ERP Reconciliation */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between pt-2">
            <h3 className="text-sm font-bold text-[#1B365D] uppercase">
              Recent Entries ({filteredPayments.length})
            </h3>
            <div className="flex gap-1.5">
              {(['ALL', 'PENDING', 'RECONCILED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded border ${
                    filterStatus === st
                      ? 'bg-[#1B365D] text-white border-[#1B365D]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="bg-white p-6 rounded-xl border border-slate-300 text-center text-sm text-slate-500">
              Loading site entries...
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-300 text-center text-sm text-slate-500">
              No site payment entries found.
            </div>
          ) : (
            filteredPayments.map((item) => {
              const isPending = item.recon_status === 'PENDING';
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border-2 border-slate-200 p-3.5 shadow-sm space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300 mr-1.5">
                        {item.project_name}
                      </span>
                      <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-[#1B365D] border border-blue-200">
                        {item.category}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 mt-1">{item.payee_name}</h4>
                      {item.description && (
                        <p className="text-xs text-slate-600">{item.description}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-base font-extrabold text-[#1B365D]">
                        ₹{Number(item.amount).toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {item.payment_mode} • {item.entry_date}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    <span>
                      Paid by: <strong className="text-slate-700">{item.paid_by}</strong>
                      {item.reference_no ? ` • Ref: ${item.reference_no}` : ''}
                    </span>
                    {isPending ? (
                      <button
                        type="button"
                        disabled={reconcilingId === item.id}
                        onClick={() => handleReconcile(item.id)}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-lg shadow-sm disabled:opacity-50"
                      >
                        {reconcilingId === item.id ? 'Posting...' : 'Reconcile to ERP →'}
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 font-bold rounded border border-emerald-300">
                        ✓ {item.voucher_no}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}