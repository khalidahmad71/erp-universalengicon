'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Scale,
  Plus,
  Search,
  RefreshCw,
  IndianRupee,
  Boxes,
  ArrowDownLeft,
  ArrowUpRight,
  X,
} from 'lucide-react';

interface ValuationRow {
  id: string;
  material_code: string;
  material_name: string;
  uom: string;
  current_qty: number;
  moving_avg_price: number;
  total_value: number;
  wbs_code: string | null;
  updated_at: string;
}

interface MovementRow {
  id: string;
  movement_date: string;
  movement_type: '101' | '201' | '301';
  material_code: string;
  material_name: string;
  uom: string;
  qty: number;
  unit_rate: number;
  reference_doc: string | null;
  wbs_code: string | null;
  cost_center_code: string | null;
  remarks: string | null;
}

const INITIAL_FORM = {
  movement_date: new Date().toISOString().split('T')[0],
  movement_type: '101' as MovementRow['movement_type'],
  material_code: '',
  material_name: '',
  uom: 'BAG',
  qty: '',
  unit_rate: '',
  reference_doc: '',
  wbs_code: '',
  cost_center_code: '',
  remarks: '',
};

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

export default function ValuationPage() {
  const supabase = createClient();

  const [valuations, setValuations] = useState<ValuationRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [activeTab, setActiveTab] = useState<'VALUATION' | 'MOVEMENTS'>('VALUATION');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    const [valRes, movRes] = await Promise.all([
      supabase.from('material_valuation').select('*').order('material_code', { ascending: true }),
      supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(100),
    ]);

    if (valRes.error) setErrorMsg(valRes.error.message);
    else setValuations((valRes.data as ValuationRow[]) || []);

    if (movRes.error) setErrorMsg(movRes.error.message);
    else setMovements((movRes.data as MovementRow[]) || []);

    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredValuations = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return valuations.filter(
      (v) =>
        !q ||
        v.material_code.toLowerCase().includes(q) ||
        v.material_name.toLowerCase().includes(q) ||
        (v.wbs_code || '').toLowerCase().includes(q)
    );
  }, [valuations, searchTerm]);

  const filteredMovements = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return movements.filter(
      (m) =>
        !q ||
        m.material_code.toLowerCase().includes(q) ||
        m.material_name.toLowerCase().includes(q) ||
        (m.reference_doc || '').toLowerCase().includes(q) ||
        (m.wbs_code || '').toLowerCase().includes(q)
    );
  }, [movements, searchTerm]);

  const stats = useMemo(() => {
    const totalValue = valuations.reduce((acc, v) => acc + Number(v.total_value || 0), 0);
    const receipts = movements.filter((m) => m.movement_type === '101').length;
    const issues = movements.filter((m) => m.movement_type === '201').length;
    return { totalValue, items: valuations.length, receipts, issues };
  }, [valuations, movements]);

  const handlePostMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    const payload = {
      movement_date: formData.movement_date,
      movement_type: formData.movement_type,
      material_code: formData.material_code.trim().toUpperCase(),
      material_name: formData.material_name.trim(),
      uom: formData.uom.trim().toUpperCase() || 'NOS',
      qty: parseFloat(formData.qty) || 0,
      unit_rate: formData.movement_type === '101' ? parseFloat(formData.unit_rate) || 0 : 0,
      reference_doc: formData.reference_doc.trim().toUpperCase() || null,
      wbs_code: formData.wbs_code.trim().toUpperCase() || null,
      cost_center_code: formData.cost_center_code.trim().toUpperCase() || null,
      remarks: formData.remarks.trim() || null,
    };

    const { error } = await supabase.from('stock_movements').insert([payload]);
    if (error) {
      setErrorMsg(error.message);
      setSaving(false);
      return;
    }

    setSaving(false);
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Material Valuation &amp; MAP (SAP MM)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Moving Average Price (MAP) calculation with MIGO-style 101 (GRN Receipt) &amp; 201 (Issue to WBS) movements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => {
              setFormData(INITIAL_FORM);
              setErrorMsg(null);
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Post Stock Movement
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Inventory Value</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-emerald-700">{formatINR(stats.totalValue)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Valued Materials</span>
            <Boxes className="h-4 w-4 text-slate-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.items}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>101 GRN Receipts</span>
            <ArrowDownLeft className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-700">{stats.receipts}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>201 Issues to WBS</span>
            <ArrowUpRight className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{stats.issues}</p>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-1">
          <button
            onClick={() => setActiveTab('VALUATION')}
            className={`rounded px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'VALUATION' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'
            }`}
          >
            Material Valuation (MAP)
          </button>
          <button
            onClick={() => setActiveTab('MOVEMENTS')}
            className={`rounded px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'MOVEMENTS' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'
            }`}
          >
            Stock Movement Ledger
          </button>
        </div>

        <div className="relative flex-1 md:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search material code, name, doc, or WBS..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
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
          {activeTab === 'VALUATION' ? (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
                <tr>
                  <th className="px-4 py-3">Material Code</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">UOM</th>
                  <th className="px-4 py-3 text-right">Current Qty</th>
                  <th className="px-4 py-3 text-right">Moving Avg Price (₹)</th>
                  <th className="px-4 py-3 text-right">Total Value (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Loading valuation data...
                    </td>
                  </tr>
                ) : filteredValuations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      No valued materials yet. Click <strong>&ldquo;Post Stock Movement&rdquo;</strong> to record a 101 GRN Receipt.
                    </td>
                  </tr>
                ) : (
                  filteredValuations.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                        {v.material_code}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{v.material_name}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-600">
                        {v.uom}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-blue-700">
                        {Number(v.current_qty).toLocaleString('en-IN')}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900">
                        {formatINR(v.moving_avg_price)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-emerald-700">
                        {formatINR(v.total_value)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Material</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Rate (₹)</th>
                  <th className="px-4 py-3">Ref Doc</th>
                  <th className="px-4 py-3">WBS / CC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Loading stock movements...
                    </td>
                  </tr>
                ) : filteredMovements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                        {m.movement_date}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${
                            m.movement_type === '101'
                              ? 'border-blue-300 bg-blue-50 text-blue-700'
                              : 'border-amber-300 bg-amber-50 text-amber-700'
                          }`}
                        >
                          {m.movement_type === '101' ? '101 GRN' : m.movement_type === '201' ? '201 ISSUE' : '301 XFER'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{m.material_code}</div>
                        <div className="text-xs text-slate-500">{m.material_name}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                        {m.qty} {m.uom}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                        {m.movement_type === '101' ? formatINR(m.unit_rate) : 'MAP'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {m.reference_doc || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                        {m.wbs_code || '—'} {m.cost_center_code ? `/ ${m.cost_center_code}` : ''}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Post Stock Movement (SAP MIGO)</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePostMovement} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Movement Type *
                  </label>
                  <select
                    value={formData.movement_type}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        movement_type: e.target.value as MovementRow['movement_type'],
                      })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="101">101 - GRN Goods Receipt</option>
                    <option value="201">201 - Goods Issue to WBS/Site</option>
                    <option value="301">301 - Site-to-Site Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Movement Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={formData.movement_date}
                    onChange={(e) => setFormData({ ...formData, movement_date: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Material Code *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="MAT-CEM-OPC53"
                    value={formData.material_code}
                    onChange={(e) => setFormData({ ...formData, material_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Material Name *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="OPC 53 Grade Cement"
                    value={formData.material_name}
                    onChange={(e) => setFormData({ ...formData, material_name: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">Qty *</label>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={formData.qty}
                    onChange={(e) => setFormData({ ...formData, qty: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">UOM</label>
                  <input
                    type="text"
                    placeholder="BAG / MT / NOS"
                    value={formData.uom}
                    onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Unit Rate (₹) {formData.movement_type === '101' ? '*' : ''}
                  </label>
                  <input
                    required={formData.movement_type === '101'}
                    disabled={formData.movement_type !== '101'}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={formData.movement_type === '101' ? '380.00' : 'Auto MAP'}
                    value={formData.unit_rate}
                    onChange={(e) => setFormData({ ...formData, unit_rate: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Ref Doc (GRN/PO)
                  </label>
                  <input
                    type="text"
                    placeholder="GRN-2026-001"
                    value={formData.reference_doc}
                    onChange={(e) => setFormData({ ...formData, reference_doc: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    WBS Code
                  </label>
                  <input
                    type="text"
                    placeholder="PRJ-01.01"
                    value={formData.wbs_code}
                    onChange={(e) => setFormData({ ...formData, wbs_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Cost Center
                  </label>
                  <input
                    type="text"
                    placeholder="CC-PAT-01"
                    value={formData.cost_center_code}
                    onChange={(e) => setFormData({ ...formData, cost_center_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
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
                  {saving ? 'Posting...' : 'Post Movement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}