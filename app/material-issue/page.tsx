'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ArrowUpRightFromSquare, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface IssueRow {
  id: string;
  issue_no: string;
  issue_date: string;
  project_site: string;
  wbs_code: string | null;
  issued_to_type: string;
  issued_to_name: string;
  is_recoverable: boolean;
  material_name: string;
  uom: string;
  issued_qty: number;
  unit_rate: number;
  total_value: number;
  movement_code: string;
  purpose_or_location: string | null;
  issued_by: string | null;
}

interface ProjectOption {
  id: string;
  name: string;
  code?: string;
}

const getNextIssueNo = (rows: IssueRow[]): string => {
  const year = new Date().getFullYear();
  const prefix = `ISS-${year}-`;
  let max = 0;
  rows.forEach((r) => {
    if (r.issue_no?.startsWith(prefix)) {
      const n = parseInt(r.issue_no.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

const INITIAL_FORM = {
  issue_no: '',
  issue_date: new Date().toISOString().split('T')[0],
  project_site: '',
  wbs_code: '',
  issued_to_type: 'WBS_SITE',
  issued_to_name: '',
  is_recoverable: false,
  material_name: '',
  uom: 'BAG',
  issued_qty: '',
  unit_rate: '',
  purpose_or_location: '',
  issued_by: '',
};

export default function MaterialIssuePage() {
  const supabase = createClient();
  const [rows, setRows] = useState<IssueRow[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('material_issues')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as IssueRow[]) || []);

    try {
      const { data: projData } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false });
      if (projData && Array.isArray(projData)) {
        setProjects(
          projData
            .map((p: Record<string, unknown>) => ({
              id: String(p.id ?? ''),
              name: String(p.project_name ?? p.name ?? p.title ?? '').trim(),
              code: p.project_code ? String(p.project_code) : undefined,
            }))
            .filter((p) => p.name.length > 0)
        );
      }
    } catch {
      // ignore
    }

    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const qtyNum = parseFloat(formData.issued_qty) || 0;
  const rateNum = parseFloat(formData.unit_rate) || 0;
  const totalVal = qtyNum * rateNum;

  const handleOpen = () => {
    setFormData({
      ...INITIAL_FORM,
      issue_no: getNextIssueNo(rows),
      issue_date: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const issueNo = formData.issue_no.trim().toUpperCase() || getNextIssueNo(rows);
    const movementCode = formData.issued_to_type === 'SUB_CONTRACTOR' ? '221' : '201';
    const roundedTotal = Math.round(totalVal * 100) / 100;

    const { error } = await supabase.from('material_issues').insert([
      {
        issue_no: issueNo,
        issue_date: formData.issue_date,
        project_site: formData.project_site.trim(),
        wbs_code: formData.wbs_code.trim().toUpperCase() || null,
        issued_to_type: formData.issued_to_type,
        issued_to_name: formData.issued_to_name.trim(),
        is_recoverable: formData.is_recoverable,
        material_name: formData.material_name.trim(),
        uom: formData.uom.trim().toUpperCase() || 'NOS',
        issued_qty: qtyNum,
        unit_rate: rateNum,
        total_value: roundedTotal,
        movement_code: movementCode,
        purpose_or_location: formData.purpose_or_location.trim() || null,
        issued_by: formData.issued_by.trim() || null,
      },
    ]);

    if (error) {
      setSaving(false);
      setErrorMsg(error.message);
      return;
    }

    // Best-effort sync to stock_movements (SAP 201/221 Issue)
    try {
      await supabase.from('stock_movements').insert([
        {
          movement_type: movementCode,
          material_name: formData.material_name.trim(),
          quantity: qtyNum,
          unit_rate: rateNum,
          reference_no: issueNo,
          remarks: `Issued to ${formData.issued_to_name.trim()} (${formData.wbs_code || formData.project_site})`,
        },
      ]);
    } catch {
      // ignore if stock_movements schema differs
    }

    setSaving(false);
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this material issue slip?')) return;
    await supabase.from('material_issues').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ArrowUpRightFromSquare className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Material Issue to WBS / Sub-Contractor (SAP 201/221)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Track store-to-site consumption, WBS cost booking, and recoverable sub-contractor material issues.
          </p>
        </div>
        <div className="flex gap-2">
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
            New Issue Slip
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Issue No / Date</th>
                <th className="px-4 py-3">Site / WBS</th>
                <th className="px-4 py-3">Issued To</th>
                <th className="px-4 py-3">Material &amp; Qty</th>
                <th className="px-4 py-3 text-right">Value (₹)</th>
                <th className="px-4 py-3">Mvmt</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading issues...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No material issue slips created yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{r.issue_no}</div>
                      <div className="text-xs text-slate-500">{r.issue_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.project_site}</div>
                      <div className="font-mono text-xs text-slate-500">{r.wbs_code || '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.issued_to_name}</div>
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-500">{r.issued_to_type}</span>
                        {r.is_recoverable && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            RECOVERABLE
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.material_name}</div>
                      <div className="text-xs font-semibold text-blue-700">
                        {r.issued_qty} {r.uom} @ {formatINR(r.unit_rate)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatINR(r.total_value)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700">
                        {r.movement_code}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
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

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Issue Material to Site / Sub-Contractor</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input readOnly value={formData.issue_no} className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold" />
                <input required type="date" value={formData.issue_date} onChange={(e) => setFormData({ ...formData, issue_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select required value={formData.project_site} onChange={(e) => setFormData({ ...formData, project_site: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="">-- Select Project / Site * --</option>
                  {projects.map((p) => (
                    <option key={p.id || p.name} value={p.name}>
                      {p.code ? `${p.code} — ${p.name}` : p.name}
                    </option>
                  ))}
                </select>
                <input placeholder="WBS Code (e.g. PRJ-01.02)" value={formData.wbs_code} onChange={(e) => setFormData({ ...formData, wbs_code: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={formData.issued_to_type} onChange={(e) => setFormData({ ...formData, issued_to_type: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="WBS_SITE">WBS / Site Engineer (201)</option>
                  <option value="SUB_CONTRACTOR">Sub-Contractor (221)</option>
                  <option value="COST_CENTER">Cost Center (201)</option>
                </select>
                <input required placeholder="Engineer / Contractor Name *" value={formData.issued_to_name} onChange={(e) => setFormData({ ...formData, issued_to_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <label className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                <input type="checkbox" checked={formData.is_recoverable} onChange={(e) => setFormData({ ...formData, is_recoverable: e.target.checked })} />
                Recoverable from Contractor RA Bill (Chargeable Issue)
              </label>
              <input required placeholder="Material Description *" value={formData.material_name} onChange={(e) => setFormData({ ...formData, material_name: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <div className="grid grid-cols-3 gap-2">
                <input required type="number" step="0.001" min="0.001" placeholder="Qty *" value={formData.issued_qty} onChange={(e) => setFormData({ ...formData, issued_qty: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="UOM" value={formData.uom} onChange={(e) => setFormData({ ...formData, uom: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required type="number" step="0.01" min="0" placeholder="Rate (₹) *" value={formData.unit_rate} onChange={(e) => setFormData({ ...formData, unit_rate: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Purpose / Location (e.g. 2nd Floor Slab)" value={formData.purpose_or_location} onChange={(e) => setFormData({ ...formData, purpose_or_location: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input placeholder="Issued By (Store Keeper)" value={formData.issued_by} onChange={(e) => setFormData({ ...formData, issued_by: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex items-center justify-between rounded-md border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm">
                <span className="font-medium text-indigo-800">Total Issue Value:</span>
                <strong className="font-black text-indigo-950">{formatINR(totalVal)}</strong>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Issue Slip'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}