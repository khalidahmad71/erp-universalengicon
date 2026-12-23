'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://jvorxidiigvdznnpgxrj.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

interface FixedAsset {
  id: number | string;
  asset_code?: string | null;
  asset_name: string;
  asset_category: string;
  purchase_date: string;
  purchase_cost: number;
  current_book_value: number;
  cost_center_code?: string | null;
  wbs_code?: string | null;
  asset_status: string;
}

const STATUS_BADGE: Record<string, string> = {
  'Active / Operational': 'bg-emerald-100 text-emerald-800',
  'Under Maintenance': 'bg-amber-100 text-amber-800',
  'Written Off': 'bg-red-100 text-red-800',
};

export default function FixedAssetsModule() {
  const [assetList, setAssetList] = useState<FixedAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [assetCode, setAssetCode] = useState('');
  const [assetName, setAssetName] = useState('');
  const [category, setCategory] = useState('Heavy Machinery');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [cost, setCost] = useState<string>('');
  const [bookValue, setBookValue] = useState<string>('');
  const [costCenterCode, setCostCenterCode] = useState('');
  const [wbsCode, setWbsCode] = useState('');
  const [status, setStatus] = useState('Active / Operational');
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadAssets = async () => {
    setLoading(true);
    setErrorMsg('');
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('corporate_fixed_assets')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setAssetList((data as FixedAsset[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAssets();
  }, []);

  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    const payload = {
      asset_code: assetCode.trim().toUpperCase() || null,
      asset_name: assetName.trim(),
      asset_category: category,
      purchase_date: purchaseDate,
      purchase_cost: Number(cost) || 0,
      current_book_value: Number(bookValue) || 0,
      cost_center_code: costCenterCode.trim().toUpperCase() || null,
      wbs_code: wbsCode.trim().toUpperCase() || null,
      asset_status: status,
    };

    try {
      if (supabase) {
        const { data, error } = await supabase
          .from('corporate_fixed_assets')
          .insert([payload])
          .select()
          .single();

        if (error) throw error;
        setAssetList((prev) => [data as FixedAsset, ...prev]);
      } else {
        setAssetList((prev) => [{ id: Date.now(), ...payload }, ...prev]);
      }

      setAssetCode('');
      setAssetName('');
      setCost('');
      setBookValue('');
      setCostCenterCode('');
      setWbsCode('');
      setStatus('Active / Operational');
      setSuccessMsg('Fixed asset registered successfully!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save fixed asset.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAsset = async (id: number | string) => {
    if (!confirm('Delete this fixed asset record?')) return;
    setErrorMsg('');
    try {
      if (supabase) {
        const { error } = await supabase.from('corporate_fixed_assets').delete().eq('id', id);
        if (error) throw error;
      }
      setAssetList((prev) => prev.filter((a) => a.id !== id));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete asset.');
    }
  };

  const totalPurchaseCost = assetList.reduce((acc, a) => acc + Number(a.purchase_cost || 0), 0);
  const totalAssetValuation = assetList.reduce((acc, a) => acc + Number(a.current_book_value || 0), 0);

  return (
    <div className="p-8 pb-20">
      {/* Top Header */}
      <div className="max-w-6xl mx-auto mb-6 flex justify-between items-center bg-slate-900 text-white px-6 py-4 rounded-xl shadow-md">
        <div>
          <span className="text-xs uppercase tracking-widest text-blue-400 font-bold">
            Universal Engicon ERP • SAP FI-AA
          </span>
          <h2 className="text-xl font-bold">Fixed Assets &amp; Heavy Machinery Register</h2>
        </div>
        <Link
          href="/"
          className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold py-2 px-4 rounded border border-slate-700 transition"
        >
          ← Dashboard
        </Link>
      </div>

      {successMsg && (
        <div className="max-w-6xl mx-auto mb-6 bg-emerald-50 border border-emerald-300 text-emerald-900 p-4 rounded-xl font-bold text-center">
          ✓ {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="max-w-6xl mx-auto mb-6 bg-red-50 border border-red-300 text-red-900 p-4 rounded-xl font-bold text-center">
          {errorMsg}
        </div>
      )}

      {/* Summary Stat Card */}
      <div className="max-w-6xl mx-auto bg-cyan-900 text-white p-6 rounded-2xl shadow-lg mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-cyan-300 font-bold">
            Asset Valuation Summary
          </span>
          <h3 className="text-2xl font-black mt-1">Total Current Book Value</h3>
        </div>
        <div className="flex gap-8 text-right">
          <div>
            <p className="text-xs text-cyan-300 uppercase font-bold">Total Purchase Cost</p>
            <p className="text-lg font-bold text-white">
              ₹ {totalPurchaseCost.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-xs text-cyan-300 uppercase font-bold">Book Value Sum</p>
            <p className="text-2xl font-black text-emerald-300">
              ₹ {totalAssetValuation.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>

      {/* Form & Table Container */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Add Asset Form */}
        <div className="bg-white p-6 rounded-2xl shadow-xl border border-slate-200 h-fit">
          <h3 className="text-lg font-black text-slate-900 mb-4 pb-2 border-b">
            Register New Fixed Asset
          </h3>
          <form onSubmit={handleAddAsset} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Asset Code (SAP AA)
              </label>
              <input
                type="text"
                placeholder="e.g. FA-EXC-001"
                className="w-full p-3 border rounded-lg font-bold bg-slate-50 uppercase"
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Asset Name &amp; Specifications
              </label>
              <input
                type="text"
                placeholder="e.g. Hydraulic Crawler Crane 25T"
                className="w-full p-3 border rounded-lg font-bold bg-slate-50"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Asset Category
              </label>
              <select
                className="w-full p-3 border rounded-lg font-bold bg-white"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Heavy Machinery">Heavy Machinery</option>
                <option value="Vehicles">Vehicles</option>
                <option value="Formwork & Scaffolding">Formwork &amp; Scaffolding</option>
                <option value="IT & Office Equipment">IT &amp; Office Equipment</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Cost Center
                </label>
                <input
                  type="text"
                  placeholder="CC-PAT-01"
                  className="w-full p-3 border rounded-lg font-bold bg-slate-50 text-xs uppercase"
                  value={costCenterCode}
                  onChange={(e) => setCostCenterCode(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  WBS Code
                </label>
                <input
                  type="text"
                  placeholder="PRJ-01.01"
                  className="w-full p-3 border rounded-lg font-bold bg-slate-50 text-xs uppercase"
                  value={wbsCode}
                  onChange={(e) => setWbsCode(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Purchase Date
              </label>
              <input
                type="date"
                className="w-full p-3 border rounded-lg font-bold text-xs"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Purchase Cost (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="w-full p-3 border rounded-lg font-bold text-blue-900"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Current Book Value (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="w-full p-3 border rounded-lg font-bold text-emerald-700"
                  value={bookValue}
                  onChange={(e) => setBookValue(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Asset Status
              </label>
              <select
                className="w-full p-3 border rounded-lg font-bold bg-white"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="Active / Operational">Active / Operational</option>
                <option value="Under Maintenance">Under Maintenance</option>
                <option value="Written Off">Written Off</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-3.5 rounded-xl shadow transition uppercase tracking-wider text-sm disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : '+ Register Fixed Asset'}
            </button>
          </form>
        </div>

        {/* Master Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-900 text-white p-4 font-bold text-sm uppercase tracking-wider">
            Universal Engicon — Corporate Fixed Assets Register
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-100 text-slate-700 border-b">
                <tr>
                  <th className="py-3 px-4">Asset Description</th>
                  <th className="py-3 px-4 text-right">Purchase Cost (₹)</th>
                  <th className="py-3 px-4 text-right text-emerald-700">Book Value (₹)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Loading fixed assets...
                    </td>
                  </tr>
                ) : assetList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      No fixed assets registered yet. Use the form on the left to add your first asset.
                    </td>
                  </tr>
                ) : (
                  assetList.map((a) => (
                    <tr key={a.id} className="border-b hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">
                          {a.asset_code ? `[${a.asset_code}] ` : ''}
                          {a.asset_name}
                        </span>
                        <span className="text-[11px] text-cyan-800 font-semibold block">
                          {a.asset_category} (Purchased: {a.purchase_date})
                        </span>
                        {(a.cost_center_code || a.wbs_code) && (
                          <span className="text-[10px] text-slate-500 font-mono">
                            {a.cost_center_code ? `CC: ${a.cost_center_code}` : ''}
                            {a.cost_center_code && a.wbs_code ? ' • ' : ''}
                            {a.wbs_code ? `WBS: ${a.wbs_code}` : ''}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-700">
                        ₹ {Number(a.purchase_cost || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-emerald-700">
                        ₹ {Number(a.current_book_value || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`${
                            STATUS_BADGE[a.asset_status] || 'bg-slate-100 text-slate-800'
                          } text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap`}
                        >
                          {a.asset_status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteAsset(a.id)}
                          className="text-xs font-bold text-red-600 hover:text-red-800"
                        >
                          Delete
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
    </div>
  );
}