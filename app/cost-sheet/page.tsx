'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { exportToCsv } from '@/lib/exportCsv';
import {
  Calculator,
  Plus,
  RefreshCw,
  Trash2,
  X,
  Download,
  Printer,
  CheckCircle2,
  Building2,
} from 'lucide-react';

interface CostSheetRow {
  id: string;
  sheet_no: string;
  sheet_date: string;
  project_name: string;
  unit_no: string;
  unit_type: string;
  customer_name: string;
  customer_phone: string | null;
  super_area_sqft: number;
  basic_rate_sqft: number;
  plc_amount: number;
  floor_rise_amount: number;
  parking_charges: number;
  club_charges: number;
  other_charges: number;
  discount_amount: number;
  gst_percent: number;
  stamp_duty_percent: number;
  taxable_value: number;
  gst_amount: number;
  stamp_duty_amount: number;
  grand_total: number;
  status: string;
  remarks: string | null;
}

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val || 0);

const getNextSheetNo = (rows: CostSheetRow[]) => {
  const year = new Date().getFullYear();
  const prefix = `CS-${year}-`;
  let max = 0;
  rows.forEach((r) => {
    if (r.sheet_no?.startsWith(prefix)) {
      const n = parseInt(r.sheet_no.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const INITIAL_FORM = {
  sheet_no: '',
  sheet_date: new Date().toISOString().split('T')[0],
  project_name: '',
  unit_no: '',
  unit_type: '3 BHK',
  customer_name: '',
  customer_phone: '',
  super_area_sqft: '1500',
  basic_rate_sqft: '4800',
  plc_amount: '0',
  floor_rise_amount: '0',
  parking_charges: '300000',
  club_charges: '150000',
  other_charges: '0',
  discount_amount: '0',
  gst_percent: '5',
  stamp_duty_percent: '6',
  remarks: '',
};

export default function CostSheetPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<CostSheetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [printRow, setPrintRow] = useState<CostSheetRow | null>(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('cost_sheets')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as CostSheetRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Live calculations
  const area = parseFloat(formData.super_area_sqft) || 0;
  const rate = parseFloat(formData.basic_rate_sqft) || 0;
  const basicCost = area * rate;
  const plc = parseFloat(formData.plc_amount) || 0;
  const floorRise = parseFloat(formData.floor_rise_amount) || 0;
  const parking = parseFloat(formData.parking_charges) || 0;
  const club = parseFloat(formData.club_charges) || 0;
  const other = parseFloat(formData.other_charges) || 0;
  const discount = parseFloat(formData.discount_amount) || 0;
  const gstPct = parseFloat(formData.gst_percent) || 0;
  const stampPct = parseFloat(formData.stamp_duty_percent) || 0;

  const taxableValue = Math.max(0, basicCost + plc + floorRise + parking + club + other - discount);
  const gstAmount = (taxableValue * gstPct) / 100;
  const stampAmount = (taxableValue * stampPct) / 100;
  const grandTotal = taxableValue + gstAmount + stampAmount;

  const handleOpen = () => {
    setFormData({
      ...INITIAL_FORM,
      sheet_no: getNextSheetNo(rows),
      sheet_date: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const { error } = await supabase.from('cost_sheets').insert([
      {
        sheet_no: formData.sheet_no.trim().toUpperCase() || getNextSheetNo(rows),
        sheet_date: formData.sheet_date,
        project_name: formData.project_name.trim(),
        unit_no: formData.unit_no.trim().toUpperCase(),
        unit_type: formData.unit_type.trim(),
        customer_name: formData.customer_name.trim(),
        customer_phone: formData.customer_phone.trim() || null,
        super_area_sqft: area,
        basic_rate_sqft: rate,
        plc_amount: plc,
        floor_rise_amount: floorRise,
        parking_charges: parking,
        club_charges: club,
        other_charges: other,
        discount_amount: discount,
        gst_percent: gstPct,
        stamp_duty_percent: stampPct,
        taxable_value: taxableValue,
        gst_amount: gstAmount,
        stamp_duty_amount: stampAmount,
        grand_total: grandTotal,
        status: 'QUOTED',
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

  const handleMarkBooked = async (id: string) => {
    const { error } = await supabase
      .from('cost_sheets')
      .update({ status: 'BOOKED' })
      .eq('id', id);
    if (error) setErrorMsg(error.message);
    else loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this Cost Sheet?')) return;
    await supabase.from('cost_sheets').delete().eq('id', id);
    loadData();
  };

  const handlePrintSheet = (row: CostSheetRow) => {
    setPrintRow(row);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleExport = () => {
    exportToCsv(
      `cost-sheets-${new Date().toISOString().split('T')[0]}.csv`,
      rows.map((r) => ({
        Sheet_No: r.sheet_no,
        Date: r.sheet_date,
        Project: r.project_name,
        Unit: r.unit_no,
        Type: r.unit_type,
        Customer: r.customer_name,
        Phone: r.customer_phone || '',
        Area_SqFt: r.super_area_sqft,
        Rate_SqFt: r.basic_rate_sqft,
        Taxable_Value: r.taxable_value,
        GST: r.gst_amount,
        Stamp_Duty: r.stamp_duty_amount,
        Grand_Total: r.grand_total,
        Status: r.status,
      }))
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Screen Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm print:hidden md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Calculator className="h-6 w-6 text-teal-700" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Cost Sheet &amp; Digital Booking Generator
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Real Estate unit pricing calculator with Basic Rate, PLC, Floor Rise, Parking, GST, Stamp Duty &amp; A4 print view.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Download className="h-4 w-4" />
            Export CSV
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
            className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            New Cost Sheet
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
          {errorMsg}
        </div>
      )}

      {/* Printable A4 Cost Sheet View */}
      {printRow && (
        <div className="hidden rounded-lg border border-slate-300 bg-white p-8 text-slate-900 print:block">
          <div className="border-b-2 border-slate-900 pb-4">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900">
                  UNIVERSAL ENGICON PVT. LTD.
                </h1>
                <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">
                  Real Estate Division • Official Unit Cost Sheet
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-mono font-bold">{printRow.sheet_no}</p>
                <p>Date: {printRow.sheet_date}</p>
                <p className="font-bold text-teal-700">{printRow.status}</p>
              </div>
            </div>
          </div>

          <div className="my-5 grid grid-cols-2 gap-4 text-xs">
            <div className="rounded border border-slate-200 p-3">
              <p className="font-bold uppercase text-slate-500">Customer Details</p>
              <p className="mt-1 text-sm font-bold">{printRow.customer_name}</p>
              <p>{printRow.customer_phone || '—'}</p>
            </div>
            <div className="rounded border border-slate-200 p-3">
              <p className="font-bold uppercase text-slate-500">Unit Details</p>
              <p className="mt-1 text-sm font-bold">
                {printRow.project_name} — Unit {printRow.unit_no}
              </p>
              <p>
                {printRow.unit_type} | Area: {printRow.super_area_sqft} sq.ft.
              </p>
            </div>
          </div>

          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="border border-slate-300 px-3 py-2 text-left">Cost Component</th>
                <th className="border border-slate-300 px-3 py-2 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 px-3 py-2">
                  Basic Sale Price ({printRow.super_area_sqft} sq.ft. × ₹{printRow.basic_rate_sqft})
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {formatINR(printRow.super_area_sqft * printRow.basic_rate_sqft)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Preferential Location Charges (PLC)</td>
                <td className="border border-slate-300 px-3 py-2 text-right">{formatINR(printRow.plc_amount)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Floor Rise Charges</td>
                <td className="border border-slate-300 px-3 py-2 text-right">{formatINR(printRow.floor_rise_amount)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Covered Car Parking</td>
                <td className="border border-slate-300 px-3 py-2 text-right">{formatINR(printRow.parking_charges)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Club &amp; Amenities Membership</td>
                <td className="border border-slate-300 px-3 py-2 text-right">{formatINR(printRow.club_charges)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">Other Charges</td>
                <td className="border border-slate-300 px-3 py-2 text-right">{formatINR(printRow.other_charges)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2 font-semibold text-emerald-700">Less: Special Discount</td>
                <td className="border border-slate-300 px-3 py-2 text-right text-emerald-700">
                  - {formatINR(printRow.discount_amount)}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="border border-slate-300 px-3 py-2">Total Consideration (Taxable Value)</td>
                <td className="border border-slate-300 px-3 py-2 text-right">{formatINR(printRow.taxable_value)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">GST ({printRow.gst_percent}%)</td>
                <td className="border border-slate-300 px-3 py-2 text-right">{formatINR(printRow.gst_amount)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2">
                  Estimated Stamp Duty &amp; Registration ({printRow.stamp_duty_percent}%)
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right">{formatINR(printRow.stamp_duty_amount)}</td>
              </tr>
              <tr className="bg-teal-900 text-sm font-black text-white">
                <td className="border border-slate-300 px-3 py-3">Grand Total Payable</td>
                <td className="border border-slate-300 px-3 py-3 text-right">{formatINR(printRow.grand_total)}</td>
              </tr>
            </tbody>
          </table>

          {printRow.remarks && (
            <p className="mt-4 text-xs text-slate-600">
              <strong>Notes:</strong> {printRow.remarks}
            </p>
          )}
          <div className="mt-10 flex justify-between text-xs text-slate-600">
            <p>Customer Signature</p>
            <p>Authorized Signatory — Universal Engicon Pvt. Ltd.</p>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm print:hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-teal-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Sheet No / Date</th>
                <th className="px-4 py-3">Project &amp; Unit</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3 text-right">Taxable Value</th>
                <th className="px-4 py-3 text-right">Grand Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading cost sheets...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No cost sheets created yet. Click <strong>&ldquo;New Cost Sheet&rdquo;</strong> to generate a quote.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{r.sheet_no}</div>
                      <div className="text-xs text-slate-500">{r.sheet_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1 font-semibold text-slate-900">
                        <Building2 className="h-3.5 w-3.5 text-teal-600" />
                        {r.project_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        Unit {r.unit_no} • {r.unit_type} ({r.super_area_sqft} sq.ft.)
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.customer_name}</div>
                      <div className="text-xs text-slate-500">{r.customer_phone || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-700">
                      {formatINR(r.taxable_value)}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-teal-800">
                      {formatINR(r.grand_total)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                          r.status === 'BOOKED'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-amber-300 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handlePrintSheet(r)}
                          title="Print A4 Cost Sheet"
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print
                        </button>
                        {r.status !== 'BOOKED' && (
                          <button
                            onClick={() => handleMarkBooked(r.id)}
                            title="Mark Unit Booked"
                            className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Book
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(r.id)}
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
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-teal-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Generate Unit Cost Sheet</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-3 gap-3">
                <input
                  readOnly
                  value={formData.sheet_no}
                  className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold"
                />
                <input
                  required
                  type="date"
                  value={formData.sheet_date}
                  onChange={(e) => setFormData({ ...formData, sheet_date: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Unit Type (e.g. 3 BHK)"
                  value={formData.unit_type}
                  onChange={(e) => setFormData({ ...formData, unit_type: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Project Name *"
                  value={formData.project_name}
                  onChange={(e) => setFormData({ ...formData, project_name: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Unit / Flat No *"
                  value={formData.unit_no}
                  onChange={(e) => setFormData({ ...formData, unit_no: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Customer Name *"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Customer Phone"
                  value={formData.customer_phone}
                  onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Area (Sq.Ft.)</label>
                  <input
                    required
                    type="number"
                    value={formData.super_area_sqft}
                    onChange={(e) => setFormData({ ...formData, super_area_sqft: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Rate / Sq.Ft.</label>
                  <input
                    required
                    type="number"
                    value={formData.basic_rate_sqft}
                    onChange={(e) => setFormData({ ...formData, basic_rate_sqft: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">PLC (₹)</label>
                  <input
                    type="number"
                    value={formData.plc_amount}
                    onChange={(e) => setFormData({ ...formData, plc_amount: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Floor Rise (₹)</label>
                  <input
                    type="number"
                    value={formData.floor_rise_amount}
                    onChange={(e) => setFormData({ ...formData, floor_rise_amount: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Parking (₹)</label>
                  <input
                    type="number"
                    value={formData.parking_charges}
                    onChange={(e) => setFormData({ ...formData, parking_charges: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Club Charges (₹)</label>
                  <input
                    type="number"
                    value={formData.club_charges}
                    onChange={(e) => setFormData({ ...formData, club_charges: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Other (₹)</label>
                  <input
                    type="number"
                    value={formData.other_charges}
                    onChange={(e) => setFormData({ ...formData, other_charges: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-emerald-700">Discount (₹)</label>
                  <input
                    type="number"
                    value={formData.discount_amount}
                    onChange={(e) => setFormData({ ...formData, discount_amount: e.target.value })}
                    className="w-full rounded-md border border-emerald-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">GST %</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.gst_percent}
                    onChange={(e) => setFormData({ ...formData, gst_percent: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Stamp Duty %</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.stamp_duty_percent}
                    onChange={(e) => setFormData({ ...formData, stamp_duty_percent: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Live Calculation Summary Box */}
              <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs">
                <div className="flex justify-between py-0.5">
                  <span>Taxable Value:</span>
                  <strong>{formatINR(taxableValue)}</strong>
                </div>
                <div className="flex justify-between py-0.5">
                  <span>GST ({gstPct}%):</span>
                  <strong>{formatINR(gstAmount)}</strong>
                </div>
                <div className="flex justify-between py-0.5">
                  <span>Stamp Duty ({stampPct}%):</span>
                  <strong>{formatINR(stampAmount)}</strong>
                </div>
                <div className="mt-1 flex justify-between border-t border-teal-300 pt-1.5 text-sm font-black text-teal-950">
                  <span>Grand Total:</span>
                  <span>{formatINR(grandTotal)}</span>
                </div>
              </div>

              <textarea
                rows={2}
                placeholder="Payment Plan Notes / Validity Remarks"
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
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
                  className="rounded-md bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  {saving ? 'Saving...' : 'Save Cost Sheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}