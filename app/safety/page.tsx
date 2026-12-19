'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

interface SafetyLog {
  id: number;
  incident_type: string;
  severity_level: string;
  description: string;
  action_taken: string;
  reported_by: string;
  incident_date: string;
}

export default function SafetyModule() {
  const supabase = createClient();

  const [safetyLogs, setSafetyLogs] = useState<SafetyLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [incType, setIncType] = useState('Toolbox Talk Conducted');
  const [severity, setSeverity] = useState('Low');
  const [desc, setDesc] = useState('Scaffolding stability inspection and PPE compliance check before slab casting.');
  const [action, setAction] = useState('Checked all toe boards, safety nets, and harness anchor points.');
  const [reporter, setReporter] = useState('Safety Officer');
  const [incDate, setIncDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadSafetyLogs = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase
        .from('site_safety_incidents')
        .select('*')
        .order('incident_date', { ascending: false });

      if (error) throw error;
      setSafetyLogs((data as SafetyLog[]) || []);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to load safety logs from Supabase.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSafetyLogs();
  }, []);

  const handleAddSafetyLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    const payload = {
      incident_type: incType,
      severity_level: severity,
      description: desc,
      action_taken: action,
      reported_by: reporter,
      incident_date: incDate,
    };

    try {
      const { data, error } = await supabase
        .from('site_safety_incidents')
        .insert([payload])
        .select()
        .single();

      if (error) throw error;

      if (data) {
        setSafetyLogs((prev) => [data as SafetyLog, ...prev]);
      } else {
        await loadSafetyLogs();
      }
      setSuccessMsg('HSE safety log recorded successfully!');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error saving safety log.'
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
            Universal Engicon Pvt Ltd • HSE Control
          </span>
          <h2 className="mt-0.5 text-xl font-extrabold text-slate-900">
            Site Safety &amp; HSE Incident Register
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
        {/* Add Safety Log Form */}
        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <h3 className="mb-4 border-b border-slate-100 pb-2 text-base font-extrabold text-slate-900">
            Record Safety / HSE Log
          </h3>
          <form onSubmit={handleAddSafetyLog} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Incident / Activity Type
              </label>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs font-bold text-slate-800 focus:border-indigo-600 focus:outline-none"
                value={incType}
                onChange={(e) => setIncType(e.target.value)}
              >
                <option value="Toolbox Talk Conducted">Toolbox Talk Conducted</option>
                <option value="Near Miss">Near Miss</option>
                <option value="First Aid Case">First Aid Case</option>
                <option value="Lost Time Injury">Lost Time Injury</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Severity Level
                </label>
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs font-bold text-slate-800 focus:border-indigo-600 focus:outline-none"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Incident Date
                </label>
                <input
                  type="date"
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-xs font-bold text-slate-800 focus:border-indigo-600 focus:outline-none"
                  value={incDate}
                  onChange={(e) => setIncDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Description
              </label>
              <textarea
                className="h-20 w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-xs font-medium text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Corrective Action Taken
              </label>
              <textarea
                className="h-20 w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-xs font-medium text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
                value={action}
                onChange={(e) => setAction(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Reported By
              </label>
              <input
                type="text"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-xs font-bold text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
                value={reporter}
                onChange={(e) => setReporter(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full rounded-xl bg-indigo-700 py-3 text-xs font-extrabold tracking-wider text-white uppercase shadow-sm transition hover:bg-slate-900 disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? 'Saving...' : '🛡️ Record Safety Log'}
            </button>
          </form>
        </div>

        {/* Master Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-2">
          <div className="bg-slate-900 px-5 py-3.5 text-xs font-bold tracking-wider text-white uppercase">
            Universal Engicon Pvt Ltd — HSE &amp; Safety Register
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Event &amp; Description</th>
                  <th className="px-4 py-3">Corrective Action</th>
                  <th className="px-4 py-3 text-center">Severity</th>
                  <th className="px-4 py-3 text-center">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs font-semibold text-slate-400">
                      Loading HSE logs...
                    </td>
                  </tr>
                ) : safetyLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs font-semibold text-slate-400">
                      No safety logs recorded yet. Add your first entry from the form.
                    </td>
                  </tr>
                ) : (
                  safetyLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <span className="block font-bold text-slate-900">
                          {log.incident_type}
                        </span>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {log.description}
                        </p>
                        <span className="text-[10px] font-medium text-slate-400">
                          By: {log.reported_by}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {log.action_taken}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            log.severity_level === 'Critical'
                              ? 'bg-rose-100 text-rose-800'
                              : log.severity_level === 'Medium'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-teal-100 text-teal-800'
                          }`}
                        >
                          {log.severity_level}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center font-mono text-xs text-slate-600">
                        {log.incident_date}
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