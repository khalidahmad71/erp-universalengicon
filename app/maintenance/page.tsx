'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Wrench, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface PmRow {
  id: string;
  log_no: string;
  log_date: string;
  asset_name: string;
  asset_code: string | null;
  site_location: string;
  maintenance_type: string;
  downtime_hours: number;
  repair_cost: number;
  next_service_date: string | null;
  status: string;
}

const getNextLogNo = (rows: PmRow[]) => {
  const year = new Date().getFullYear();
  const prefix = `PM-${year}-`;
  let max = 0;
  rows.forEach((r) => {
    if (r.log_no?.startsWith(prefix)) {
      const n = parseInt(r.log_no.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const INITIAL_FORM = {
  log_no: '',
  log_date: new Date().toISOString().split('T')[0],
  asset_name: '',
  asset_code: '',
  site_location: '',
  maintenance_type: 'PREVENTIVE',
  downtime_hours: '0',
  repair_cost: '0',
  next_service_date: '',
  status: 'OPEN',
};

export default function MaintenancePage() {
  const supabase = createClient();
  const [rows, setRows] = useState<PmRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase.from('pm_maintenance_logs').select('*').order('log_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as PmRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpen = () => {
    setFormData({ ...INITIAL_FORM, log_no: getNextLogNo(rows) });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('pm_maintenance_logs').insert([{
      log_no: formData.log_no.trim().toUpperCase() || getNextLogNo(rows),
      log_date: formData.log_date,
      asset_name: formData.asset_name.trim(),
      asset_code: formData.asset_code.trim() || null,
      site_location: formData.site_location.trim(),
      maintenance_type: formData.maintenance_type,
      downtime_hours: parseFloat(formData.downtime_hours) || 0,
      repair_cost: parseFloat(formData.repair_cost) || 0,
      next_service_date: formData.next_service_date || null,
      status: formData.status,
    }]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setShowModal(false);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this maintenance log?')) return;
    await supabase.from('pm_maintenance_logs').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Wrench className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Preventive Maintenance &amp; Breakdown Logbook (SAP PM)</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Service due alerts, breakdown downtime, repair costs, and spare parts tracking.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button onClick={handleOpen} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Plus className="h-4 w-4" /> Log Maintenance</button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Log No / Date</th>
                <th className="px-4 py-3">Machine / Asset</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Downtime (Hrs)</th>
                <th className="px-4 py-3 text-right">Cost (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">No maintenance logs recorded yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><div className="font-mono font-semibold text-slate-900">{r.log_no}</div><div className="text-xs text-slate-500">{r.log_date}</div></td>
                    <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.asset_name}</div><div className="text-xs font-mono text-slate-500">{r.asset_code || ''}</div></td>
                    <td className="px-4 py-3 text-xs text-slate-700">{r.site_location}</td>
                    <td className="px-4 py-3 text-xs font-bold text-indigo-700">{r.maintenance_type}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{r.downtime_hours}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">₹ {Number(r.repair_cost).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3"><span className={`rounded border px-2 py-0.5 text-xs font-semibold ${r.status === 'COMPLETED' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-amber-300 bg-amber-50 text-amber-700'}`}>{r.status}</span></td>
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
              <h2 className="text-base font-semibold">Log Maintenance / Breakdown</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input readOnly value={formData.log_no} className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold" />
                <input required type="date" value={formData.log_date} onChange={(e) => setFormData({ ...formData, log_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Machine / Asset Name" value={formData.asset_name} onChange={(e) => setFormData({ ...formData, asset_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Asset Code" value={formData.asset_code} onChange={(e) => setFormData({ ...formData, asset_code: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Site Location" value={formData.site_location} onChange={(e) => setFormData({ ...formData, site_location: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.maintenance_type} onChange={(e) => setFormData({ ...formData, maintenance_type: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="PREVENTIVE">PREVENTIVE</option>
                  <option value="BREAKDOWN">BREAKDOWN</option>
                  <option value="CALIBRATION">CALIBRATION</option>
                  <option value="DIESEL_CHECK">DIESEL_CHECK</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input type="number" step="0.5" min="0" placeholder="Downtime Hrs" value={formData.downtime_hours} onChange={(e) => setFormData({ ...formData, downtime_hours: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input type="number" step="0.01" min="0" placeholder="Repair Cost (₹)" value={formData.repair_cost} onChange={(e) => setFormData({ ...formData, repair_cost: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input type="date" value={formData.next_service_date} onChange={(e) => setFormData({ ...formData, next_service_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Log'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}