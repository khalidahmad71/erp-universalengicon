'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  FileSpreadsheet,
  Plus,
  Printer,
  Search,
  Trophy,
  Clock,
  CheckCircle2,
  X,
  Building2,
} from 'lucide-react';

type TenderStatus =
  | 'IDENTIFIED'
  | 'ESTIMATION_WIP'
  | 'SUBMITTED'
  | 'TECH_QUALIFIED'
  | 'L1_DECLARED'
  | 'AWARDED'
  | 'LOST'
  | 'CANCELLED';

type EmdMode = 'BG' | 'FDR' | 'DD' | 'ONLINE' | 'EXEMPT';

interface EpcTender {
  id: string;
  division: string;
  tender_no: string;
  department_name: string;
  work_title: string;
  location: string;
  estimated_cost: number;
  quoted_amount: number | null;
  quote_variance_pct: number | null;
  emd_amount: number;
  emd_mode: EmdMode;
  emd_ref_no: string | null;
  tender_fee: number;
  submission_deadline: string;
  tech_bid_open_date: string | null;
  fin_bid_open_date: string | null;
  status: TenderStatus;
  remarks: string | null;
}

const STATUS_META: Record<TenderStatus, { label: string; badge: string }> = {
  IDENTIFIED: { label: 'Identified / NIT', badge: 'bg-slate-200 text-slate-800' },
  ESTIMATION_WIP: { label: 'BOQ & Rate Analysis', badge: 'bg-amber-100 text-amber-900' },
  SUBMITTED: { label: 'Bid Submitted', badge: 'bg-blue-100 text-blue-900' },
  TECH_QUALIFIED: { label: 'Tech Qualified', badge: 'bg-indigo-100 text-indigo-900' },
  L1_DECLARED: { label: 'L1 Declared', badge: 'bg-emerald-100 text-emerald-900' },
  AWARDED: { label: 'LOA / Awarded', badge: 'bg-emerald-700 text-white' },
  LOST: { label: 'Lost / Not L1', badge: 'bg-red-100 text-red-800' },
  CANCELLED: { label: 'Cancelled', badge: 'bg-slate-300 text-slate-700' },
};

