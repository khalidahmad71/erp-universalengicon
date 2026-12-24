'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { CalendarCheck, Plus, RefreshCw, Trash2, X } from 'lucide-react';

interface AttendanceRow {
  id: string;
  employee_code: string;
  employee_name: string;
  record_type: 'ATTENDANCE' | 'LEAVE';
  entry_date: string;
  attendance_status: string | null;
  leave_type: string | null;
  leave_days: number;
  site_project: string | null;
  approval_status: 'PENDING' | 'APPROVED' | 'REJECTED';
  remarks: string | null;
}

const INITIAL_FORM = {
  employee_code: '',
  employee_name: '',
  record_type: 'ATTENDANCE' as 'ATTENDANCE' | 'LEAVE',
  entry_date: new Date().toISOString().split('T')[0],
  attendance_status: 'PRESENT',
  leave_type: 'CL',
  leave_days: '1',
  site_project: '',
  approval_status: 'APPROVED' as 'PENDING' | 'APPROVED' | 'REJECTED',
  remarks: '',
};

export default function HrAttendancePage() {
  const supabase = createClient();
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('hr_attendance_leaves')
      .select('*')
      .order('entry_date', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as AttendanceRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const payload = {
      employee_code: formData.employee_code.trim().toUpperCase(),
      employee_name: formData.employee_name.trim(),
      record_type: formData.record_type,
      entry_date: formData.entry_date,
      attendance_status: formData.record_type === 'ATTENDANCE' ? formData.attendance_status : null,
      leave_type: formData.record_type === 'LEAVE' ? formData.leave_type : null,
      leave_days: formData.record_type === 'LEAVE' ? parseFloat(formData.leave_days) || 1 : 0,
      site_project: formData.site_project.trim() || null,
      approval_status: formData.approval_status,
      remarks: formData.remarks.trim() || null,
    };
    const { error } = await supabase.from('hr_attendance_leaves').insert([payload]);
    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setShowModal(false);
    setFormData(INITIAL_FORM);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this attendance/leave record?')) return;
    await supabase.from('hr_attendance_leaves').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Leave &amp; Attendance Management</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">Daily staff attendance, site presence, and CL/SL/EL leave approvals.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
            <Plus className="h-4 w-4" /> Add Entry
          </button>
        </div>
      </div>

      {errorMsg && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status / Leave</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Approval</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No attendance or leave records yet.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">{r.entry_date}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.employee_name}</div>
                      <div className="text-xs font-mono text-slate-500">{r.employee_code}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold">{r.record_type}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-blue-700">
                      {r.record_type === 'ATTENDANCE' ? r.attendance_status : `${r.leave_type} (${r.leave_days}d)`}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.site_project || 'HQ'}</td>
                    <td className="px-4 py-3">
                      <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{r.approval_status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleDelete(r.id)} className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>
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
              <h2 className="text-base font-semibold">Add Attendance / Leave</h2>
              <button onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Emp Code (UE-001)" value={formData.employee_code} onChange={(e) => setFormData({ ...formData, employee_code: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Employee Name" value={formData.employee_name} onChange={(e) => setFormData({ ...formData, employee_name: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={formData.record_type} onChange={(e) => setFormData({ ...formData, record_type: e.target.value as 'ATTENDANCE' | 'LEAVE' })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="ATTENDANCE">ATTENDANCE</option>
                  <option value="LEAVE">LEAVE</option>
                </select>
                <input required type="date" value={formData.entry_date} onChange={(e) => setFormData({ ...formData, entry_date: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              {formData.record_type === 'ATTENDANCE' ? (
                <select value={formData.attendance_status} onChange={(e) => setFormData({ ...formData, attendance_status: e.target.value })} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="PRESENT">PRESENT</option>
                  <option value="WORK_FROM_SITE">WORK_FROM_SITE</option>
                  <option value="HALF_DAY">HALF_DAY</option>
                  <option value="ABSENT">ABSENT</option>
                </select>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <select value={formData.leave_type} onChange={(e) => setFormData({ ...formData, leave_type: e.target.value })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="CL">CL (Casual Leave)</option>
                    <option value="SL">SL (Sick Leave)</option>
                    <option value="EL">EL (Earned Leave)</option>
                    <option value="LWP">LWP (Unpaid)</option>
                  </select>
                  <input type="number" step="0.5" min="0.5" value={formData.leave_days} onChange={(e) => setFormData({ ...formData, leave_days: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Site / Project" value={formData.site_project} onChange={(e) => setFormData({ ...formData, site_project: e.target.value })} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <select value={formData.approval_status} onChange={(e) => setFormData({ ...formData, approval_status: e.target.value as 'PENDING' | 'APPROVED' | 'REJECTED' })} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="APPROVED">APPROVED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}