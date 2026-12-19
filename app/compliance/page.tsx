'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

interface ComplianceRecord {
  id: number;
  inspection_type: string;
  batch_or_ref_no: string;
  test_result_status: string;
  inspector_name: string;
  inspection_date: string;
}

export default function ComplianceModule() {
  const supabase = createClient();

  const [records, setRecords] = useState<ComplianceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspType, setInspType] = useState('Concrete Cube Compressive Test (M30 - 7 Days)');
  const [refNo, setRefNo] = useState('CUBE-BATCH-501');
  const [status, setStatus] = useState('Passed');
  const [inspector, setInspector] = useState('Er. Rakesh Ranjan');
  const [inspDate, setInspDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadRecords = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase
        .from('site_quality_compliance')
        .select('*')
        .order('inspection_date', { ascending: false });

      if (error) throw error;
      setRecords((data as ComplianceRecord[]) || []);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to load QC compliance records from Supabase.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    const payload = {
      inspection_type: inspType,
      batch_or_ref_no: refNo,
      test_result_status: status,
      inspector_name: inspector,
      inspection_date: inspDate,
    };

    try {
      const { data, error } = await supabase
        .from('site_quality_compliance')
        .insert([payload])
        .select()
        .single();

      if (error) throw error;

      if (data) {
        setRecords((prev) => [data as ComplianceRecord, ...prev]);
      } else {
        await loadRecords();
      }
      setSuccessMsg('Quality & compliance record added successfully!');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error saving QC compliance record.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] p-6 pb-20 text-slate-900 lg:p-8">
      {/* Top Header */}
      <div className="mx-auto mb-6 flex max-w-6xl items-center justify-between rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div>
          <span className="text-[11px] font-bold tracking-[0.14em] text-indigo-600 uppercase">
            Universal Engicon Pvt Ltd • QA/QC Control
          </span>
          <h2 className="mt-0.5 text-xl font-extrabold text-slate-900">
            Quality Control (QC) &amp; Site Compliance
          </h2>
        </div>
        <Link
          href="/"
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
        >
          ← Command Center
        </Link>
      </div>

      {successMsg && (
        <div className="mx-auto mb-5 max-w-6xl rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-center text-sm font-bold text-teal-800">
          ✓ {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="mx-auto mb-5 max-w-6xl rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-center text-sm font-bold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Form & Table Container */}
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Add Record Form */}
        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <h3 className="mb-4 border-b border-slate-100 pb-2 text-base font-extrabold text-slate-900">
            Add QC Test / Audit Log
          </h3>
          <form onSubmit={handleAddRecord} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Inspection / Test Type
              </label>
              <input
                type="text"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-xs font-bold text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
                value={inspType}
                onChange={(e) => setInspType(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Batch / Reference No.
              </label>
              <input
                type="text"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs font-bold text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Test Result Status
              </label>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs font-bold text-slate-800 focus:border-indigo-600 focus:outline-none"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="Passed">Passed</option>
                <option value="Pending Re-Test">Pending Re-Test</option>
                <option value="Non-Conformance">Non-Conformance</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Inspector / Authority
              </label>
              <input
                type="text"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-xs font-bold text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
                value={inspector}
                onChange={(e) => setInspector(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Inspection Date
              </label>
              <input
                type="date"
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs font-bold text-slate-800 focus:border-indigo-600 focus:outline-none"
                value={inspDate}
                onChange={(e) => setInspDate(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full rounded-xl bg-indigo-700 py-3 text-xs font-extrabold tracking-wider text-white uppercase shadow-sm transition hover:bg-slate-900 disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? 'Saving...' : '+ Save QC Compliance Record'}
            </button>
          </form>
        </div>

        {/* Master Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-2">
          <div className="bg-slate-900 px-5 py-3.5 text-xs font-bold tracking-wider text-white uppercase">
            Universal Engicon Pvt Ltd — Quality &amp; Compliance Register
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Inspection Type &amp; Ref</th>
                  <th className="px-4 py-3">Inspector</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs font-semibold text-slate-400">
                      Loading QC compliance records...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs font-semibold text-slate-400">
                      No QC records yet. Add your first test or audit log from the form.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <span className="block font-bold text-slate-900">
                          {r.inspection_type}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {r.batch_or_ref_no}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {r.inspector_name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                        {r.inspection_date}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            r.test_result_status === 'Passed'
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {r.test_result_status}
                        </span>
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