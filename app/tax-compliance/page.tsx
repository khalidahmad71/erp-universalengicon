'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { exportToCsv } from '@/lib/exportCsv';
import {
  Scale,
  Plus,
  RefreshCw,
  Trash2,
  X,
  Download,
  Printer,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface TaxRow {
  id: string;
  entry_no: string;
  entry_date: string;
  vendor_name: string;
  vendor_gstin: string | null;
  vendor_pan: string | null;
  invoice_or_bill_no: string;
  project_site: string | null;
  entry_type: string;
  tds_section: string | null;
  taxable_amount: number;
  gst_rate_pct: number;
  gst_amount: number;
  tds_rate_pct: number;
  tds_amount: number;
  gstr2b_status: string;
  tds_status: string;
  challan_ref: string | null;
  remarks: string | null;
}

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val || 0);

const TDS_RATE_MAP: Record<string, number> = {
  '194C_IND_1%': 1,
  '194C_OTH_2%': 2,
  '194J_10%': 10,
  '194I_10%': 10,
  '194Q_0.1%': 0.1,
  NONE: 0,
};

const getNextEntryNo = (rows: TaxRow[]) => {
  const year = new Date().getFullYear();
  const prefix = `TAX-${year}-`;
  let max = 0;
  rows.forEach((r) => {
    if (r.entry_no?.startsWith(prefix)) {
      const n = parseInt(r.entry_no.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const INITIAL_FORM = {
  entry_no: '',
  entry_date: new Date().toISOString().split('T')[0],
  vendor_name: '',
  vendor_gstin: '',
  vendor_pan: '',
  invoice_or_bill_no: '',
  project_site: '',
  entry_type: 'BOTH',
  tds_section: '194C_OTH_2%',
  taxable_amount: '',
  gst_rate_pct: '18',
  gstr2b_status: 'PENDING',
  tds_status: 'DEDUCTED',
  challan_ref: '',
  remarks: '',
};

export default function TaxCompliancePage() {
  const supabase = createClient();
  const [rows, setRows] = useState<TaxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('tax_compliance_entries')
      .select('*')
      .order('entry_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as TaxRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const taxable = parseFloat(formData.taxable_amount) || 0;
  const gstRate = parseFloat(formData.gst_rate_pct) || 0;
  const tdsRate = TDS_RATE_MAP[formData.tds_section] ?? 0;
  const gstAmt = (taxable * gstRate) / 100;
  const tdsAmt = (taxable * tdsRate) / 100;

  const totalTds = rows.reduce((s, r) => s + Number(r.tds_amount || 0), 0);
  const totalGstItc = rows.reduce((s, r) => s + Number(r.gst_amount || 0), 0);
  const mismatchCount = rows.filter(
    (r) => r.gstr2b_status === 'MISMATCH' || r.gstr2b_status === 'NOT_IN_2B'
  ).length;

  const handleOpen = () => {
    setFormData({
      ...INITIAL_FORM,
      entry_no: getNextEntryNo(rows),
      entry_date: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const { error } = await supabase.from('tax_compliance_entries').insert([
      {
        entry_no: formData.entry_no.trim().toUpperCase() || getNextEntryNo(rows),
        entry_date: formData.entry_date,
        vendor_name: formData.vendor_name.trim(),
        vendor_gstin: formData.vendor_gstin.trim().toUpperCase() || null,
        vendor_pan: formData.vendor_pan.trim().toUpperCase() || null,
        invoice_or_bill_no: formData.invoice_or_bill_no.trim().toUpperCase(),
        project_site: formData.project_site.trim() || null,
        entry_type: formData.entry_type,
        tds_section: formData.tds_section,
        taxable_amount: taxable,
        gst_rate_pct: gstRate,
        gst_amount: gstAmt,
        tds_rate_pct: tdsRate,
        tds_amount: tdsAmt,
        gstr2b_status: formData.gstr2b_status,
        tds_status: formData.tds_status,
        challan_ref: formData.challan_ref.trim() || null,
        remarks: formData.remarks.trim() || null,
      },
    ]);

    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setShowModal(false);
    loadData();
  };

  const handleQuickUpdate = async (id: string, patch: Partial<TaxRow>) => {
    const { error } = await supabase
      .from('tax_compliance_entries')
      .update(patch)
      .eq('id', id);
    if (error) setErrorMsg(error.message);
    else loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this tax compliance record?')) return;
    await supabase.from('tax_compliance_entries').delete().eq('id', id);
    loadData();
  };

  const handleExport = () => {
    exportToCsv(
      `tax-compliance-${new Date().toISOString().split('T')[0]}.csv`,
      rows.map((r) => ({
        Entry_No: r.entry_no,
        Date: r.entry_date,
        Vendor: r.vendor_name,
        GSTIN: r.vendor_gstin || '',
        PAN: r.vendor_pan || '',
        Invoice_No: r.invoice_or_bill_no,
        Site: r.project_site || '',
        TDS_Section: r.tds_section || '',
        Taxable_Value: r.taxable_amount,
        GST_Amount: r.gst_amount,
        TDS_Amount: r.tds_amount,
        GSTR2B_Status: r.gstr2b_status,
        TDS_Status: r.tds_status,
        Challan_Ref: r.challan_ref || '',
      }))
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="h-6 w-6 text-indigo-700" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              TDS &amp; GST Reconciliation Register
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Track contractor/vendor TDS deductions (194C, 194J, 194I, 194Q) and GSTR-2B input credit matching.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={handleOpen}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New Entry
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Total TDS Tracked</p>
          <p className="mt-1 text-2xl font-black text-slate-900">{formatINR(totalTds)}</p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-indigo-700">Total GST ITC Claimed</p>
          <p className="mt-1 text-2xl font-black text-indigo-950">{formatINR(totalGstItc)}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-amber-800">GSTR-2B Mismatch / Missing</p>
          <p className="mt-1 text-2xl font-black text-amber-950">{mismatchCount}</p>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Entry / Date</th>
                <th className="px-4 py-3">Vendor &amp; Bill</th>
                <th className="px-4 py-3 text-right">Taxable / GST</th>
                <th className="px-4 py-3 text-right">TDS Deduction</th>
                <th className="px-4 py-3">GSTR-2B Status</th>
                <th className="px-4 py-3">TDS Status</th>
                <th className="px-4 py-3 text-right print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading tax records...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No TDS/GST records yet. Click <strong>&ldquo;New Entry&rdquo;</strong> to add one.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{r.entry_no}</div>
                      <div className="text-xs text-slate-500">{r.entry_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.vendor_name}</div>
                      <div className="text-xs text-slate-500">
                        Bill: {r.invoice_or_bill_no}
                        {r.vendor_gstin ? ` • ${r.vendor_gstin}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-semibold text-slate-900">{formatINR(r.taxable_amount)}</div>
                      <div className="text-xs text-indigo-700">
                        GST ({r.gst_rate_pct}%): {formatINR(r.gst_amount)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-bold text-slate-900">{formatINR(r.tds_amount)}</div>
                      <div className="text-[11px] text-slate-500">{r.tds_section || 'NONE'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                          r.gstr2b_status === 'MATCHED'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : r.gstr2b_status === 'MISMATCH' || r.gstr2b_status === 'NOT_IN_2B'
                            ? 'border-red-300 bg-red-50 text-red-700'
                            : 'border-amber-300 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.gstr2b_status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                          r.tds_status === 'DEPOSITED'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-slate-300 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {r.tds_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right print:hidden">
                      <div className="inline-flex items-center gap-1">
                        {r.gstr2b_status !== 'MATCHED' && (
                          <button
                            onClick={() => handleQuickUpdate(r.id, { gstr2b_status: 'MATCHED' })}
                            title="Mark GSTR-2B Matched"
                            className="rounded border border-emerald-300 bg-emerald-50 p-1 text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {r.gstr2b_status !== 'MISMATCH' && (
                          <button
                            onClick={() => handleQuickUpdate(r.id, { gstr2b_status: 'MISMATCH' })}
                            title="Flag GSTR-2B Mismatch"
                            className="rounded border border-amber-300 bg-amber-50 p-1 text-amber-700 hover:bg-amber-100"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(r.id)}
                          title="Delete Entry"
                          className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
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

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">New TDS / GST Entry</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  readOnly
                  value={formData.entry_no}
                  className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold"
                />
                <input
                  required
                  type="date"
                  value={formData.entry_date}
                  onChange={(e) => setFormData({ ...formData, entry_date: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <input
                required
                placeholder="Vendor / Contractor Name *"
                value={formData.vendor_name}
                onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />

              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Vendor GSTIN"
                  value={formData.vendor_gstin}
                  onChange={(e) => setFormData({ ...formData, vendor_gstin: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
                <input
                  placeholder="Vendor PAN"
                  value={formData.vendor_pan}
                  onChange={(e) => setFormData({ ...formData, vendor_pan: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Invoice / RA Bill No *"
                  value={formData.invoice_or_bill_no}
                  onChange={(e) => setFormData({ ...formData, invoice_or_bill_no: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
                <input
                  placeholder="Project / Site"
                  value={formData.project_site}
                  onChange={(e) => setFormData({ ...formData, project_site: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <input
                  required
                  type="number"
                  step="0.01"
                  placeholder="Taxable ₹ *"
                  value={formData.taxable_amount}
                  onChange={(e) => setFormData({ ...formData, taxable_amount: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={formData.gst_rate_pct}
                  onChange={(e) => setFormData({ ...formData, gst_rate_pct: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="0">GST 0%</option>
                  <option value="5">GST 5%</option>
                  <option value="12">GST 12%</option>
                  <option value="18">GST 18%</option>
                  <option value="28">GST 28%</option>
                </select>
                <select
                  value={formData.tds_section}
                  onChange={(e) => setFormData({ ...formData, tds_section: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="194C_OTH_2%">194C (2%)</option>
                  <option value="194C_IND_1%">194C (1%)</option>
                  <option value="194J_10%">194J (10%)</option>
                  <option value="194I_10%">194I (10%)</option>
                  <option value="194Q_0.1%">194Q (0.1%)</option>
                  <option value="NONE">No TDS</option>
                </select>
              </div>

              <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs">
                <div className="flex justify-between">
                  <span>GST Input Credit ({gstRate}%):</span>
                  <strong>{formatINR(gstAmt)}</strong>
                </div>
                <div className="mt-1 flex justify-between">
                  <span>TDS Deduction ({tdsRate}%):</span>
                  <strong>{formatINR(tdsAmt)}</strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={formData.gstr2b_status}
                  onChange={(e) => setFormData({ ...formData, gstr2b_status: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="PENDING">GSTR-2B Pending</option>
                  <option value="MATCHED">GSTR-2B Matched</option>
                  <option value="MISMATCH">GSTR-2B Mismatch</option>
                  <option value="NOT_IN_2B">Not in 2B</option>
                </select>
                <select
                  value={formData.tds_status}
                  onChange={(e) => setFormData({ ...formData, tds_status: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="DEDUCTED">TDS Deducted</option>
                  <option value="DEPOSITED">TDS Deposited</option>
                  <option value="NOT_APPLICABLE">Not Applicable</option>
                </select>
              </div>

              <input
                placeholder="Challan / BSR Reference (Optional)"
                value={formData.challan_ref}
                onChange={(e) => setFormData({ ...formData, challan_ref: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white"
                >
                  {saving ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}