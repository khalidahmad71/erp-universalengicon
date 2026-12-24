'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { KeyRound, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface LicenseRow {
  id: string;
  license_name: string;
  category: string;
  vendor_name: string;
  seats_or_plan: string | null;
  annual_cost: number;
  renewal_date: string;
  auto_renew: boolean;
  assigned_owner: string | null;
  status: string;
}

const INITIAL_FORM = {
  license_name: '',
  category: 'SOFTWARE',
  vendor_name: '',
  seats_or_plan: '',
  annual_cost: '',
  renewal_date: new Date().toISOString().split('T')[0],
  auto_renew: false,
  assigned_owner: '',
  status: 'ACTIVE',
};

export default function ItLicensesPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<LicenseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('it_licenses').select('*').order('renewal_date', { ascending: true });
    if (error) setErrorMsg(error.message);
    else setRows((data as LicenseRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('it_licenses').insert([{
      license_name: formData.license_name.trim(),
      category: formData.category,
      vendor_name: formData.vendor_name.trim(),
      seats_or_plan: formData.seats_or_plan.trim() || null,
      annual_cost: parseFloat(formData.annual_cost) || 0,
      renewal_date: formData.renewal_date,
      auto_renew: formData.auto_renew,
      assigned_owner: formData.assigned_owner.trim() || null,
      status: formData.status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this license record?')) return;
    await supabase.from('it_licenses').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <KeyRound className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Software License &amp; Subscription Register</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Track Google Workspace, AutoCAD, Revit, Vercel, Supabase, domains, and SSL renewals.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Add License</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">License / Service</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Vendor / Plan</th>
                <th className="px-4 py-3 text-right">Annual Cost (₹)</th>
                <th className="px-4 py-3">Renewal Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No software licenses or subscriptions added yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.license_name}</div><div className="text-xs text-slate-500">{r.assigned_owner || 'IT Team'}</div></td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-700">{r.category}</td>
                    <td className="px-4 py-3"><div className="text-slate-900">{r.vendor_name}</div><div className="text-xs text-slate-500">{r.seats_or_plan || '—'}</div></td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">₹ {Number(r.annual_cost).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-700">{r.renewal_date} {r.auto_renew ? '• Auto' : ''}</td>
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
              <h2 className="text-base font-semibold">Add Software License / Subscription</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="License / Service Name" value={formData.license_name} onChange={(e) => setFormData({ ...formData, license_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="SOFTWARE">SOFTWARE</option>
                  <option value="CLOUD_HOSTING">CLOUD_HOSTING</option>
                  <option value="DOMAIN">DOMAIN</option>
                  <option value="SSL">SSL</option>
                  <option value="EMAIL_WORKSPACE">EMAIL_WORKSPACE</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Vendor Name" value={formData.vendor_name} onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Seats / Plan (e.g. 10 Users)" value={formData.seats_or_plan} onChange={(e) => setFormData({ ...formData, seats_or_plan: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required type="number" step="0.01" min="0" placeholder="Annual Cost (₹)" value={formData.annual_cost} onChange={(e) => setFormData({ ...formData, annual_cost: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="date" value={formData.renewal_date} onChange={(e) => setFormData({ ...formData, renewal_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Assigned Owner" value={formData.assigned_owner} onChange={(e) => setFormData({ ...formData, assigned_owner: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="EXPIRING_SOON">EXPIRING_SOON</option>
                  <option value="EXPIRED">EXPIRED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input type="checkbox" checked={formData.auto_renew} onChange={(e) => setFormData({ ...formData, auto_renew: e.target.checked })} />
                Auto-Renewal Enabled
              </label>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save License'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}