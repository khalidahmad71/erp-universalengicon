'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { FlaskConical, Plus, RefreshCw, Trash2, X, CheckCircle2, AlertTriangle } from 'lucide-react';

interface QmRow {
  id: string;
  test_no: string;
  test_date: string;
  project_site: string;
  grn_ref_no: string | null;
  test_type: string;
  material_or_element: string;
  sample_id: string | null;
  target_value: string | null;
  actual_value: string | null;
  result_status: string;
  tested_by: string | null;
}

const getNextTestNo = (rows: QmRow[]) => {
  const year = new Date().getFullYear();
  const prefix = `QM-${year}-`;
  let max = 0;
  rows.forEach((r) => {
    if (r.test_no?.startsWith(prefix)) {
      const n = parseInt(r.test_no.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  });
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

const INITIAL_FORM = {
  test_no: '',
  test_date: new Date().toISOString().split('T')[0],
  project_site: '',
  grn_ref_no: '',
  test_type: 'CONCRETE_CUBE_28D',
  material_or_element: '',
  sample_id: '',
  target_value: '',
  actual_value: '',
  result_status: 'PENDING',
  tested_by: '',
};

export default function QmPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<QmRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('qm_lab_tests')
      .select('*')
      .order('test_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as QmRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpen = () => {
    setFormData({ ...INITIAL_FORM, test_no: getNextTestNo(rows) });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await supabase.from('qm_lab_tests').insert([
      {
        test_no: formData.test_no.trim().toUpperCase() || getNextTestNo(rows),
        test_date: formData.test_date,
        project_site: formData.project_site.trim(),
        grn_ref_no: formData.grn_ref_no.trim().toUpperCase() || null,
        test_type: formData.test_type,
        material_or_element: formData.material_or_element.trim(),
        sample_id: formData.sample_id.trim() || null,
        target_value: formData.target_value.trim() || null,
        actual_value: formData.actual_value.trim() || null,
        result_status: formData.result_status,
        tested_by: formData.tested_by.trim() || null,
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

  const handleUpdateResult = async (id: string, status: 'PASS' | 'FAIL_NCR') => {
    const { error } = await supabase
      .from('qm_lab_tests')
      .update({ result_status: status })
      .eq('id', id);
    if (error) setErrorMsg(error.message);
    else loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this lab test record?')) return;
    await supabase.from('qm_lab_tests').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Quality Management &amp; Lab Test Register (SAP QM)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Concrete Cube Tests, Steel Tensile Tests &amp; GRN QC Hold Gate (auto-updates GRN payment eligibility).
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
            Log Test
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
                <th className="px-4 py-3">Test No / Date</th>
                <th className="px-4 py-3">Site / GRN Ref</th>
                <th className="px-4 py-3">Test Type</th>
                <th className="px-4 py-3">Element / Material</th>
                <th className="px-4 py-3">Target vs Actual</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No lab tests logged yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{r.test_no}</div>
                      <div className="text-xs text-slate-500">{r.test_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{r.project_site}</div>
                      {r.grn_ref_no && (
                        <div className="font-mono text-[11px] font-semibold text-indigo-700">
                          GRN: {r.grn_ref_no}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-indigo-700">{r.test_type}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.material_or_element}</div>
                      <div className="text-xs text-slate-500">{r.sample_id || ''}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {r.target_value || '—'} / <strong>{r.actual_value || '—'}</strong>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                          r.result_status === 'PASS'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : r.result_status === 'FAIL_NCR'
                            ? 'border-red-300 bg-red-50 text-red-700'
                            : 'border-amber-300 bg-amber-50 text-amber-700'
                        }`}
                      >
                        {r.result_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {r.result_status !== 'PASS' && (
                          <button
                            onClick={() => handleUpdateResult(r.id, 'PASS')}
                            title="Mark PASS (Release GRN QC Hold)"
                            className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Pass
                          </button>
                        )}
                        {r.result_status !== 'FAIL_NCR' && (
                          <button
                            onClick={() => handleUpdateResult(r.id, 'FAIL_NCR')}
                            title="Mark FAIL / NCR (Block GRN Payment)"
                            className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Fail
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Log Quality / Lab Test</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  readOnly
                  value={formData.test_no}
                  className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold"
                />
                <input
                  required
                  type="date"
                  value={formData.test_date}
                  onChange={(e) => setFormData({ ...formData, test_date: e.target.value })}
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
                  placeholder="Linked GRN No (Optional)"
                  value={formData.grn_ref_no}
                  onChange={(e) => setFormData({ ...formData, grn_ref_no: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
              <select
                value={formData.test_type}
                onChange={(e) => setFormData({ ...formData, test_type: e.target.value })}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="CONCRETE_CUBE_7D">CONCRETE_CUBE_7D</option>
                <option value="CONCRETE_CUBE_28D">CONCRETE_CUBE_28D</option>
                <option value="STEEL_TENSILE">STEEL_TENSILE</option>
                <option value="SAND_SIEVE">SAND_SIEVE</option>
                <option value="SOIL_COMPACTION">SOIL_COMPACTION</option>
                <option value="NCR_INSPECTION">NCR_INSPECTION</option>
              </select>
              <input
                required
                placeholder="Material / Structural Element (e.g. Slab M25)"
                value={formData.material_or_element}
                onChange={(e) => setFormData({ ...formData, material_or_element: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-3">
                <input
                  placeholder="Sample ID"
                  value={formData.sample_id}
                  onChange={(e) => setFormData({ ...formData, sample_id: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Target (e.g. 25 MPa)"
                  value={formData.target_value}
                  onChange={(e) => setFormData({ ...formData, target_value: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Actual (e.g. 27.4 MPa)"
                  value={formData.actual_value}
                  onChange={(e) => setFormData({ ...formData, actual_value: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={formData.result_status}
                  onChange={(e) => setFormData({ ...formData, result_status: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="PASS">PASS</option>
                  <option value="FAIL_NCR">FAIL_NCR</option>
                  <option value="HOLD">HOLD</option>
                </select>
                <input
                  placeholder="Tested By / Lab"
                  value={formData.tested_by}
                  onChange={(e) => setFormData({ ...formData, tested_by: e.target.value })}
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
                  {saving ? 'Saving...' : 'Save Test'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}