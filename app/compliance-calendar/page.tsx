"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  CalendarCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
  ShieldCheck,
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

interface ComplianceRecord {
  id: string;
  title: string;
  category: string;
  division: string | null;
  project_id: number | null;
  project_name: string | null;
  authority_name: string | null;
  frequency: string;
  due_date: string;
  filed_date: string | null;
  filing_ref_no: string | null;
  responsible_person: string | null;
  penalty_risk: string | null;
  status: string;
  remarks: string | null;
  created_at?: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  RERA: "RERA (QPR / Form 5)",
  GST: "GST (GSTR-1 / 3B)",
  TDS: "TDS (24Q / 26Q)",
  LABOUR_BOCW: "Labour / BOCW Cess",
  NOC_ENV: "Fire / Pollution / NOC",
  MCA_ROC: "MCA / ROC Filing",
  INSURANCE: "CAR / WC Policy",
};

export default function ComplianceCalendarPage() {
  const [records, setRecords] = useState<ComplianceRecord[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "OVERDUE" | "DUE_SOON" | "UPCOMING" | "FILED">("ALL");
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    title: "",
    category: "RERA",
    division: "Real Estate",
    project_id: "",
    authority_name: "RERA Bihar",
    frequency: "QUARTERLY",
    due_date: todayStr,
    responsible_person: "",
    penalty_risk: "",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [compRes, projRes] = await Promise.all([
        supabase
          .from("compliance_calendar")
          .select("*")
          .order("due_date", { ascending: true })
          .order("created_at", { ascending: false }),
        supabase.from("projects").select("*").order("id", { ascending: true }),
      ]);

      if (compRes.error) setErrorMsg(compRes.error.message);
      else setRecords((compRes.data as ComplianceRecord[]) || []);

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

  const enrichedRecords = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return records.map((r) => {
      let computedStatus: "OVERDUE" | "DUE_SOON" | "UPCOMING" | "FILED" = "UPCOMING";
      let daysDiff = 0;

      if (r.status === "FILED") {
        computedStatus = "FILED";
      } else if (r.due_date) {
        const due = new Date(r.due_date);
        due.setHours(0, 0, 0, 0);
        daysDiff = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysDiff < 0) {
          computedStatus = "OVERDUE";
        } else if (daysDiff <= 15) {
          computedStatus = "DUE_SOON";
        }
      }

      return {
        ...r,
        computedStatus,
        daysDiff,
      };
    });
  }, [records]);

  const filteredRecords = useMemo(() => {
    return enrichedRecords.filter((r) => {
      if (filterStatus !== "ALL" && r.computedStatus !== filterStatus) return false;
      if (filterCategory !== "ALL" && r.category !== filterCategory) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.title?.toLowerCase().includes(q) ||
        r.project_name?.toLowerCase().includes(q) ||
        r.authority_name?.toLowerCase().includes(q) ||
        r.responsible_person?.toLowerCase().includes(q) ||
        r.filing_ref_no?.toLowerCase().includes(q)
      );
    });
  }, [enrichedRecords, filterStatus, filterCategory, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.title.trim() || !form.due_date) {
      setErrorMsg("Compliance Title aur Due Date zaroori hai.");
      return;
    }

    const selectedProj = projects.find((p) => String(p.id) === form.project_id);
    const projLabel = selectedProj
      ? selectedProj.project_name || selectedProj.name || `Project #${selectedProj.id}`
      : "Corporate / All Sites";

    setSubmitting(true);
    const { error } = await supabase.from("compliance_calendar").insert([
      {
        title: form.title.trim(),
        category: form.category,
        division: form.division,
        project_id: form.project_id ? Number(form.project_id) : null,
        project_name: projLabel,
        authority_name: form.authority_name.trim() || null,
        frequency: form.frequency,
        due_date: form.due_date,
        responsible_person: form.responsible_person.trim() || null,
        penalty_risk: form.penalty_risk.trim() || null,
        status: "PENDING",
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
      title: "",
      category: "RERA",
      division: "Real Estate",
      project_id: "",
      authority_name: "RERA Bihar",
      frequency: "QUARTERLY",
      due_date: todayStr,
      responsible_person: "",
      penalty_risk: "",
      remarks: "",
    });
    fetchData();
  };

  const handleMarkFiled = async (id: string) => {
    const refNo = window.prompt("Enter Acknowledgement / ARN / Filing Ref No (Optional):") || "";
    const { error } = await supabase
      .from("compliance_calendar")
      .update({
        status: "FILED",
        filed_date: new Date().toISOString().split("T")[0],
        filing_ref_no: refNo.trim() || null,
      })
      .eq("id", id);
    if (!error) fetchData();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("compliance_calendar").delete().eq("id", id);
    if (!error) fetchData();
  };

  const overdueCount = enrichedRecords.filter((r) => r.computedStatus === "OVERDUE").length;
  const dueSoonCount = enrichedRecords.filter((r) => r.computedStatus === "DUE_SOON").length;
  const upcomingCount = enrichedRecords.filter((r) => r.computedStatus === "UPCOMING").length;
  const filedCount = enrichedRecords.filter((r) => r.computedStatus === "FILED").length;

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Legal, RERA &amp; Statutory Compliance Calendar — Filing Status Report
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            RERA &amp; Statutory Compliance Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            RERA QPR / Form 5, GST, TDS, Labour License, BOCW Cess &amp; NOC Renewal Deadlines
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchData}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print A4
          </button>

          <button
            onClick={() => {
              setErrorMsg(null);
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Add Compliance Task
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
            <span>Overdue Filings</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{overdueCount}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
            <span>Due Soon (&le;15 Days)</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{dueSoonCount}</p>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-sky-700">
            <span>Upcoming Scheduled</span>
            <CalendarCheck className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-sky-700">{upcomingCount}</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Filed / Compliant</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{filedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search title, project, authority..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-56 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "OVERDUE", "DUE_SOON", "UPCOMING", "FILED"] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                filterStatus === st
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 print:hidden">
          {errorMsg}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Due Date</th>
              <th className="px-4 py-3">Compliance Task &amp; Authority</th>
              <th className="px-4 py-3">Category / Freq</th>
              <th className="px-4 py-3">Project &amp; Owner</th>
              <th className="px-4 py-3">Status / Ref</th>
              <th className="px-4 py-3 text-center print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Loading compliance calendar...
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No compliance tasks scheduled yet. Click &quot;Add Compliance Task&quot; to begin.
                </td>
              </tr>
            ) : (
              filteredRecords.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3">
                    <div
                      className={`font-semibold ${
                        row.computedStatus === "OVERDUE" ? "text-rose-700" : "text-slate-900"
                      }`}
                    >
                      {row.due_date}
                    </div>
                    {row.computedStatus === "OVERDUE" && (
                      <div className="text-[11px] font-bold text-rose-600">
                        {Math.abs(row.daysDiff)}d overdue
                      </div>
                    )}
                    {row.computedStatus === "DUE_SOON" && (
                      <div className="text-[11px] font-semibold text-amber-600">
                        In {row.daysDiff} days
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{row.title}</div>
                    <div className="text-xs text-slate-500">
                      {row.authority_name || "Statutory Authority"}
                      {row.penalty_risk ? ` • Risk: ${row.penalty_risk}` : ""}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">
                    <div className="font-semibold text-teal-700">
                      {CATEGORY_LABELS[row.category] || row.category}
                    </div>
                    <div className="text-slate-500">{row.frequency}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div className="font-medium text-slate-800">{row.project_name || "Corporate"}</div>
                    <div className="text-slate-500">Owner: {row.responsible_person || "—"}</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {row.computedStatus === "FILED" ? (
                      <div>
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          FILED ({row.filed_date})
                        </span>
                        {row.filing_ref_no && (
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                            Ref: {row.filing_ref_no}
                          </div>
                        )}
                      </div>
                    ) : row.computedStatus === "OVERDUE" ? (
                      <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                        OVERDUE
                      </span>
                    ) : row.computedStatus === "DUE_SOON" ? (
                      <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                        DUE SOON
                      </span>
                    ) : (
                      <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700">
                        UPCOMING
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-center print:hidden">
                    <div className="flex items-center justify-center gap-1.5">
                      {row.computedStatus !== "FILED" && (
                        <button
                          onClick={() => handleMarkFiled(row.id)}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Filed
                        </button>
                      )}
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

      {/* Print-Only Signature Block */}
      <div className="hidden print:grid mt-16 grid-cols-3 gap-8 text-center text-xs text-slate-800">
        <div className="border-t border-slate-800 pt-2 font-semibold">Compliance / Legal Officer</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Finance Head</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Managing Director</div>
      </div>

      {/* Modal: Add Compliance Task */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Add RERA / Statutory Compliance Deadline
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Compliance Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q3 RERA Quarterly Progress Report (QPR) / GSTR-3B"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Frequency
                  </label>
                  <select
                    value={form.frequency}
                    onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="HALF_YEARLY">Half-Yearly</option>
                    <option value="ANNUAL">Annual</option>
                    <option value="ONE_TIME">One-Time Renewal</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-teal-700">
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="w-full rounded-lg border border-teal-400 px-3 py-2 text-sm font-semibold focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Linked Project
                  </label>
                  <select
                    value={form.project_id}
                    onChange={(e) => setForm({ ...form, project_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  >
                    <option value="">Corporate / All Sites</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.project_name || p.name || `Project #${p.id}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Authority / Portal
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. RERA Bihar / GST Portal / Labour Dept"
                    value={form.authority_name}
                    onChange={(e) => setForm({ ...form, authority_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Responsible Owner
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. CA / Finance Head / Legal"
                    value={form.responsible_person}
                    onChange={(e) => setForm({ ...form, responsible_person: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Late Penalty Risk (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ₹50/day or 5% of project cost"
                    value={form.penalty_risk}
                    onChange={(e) => setForm({ ...form, penalty_risk: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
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
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Save Compliance Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}