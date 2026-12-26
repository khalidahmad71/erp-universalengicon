'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  BadgePercent,
  CheckCircle2,
  Plus,
  Printer,
  RefreshCw,
} from 'lucide-react';

interface BrokerRow {
  id: string;
  booking_ref: string;
  entry_date: string;
  project_name: string;
  unit_no: string;
  customer_name: string;
  broker_name: string;
  broker_pan?: string | null;
  deal_value: number;
  commission_pct: number;
  gross_commission: number;
  tds_194h_pct: number;
  tds_amount: number;
  net_commission: number;
  milestone_stage: 'BOOKING' | 'AGREEMENT_50' | 'REGISTRY_50' | 'FULL_PAYOUT' | 'CANCELLED';
  payout_status: 'PENDING' | 'PARTIAL' | 'PAID' | 'CANCELLED';
  remarks?: string | null;
}

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

const round2 = (v: number) => Number((v || 0).toFixed(2));

export default function BrokerCommissionPage() {
  const supabase = createClient();

  const [rows, setRows] = useState<BrokerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [form, setForm] = useState({
    booking_ref: '',
    entry_date: new Date().toISOString().split('T')[0],
    project_name: '',
    unit_no: '',
    customer_name: '',
    broker_name: '',
    broker_pan: '',
    deal_value: '',
    commission_pct: '2',
    tds_194h_pct: '5',
    milestone_stage: 'BOOKING' as BrokerRow['milestone_stage'],
    remarks: '',
  });

  const liveCalc = useMemo(() => {
    const deal = Number(form.deal_value || 0);
    const gross = round2((deal * Number(form.commission_pct || 0)) / 100);
    const tds = round2((gross * Number(form.tds_194h_pct || 0)) / 100);
    const net = round2(gross - tds);
    return { gross, tds, net };
  }, [form.deal_value, form.commission_pct, form.tds_194h_pct]);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('broker_commissions')
      .select('*')
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(300);

    setLoading(false);
    if (error) {
      setToast({ type: 'error', text: error.message });
      return;
    }
    setRows((data || []) as BrokerRow[]);
  }, [supabase]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  const totals = useMemo(() => {
    let grossTotal = 0;
    let tdsTotal = 0;
    let pendingNet = 0;
    let paidNet = 0;
    rows.forEach((r) => {
      if (r.payout_status === 'CANCELLED') return;
      grossTotal += Number(r.gross_commission || 0);
      tdsTotal += Number(r.tds_amount || 0);
      if (r.payout_status === 'PAID') paidNet += Number(r.net_commission || 0);
      else pendingNet += Number(r.net_commission || 0);
    });
    return { grossTotal, tdsTotal, pendingNet, paidNet };
  }, [rows]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.from('broker_commissions').insert([
      {
        booking_ref: form.booking_ref.trim().toUpperCase(),
        entry_date: form.entry_date,
        project_name: form.project_name.trim(),
        unit_no: form.unit_no.trim().toUpperCase(),
        customer_name: form.customer_name.trim(),
        broker_name: form.broker_name.trim(),
        broker_pan: form.broker_pan.trim().toUpperCase() || null,
        deal_value: Number(form.deal_value || 0),
        commission_pct: Number(form.commission_pct || 0),
        gross_commission: liveCalc.gross,
        tds_194h_pct: Number(form.tds_194h_pct || 0),
        tds_amount: liveCalc.tds,
        net_commission: liveCalc.net,
        milestone_stage: form.milestone_stage,
        payout_status: form.milestone_stage === 'CANCELLED' ? 'CANCELLED' : 'PENDING',
        remarks: form.remarks.trim() || null,
      },
    ]);
    setSaving(false);

    if (error) {
      setToast({ type: 'error', text: error.message });
      return;
    }

    setToast({ type: 'success', text: 'Broker commission entry saved.' });
    setShowModal(false);
    setForm((p) => ({ ...p, booking_ref: '', unit_no: '', customer_name: '', deal_value: '', remarks: '' }));
    await fetchRows();
  };

  const handleMarkPaid = async (id: string) => {
    const { error } = await supabase
      .from('broker_commissions')
      .update({ payout_status: 'PAID' })
      .eq('id', id);
    if (error) {
      setToast({ type: 'error', text: error.message });
      return;
    }
    setToast({ type: 'success', text: 'Commission marked PAID.' });
    await fetchRows();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-5 md:flex-row md:items-center">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
              UNIVERSAL ENGICON PVT. LTD. • REAL ESTATE CHANNEL PARTNERS
            </span>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-slate-950">
              <BadgePercent className="h-6 w-6" /> Broker Commission &amp; TDS (194H) Ledger
            </h1>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-900 bg-white px-4 py-2 text-sm font-bold hover:bg-slate-100"
            >
              <Printer className="h-4 w-4" /> Print Ledger
            </button>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-extrabold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" /> Add Commission
            </button>
            <button
              type="button"
              onClick={fetchRows}
              className="rounded-lg border-2 border-slate-300 bg-white p-2 hover:bg-slate-100"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {toast && (
          <div
            className={`rounded-xl border-2 px-4 py-3 text-sm font-bold ${
              toast.type === 'success'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                : 'border-rose-500 bg-rose-50 text-rose-900'
            }`}
          >
            {toast.text}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="rounded-xl border-2 border-slate-900 bg-white p-4">
            <p className="text-xs font-extrabold uppercase text-slate-500">Gross Commission</p>
            <p className="mt-1 text-xl font-black text-slate-900">{formatINR(totals.grossTotal)}</p>
          </div>
          <div className="rounded-xl border-2 border-blue-500 bg-blue-50 p-4">
            <p className="text-xs font-extrabold uppercase text-blue-800">TDS u/s 194H</p>
            <p className="mt-1 text-xl font-black text-blue-950">{formatINR(totals.tdsTotal)}</p>
          </div>
          <div className="rounded-xl border-2 border-amber-500 bg-amber-50 p-4">
            <p className="text-xs font-extrabold uppercase text-amber-800">Pending Net Payout</p>
            <p className="mt-1 text-xl font-black text-amber-950">{formatINR(totals.pendingNet)}</p>
          </div>
          <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-4">
            <p className="text-xs font-extrabold uppercase text-emerald-800">Paid Net Commission</p>
            <p className="mt-1 text-xl font-black text-emerald-950">{formatINR(totals.paidNet)}</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border-2 border-slate-900 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900 text-xs font-extrabold uppercase text-white">
              <tr>
                <th className="px-4 py-3">Booking / Unit</th>
                <th className="px-4 py-3">Broker &amp; Customer</th>
                <th className="px-4 py-3 text-right">Deal Value</th>
                <th className="px-4 py-3 text-right">Gross / TDS</th>
                <th className="px-4 py-3 text-right">Net Payable</th>
                <th className="px-4 py-3">Stage / Status</th>
                <th className="px-4 py-3 text-right print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center font-bold text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center font-bold text-slate-400">Abhi koi broker commission entry nahi hai.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-black">{r.booking_ref}</div>
                      <div className="text-xs text-slate-500">{r.project_name} • {r.unit_no}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold">{r.broker_name}</div>
                      <div className="text-xs text-slate-500">
                        Customer: {r.customer_name}{r.broker_pan ? ` • PAN: ${r.broker_pan}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{formatINR(Number(r.deal_value))}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">
                      <div>Gross ({r.commission_pct}%): <strong>{formatINR(Number(r.gross_commission))}</strong></div>
                      <div className="text-slate-500">TDS ({r.tds_194h_pct}%): {formatINR(Number(r.tds_amount))}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-black text-emerald-800">
                      {formatINR(Number(r.net_commission))}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-bold">{r.milestone_stage}</div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        r.payout_status === 'PAID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.payout_status === 'CANCELLED'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {r.payout_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right print:hidden">
                      {r.payout_status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(r.id)}
                          className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSave} className="w-full max-w-xl rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-black text-slate-950">Add Broker Commission Entry</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Booking Ref *</label>
                <input type="text" required value={form.booking_ref} onChange={(e) => setForm({ ...form, booking_ref: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-mono font-bold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Date *</label>
                <input type="date" required value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-bold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Project *</label>
                <input type="text" required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-bold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Unit / Flat No *</label>
                <input type="text" required value={form.unit_no} onChange={(e) => setForm({ ...form, unit_no: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-mono font-bold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Customer Name *</label>
                <input type="text" required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-bold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Broker / CP Name *</label>
                <input type="text" required value={form.broker_name} onChange={(e) => setForm({ ...form, broker_name: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-bold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Broker PAN</label>
                <input type="text" value={form.broker_pan} onChange={(e) => setForm({ ...form, broker_pan: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-mono uppercase" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Deal Value (₹) *</label>
                <input type="number" step="0.01" required value={form.deal_value} onChange={(e) => setForm({ ...form, deal_value: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-mono font-bold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">Commission %</label>
                <input type="number" step="0.01" required value={form.commission_pct} onChange={(e) => setForm({ ...form, commission_pct: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-mono font-bold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold uppercase">TDS u/s 194H %</label>
                <input type="number" step="0.01" required value={form.tds_194h_pct} onChange={(e) => setForm({ ...form, tds_194h_pct: e.target.value })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-mono font-bold" />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-extrabold uppercase">Milestone Stage</label>
                <select value={form.milestone_stage} onChange={(e) => setForm({ ...form, milestone_stage: e.target.value as BrokerRow['milestone_stage'] })} className="w-full rounded-lg border-2 border-slate-400 p-2 font-bold">
                  <option value="BOOKING">Booking</option>
                  <option value="AGREEMENT_50">Agreement (50%)</option>
                  <option value="REGISTRY_50">Registry (50%)</option>
                  <option value="FULL_PAYOUT">Full Payout</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
              <div className="col-span-2 rounded-lg border-2 border-emerald-500 bg-emerald-50 p-2.5 font-mono text-xs font-black text-emerald-950">
                Gross: {formatINR(liveCalc.gross)} | TDS (194H): {formatINR(liveCalc.tds)} | Net: {formatINR(liveCalc.net)}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border-2 border-slate-400 px-4 py-2 text-sm font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-extrabold text-white">
                {saving ? 'Saving...' : 'Save Commission'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}