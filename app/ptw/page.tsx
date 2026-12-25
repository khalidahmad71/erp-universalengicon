'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { exportToCsv } from '@/lib/exportCsv';
import {
  ShieldAlert,
  Plus,
  RefreshCw,
  Trash2,
  X,
  CheckCircle2,
  Ban,
  Download,
  Clock,
  HardHat,
} from 'lucide-react';

interface PtwRow {
  id: string;
  ptw_no: string;
  issue_date: string;
  valid_until: string;
  project_site: string;
  work_location: string;
  permit_type: string;
  contractor_or_team: string;
  supervisor_name: string;
  workers_count: number;
  ppe_checked: boolean;
  hazards_identified: string | null;
  precautions_taken: string | null;
  approved_by: string | null;
  status: string;
}

const getNextPtwNo = (rows: PtwRow[]): string => {
  const year = new Date().getFullYear();
  const prefix = `PTW-${year}-`;
  let max = 0;
  rows.forEach((r) => {
    if (r.ptw_no?.startsWith(prefix)) {
      const n = parseInt(r.ptw_no.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const defaultValidUntil = () => {
  const d = new Date();
  d.setHours(d.getHours() + 8);
  return d.toISOString().slice(0, 16);
};

const INITIAL_FORM = {
  ptw_no: '',
  issue_date: new Date().toISOString().split('T')[0],
  valid_until: defaultValidUntil(),
  project_site: '',
  work_location: '',
  permit_type: 'HEIGHT_WORK',
  contractor_or_team: '',
  supervisor_name: '',
  workers_count: '4',
  ppe_checked: true,
  hazards_identified: '',
  precautions_taken: '',
  approved_by: '',
};

export default function PermitToWorkPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<PtwRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('permit_to_work')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as PtwRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpen = () => {
    setFormData({
      ...INITIAL_FORM,
      ptw_no: getNextPtwNo(rows),
      issue_date: new Date().toISOString().split('T')[0],
      valid_until: defaultValidUntil(),
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const { error } = await supabase.from('permit_to_work').insert([
      {
        ptw_no: formData.ptw_no.trim().toUpperCase() || getNextPtwNo(rows),
        issue_date: formData.issue_date,
        valid_until: new Date(formData.valid_until).toISOString(),
        project_site: formData.project_site.trim(),
        work_location: formData.work_location.trim(),
        permit_type: formData.permit_type,
        contractor_or_team: formData.contractor_or_team.trim(),
        supervisor_name: formData.supervisor_name.trim(),
        workers_count: parseInt(formData.workers_count, 10) || 1,
        ppe_checked: formData.ppe_checked,
        hazards_identified: formData.hazards_identified.trim() || null,
        precautions_taken: formData.precautions_taken.trim() || null,
        approved_by: formData.approved_by.trim() || null,
        status: 'PENDING_APPROVAL',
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

  const handleStatus = async (id: string, status: 'ACTIVE' | 'CLOSED' | 'CANCELLED') => {
    const { error } = await supabase
      .from('permit_to_work')
      .update({ status })
      .eq('id', id);
    if (error) setErrorMsg(error.message);
    else loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this Permit to Work record?')) return;
    await supabase.from('permit_to_work').delete().eq('id', id);
    loadData();
  };

  const handleExport = () => {
    exportToCsv(
      `ptw-register-${new Date().toISOString().split('T')[0]}.csv`,
      rows.map((r) => ({
        PTW_No: r.ptw_no,
        Issue_Date: r.issue_date,
        Valid_Until: r.valid_until,
        Project_Site: r.project_site,
        Location: r.work_location,
        Permit_Type: r.permit_type,
        Contractor: r.contractor_or_team,
        Supervisor: r.supervisor_name,
        Workers: r.workers_count,
        PPE_Checked: r.ppe_checked ? 'YES' : 'NO',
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
            <ShieldAlert className="h-6 w-6 text-amber-600" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Permit to Work (PTW) &amp; Safety Control
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Digital safety permits for Height Work, Hot Work, Excavation, Electrical Shutdown &amp; Confined Space.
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
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Issue PTW
          </button>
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
                <th className="px-4 py-3">PTW No / Validity</th>
                <th className="px-4 py-3">Site &amp; Location</th>
                <th className="px-4 py-3">Permit Type</th>
                <th className="px-4 py-3">Team / Supervisor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Loading permits...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No Permits to Work issued yet. Click <strong>&ldquo;Issue PTW&rdquo;</strong> to create one.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{r.ptw_no}</div>
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        Valid till: {new Date(r.valid_until).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.project_site}</div>
                      <div className="text-xs text-slate-500">{r.work_location}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        {r.permit_type.replace('_', ' ')}
                      </span>
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        PPE Verified: {r.ppe_checked ? 'Yes' : 'No'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.contractor_or_team}</div>
                      <div className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <HardHat className="h-3 w-3" />
                        {r.supervisor_name} ({r.workers_count} workers)
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                          r.status === 'ACTIVE'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : r.status === 'CLOSED'
                            ? 'border-slate-300 bg-slate-100 text-slate-700'
                            : r.status === 'CANCELLED'
                            ? 'border-red-300 bg-red-50 text-red-700'
                            : 'border-amber-300 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {r.status === 'PENDING_APPROVAL' && (
                          <button
                            onClick={() => handleStatus(r.id, 'ACTIVE')}
                            title="Approve & Activate Permit"
                            className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Activate
                          </button>
                        )}
                        {r.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleStatus(r.id, 'CLOSED')}
                            title="Close Completed Permit"
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Close
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(r.id)}
                          title="Delete PTW"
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

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Issue Permit to Work (PTW)</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  readOnly
                  value={formData.ptw_no}
                  className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold"
                />
                <input
                  required
                  type="datetime-local"
                  value={formData.valid_until}
                  onChange={(e) => setFormData({ ...formData, valid_until: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Project / Site *"
                  value={formData.project_site}
                  onChange={(e) => setFormData({ ...formData, project_site: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Exact Work Location *"
                  value={formData.work_location}
                  onChange={(e) => setFormData({ ...formData, work_location: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <select
                value={formData.permit_type}
                onChange={(e) => setFormData({ ...formData, permit_type: e.target.value })}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="HEIGHT_WORK">HEIGHT_WORK (Scaffolding / Slab Edge)</option>
                <option value="HOT_WORK">HOT_WORK (Welding / Gas Cutting)</option>
                <option value="EXCAVATION">EXCAVATION (Trench / Shoring)</option>
                <option value="ELECTRICAL_SHUTDOWN">ELECTRICAL_SHUTDOWN (LOTO)</option>
                <option value="CONFINED_SPACE">CONFINED_SPACE (Tank / Sump)</option>
                <option value="LIFTING_CRANE">LIFTING_CRANE (Heavy Rigging)</option>
              </select>

              <div className="grid grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Contractor / Team *"
                  value={formData.contractor_or_team}
                  onChange={(e) => setFormData({ ...formData, contractor_or_team: e.target.value })}
                  className="col-span-2 rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="Workers"
                  value={formData.workers_count}
                  onChange={(e) => setFormData({ ...formData, workers_count: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Site Supervisor Name *"
                  value={formData.supervisor_name}
                  onChange={(e) => setFormData({ ...formData, supervisor_name: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Approved By (Safety Officer)"
                  value={formData.approved_by}
                  onChange={(e) => setFormData({ ...formData, approved_by: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <textarea
                rows={2}
                placeholder="Hazards Identified (e.g. Fall from 12m, Live Cable)"
                value={formData.hazards_identified}
                onChange={(e) => setFormData({ ...formData, hazards_identified: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Precautions Taken (e.g. Full Body Harness, Fire Extinguisher)"
                value={formData.precautions_taken}
                onChange={(e) => setFormData({ ...formData, precautions_taken: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />

              <label className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                <input
                  type="checkbox"
                  checked={formData.ppe_checked}
                  onChange={(e) => setFormData({ ...formData, ppe_checked: e.target.checked })}
                />
                Mandatory PPE (Helmet, Safety Shoes, Vest, Harness) verified on site
              </label>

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
                  {saving ? 'Issuing...' : 'Submit PTW'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}