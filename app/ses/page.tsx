'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  FileCheck2,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  IndianRupee,
  Trash2,
  Edit3,
  X,
} from 'lucide-react';

interface SesRecord {
  id: string;
  ses_no: string;
  po_no: string;
  wbs_code: string | null;
  vendor_name: string;
  service_description: string;
  service_date: string;
  uom: string;
  qty: number;
  unit_rate: number;
  gross_amount: number;
  gst_percent: number;
  tds_percent: number;
  invoice_no: string | null;
  match_status: 'PENDING_INVOICE' | '3_WAY_MATCHED' | 'MISMATCH' | 'POSTED';
  approval_status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  site_engineer: string | null;
  remarks: string | null;
}

const INITIAL_FORM = {
  ses_no: '',
  po_no: '',
  wbs_code: '',
  vendor_name: '',
  service_description: '',
  service_date: new Date().toISOString().split('T')[0],
  uom: 'LS',
  qty: '1',
  unit_rate: '',
  gst_percent: '18',
  tds_percent: '2',
  invoice_no: '',
  match_status: 'PENDING_INVOICE' as SesRecord['match_status'],
  approval_status: 'DRAFT' as SesRecord['approval_status'],
  site_engineer: '',
  remarks: '',
};

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

const MATCH_BADGES: Record<SesRecord['match_status'], string> = {
  PENDING_INVOICE: 'bg-amber-50 text-amber-700 border-amber-300',
  '3_WAY_MATCHED': 'bg-emerald-50 text-emerald-700 border-emerald-300',
  MISMATCH: 'bg-red-50 text-red-700 border-red-300',
  POSTED: 'bg-blue-50 text-blue-700 border-blue-300',
};

