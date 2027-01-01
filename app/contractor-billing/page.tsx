'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Printer, Save, Calculator, FileText, Plus, AlertTriangle, Clock } from 'lucide-react';
import { useWorkSession } from '@/hooks/useWorkSession';

type ContractorRABill = {
  id?: string;
  ra_bill_no: string;
  project_name: string;
  contractor_name: string;
  contractor_gstin: string;
  contractor_pan: string;
  work_order_no: string;
  bill_date: string;
  wo_total_value: number;
  previous_billed_amount: number;
  current_gross_amount: number;
  retention_percent: number;
  retention_amount: number;
  tds_percent: number;
  tds_amount: number;
  mobilization_recovery: number;
  material_recovery: number;
  gst_percent: number;
  gst_amount: number;
  net_payable_amount: number;
  status: string;
}

const createInitialRAForm = (): ContractorRABill => ({
  ra_bill_no: `RA-CON-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
  project_name: 'Sahar Apartment',
  contractor_name: '',
  contractor_gstin: '',
  contractor_pan: '',
  work_order_no: '',
  bill_date: new Date().toISOString().split('T')[0],
  wo_total_value: 0,
  previous_billed_amount: 0,
  current_gross_amount: 0,
  retention_percent: 5,
  retention_amount: 0,
  tds_percent: 2,
  tds_amount: 0,
  mobilization_recovery: 0,
  material_recovery: 0,
  gst_percent: 18,
  gst_amount: 0,
  net_payable_amount: 0,
  status: 'POSTED_TO_LEDGER',
});

const INITIAL_RA_FORM: ContractorRABill = createInitialRAForm();

export default function ContractorBillingPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    return createClient(url, key);
  }, []);

  const [bills, setBills] = useState<ContractorRABill[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [printBill, setPrintBill] = useState<ContractorRABill | null>(null);

  const {
    formData: form,
    setFormData: setForm,
    hasRestoredDraft,
    clearDraft,
  } = useWorkSession<ContractorRABill>({
    pageLabel: 'Contractor RA Billing',
    draftKey: 'contractor_ra_bill_draft',
    defaultTab: 'CREATE',
    initialForm: INITIAL_RA_FORM,
  });

  useEffect(() => {
    fetchContractorBills();
  }, []);

  useEffect(() => {
    const gross = Number(form.current_gross_amount) || 0;
    const retAmt = Math.round((gross * (Number(form.retention_percent) || 0)) / 100);
    const tdsAmt = Math.round((gross * (Number(form.tds_percent) || 0)) / 100);
    const gstAmt = Math.round((gross * (Number(form.gst_percent) || 0)) / 100);
    const mobRec = Number(form.mobilization_recovery) || 0;
    const matRec = Number(form.material_recovery) || 0;

    const net = gross + gstAmt - (retAmt + tdsAmt + mobRec + matRec);

    setForm((prev) => ({
      ...prev,
      retention_amount: retAmt,
      tds_amount: tdsAmt,
      gst_amount: gstAmt,
      net_payable_amount: net,
    }));
  }, [
    form.current_gross_amount,
    form.retention_percent,
    form.tds_percent,
    form.gst_percent,
    form.mobilization_recovery,
    form.material_recovery,
  ]);

  const fetchContractorBills = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('contractor_ra_bills')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setBills(data);
    }
    setLoading(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const cumulativeBilled =
    (Number(form.previous_billed_amount) || 0) + (Number(form.current_gross_amount) || 0);
  const exceedsWorkOrder =
    Number(form.wo_total_value) > 0 && cumulativeBilled > Number(form.wo_total_value);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.project_name || !form.contractor_name || Number(form.current_gross_amount) <= 0) {
      alert('Project Name, Contractor Name aur Current RA Gross Amount bharna zaroori hai.');
      return;
    }

    if (Number(form.net_payable_amount) < 0) {
      alert('Deductions/Recoveries Current Gross + GST se zyada nahi ho sakti.');
      return;
    }

    if (exceedsWorkOrder) {
      const proceed = window.confirm(
        `Warning: Cumulative billed (${cumulativeBilled}) Work Order value (${form.wo_total_value}) se zyada hai. Kya aap phir bhi save karna chahte hain?`
      );
      if (!proceed) return;
    }

    setSaving(true);
    const payload: ContractorRABill = {
      ...form,
      wo_total_value: Number(form.wo_total_value) || 0,
      previous_billed_amount: Number(form.previous_billed_amount) || 0,
      current_gross_amount: Number(form.current_gross_amount) || 0,
      retention_percent: Number(form.retention_percent) || 0,
      tds_percent: Number(form.tds_percent) || 0,
      mobilization_recovery: Number(form.mobilization_recovery) || 0,
      material_recovery: Number(form.material_recovery) || 0,
      gst_percent: Number(form.gst_percent) || 0,
    };

    const { data, error } = await supabase
      .from('contractor_ra_bills')
      .insert([payload])
      .select()
      .single();

    if (error) {
      setSaving(false);
      alert(`Save Error: ${error.message}`);
      return;
    }

    // Post Balanced Double-Entry Accounting Rows to finance_ledger
    const ledgerEntries: Array<{
      voucher_no: string;
      entry_date: string;
      project_name: string;
      account_head: string;
      debit_amount: number;
      credit_amount: number;
      narration: string;
    }> = [
      {
        voucher_no: payload.ra_bill_no,
        entry_date: payload.bill_date,
        project_name: payload.project_name,
        account_head: 'Sub-Contractor Direct Project Cost (EPC/Civil)',
        debit_amount: payload.current_gross_amount,
        credit_amount: 0,
        narration: `RA Bill ${payload.ra_bill_no} | ${payload.contractor_name} | WO: ${payload.work_order_no}`,
      },
    ];

    if (payload.gst_amount > 0) {
      ledgerEntries.push({
        voucher_no: payload.ra_bill_no,
        entry_date: payload.bill_date,
        project_name: payload.project_name,
        account_head: 'Input GST Receivable (CGST/SGST)',
        debit_amount: payload.gst_amount,
        credit_amount: 0,
        narration: `Input GST @ ${payload.gst_percent}% on ${payload.ra_bill_no} (${payload.contractor_gstin || 'Unregistered'})`,
      });
    }

    if (payload.retention_amount > 0) {
      ledgerEntries.push({
        voucher_no: payload.ra_bill_no,
        entry_date: payload.bill_date,
        project_name: payload.project_name,
        account_head: 'Contractor Retention Money Payable (DLP Security)',
        debit_amount: 0,
        credit_amount: payload.retention_amount,
        narration: `Retention @ ${payload.retention_percent}% deducted from ${payload.contractor_name} (${payload.ra_bill_no})`,
      });
    }

    if (payload.tds_amount > 0) {
      ledgerEntries.push({
        voucher_no: payload.ra_bill_no,
        entry_date: payload.bill_date,
        project_name: payload.project_name,
        account_head: 'TDS Payable u/s 194C (Contractors)',
        debit_amount: 0,
        credit_amount: payload.tds_amount,
        narration: `IT TDS @ ${payload.tds_percent}% u/s 194C | PAN: ${payload.contractor_pan || 'N/A'} | ${payload.ra_bill_no}`,
      });
    }

    const totalRecovery = payload.mobilization_recovery + payload.material_recovery;
    if (totalRecovery > 0) {
      ledgerEntries.push({
        voucher_no: payload.ra_bill_no,
        entry_date: payload.bill_date,
        project_name: payload.project_name,
        account_head: 'Contractor Advance & Store Material Recovery',
        debit_amount: 0,
        credit_amount: totalRecovery,
        narration: `Mob Adv: ${payload.mobilization_recovery} + Store Mat: ${payload.material_recovery} | ${payload.ra_bill_no}`,
      });
    }

    if (payload.net_payable_amount > 0) {
      ledgerEntries.push({
        voucher_no: payload.ra_bill_no,
        entry_date: payload.bill_date,
        project_name: payload.project_name,
        account_head: `Sundry Creditors - ${payload.contractor_name}`,
        debit_amount: 0,
        credit_amount: payload.net_payable_amount,
        narration: `Net Payable against ${payload.ra_bill_no} (WO: ${payload.work_order_no})`,
      });
    }

    const { error: ledgerErr } = await supabase.from('finance_ledger').insert(ledgerEntries);

    setSaving(false);

    if (ledgerErr) {
      alert(
        `RA Bill saved, lekin Finance Ledger sync warning: ${ledgerErr.message}`
      );
    } else {
      alert('Contractor RA Bill saved & Finance Ledger (Retention + 194C TDS + Net Payable) updated!');
    }

    await clearDraft();
    setPrintBill(data);
    fetchContractorBills();
    setForm((prev) => ({
      ...prev,
      ra_bill_no: `RA-CON-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      current_gross_amount: 0,
      mobilization_recovery: 0,
      material_recovery: 0,
    }));
  };

  const triggerPrint = (bill: ContractorRABill) => {
    setPrintBill(bill);
    setTimeout(() => window.print(), 250);
  };

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(val || 0);

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6 print:hidden">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 rounded-lg shadow flex justify-between items-center border-b-4 border-amber-500">
          <div>
            <h1 className="text-xl font-bold tracking-wide">CONTRACTOR RA BILLING &amp; MB ABSTRACT</h1>
            <p className="text-xs text-slate-300">
              UNIVERSAL ENGICON PVT LTD — Sub-Contractor Work Certification, 194C TDS, Retention &amp; Ledger Sync
            </p>
          </div>
          <span className="text-xs font-mono bg-slate-800 px-3 py-1 rounded border border-slate-700 text-amber-400">
            /billing
          </span>
        </div>

        {hasRestoredDraft && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-300 bg-indigo-50 px-4 py-3 text-xs sm:text-sm text-indigo-950">
            <div className="flex items-center gap-2 font-semibold">
              <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>Saved RA Bill Draft restored ({form.contractor_name || form.ra_bill_no}).</span>
            </div>
            <button
              type="button"
              onClick={() => clearDraft()}
              className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 cursor-pointer"
            >
              Discard Draft
            </button>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white border-2 border-slate-300 rounded-lg shadow-sm overflow-hidden">
          <div className="bg-slate-800 text-white px-4 py-2.5 text-sm font-semibold flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-400" />
            CREATE CONTRACTOR RA BILL
          </div>

          <div className="p-6 space-y-5">
            {exceedsWorkOrder && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                Cumulative Billed ({formatINR(cumulativeBilled)}) Work Order Value (
                {formatINR(form.wo_total_value)}) se zyada ho raha hai!
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">RA Bill No *</label>
                <input
                  type="text"
                  name="ra_bill_no"
                  value={form.ra_bill_no}
                  onChange={handleChange}
                  className="w-full border-2 border-slate-300 rounded px-3 py-2 text-sm font-mono bg-slate-50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Bill Date *</label>
                <input
                  type="date"
                  name="bill_date"
                  value={form.bill_date}
                  onChange={handleChange}
                  className="w-full border-2 border-slate-300 rounded px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Project / Site *</label>
                <input
                  type="text"
                  name="project_name"
                  placeholder="Project Name"
                  value={form.project_name}
                  onChange={handleChange}
                  className="w-full border-2 border-slate-300 rounded px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Work Order No *</label>
                <input
                  type="text"
                  name="work_order_no"
                  placeholder="WO/UEPL/2026/001"
                  value={form.work_order_no}
                  onChange={handleChange}
                  className="w-full border-2 border-slate-300 rounded px-3 py-2 text-sm font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Contractor Name *</label>
                <input
                  type="text"
                  name="contractor_name"
                  placeholder="Contractor / Agency"
                  value={form.contractor_name}
                  onChange={handleChange}
                  className="w-full border-2 border-slate-300 rounded px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Contractor GSTIN</label>
                <input
                  type="text"
                  name="contractor_gstin"
                  value={form.contractor_gstin}
                  onChange={handleChange}
                  className="w-full border-2 border-slate-300 rounded px-3 py-2 text-sm font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Contractor PAN</label>
                <input
                  type="text"
                  name="contractor_pan"
                  value={form.contractor_pan}
                  onChange={handleChange}
                  className="w-full border-2 border-slate-300 rounded px-3 py-2 text-sm font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">WO Total Value (₹)</label>
                <input
                  type="number"
                  name="wo_total_value"
                  value={form.wo_total_value}
                  onChange={handleChange}
                  className="w-full border-2 border-slate-300 rounded px-3 py-2 text-sm font-mono text-right"
                />
              </div>
            </div>

            <div className="border-t-2 border-slate-200 pt-4">
              <h3 className="text-xs font-bold text-slate-800 uppercase mb-3 flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-amber-600" />
                Valuation, GST &amp; Statutory Deductions
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded border border-slate-300">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Previous Billed (₹)</label>
                  <input
                    type="number"
                    name="previous_billed_amount"
                    value={form.previous_billed_amount}
                    onChange={handleChange}
                    className="w-full border-2 border-slate-300 bg-white rounded px-3 py-2 text-sm font-mono text-right"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1">Current Gross Work (₹) *</label>
                  <input
                    type="number"
                    name="current_gross_amount"
                    value={form.current_gross_amount}
                    onChange={handleChange}
                    className="w-full border-2 border-amber-500 bg-amber-50 rounded px-3 py-2 text-sm font-bold font-mono text-right"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">GST %</label>
                  <select
                    name="gst_percent"
                    value={form.gst_percent}
                    onChange={handleChange}
                    className="w-full border-2 border-slate-300 bg-white rounded px-3 py-2 text-sm font-mono"
                  >
                    <option value={0}>0%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-800 mb-1">GST Amount (+ ₹)</label>
                  <input
                    type="text"
                    readOnly
                    value={formatINR(form.gst_amount)}
                    className="w-full border-2 border-emerald-300 bg-emerald-50 rounded px-3 py-2 text-sm font-bold font-mono text-right text-emerald-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-800 mb-1">Retention % (Default 5%)</label>
                  <input
                    type="number"
                    step="0.5"
                    name="retention_percent"
                    value={form.retention_percent}
                    onChange={handleChange}
                    className="w-full border-2 border-slate-300 bg-white rounded px-3 py-2 text-sm font-mono text-right"
                  />
                  <span className="text-[11px] text-rose-700 font-mono">-{formatINR(form.retention_amount)}</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-800 mb-1">TDS u/s 194C %</label>
                  <select
                    name="tds_percent"
                    value={form.tds_percent}
                    onChange={handleChange}
                    className="w-full border-2 border-slate-300 bg-white rounded px-3 py-2 text-sm font-mono"
                  >
                    <option value={1}>1% (Individual/HUF)</option>
                    <option value={2}>2% (Company/Firm)</option>
                    <option value={0}>0% (Exempt)</option>
                  </select>
                  <span className="text-[11px] text-rose-700 font-mono">-{formatINR(form.tds_amount)}</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-800 mb-1">Mobilization Recovery (₹)</label>
                  <input
                    type="number"
                    name="mobilization_recovery"
                    value={form.mobilization_recovery}
                    onChange={handleChange}
                    className="w-full border-2 border-slate-300 bg-white rounded px-3 py-2 text-sm font-mono text-right"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-800 mb-1">Material Issue Recovery (₹)</label>
                  <input
                    type="number"
                    name="material_recovery"
                    value={form.material_recovery}
                    onChange={handleChange}
                    className="w-full border-2 border-slate-300 bg-white rounded px-3 py-2 text-sm font-mono text-right"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-center bg-slate-900 text-white p-4 rounded-lg gap-4">
              <div>
                <span className="text-xs text-slate-400 block">NET PAYABLE TO CONTRACTOR</span>
                <span className="text-2xl font-mono font-bold text-emerald-400">
                  {formatINR(form.net_payable_amount)}
                </span>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-3 rounded shadow flex items-center gap-2 transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'SAVING & POSTING...' : 'SAVE, POST TO LEDGER & PRINT A4'}
              </button>
            </div>
          </div>
        </form>

        {/* Register Table */}
        <div className="bg-white border-2 border-slate-300 rounded-lg shadow-sm overflow-hidden">
          <div className="bg-slate-800 text-white px-4 py-2.5 text-sm font-semibold flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-400" />
            CONTRACTOR RA BILLS REGISTER ({bills.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b-2 border-slate-300 text-xs uppercase text-slate-700">
                  <th className="p-3 border-r">RA Bill No</th>
                  <th className="p-3 border-r">Date</th>
                  <th className="p-3 border-r">Project</th>
                  <th className="p-3 border-r">Contractor</th>
                  <th className="p-3 border-r text-right">Current Gross</th>
                  <th className="p-3 border-r text-right">Net Payable</th>
                  <th className="p-3 text-center">Print</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} className="p-6 text-center text-slate-500">Loading...</td></tr>
                ) : bills.length === 0 ? (
                  <tr><td colSpan={7} className="p-6 text-center text-slate-500">Koi record nahi hai.</td></tr>
                ) : (
                  bills.map((b) => (
                    <tr key={b.id || b.ra_bill_no} className="border-b hover:bg-amber-50">
                      <td className="p-3 border-r font-mono font-bold">{b.ra_bill_no}</td>
                      <td className="p-3 border-r">{b.bill_date}</td>
                      <td className="p-3 border-r">{b.project_name}</td>
                      <td className="p-3 border-r">{b.contractor_name}</td>
                      <td className="p-3 border-r text-right font-mono">{formatINR(b.current_gross_amount)}</td>
                      <td className="p-3 border-r text-right font-mono font-bold text-emerald-700">{formatINR(b.net_payable_amount)}</td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => triggerPrint(b)}
                          className="bg-slate-800 hover:bg-amber-600 text-white px-3 py-1 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> A4 Abstract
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

      {/* PRINTABLE A4 ABSTRACT */}
      {printBill && (
        <div className="hidden print:block bg-white text-black p-8 max-w-[210mm] mx-auto border-2 border-black">
          <div className="border-b-2 border-black pb-4 mb-4 flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-extrabold uppercase">UNIVERSAL ENGICON PVT LTD</h1>
              <p className="text-xs font-semibold">Civil Construction, Infrastructure &amp; Real Estate Development</p>
              <p className="text-xs">Patna, Bihar | Email: khalidahmad@universalengicon.com</p>
            </div>
            <div className="border-2 border-black px-3 py-1.5 text-right">
              <div className="text-xs font-bold uppercase">CONTRACTOR RA BILL ABSTRACT</div>
              <div className="text-sm font-mono font-bold">{printBill.ra_bill_no}</div>
            </div>
          </div>

          <table className="w-full border-collapse border border-black text-xs mb-5">
            <tbody>
              <tr>
                <td className="border border-black p-2 font-bold bg-gray-100 w-1/4">Project / Site:</td>
                <td className="border border-black p-2 w-1/4">{printBill.project_name}</td>
                <td className="border border-black p-2 font-bold bg-gray-100 w-1/4">Bill Date:</td>
                <td className="border border-black p-2 w-1/4">{printBill.bill_date}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold bg-gray-100">Contractor:</td>
                <td className="border border-black p-2 font-bold">{printBill.contractor_name}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">Work Order No:</td>
                <td className="border border-black p-2 font-mono">{printBill.work_order_no}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold bg-gray-100">GSTIN:</td>
                <td className="border border-black p-2 font-mono">{printBill.contractor_gstin || 'N/A'}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">PAN:</td>
                <td className="border border-black p-2 font-mono">{printBill.contractor_pan || 'N/A'}</td>
              </tr>
            </tbody>
          </table>

          <table className="w-full border-collapse border border-black text-xs mb-6">
            <thead>
              <tr className="bg-gray-200">
                <th className="border border-black p-2 text-left">S.No</th>
                <th className="border border-black p-2 text-left">Particulars</th>
                <th className="border border-black p-2 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black p-2">1</td>
                <td className="border border-black p-2">Total Work Order Value</td>
                <td className="border border-black p-2 text-right font-mono">{formatINR(printBill.wo_total_value)}</td>
              </tr>
              <tr>
                <td className="border border-black p-2">2</td>
                <td className="border border-black p-2">Previous Billed Amount</td>
                <td className="border border-black p-2 text-right font-mono">{formatINR(printBill.previous_billed_amount)}</td>
              </tr>
              <tr className="font-bold bg-gray-50">
                <td className="border border-black p-2">3</td>
                <td className="border border-black p-2">Current RA Gross Work Certified</td>
                <td className="border border-black p-2 text-right font-mono">{formatINR(printBill.current_gross_amount)}</td>
              </tr>
              <tr>
                <td className="border border-black p-2">4</td>
                <td className="border border-black p-2">Add: GST @ {printBill.gst_percent}%</td>
                <td className="border border-black p-2 text-right font-mono">{formatINR(printBill.gst_amount)}</td>
              </tr>
              <tr>
                <td className="border border-black p-2">5</td>
                <td className="border border-black p-2">Less: Retention Money @ {printBill.retention_percent}%</td>
                <td className="border border-black p-2 text-right font-mono">-{formatINR(printBill.retention_amount)}</td>
              </tr>
              <tr>
                <td className="border border-black p-2">6</td>
                <td className="border border-black p-2">Less: TDS u/s 194C @ {printBill.tds_percent}%</td>
                <td className="border border-black p-2 text-right font-mono">-{formatINR(printBill.tds_amount)}</td>
              </tr>
              <tr>
                <td className="border border-black p-2">7</td>
                <td className="border border-black p-2">Less: Mobilization Advance Recovery</td>
                <td className="border border-black p-2 text-right font-mono">-{formatINR(printBill.mobilization_recovery)}</td>
              </tr>
              <tr>
                <td className="border border-black p-2">8</td>
                <td className="border border-black p-2">Less: Store Material Recovery</td>
                <td className="border border-black p-2 text-right font-mono">-{formatINR(printBill.material_recovery)}</td>
              </tr>
              <tr className="bg-gray-200 font-extrabold text-sm">
                <td className="border border-black p-2.5" colSpan={2}>NET PAYABLE AMOUNT</td>
                <td className="border border-black p-2.5 text-right font-mono">{formatINR(printBill.net_payable_amount)}</td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-4 gap-4 mt-16 pt-4 text-center text-xs">
            <div className="border-t border-black pt-1 font-bold">Site Engineer / QS</div>
            <div className="border-t border-black pt-1 font-bold">Project Manager</div>
            <div className="border-t border-black pt-1 font-bold">Accounts &amp; Finance</div>
            <div className="border-t border-black pt-1 font-bold">Managing Director</div>
          </div>
        </div>
      )}
    </div>
  );
}