export default function TendersPage() {
  const supabase = createClient();

  const [tenders, setTenders] = useState<EpcTender[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    tender_no: '',
    department_name: '',
    work_title: '',
    location: '',
    estimated_cost: '',
    quoted_amount: '',
    emd_amount: '',
    emd_mode: 'BG' as EmdMode,
    emd_ref_no: '',
    tender_fee: '',
    submission_deadline: '',
    tech_bid_open_date: '',
    fin_bid_open_date: '',
    status: 'IDENTIFIED' as TenderStatus,
    remarks: '',
  });

  const loadTenders = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('epc_tenders')
        .select('*')
        .order('submission_deadline', { ascending: true });

      if (error) throw error;
      setTenders((data as EpcTender[]) || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load EPC tenders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTenders();
  }, []);

  const kpis = useMemo(() => {
    const activeBids = tenders.filter((t) =>
      ['IDENTIFIED', 'ESTIMATION_WIP', 'SUBMITTED', 'TECH_QUALIFIED'].includes(t.status)
    );
    const activePipelineValue = activeBids.reduce(
      (sum, t) => sum + Number(t.quoted_amount || t.estimated_cost || 0),
      0
    );

    const wonList = tenders.filter((t) => t.status === 'L1_DECLARED' || t.status === 'AWARDED');
    const wonValue = wonList.reduce(
      (sum, t) => sum + Number(t.quoted_amount || t.estimated_cost || 0),
      0
    );

    const decidedCount = wonList.length + tenders.filter((t) => t.status === 'LOST').length;
    const winRate = decidedCount > 0 ? Math.round((wonList.length / decidedCount) * 100) : 0;

    return {
      activeCount: activeBids.length,
      activePipelineValue,
      wonCount: wonList.length,
      wonValue,
      winRate,
    };
  }, [tenders]);

  const filteredTenders = useMemo(() => {
    return tenders.filter((t) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        t.tender_no.toLowerCase().includes(q) ||
        t.department_name.toLowerCase().includes(q) ||
        t.work_title.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'WON') {
        return t.status === 'L1_DECLARED' || t.status === 'AWARDED';
      }
      return t.status === statusFilter;
    });
  }, [tenders, searchTerm, statusFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const payload = {
        division: 'EPC_INFRA',
        tender_no: form.tender_no.trim().toUpperCase(),
        department_name: form.department_name.trim(),
        work_title: form.work_title.trim(),
        location: form.location.trim(),
        estimated_cost: Number(form.estimated_cost),
        quoted_amount: form.quoted_amount ? Number(form.quoted_amount) : null,
        emd_amount: Number(form.emd_amount || 0),
        emd_mode: form.emd_mode,
        emd_ref_no: form.emd_ref_no.trim() || null,
        tender_fee: Number(form.tender_fee || 0),
        submission_deadline: form.submission_deadline,
        tech_bid_open_date: form.tech_bid_open_date || null,
        fin_bid_open_date: form.fin_bid_open_date || null,
        status: form.status,
        remarks: form.remarks.trim() || null,
      };

      const { error } = await supabase.from('epc_tenders').insert(payload);
      if (error) throw error;

      setModalOpen(false);
      setForm({
        tender_no: '',
        department_name: '',
        work_title: '',
        location: '',
        estimated_cost: '',
        quoted_amount: '',
        emd_amount: '',
        emd_mode: 'BG',
        emd_ref_no: '',
        tender_fee: '',
        submission_deadline: '',
        tech_bid_open_date: '',
        fin_bid_open_date: '',
        status: 'IDENTIFIED',
        remarks: '',
      });
      await loadTenders();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving Tender record');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: TenderStatus) => {
    const { error } = await supabase
      .from('epc_tenders')
      .update({ status: nextStatus })
      .eq('id', id);
    if (!error) {
      loadTenders();
    }
  };

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val || 0);

  const previewVariance = useMemo(() => {
    const est = Number(form.estimated_cost);
    const quo = Number(form.quoted_amount);
    if (!est || !quo) return null;
    return (((quo - est) / est) * 100).toFixed(2);
  }, [form.estimated_cost, form.quoted_amount]);

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-700">
            <FileSpreadsheet className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • EPC INFRA TENDER & BID CELL
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950">
            Tender & Bid Management Pipeline
          </h1>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border-2 border-slate-900 bg-white px-4 py-2 text-sm font-bold text-slate-900 transition hover:bg-slate-100"
          >
            <Printer className="h-4 w-4" />
            Print Bid Register
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-extrabold text-white shadow-sm transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Add New Tender / NIT
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-lg border-2 border-red-600 bg-red-50 p-3 text-sm font-bold text-red-800">
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-slate-500">
            <span>Active Pipeline Bids</span>
            <Clock className="h-4 w-4 text-slate-700" />
          </div>
          <div className="mt-1 text-2xl font-black text-slate-950">{kpis.activeCount}</div>
          <div className="mt-0.5 text-xs font-bold text-slate-600">
            Value: {formatINR(kpis.activePipelineValue)}
          </div>
        </div>

        <div className="rounded-xl border-2 border-emerald-700 bg-emerald-50 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-emerald-800">
            <span>L1 / Awarded Projects</span>
            <Trophy className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-1 text-2xl font-black text-emerald-950">{kpis.wonCount}</div>
          <div className="mt-0.5 text-xs font-bold text-emerald-800">
            Order Book: {formatINR(kpis.wonValue)}
          </div>
        </div>

        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-slate-500">Bid Strike / Win Rate</div>
          <div className="mt-1 text-2xl font-black text-blue-900">{kpis.winRate}%</div>
          <div className="mt-0.5 text-xs font-bold text-slate-500">On Decided Tenders</div>
        </div>

        <div className="rounded-xl border-2 border-slate-900 bg-white p-4 shadow-sm">
          <div className="text-xs font-extrabold uppercase text-slate-500">Total Tenders Tracked</div>
          <div className="mt-1 text-2xl font-black text-slate-950">{tenders.length}</div>
          <div className="mt-0.5 text-xs font-bold text-slate-500">EPC Infrastructure</div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-300 bg-white p-3 print:hidden">
        <div className="relative min-w-[260px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search NIT No, Department (RCD, BUIDCo, NHAI), Work, Location..."
            className="w-full rounded-lg border-2 border-slate-300 py-1.5 pl-9 pr-3 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'ALL', label: 'All Tenders' },
            { id: 'ESTIMATION_WIP', label: 'Estimation WIP' },
            { id: 'SUBMITTED', label: 'Submitted' },
            { id: 'WON', label: 'L1 / Awarded' },
            { id: 'LOST', label: 'Lost' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-lg border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                statusFilter === tab.id
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border-2 border-slate-900 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b-2 border-slate-900 bg-slate-900 text-xs font-extrabold uppercase tracking-wider text-white">
              <th className="p-3">NIT / Tender No.</th>
              <th className="p-3">Department & Work Description</th>
              <th className="p-3 text-right">Est. Cost vs Quoted</th>
              <th className="p-3">EMD Details</th>
              <th className="p-3">Key Dates</th>
              <th className="p-3">Stage / Status</th>
              <th className="p-3 text-right print:hidden">Update Stage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-slate-500">
                  Loading EPC Tenders...
                </td>
              </tr>
            ) : filteredTenders.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-slate-500">
                  No tenders found. Click &ldquo;Add New Tender / NIT&rdquo; to log a bid.
                </td>
              </tr>
            ) : (
              filteredTenders.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="p-3 align-top">
                    <div className="font-mono font-black text-slate-950">{t.tender_no}</div>
                    <div className="mt-0.5 text-xs font-bold text-slate-500">{t.location}</div>
                  </td>

                  <td className="max-w-xs p-3 align-top">
                    <div className="flex items-center gap-1 text-xs font-extrabold uppercase text-blue-900">
                      <Building2 className="h-3.5 w-3.5" />
                      {t.department_name}
                    </div>
                    <div className="mt-1 font-bold text-slate-900">{t.work_title}</div>
                  </td>

                  <td className="p-3 text-right align-top">
                    <div className="text-xs font-semibold text-slate-500">
                      Est: {formatINR(t.estimated_cost)}
                    </div>
                    <div className="font-black text-slate-950">
                      {t.quoted_amount ? `Bid: ${formatINR(t.quoted_amount)}` : 'Quote Pending'}
                    </div>
                    {t.quote_variance_pct !== null && (
                      <span
                        className={`mt-1 inline-block rounded px-1.5 py-0.5 text-xs font-extrabold ${
                          Number(t.quote_variance_pct) <= 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {Number(t.quote_variance_pct) > 0
                          ? `+${t.quote_variance_pct}% Above`
                          : `${t.quote_variance_pct}% Below`}
                      </span>
                    )}
                  </td>

                  <td className="p-3 align-top">
                    <div className="font-bold text-slate-900">{formatINR(t.emd_amount)}</div>
                    <div className="text-xs text-slate-600">
                      Mode: <span className="font-extrabold">{t.emd_mode}</span>
                      {t.emd_ref_no ? ` (${t.emd_ref_no})` : ''}
                    </div>
                  </td>

                  <td className="p-3 align-top text-xs">
                    <div className="font-extrabold text-slate-900">
                      Due: {t.submission_deadline}
                    </div>
                    {t.tech_bid_open_date && (
                      <div className="text-slate-600">Tech Open: {t.tech_bid_open_date}</div>
                    )}
                    {t.fin_bid_open_date && (
                      <div className="text-slate-600">Fin Open: {t.fin_bid_open_date}</div>
                    )}
                  </td>

                  <td className="p-3 align-top">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        STATUS_META[t.status].badge
                      }`}
                    >
                      {t.status === 'AWARDED' && <CheckCircle2 className="h-3 w-3" />}
                      {STATUS_META[t.status].label}
                    </span>
                  </td>

                  <td className="p-3 text-right align-top print:hidden">
                    <select
                      value={t.status}
                      onChange={(e) => handleStatusChange(t.id, e.target.value as TenderStatus)}
                      className="rounded-lg border-2 border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {Object.entries(STATUS_META).map(([key, meta]) => (
                        <option key={key} value={key}>
                          {meta.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* A4 Print Approval Footer */}
      <div className="mt-10 hidden grid-cols-3 gap-8 border-t-2 border-slate-900 pt-8 text-center text-xs font-extrabold uppercase print:grid">
        <div>Prepared By (Estimation & Tender Engineer)</div>
        <div>Reviewed By (VP / Head - EPC Infra)</div>
        <div>Approved By (Managing Director)</div>
      </div>

      {/* Add Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b-2 border-slate-200 pb-3">
              <h2 className="text-lg font-black text-slate-950">Add EPC Tender / NIT Record</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    NIT / Tender Ref No. *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.tender_no}
                    onChange={(e) => setForm({ ...form, tender_no: e.target.value })}
                    placeholder="e.g. RCD/PATNA/NIT-14/2026-27"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Client / Department *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.department_name}
                    onChange={(e) => setForm({ ...form, department_name: e.target.value })}
                    placeholder="e.g. Road Construction Dept (RCD) / NHAI"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Name of Work *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.work_title}
                    onChange={(e) => setForm({ ...form, work_title: e.target.value })}
                    placeholder="e.g. Widening & Strengthening of SH-78 including RCC Culverts"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Site Location / District *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g. Patna / Gaya / Lucknow"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Current Bid Stage *
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as TenderStatus })}
                    className="w-full rounded-lg border-2 border-slate-400 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    {Object.entries(STATUS_META).map(([k, meta]) => (
                      <option key={k} value={k}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Tender Estimated Cost (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={form.estimated_cost}
                    onChange={(e) => setForm({ ...form, estimated_cost: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Our Quoted Bid Amount (₹){' '}
                    {previewVariance !== null && (
                      <span className="ml-1 text-blue-700">
                        ({Number(previewVariance) > 0 ? `+${previewVariance}%` : `${previewVariance}%`})
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.quoted_amount}
                    onChange={(e) => setForm({ ...form, quoted_amount: e.target.value })}
                    placeholder="Leave blank if under estimation"
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    EMD Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.emd_amount}
                    onChange={(e) => setForm({ ...form, emd_amount: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    EMD Mode & BG/FDR Ref No.
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={form.emd_mode}
                      onChange={(e) => setForm({ ...form, emd_mode: e.target.value as EmdMode })}
                      className="w-28 rounded-lg border-2 border-slate-400 bg-white px-2 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="BG">BG</option>
                      <option value="FDR">FDR</option>
                      <option value="DD">DD</option>
                      <option value="ONLINE">Online</option>
                      <option value="EXEMPT">Exempt</option>
                    </select>
                    <input
                      type="text"
                      value={form.emd_ref_no}
                      onChange={(e) => setForm({ ...form, emd_ref_no: e.target.value })}
                      placeholder="BG / FDR No."
                      className="flex-1 rounded-lg border-2 border-slate-400 px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Bid Submission Deadline *
                  </label>
                  <input
                    required
                    type="date"
                    value={form.submission_deadline}
                    onChange={(e) => setForm({ ...form, submission_deadline: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold uppercase text-slate-700">
                    Technical Bid Opening Date
                  </label>
                  <input
                    type="date"
                    value={form.tech_bid_open_date}
                    onChange={(e) => setForm({ ...form, tech_bid_open_date: e.target.value })}
                    className="w-full rounded-lg border-2 border-slate-400 px-3 py-2 text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t-2 border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border-2 border-slate-400 px-4 py-2 text-sm font-extrabold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Tender Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}