export default function SesPage() {
  const supabase = createClient();

  const [records, setRecords] = useState<SesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(INITIAL_FORM);

  const fetchSes = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('service_entry_sheets')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setRecords((data as SesRecord[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSes();
  }, []);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      const q = searchTerm.toLowerCase();
      const matchesQuery =
        !q ||
        r.ses_no.toLowerCase().includes(q) ||
        r.po_no.toLowerCase().includes(q) ||
        r.vendor_name.toLowerCase().includes(q) ||
        (r.wbs_code || '').toLowerCase().includes(q) ||
        (r.invoice_no || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || r.match_status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [records, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    return filtered.reduce(
      (acc, r) => {
        const gross = Number(r.gross_amount || r.qty * r.unit_rate || 0);
        const gst = gross * (Number(r.gst_percent || 0) / 100);
        const tds = gross * (Number(r.tds_percent || 0) / 100);
        acc.totalGross += gross;
        acc.totalNet += gross + gst - tds;
        if (r.match_status === '3_WAY_MATCHED' || r.match_status === 'POSTED') acc.matched += 1;
        if (r.match_status === 'PENDING_INVOICE') acc.pending += 1;
        return acc;
      },
      { totalGross: 0, totalNet: 0, matched: 0, pending: 0 }
    );
  }, [filtered]);

  const openCreate = () => {
    setEditingId(null);
    setFormData(INITIAL_FORM);
    setErrorMsg(null);
    setShowModal(true);
  };

  const openEdit = (r: SesRecord) => {
    setEditingId(r.id);
    setFormData({
      ses_no: r.ses_no,
      po_no: r.po_no,
      wbs_code: r.wbs_code || '',
      vendor_name: r.vendor_name,
      service_description: r.service_description,
      service_date: r.service_date,
      uom: r.uom || 'LS',
      qty: String(r.qty),
      unit_rate: String(r.unit_rate),
      gst_percent: String(r.gst_percent),
      tds_percent: String(r.tds_percent),
      invoice_no: r.invoice_no || '',
      match_status: r.match_status,
      approval_status: r.approval_status,
      site_engineer: r.site_engineer || '',
      remarks: r.remarks || '',
    });
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    const payload = {
      ses_no: formData.ses_no.trim().toUpperCase(),
      po_no: formData.po_no.trim().toUpperCase(),
      wbs_code: formData.wbs_code.trim().toUpperCase() || null,
      vendor_name: formData.vendor_name.trim(),
      service_description: formData.service_description.trim(),
      service_date: formData.service_date,
      uom: formData.uom.trim().toUpperCase() || 'LS',
      qty: parseFloat(formData.qty) || 1,
      unit_rate: parseFloat(formData.unit_rate) || 0,
      gst_percent: parseFloat(formData.gst_percent) || 0,
      tds_percent: parseFloat(formData.tds_percent) || 0,
      invoice_no: formData.invoice_no.trim().toUpperCase() || null,
      match_status: formData.match_status,
      approval_status: formData.approval_status,
      site_engineer: formData.site_engineer.trim() || null,
      remarks: formData.remarks.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const { error } = editingId
      ? await supabase.from('service_entry_sheets').update(payload).eq('id', editingId)
      : await supabase.from('service_entry_sheets').insert([payload]);

    if (error) {
      setErrorMsg(error.message);
      setSaving(false);
      return;
    }

    setSaving(false);
    setShowModal(false);
    setEditingId(null);
    setFormData(INITIAL_FORM);
    fetchSes();
  };

  const handleDelete = async (id: string, no: string) => {
    if (!confirm(`Delete SES "${no}"?`)) return;
    const { error } = await supabase.from('service_entry_sheets').delete().eq('id', id);
    if (error) setErrorMsg(error.message);
    else fetchSes();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Service Entry Sheet (SES) &amp; 3-Way Match (SAP MM)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Service / Contractor work certification against PO, WBS budget head, and Vendor Invoice matching.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchSes}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New SES Entry
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Gross Certified Value</span>
            <IndianRupee className="h-4 w-4 text-slate-700" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">{formatINR(stats.totalGross)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Net Payable (incl. GST - TDS)</span>
            <IndianRupee className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-blue-700">{formatINR(stats.totalNet)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>3-Way Matched / Posted</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-emerald-700">{stats.matched}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Pending Invoice Match</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-amber-700">{stats.pending}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search SES No, PO No, Vendor, WBS Code, or Invoice No..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value="ALL">All Match Statuses</option>
          <option value="PENDING_INVOICE">Pending Invoice</option>
          <option value="3_WAY_MATCHED">3-Way Matched</option>
          <option value="MISMATCH">Mismatch</option>
          <option value="POSTED">Posted to FI</option>
        </select>
      </div>

      {errorMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">SES No</th>
                <th className="px-4 py-3">PO / WBS</th>
                <th className="px-4 py-3">Vendor &amp; Service</th>
                <th className="px-4 py-3 text-right">Qty × Rate</th>
                <th className="px-4 py-3 text-right">Gross (₹)</th>
                <th className="px-4 py-3">Invoice No</th>
                <th className="px-4 py-3">3-Way Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Loading Service Entry Sheets...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    No SES records found. Click <strong>&ldquo;New SES Entry&rdquo;</strong> to add your first entry.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                      {r.ses_no}
                      <div className="text-xs font-normal text-slate-500">{r.service_date}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-800">
                      <div>PO: {r.po_no}</div>
                      <div className="text-slate-500">WBS: {r.wbs_code || '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.vendor_name}</div>
                      <div className="text-xs text-slate-600">{r.service_description}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-700">
                      {r.qty} {r.uom} × {formatINR(r.unit_rate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                      {formatINR(r.gross_amount || r.qty * r.unit_rate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                      {r.invoice_no || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${MATCH_BADGES[r.match_status]}`}
                      >
                        {r.match_status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => openEdit(r)}
                          className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
                          title="Edit"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(r.id, r.ses_no)}
                          className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">
                {editingId ? 'Edit SES Entry' : 'New Service Entry Sheet (SAP MM)'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-slate-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">SES No *</label>
                  <input
                    required
                    type="text"
                    placeholder="SES-2026-001"
                    value={formData.ses_no}
                    onChange={(e) => setFormData({ ...formData, ses_no: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">PO No *</label>
                  <input
                    required
                    type="text"
                    placeholder="PO-2026-001"
                    value={formData.po_no}
                    onChange={(e) => setFormData({ ...formData, po_no: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">WBS Code</label>
                  <input
                    type="text"
                    placeholder="PRJ-01.01"
                    value={formData.wbs_code}
                    onChange={(e) => setFormData({ ...formData, wbs_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Vendor Name *</label>
                  <input
                    required
                    type="text"
                    value={formData.vendor_name}
                    onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Service Date *</label>
                  <input
                    required
                    type="date"
                    value={formData.service_date}
                    onChange={(e) => setFormData({ ...formData, service_date: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Service Description *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Excavator Hiring / Shuttering Labor Work"
                  value={formData.service_description}
                  onChange={(e) => setFormData({ ...formData, service_description: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Qty *</label>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0"
                    value={formData.qty}
                    onChange={(e) => setFormData({ ...formData, qty: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">UOM</label>
                  <input
                    type="text"
                    placeholder="LS / HRS / SQFT"
                    value={formData.uom}
                    onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Unit Rate (₹) *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.unit_rate}
                    onChange={(e) => setFormData({ ...formData, unit_rate: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">GST % / TDS %</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      step="0.01"
                      value={formData.gst_percent}
                      onChange={(e) => setFormData({ ...formData, gst_percent: e.target.value })}
                      className="w-1/2 rounded-md border border-slate-300 px-2 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      title="GST %"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={formData.tds_percent}
                      onChange={(e) => setFormData({ ...formData, tds_percent: e.target.value })}
                      className="w-1/2 rounded-md border border-slate-300 px-2 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      title="TDS %"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Invoice No</label>
                  <input
                    type="text"
                    value={formData.invoice_no}
                    onChange={(e) => setFormData({ ...formData, invoice_no: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">3-Way Status</label>
                  <select
                    value={formData.match_status}
                    onChange={(e) =>
                      setFormData({ ...formData, match_status: e.target.value as SesRecord['match_status'] })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="PENDING_INVOICE">PENDING_INVOICE</option>
                    <option value="3_WAY_MATCHED">3_WAY_MATCHED</option>
                    <option value="MISMATCH">MISMATCH</option>
                    <option value="POSTED">POSTED</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Approval</label>
                  <select
                    value={formData.approval_status}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        approval_status: e.target.value as SesRecord['approval_status'],
                      })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="SUBMITTED">SUBMITTED</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Update SES' : 'Save SES Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}