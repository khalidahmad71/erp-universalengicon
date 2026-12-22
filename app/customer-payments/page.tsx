'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function CustomerPaymentsReraPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Form States (Zero dummy records)
  const [projectId, setProjectId] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('RTGS / NEFT');

  const selectedProject = projects.find((p) => String(p.id) === String(projectId));
  const isOcCompleted =
    selectedProject?.occupancy_certificate_date &&
    new Date(selectedProject.occupancy_certificate_date) <= new Date();

  // Live 70/30 RERA Escrow Calculation
  const totalAmt = parseFloat(amount) || 0;
  const rera70Amt = Math.round(totalAmt * 70) / 100;
  const operating30Amt = Math.round((totalAmt - rera70Amt) * 100) / 100;

  async function generateNextReceiptNo() {
    const year = new Date().getFullYear();
    const { data } = await supabase
      .from('customer_receipts')
      .select('receipt_number')
      .ilike('receipt_number', `RCPT-${year}-%`)
      .order('receipt_number', { ascending: false })
      .limit(1);

    let nextSeq = 1;
    if (data && data.length > 0 && data[0].receipt_number) {
      const parts = String(data[0].receipt_number).split('-');
      const lastNum = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(lastNum)) {
        nextSeq = lastNum + 1;
      }
    }
    setReceiptNo(`RCPT-${year}-${String(nextSeq).padStart(4, '0')}`);
  }

  async function loadInitialData() {
    const [{ data: projData }, { data: ledgerData }] = await Promise.all([
      supabase
        .from('projects')
        .select('id, name, rera_number, rera_escrow_account_no, occupancy_certificate_date')
        .order('name'),
      supabase
        .from('finance_ledger')
        .select('*, projects(name)')
        .eq('voucher_type', 'CUSTOMER_RECEIPT')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    setProjects(projData || []);
    setLedgerEntries(ledgerData || []);
    await generateNextReceiptNo();
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  // Load sold/booked units when project changes
  useEffect(() => {
    async function loadUnitsForProject() {
      if (!projectId) {
        setUnits([]);
        return;
      }
      const { data } = await supabase
        .from('real_estate_units')
        .select('id, unit_number, customer_name, balance_amount')
        .eq('project_id', Number(projectId))
        .order('unit_number');
      setUnits(data || []);
    }
    loadUnitsForProject();
  }, [projectId]);

  function handleUnitSelect(selectedUnitNo: string) {
    setUnitNumber(selectedUnitNo);
    const matched = units.find((u) => u.unit_number === selectedUnitNo);
    if (matched?.customer_name) {
      setCustomerName(matched.customer_name);
    }
  }

  async function handlePostReceipt(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg('');

    if (!projectId || !unitNumber.trim() || !customerName.trim() || totalAmt <= 0) {
      setStatusMsg('Error: Project, Unit Number, Customer Name, aur valid Amount bharna zaroori hai.');
      return;
    }

    const postedReceiptNo = receiptNo.trim().toUpperCase();
    setLoading(true);
    const { error } = await supabase.rpc('post_customer_payment_rera', {
      p_project_id: Number(projectId),
      p_unit_number: unitNumber.trim().toUpperCase(),
      p_customer_name: customerName.trim(),
      p_receipt_no: postedReceiptNo,
      p_amount: totalAmt,
      p_payment_mode: paymentMode,
    });
    setLoading(false);

    if (error) {
      setStatusMsg(`Error: ${error.message}`);
      return;
    }

    setStatusMsg(
      `Receipt ${postedReceiptNo} posted: ₹${rera70Amt.toLocaleString('en-IN')} credited to RERA 70% Escrow & ₹${operating30Amt.toLocaleString('en-IN')} to Operating Account.`
    );
    setAmount('');
    await loadInitialData();
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white border-2 border-slate-900 p-5 flex flex-col md:flex-row md:justify-between md:items-center gap-2 shadow-sm">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-tight">
              UNIVERSAL ENGICON PVT LTD — Customer Receipts &amp; RERA 70/30 Escrow Split
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Mandatory RERA 70% Escrow Allocation • Ind AS 115 Revenue Recognition (Pre-OC Advance vs Post-OC Sales)
            </p>
          </div>
          {selectedProject && (
            <div className="text-xs bg-slate-900 text-white px-3 py-2 font-mono">
              <div>RERA: {selectedProject.rera_number || 'NOT SET'}</div>
              <div>
                Ind AS 115 Mode:{' '}
                <span className={isOcCompleted ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                  {isOcCompleted ? 'OC ISSUED (REVENUE)' : 'PRE-OC (ADVANCE LIABILITY)'}
                </span>
              </div>
            </div>
          )}
        </div>

        {statusMsg && (
          <div
            className={`border-2 p-3 text-sm font-medium ${
              statusMsg.startsWith('Error')
                ? 'bg-red-50 border-red-800 text-red-950'
                : 'bg-emerald-50 border-emerald-800 text-emerald-950'
            }`}
          >
            {statusMsg}
          </div>
        )}

        {/* Receipt Entry Form */}
        <form onSubmit={handlePostReceipt} className="bg-white border-2 border-slate-900 p-6 space-y-5 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider border-b border-slate-300 pb-2">
            Record Customer Installment / Booking Receipt
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Project Site</label>
              <select
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white focus:outline-none focus:border-blue-700"
              >
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase mb-1">Flat / Shop / Office Unit No</label>
              {units.length > 0 ? (
                <select
                  required
                  value={unitNumber}
                  onChange={(e) => handleUnitSelect(e.target.value)}
                  className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white focus:outline-none focus:border-blue-700"
                >
                  <option value="">Select Booked Unit</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.unit_number}>
                      {u.unit_number} — {u.customer_name || 'Available'}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={unitNumber}
                  onChange={(e) => setUnitNumber(e.target.value)}
                  className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white focus:outline-none focus:border-blue-700"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase mb-1">Customer / Allottee Name</label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase mb-1">
                Receipt Voucher No <span className="text-emerald-700">(Auto)</span>
              </label>
              <input
                required
                readOnly
                value={receiptNo}
                placeholder="Generating..."
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-slate-100 font-mono font-bold text-slate-900 cursor-not-allowed focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase mb-1">Payment Mode</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white focus:outline-none focus:border-blue-700"
              >
                <option value="RTGS / NEFT">RTGS / NEFT</option>
                <option value="CHEQUE">Cheque</option>
                <option value="UPI / IMPS">UPI / IMPS</option>
                <option value="HOME LOAN DISBURSEMENT">Bank Home Loan Disbursement</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase mb-1">Receipt Amount (₹)</label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white font-mono focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          {/* Live RERA 70/30 & Ind AS 115 Split Strip */}
          <div className="bg-slate-900 text-white p-4 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="text-slate-400 uppercase">Total Customer Receipt</div>
              <div className="text-base font-mono font-bold mt-1">₹{totalAmt.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div className="text-slate-400 uppercase">RERA 70% Escrow Bank (Dr)</div>
              <div className="text-base font-mono font-bold text-emerald-400 mt-1">
                ₹{rera70Amt.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-slate-400 uppercase">Operating Account 30% (Dr)</div>
              <div className="text-base font-mono font-bold text-sky-400 mt-1">
                ₹{operating30Amt.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-slate-400 uppercase">Accounting Credit Head (Cr)</div>
              <div className="text-xs font-bold text-amber-300 mt-1.5 uppercase">
                {isOcCompleted
                  ? 'Real Estate Sales Revenue (OC Issued)'
                  : 'Customer Advance Liability (Pre-OC)'}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !receiptNo}
            className="bg-slate-900 text-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider border-2 border-slate-900 hover:bg-slate-800 transition shadow disabled:opacity-50"
          >
            {loading ? 'Posting Voucher...' : 'Post Receipt & Split 70/30'}
          </button>
        </form>

        {/* Live RERA & Ledger Posting Register */}
        <div className="bg-white border-2 border-slate-900 shadow-sm overflow-x-auto">
          <div className="bg-slate-900 text-white px-4 py-3 text-xs font-bold uppercase tracking-wider">
            Posted Customer Receipt Ledger Entries (70% Escrow / 30% Operating Split)
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-200 border-b-2 border-slate-900 uppercase">
                <th className="p-3">Date</th>
                <th className="p-3">Project</th>
                <th className="p-3">Account Head</th>
                <th className="p-3">Narration</th>
                <th className="p-3 text-right">Debit (₹)</th>
                <th className="p-3 text-right">Credit (₹)</th>
              </tr>
            </thead>
            <tbody>
              {ledgerEntries.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-5 text-center text-slate-500 uppercase">
                    No customer receipt entries posted yet.
                  </td>
                </tr>
              )}
              {ledgerEntries.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-300 hover:bg-slate-50">
                  <td className="p-3 font-mono">{entry.entry_date}</td>
                  <td className="p-3 font-semibold">{entry.projects?.name || '-'}</td>
                  <td className="p-3 font-bold text-slate-900">{entry.account_head}</td>
                  <td className="p-3 text-slate-700">{entry.narration}</td>
                  <td className="p-3 text-right font-mono text-emerald-800 font-semibold">
                    {Number(entry.debit) > 0 ? Number(entry.debit).toLocaleString('en-IN') : '—'}
                  </td>
                  <td className="p-3 text-right font-mono text-blue-900 font-semibold">
                    {Number(entry.credit) > 0 ? Number(entry.credit).toLocaleString('en-IN') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}