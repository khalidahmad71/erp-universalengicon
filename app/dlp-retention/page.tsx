"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  BadgeIndianRupee,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
  CalendarClock,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface ProjectOption {
  id: number;
  name?: string;
  project_name?: string;
}

interface DlpRetentionRecord {
  id: string;
  project_id: number | null;
  project_name: string | null;
  contractor_name: string;
  work_order_no: string | null;
  ra_bill_ref: string | null;
  gross_bill_value: number;
  retention_pct: number;
  retention_amount: number;
  mob_advance_recovered: number;
  completion_date: string;
  dlp_months: number;
  dlp_end_date: string;
  defect_clearance_status: string;
  release_status: string;
  released_date: string | null;
  remarks: string | null;
  created_at?: string;
}

function addMonths(dateStr: string, months: number): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split("T")[0];
}

export default function DlpRetentionPage() {
  const [records, setRecords] = useState<DlpRetentionRecord[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "HELD" | "DUE" | "RELEASED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<DlpRetentionRecord | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    project_id: "",
    contractor_name: "",
    work_order_no: "",
    ra_bill_ref: "",
    gross_bill_value: "",
    retention_pct: "5",
    mob_advance_recovered: "0",
    completion_date: todayStr,
    dlp_months: "12",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [dlpRes, projRes] = await Promise.all([
        supabase
          .from("dlp_retention_tracker")
          .select("*")
          .order("dlp_end_date", { ascending: true })
          .order("created_at", { ascending: false }),
        supabase.from("projects").select("*").order("id", { ascending: true }),
      ]);

      if (dlpRes.error) setErrorMsg(dlpRes.error.message);
      else setRecords((dlpRes.data as DlpRetentionRecord[]) || []);

      if (!projRes.error && projRes.data) {
        setProjects(projRes.data as ProjectOption[]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const computedRetention = useMemo(() => {
    const gross = Number(form.gross_bill_value) || 0;
    const pct = Number(form.retention_pct) || 0;
    return Number(((gross * pct) / 100).toFixed(2));
  }, [form.gross_bill_value, form.retention_pct]);

  const computedDlpEnd = useMemo(() => {
    return addMonths(form.completion_date, Number(form.dlp_months) || 12);
  }, [form.completion_date, form.dlp_months]);

  const enrichedRecords = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return records.map((r) => {
      let computedStatus: "HELD" | "DUE" | "RELEASED" = "HELD";
      let daysRemaining = 0;

      if (r.release_status === "RELEASED") {
        computedStatus = "RELEASED";
      } else if (r.dlp_end_date) {
        const end = new Date(r.dlp_end_date);
        end.setHours(0, 0, 0, 0);
        daysRemaining = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysRemaining <= 0) {
          computedStatus = "DUE";
        }
      }

      return {
        ...r,
        computedStatus,
        daysRemaining,
        expiringSoon: computedStatus === "HELD" && daysRemaining > 0 && daysRemaining <= 30,
      };
    });
  }, [records]);

  const filteredRecords = useMemo(() => {
    return enrichedRecords.filter((r) => {
      if (filterStatus !== "ALL" && r.computedStatus !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.contractor_name?.toLowerCase().includes(q) ||
        r.project_name?.toLowerCase().includes(q) ||
        r.work_order_no?.toLowerCase().includes(q) ||
        r.ra_bill_ref?.toLowerCase().includes(q)
      );
    });
  }, [enrichedRecords, filterStatus, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.contractor_name.trim() || computedRetention <= 0 || !computedDlpEnd) {
      setErrorMsg("Contractor Name, Gross Bill Value aur Completion Date zaroori hai.");
      return;
    }

    const selectedProj = projects.find((p) => String(p.id) === form.project_id);
    const projLabel = selectedProj
      ? selectedProj.project_name || selectedProj.name || `Project #${selectedProj.id}`
      : "Corporate / General";

    setSubmitting(true);
    const { error } = await supabase.from("dlp_retention_tracker").insert([
      {
        project_id: form.project_id ? Number(form.project_id) : null,
        project_name: projLabel,
        contractor_name: form.contractor_name.trim(),
        work_order_no: form.work_order_no.trim() || null,
        ra_bill_ref: form.ra_bill_ref.trim() || null,
        gross_bill_value: Number(form.gross_bill_value) || 0,
        retention_pct: Number(form.retention_pct) || 5,
        retention_amount: computedRetention,
        mob_advance_recovered: Number(form.mob_advance_recovered) || 0,
        completion_date: form.completion_date,
        dlp_months: Number(form.dlp_months) || 12,
        dlp_end_date: computedDlpEnd,
        defect_clearance_status: "PENDING",
        release_status: "HELD",
        remarks: form.remarks.trim() || null,
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setShowModal(false);
    setForm({
      project_id: "",
      contractor_name: "",
      work_order_no: "",
      ra_bill_ref: "",
      gross_bill_value: "",
      retention_pct: "5",
      mob_advance_recovered: "0",
      completion_date: todayStr,
      dlp_months: "12",
      remarks: "",
    });
    fetchData();
  };

  const handleDefectStatus = async (id: string, nextStatus: string) => {
    const { error } = await supabase
      .from("dlp_retention_tracker")
      .update({ defect_clearance_status: nextStatus })
      .eq("id", id);
    if (!error) fetchData();
  };

  const handleReleaseRetention = async (id: string) => {
    const { error } = await supabase
      .from("dlp_retention_tracker")
      .update({
        release_status: "RELEASED",
        defect_clearance_status: "CLEARED",
        released_date: new Date().toISOString().split("T")[0],
      })
      .eq("id", id);
    if (!error) fetchData();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("dlp_retention_tracker").delete().eq("id", id);
    if (!error) fetchData();
  };

  const handlePrintCert = (rec: DlpRetentionRecord) => {
    setPrintRecord(rec);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const totalHeld = enrichedRecords
    .filter((r) => r.computedStatus !== "RELEASED")
    .reduce((sum, r) => sum + (Number(r.retention_amount) || 0), 0);

  const dueForReleaseTotal = enrichedRecords
    .filter((r) => r.computedStatus === "DUE")
    .reduce((sum, r) => sum + (Number(r.retention_amount) || 0), 0);

  const dueCount = enrichedRecords.filter((r) => r.computedStatus === "DUE").length;

  const totalReleased = enrichedRecords
    .filter((r) => r.computedStatus === "RELEASED")
    .reduce((sum, r) => sum + (Number(r.retention_amount) || 0), 0);

  return (
    <div className="space-y-6">
      {/* A4 Printable Retention Release Certificate */}
      {printRecord && (
        <div className="hidden print:block p-6 text-slate-900">
          <div className="border-b-2 border-slate-900 pb-4 text-center">
            <h1 className="text-2xl font-bold tracking-wide">UNIVERSAL ENGICON PVT LTD</h1>
            <p className="text-xs text-slate-600">
              EPC Infrastructure, Civil Construction &amp; Real Estate Development
            </p>
            <h2 className="mt-2 inline-block border border-slate-800 px-4 py-1 text-sm font-bold uppercase">
              DLP Completion &amp; Retention Money Release Certificate
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p><strong>Contractor / Agency:</strong> {printRecord.contractor_name}</p>
              <p><strong>Project / Site:</strong> {printRecord.project_name || "—"}</p>
              <p><strong>Work Order No:</strong> {printRecord.work_order_no || "—"}</p>
            </div>
            <div>
              <p><strong>RA Bill Ref:</strong> {printRecord.ra_bill_ref || "—"}</p>
              <p><strong>Work Completion Date:</strong> {printRecord.completion_date}</p>
              <p><strong>DLP Expiry Date ({printRecord.dlp_months}M):</strong> {printRecord.dlp_end_date}</p>
            </div>
          </div>

          <table className="mt-6 w-full border-collapse border border-slate-800 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-3 py-2 text-left">Particulars</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-800 px-3 py-2">Certified Gross Bill Value</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printRecord.gross_bill_value || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-2">
                  Retention Money Held ({printRecord.retention_pct}%)
                </td>
                <td className="border border-slate-800 px-3 py-2 text-right font-bold">
                  ₹{Number(printRecord.retention_amount || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-2">Mobilization Advance Recovered</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printRecord.mob_advance_recovered || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="border border-slate-800 px-3 py-2">
                  Defect Clearance: {printRecord.defect_clearance_status} | Status: {printRecord.release_status}
                </td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  Release: ₹{Number(printRecord.retention_amount || 0).toLocaleString("en-IN")}
                </td>
              </tr>
            </tbody>
          </table>

          <p className="mt-4 text-xs text-slate-700">
            <strong>Site Inspection / Remarks:</strong> {printRecord.remarks || "No pending defects observed during Defect Liability Period."}
          </p>

          <div className="mt-16 grid grid-cols-3 gap-6 text-center text-xs">
            <div className="border-t border-slate-800 pt-2 font-semibold">Project Manager (Defect Clearance)</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Finance Head (Verification)</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Managing Director (Release Approval)</div>
          </div>
        </div>
      )}

      {/* Main Screen UI */}
      <div className="space-y-6 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              DLP &amp; Retention Release Tracker
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Contractor Retention Money (5%/10%), Defect Liability Period Monitoring &amp; Release Certificates
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchData}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              onClick={() => {
                setErrorMsg(null);
                setShowModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800"
            >
              <Plus className="h-4 w-4" />
              Log Retention / DLP
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total Retention Held</span>
              <ShieldCheck className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              ₹{totalHeld.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
              <span>Due For Release ({dueCount})</span>
              <CalendarClock className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-700">
              ₹{dueForReleaseTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
              <span>Total Released</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700">
              ₹{totalReleased.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Tracked Contracts</span>
              <BadgeIndianRupee className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{records.length}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search contractor, WO, RA bill, site..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {(["ALL", "HELD", "DUE", "RELEASED"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  filterStatus === st
                    ? "bg-sky-700 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Contractor &amp; Project</th>
                <th className="px-4 py-3">WO / RA Bill Ref</th>
                <th className="px-4 py-3 text-right">Retention Held (₹)</th>
                <th className="px-4 py-3">DLP Period &amp; End Date</th>
                <th className="px-4 py-3">Defect Clearance</th>
                <th className="px-4 py-3">Release Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading DLP &amp; Retention tracker...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No retention records logged yet.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{row.contractor_name}</div>
                      <div className="text-xs text-slate-500">{row.project_name || "Corporate"}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div className="font-mono font-semibold text-slate-800">{row.work_order_no || "—"}</div>
                      <div className="text-slate-400">RA: {row.ra_bill_ref || "—"}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="font-bold text-slate-900">
                        ₹{Number(row.retention_amount || 0).toLocaleString("en-IN")}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.retention_pct}% of ₹{Number(row.gross_bill_value || 0).toLocaleString("en-IN")}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      <div className="font-semibold text-slate-800">
                        Ends: {row.dlp_end_date} ({row.dlp_months}M)
                      </div>
                      {row.expiringSoon && (
                        <div className="text-amber-600 font-semibold">
                          In {row.daysRemaining} days
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.defect_clearance_status}
                        onChange={(e) => handleDefectStatus(row.id, e.target.value)}
                        disabled={row.computedStatus === "RELEASED"}
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                          row.defect_clearance_status === "CLEARED"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : row.defect_clearance_status === "DEFECTS_NOTED"
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="CLEARED">CLEARED</option>
                        <option value="DEFECTS_NOTED">DEFECTS NOTED</option>
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.computedStatus === "RELEASED" ? (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          RELEASED
                        </span>
                      ) : row.computedStatus === "DUE" ? (
                        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                          DUE FOR RELEASE
                        </span>
                      ) : (
                        <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700">
                          HELD (ACTIVE DLP)
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {row.computedStatus !== "RELEASED" && (
                          <button
                            onClick={() => handleReleaseRetention(row.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Release
                          </button>
                        )}
                        <button
                          onClick={() => handlePrintCert(row)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <Printer className="h-3 w-3" />
                          Cert
                        </button>
                        <button
                          onClick={() => handleDelete(row.id)}
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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

      {/* Modal: Log Retention / DLP */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Log Contractor Retention &amp; DLP Record
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Contractor / Agency Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Apex Civil & Infra Works"
                    value={form.contractor_name}
                    onChange={(e) => setForm({ ...form, contractor_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Linked Project
                  </label>
                  <select
                    value={form.project_id}
                    onChange={(e) => setForm({ ...form, project_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">Corporate / General</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.project_name || p.name || `Project #${p.id}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Work Order No
                  </label>
                  <input
                    type="text"
                    placeholder="WO-26-014"
                    value={form.work_order_no}
                    onChange={(e) => setForm({ ...form, work_order_no: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    RA Bill Reference
                  </label>
                  <input
                    type="text"
                    placeholder="RA-04 / Final Bill"
                    value={form.ra_bill_ref}
                    onChange={(e) => setForm({ ...form, ra_bill_ref: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-sky-100 bg-sky-50/50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Gross Bill (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.gross_bill_value}
                    onChange={(e) => setForm({ ...form, gross_bill_value: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Retention %
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.retention_pct}
                    onChange={(e) => setForm({ ...form, retention_pct: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-sky-700">
                    Retention (Auto)
                  </label>
                  <div className="rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-sm font-bold text-sky-800">
                    ₹{computedRetention.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Completion Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.completion_date}
                    onChange={(e) => setForm({ ...form, completion_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    DLP Period
                  </label>
                  <select
                    value={form.dlp_months}
                    onChange={(e) => setForm({ ...form, dlp_months: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="6">6 Months</option>
                    <option value="12">12 Months</option>
                    <option value="24">24 Months</option>
                    <option value="36">36 Months</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    DLP End (Auto)
                  </label>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800">
                    {computedDlpEnd || "—"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Mob. Advance Recovered (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.mob_advance_recovered}
                    onChange={(e) => setForm({ ...form, mob_advance_recovered: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="Completion certificate / site notes"
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Save Retention Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}