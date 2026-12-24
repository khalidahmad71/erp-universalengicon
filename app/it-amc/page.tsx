'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Wrench, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface AmcRow {
  id: string;
  asset_or_service: string;
  vendor_name: string;
  vendor_contact: string | null;
  site_location: string;
  contract_value: number;
  start_date: string;
  end_date: string;
  sla_terms: string | null;
  status: string;
}

const INITIAL_FORM = {
  asset_or_service: '',
  vendor_name: '',
  vendor_contact: '',
  site_location: 'Patna HQ',
  contract_value: '',
  start_date: new Date().toISOString().split('T')[0],
  end_date: '',
  sla_terms: '',
  status: 'ACTIVE',
};

export default function ItAmcPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<AmcRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('it_vendor_amc').select('*').order('end_date', { ascending: true });
    if (error) setErrorMsg(error.message);
    else setRows((data as AmcRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('it_vendor_amc').insert([{
      asset_or_service: formData.asset_or_service.trim(),
      vendor_name: formData.vendor_name.trim(),
      vendor_contact: formData.vendor_contact.trim() || null,
      site_location: formData.site_location.trim(),
      contract_value: parseFloat(formData.contract_value) || 0,
      start_date: formData.start_date,
      end_date: formData.end_date,
      sla_terms: formData.sla_terms.trim() || null,
      status: formData.status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this AMC contract?')) return;
    await supabase.from('it_vendor_amc').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Wrench className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">SLA &amp; Vendor AMC Tracker</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Manage ISP leased lines, CCTV, biometric machines, printers, and vendor AMC renewals.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Add AMC</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Asset / Service</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3 text-right">Value (₹)</th>
                <th className="px-4 py-3">End Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No AMC contracts recorded yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.asset_or_service}</div><div className="text-xs text-slate-500">{r.sla_terms || '—'}</div></td>
                    <td className="px-4 py-3"><div className="text-slate-900">{r.vendor_name}</div><div className="text-xs text-slate-500">{r.vendor_contact || ''}</div></td>
                    <td className="px-4 py-3 text-xs text-slate-700">{r.site_location}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">₹ {Number(r.contract_value).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-700">{r.end_date}</td>
                    <td className="px-4 py-3"><span className={`rounded border px-2 py-0.5 text-xs font-semibold ${r.status === 'ACTIVE' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-amber-300 bg-amber-50 text-amber-700'}`}>{r.status}</span></td>
                    <td className="px-4 py-3 text-right"><button onClick={() => handleDelete(r.id)} className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Add Vendor AMC Contract</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Asset / Service (e.g. CCTV)" value={formData.asset_or_service} onChange={(e) => setFormData({ ...formData, asset_or_service: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Vendor Name" value={formData.vendor_name} onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Vendor Contact / Email" value={formData.vendor_contact} onChange={(e) => setFormData({ ...formData, vendor_contact: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Location" value={formData.site_location} onChange={(e) => setFormData({ ...formData, site_location: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input required type="number" step="0.01" min="0" placeholder="Value (₹)" value={formData.contract_value} onChange={(e) => setFormData({ ...formData, contract_value: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="date" value={formData.start_date} onChange={(e) => setFormData({ ...formData, start_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="date" value={formData.end_date} onChange={(e) => setFormData({ ...formData, end_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="SLA Terms (e.g. 24h response)" value={formData.sla_terms} onChange={(e) => setFormData({ ...formData, sla_terms: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="EXPIRING_SOON">EXPIRING_SOON</option>
                  <option value="UNDER_RENEWAL">UNDER_RENEWAL</option>
                  <option value="EXPIRED">EXPIRED</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save AMC'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}