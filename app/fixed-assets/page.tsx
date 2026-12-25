'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { exportToCsv } from '@/lib/exportCsv';
import {
  Landmark,
  Plus,
  RefreshCw,
  Trash2,
  X,
  Download,
  Printer,
} from 'lucide-react';

interface AssetRow {
  id: string;
  asset_code: string;
  asset_name: string;
  category: string;
  purchase_date: string;
  purchase_cost: number;
  salvage_value: number;
  depreciation_method: 'WDV' | 'SLM';
  depreciation_rate_pct: number;
  current_site: string;
  assigned_to: string | null;
  serial_or_reg_no: string | null;
  status: string;
  remarks: string | null;
}

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val || 0);

const calcBookValue = (asset: AssetRow) => {
  const cost = Number(asset.purchase_cost || 0);
  const salvage = Number(asset.salvage_value || 0);
  const rate = Number(asset.depreciation_rate_pct || 0) / 100;
  const years = Math.max(
    0,
    (Date.now() - new Date(asset.purchase_date).getTime()) / (1000 * 60 * 60 * 24 * 365.25)
  );

  let current = cost;
  if (asset.depreciation_method === 'SLM') {
    current = cost - (cost - salvage) * rate * years;
  } else {
    current = cost * Math.pow(1 - rate, years);
  }
  return Math.max(salvage, current);
};

const getNextAssetCode = (rows: AssetRow[]) => {
  const prefix = 'UE-AST-';
  let max = 0;
  rows.forEach((r) => {
    if (r.asset_code?.startsWith(prefix)) {
      const n = parseInt(r.asset_code.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const INITIAL_FORM = {
  asset_code: '',
  asset_name: '',
  category: 'MACHINERY',
  purchase_date: new Date().toISOString().split('T')[0],
  purchase_cost: '',
  salvage_value: '0',
  depreciation_method: 'WDV',
  depreciation_rate_pct: '15',
  current_site: '',
  assigned_to: '',
  serial_or_reg_no: '',
  status: 'ACTIVE',
  remarks: '',
};

export default function FixedAssetsPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<AssetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('fixed_assets')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as AssetRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalCost = rows.reduce((s, r) => s + Number(r.purchase_cost || 0), 0);
  const totalBookValue = rows.reduce((s, r) => s + calcBookValue(r), 0);
  const totalDepreciation = Math.max(0, totalCost - totalBookValue);

  const handleOpen = () => {
    setFormData({
      ...INITIAL_FORM,
      asset_code: getNextAssetCode(rows),
      purchase_date: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const { error } = await supabase.from('fixed_assets').insert([
      {
        asset_code: formData.asset_code.trim().toUpperCase() || getNextAssetCode(rows),
        asset_name: formData.asset_name.trim(),
        category: formData.category,
        purchase_date: formData.purchase_date,
        purchase_cost: parseFloat(formData.purchase_cost) || 0,
        salvage_value: parseFloat(formData.salvage_value) || 0,
        depreciation_method: formData.depreciation_method,
        depreciation_rate_pct: parseFloat(formData.depreciation_rate_pct) || 15,
        current_site: formData.current_site.trim(),
        assigned_to: formData.assigned_to.trim() || null,
        serial_or_reg_no: formData.serial_or_reg_no.trim().toUpperCase() || null,
        status: formData.status,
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

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this fixed asset record?')) return;
    await supabase.from('fixed_assets').delete().eq('id', id);
    loadData();
  };

  const handleExport = () => {
    exportToCsv(
      `fixed-assets-${new Date().toISOString().split('T')[0]}.csv`,
      rows.map((r) => ({
        Asset_Code: r.asset_code,
        Name: r.asset_name,
        Category: r.category,
        Purchase_Date: r.purchase_date,
        Purchase_Cost: r.purchase_cost,
        Method: r.depreciation_method,
        Rate_Pct: r.depreciation_rate_pct,
        Current_Book_Value: Math.round(calcBookValue(r)),
        Site: r.current_site,
        Assigned_To: r.assigned_to || '',
        Serial_Or_Reg_No: r.serial_or_reg_no || '',
        Status: r.status,
      }))
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Landmark className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Fixed Assets &amp; Depreciation Register
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Track machinery, vehicles, shuttering &amp; IT assets with automatic WDV / SLM book value calculation.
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
            Add Asset
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Gross Asset Cost</p>
          <p className="mt-1 text-2xl font-black text-slate-900">{formatINR(totalCost)}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-amber-800">Accumulated Depreciation</p>
          <p className="mt-1 text-2xl font-black text-amber-950">{formatINR(totalDepreciation)}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-800">Net Book Value (WDV)</p>
          <p className="mt-1 text-2xl font-black text-emerald-950">{formatINR(totalBookValue)}</p>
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
                <th className="px-4 py-3">Asset Code / Date</th>
                <th className="px-4 py-3">Asset &amp; Category</th>
                <th className="px-4 py-3">Site / Assigned</th>
                <th className="px-4 py-3 text-right">Purchase Cost</th>
                <th className="px-4 py-3 text-right">Book Value (WDV)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading assets...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No fixed assets recorded yet. Click <strong>&ldquo;Add Asset&rdquo;</strong> to start.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{r.asset_code}</div>
                      <div className="text-xs text-slate-500">{r.purchase_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.asset_name}</div>
                      <div className="text-xs text-slate-500">
                        {r.category} • {r.depreciation_method} {r.depreciation_rate_pct}%
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.current_site}</div>
                      <div className="text-xs text-slate-500">{r.assigned_to || r.serial_or_reg_no || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-700">
                      {formatINR(r.purchase_cost)}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-emerald-800">
                      {formatINR(calcBookValue(r))}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                          r.status === 'ACTIVE'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-amber-300 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right print:hidden">
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
              <h2 className="text-base font-semibold">Add Fixed Asset</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  readOnly
                  value={formData.asset_code}
                  className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold"
                />
                <input
                  required
                  type="date"
                  value={formData.purchase_date}
                  onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                required
                placeholder="Asset Name (e.g. JCB 3DX Backhoe Loader) *"
                value={formData.asset_name}
                onChange={(e) => setFormData({ ...formData, asset_name: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="MACHINERY">MACHINERY</option>
                  <option value="VEHICLE">VEHICLE</option>
                  <option value="SHUTTERING">SHUTTERING</option>
                  <option value="IT_EQUIPMENT">IT_EQUIPMENT</option>
                  <option value="FURNITURE">FURNITURE</option>
                  <option value="OTHER">OTHER</option>
                </select>
                <input
                  placeholder="Serial / Reg No"
                  value={formData.serial_or_reg_no}
                  onChange={(e) => setFormData({ ...formData, serial_or_reg_no: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  required
                  type="number"
                  placeholder="Cost ₹ *"
                  value={formData.purchase_cost}
                  onChange={(e) => setFormData({ ...formData, purchase_cost: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={formData.depreciation_method}
                  onChange={(e) => setFormData({ ...formData, depreciation_method: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="WDV">WDV</option>
                  <option value="SLM">SLM</option>
                </select>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Rate %"
                  value={formData.depreciation_rate_pct}
                  onChange={(e) => setFormData({ ...formData, depreciation_rate_pct: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Current Site / Office *"
                  value={formData.current_site}
                  onChange={(e) => setFormData({ ...formData, current_site: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Assigned To"
                  value={formData.assigned_to}
                  onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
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
                  {saving ? 'Saving...' : 'Save Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}