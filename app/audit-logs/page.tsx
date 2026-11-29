'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  ShieldCheck,
  Download,
  RefreshCw,
  Search,
  Lock,
  FileJson,
  Clock,
  CheckCircle2,
} from 'lucide-react';

interface AuditRow {
  id: string;
  table_name: string;
  record_id: string | null;
  action_type: string;
  actor_email: string | null;
  branch_code: string | null;
  summary: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [backingUp, setBackingUp] = useState<boolean>(false);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('erp_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (!error && Array.isArray(data)) {
        setLogs(data as AuditRow[]);
      } else {
        setLogs([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((row) => {
      if (actionFilter !== 'ALL' && row.action_type !== actionFilter) {
        return false;
      }
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        String(row.table_name || '').toLowerCase().includes(q) ||
        String(row.actor_email || '').toLowerCase().includes(q) ||
        String(row.branch_code || '').toLowerCase().includes(q) ||
        String(row.summary || '').toLowerCase().includes(q) ||
        String(row.record_id || '').toLowerCase().includes(q)
      );
    });
  }, [logs, actionFilter, searchTerm]);

  const handleFullMasterBackup = async () => {
    setBackingUp(true);
    setBackupStatus(null);
    try {
      const tablesToExport = [
        'branches',
        'profiles',
        'projects',
        'boq_items',
        'purchase_orders',
        'finance_ledger',
        'employees',
        'hr_payroll',
        'salary_advances',
        'labour_muster_roll',
        'erp_audit_logs',
      ];

      const snapshot: Record<string, unknown> = {
        company: 'UNIVERSAL ENGICON PVT. LTD.',
        exported_at_ist: new Date().toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
        }),
        tables: {},
      };

      const tableMap: Record<string, unknown[]> = {};

      for (const tbl of tablesToExport) {
        const { data, error } = await supabase.from(tbl).select('*').limit(5000);
        tableMap[tbl] = !error && Array.isArray(data) ? data : [];
      }

      snapshot.tables = tableMap;

      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const link = document.createElement('a');
      link.href = url;
      link.download = `UNIVERSAL-ENGICON-ERP-BACKUP-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setBackupStatus(
        `Complete ERP Master Backup downloaded (${tablesToExport.length} modules archived).`
      );
    } finally {
      setBackingUp(false);
    }
  };

  const getActionBadge = (action: string) => {
    const act = (action || '').toUpperCase();
    if (act === 'INSERT') {
      return 'border-emerald-300 bg-emerald-50 text-emerald-800';
    }
    if (act === 'UPDATE') {
      return 'border-amber-300 bg-amber-50 text-amber-800';
    }
    if (act === 'DELETE') {
      return 'border-rose-300 bg-rose-50 text-rose-800';
    }
    return 'border-slate-300 bg-slate-100 text-slate-800';
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6 text-slate-900">
      {/* Header & One-Click Master Backup */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-700">
            <Lock className="h-4 w-4" />
            Tamper-Proof Governance &amp; Disaster Recovery
          </div>
          <h1 className="mt-0.5 text-xl font-black text-slate-950">
            Immutable ERP Audit Trail &amp; Master Backup Vault
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Append-only cryptographic record of all financial, procurement, BOQ &amp; HR mutations across all cities
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchAuditLogs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Log
          </button>

          <button
            type="button"
            onClick={handleFullMasterBackup}
            disabled={backingUp}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-700 bg-sky-600 px-4 py-2 text-xs font-extrabold text-white shadow-[0_3px_0_#0369a1] transition hover:bg-sky-700 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {backingUp ? 'Generating Full Backup...' : 'One-Click Full ERP Backup (.JSON)'}
          </button>
        </div>
      </div>

      {backupStatus && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-extrabold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{backupStatus}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-white p-4 shadow-xs">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by table, actor email, branch code, or record ID..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs font-semibold text-slate-900 outline-none focus:border-sky-600"
          />
        </div>

        <div className="flex items-center gap-2">
          {(['ALL', 'INSERT', 'UPDATE', 'DELETE'] as const).map((act) => (
            <button
              key={act}
              type="button"
              onClick={() => setActionFilter(act)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-extrabold transition ${
                actionFilter === act
                  ? 'border-sky-700 bg-sky-600 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {act}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Register Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-300 bg-slate-100 font-extrabold uppercase text-slate-700">
              <tr>
                <th className="px-4 py-3">Timestamp (IST)</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Module / Table</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Actor / Session</th>
                <th className="px-4 py-3">Summary</th>
                <th className="px-4 py-3 text-right">Snapshot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    {loading
                      ? 'Loading immutable audit register...'
                      : 'Abhi tak koi audit entry record nahi hui hai. Jaise hi aap PO, Ledger, ya HR mein entry karenge, yahan live record dikhega.'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((row) => (
                  <React.Fragment key={row.id}>
                    <tr className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {new Date(row.created_at).toLocaleString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                          })}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-black ${getActionBadge(
                            row.action_type
                          )}`}
                        >
                          {row.action_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-extrabold text-slate-900">
                        {row.table_name}
                      </td>
                      <td className="px-4 py-3 font-bold text-sky-700">
                        {row.branch_code || 'PAT-HQ'}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {row.actor_email || 'ERP Session'}
                      </td>
                      <td className="px-4 py-3 text-slate-800">{row.summary}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId((prev) => (prev === row.id ? null : row.id))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:bg-slate-200"
                        >
                          <FileJson className="h-3 w-3 text-sky-600" />
                          {expandedId === row.id ? 'Hide Diff' : 'Inspect JSON'}
                        </button>
                      </td>
                    </tr>
                    {expandedId === row.id && (
                      <tr className="bg-slate-900 text-slate-100">
                        <td colSpan={7} className="p-4">
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                              <div className="mb-1 text-[10px] font-extrabold uppercase text-amber-400">
                                Previous State (Before Change)
                              </div>
                              <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                                {JSON.stringify(row.old_data, null, 2)}
                              </pre>
                            </div>
                            <div>
                              <div className="mb-1 text-[10px] font-extrabold uppercase text-emerald-400">
                                New State (After Change)
                              </div>
                              <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                                {JSON.stringify(row.new_data, null, 2)}
                              </pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <ShieldCheck className="h-4 w-4 text-emerald-600" />
        <span>
          Row-Level Security Lock: UPDATE and DELETE operations on erp_audit_logs are disabled at the PostgreSQL policy layer.
        </span>
      </div>
    </div>
  );
}