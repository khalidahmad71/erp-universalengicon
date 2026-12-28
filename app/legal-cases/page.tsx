"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Scale,
  CalendarClock,
  BadgeIndianRupee,
  AlertTriangle,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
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

interface LegalCase {
  id: string;
  case_number: string;
  case_type: string;
  court_or_forum: string;
  project_id: number | null;
  project_name: string | null;
  opposite_party: string;
  advocate_name: string | null;
  claim_amount: number;
  legal_fees_paid: number;
  next_hearing_date: string | null;
  status: string;
  remarks: string | null;
  created_at?: string;
}

const CASE_TYPES: Record<string, string> = {
  RERA_COMPLAINT: "RERA Complaint",
  EPC_ARBITRATION: "EPC Arbitration",
  LAND_DISPUTE: "Land / Title Dispute",
  LABOUR_LEGAL: "Labour / Industrial",
  RECOVERY_SUIT: "Recovery / NI Act 138",
};

export default function LegalCasesPage() {
  const [cases, setCases] = useState<LegalCase[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "OPEN" | "STAYED" | "CLOSED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    case_number: "",
    case_type: "RERA_COMPLAINT",
    court_or_forum: "",
    project_id: "",
    opposite_party: "",
    advocate_name: "",
    claim_amount: "0",
    legal_fees_paid: "0",
    next_hearing_date: "",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [caseRes, projRes] = await Promise.all([
        supabase
          .from("legal_cases")
          .select("*")
          .order("next_hearing_date", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: false }),
        supabase.from("projects").select("*").order("id", { ascending: true }),
      ]);

      if (caseRes.error) setErrorMsg(caseRes.error.message);
      else setCases((caseRes.data as LegalCase[]) || []);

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

  const enrichedCases = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return cases.map((c) => {
      let hearingSoon = false;
      let daysToHearing: number | null = null;
      if (c.status === "OPEN" && c.next_hearing_date) {
        const dt = new Date(c.next_hearing_date);
        dt.setHours(0, 0, 0, 0);
        daysToHearing = Math.ceil((dt.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysToHearing >= 0 && daysToHearing <= 7) hearingSoon = true;
      }
      return { ...c, hearingSoon, daysToHearing };
    });
  }, [cases]);

  const filteredCases = useMemo(() => {
    return enrichedCases.filter((c) => {
      if (filterStatus !== "ALL") {
        if (filterStatus === "CLOSED" && c.status !== "CLOSED" && c.status !== "DISMISSED") return false;
        if (filterStatus !== "CLOSED" && c.status !== filterStatus) return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.case_number?.toLowerCase().includes(q) ||
        c.opposite_party?.toLowerCase().includes(q) ||
        c.court_or_forum?.toLowerCase().includes(q) ||
        c.advocate_name?.toLowerCase().includes(q) ||
        c.project_name?.toLowerCase().includes(q)
      );
    });
  }, [enrichedCases, filterStatus, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.case_number.trim() || !form.court_or_forum.trim() || !form.opposite_party.trim()) {
      setErrorMsg("Case Number, Court/Forum aur Opposite Party zaroori hai.");
      return;
    }

    const selectedProj = projects.find((p) => String(p.id) === form.project_id);
    const projLabel = selectedProj
      ? selectedProj.project_name || selectedProj.name || `Project #${selectedProj.id}`
      : "Corporate / General";

    setSubmitting(true);
    const { error } = await supabase.from("legal_cases").insert([
      {
        case_number: form.case_number.trim().toUpperCase(),
        case_type: form.case_type,
        court_or_forum: form.court_or_forum.trim(),
        project_id: form.project_id ? Number(form.project_id) : null,
        project_name: projLabel,
        opposite_party: form.opposite_party.trim(),
        advocate_name: form.advocate_name.trim() || null,
        claim_amount: Number(form.claim_amount) || 0,
        legal_fees_paid: Number(form.legal_fees_paid) || 0,
        next_hearing_date: form.next_hearing_date || null,
        status: "OPEN",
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
      case_number: "",
      case_type: "RERA_COMPLAINT",
      court_or_forum: "",
      project_id: "",
      opposite_party: "",
      advocate_name: "",
      claim_amount: "0",
      legal_fees_paid: "0",
      next_hearing_date: "",
      remarks: "",
    });
    fetchData();
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    const { error } = await supabase.from("legal_cases").update({ status: nextStatus }).eq("id", id);
    if (!error) fetchData();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("legal_cases").delete().eq("id", id);
    if (!error) fetchData();
  };

  const openCount = cases.filter((c) => c.status === "OPEN").length;
  const hearingsSoonCount = enrichedCases.filter((c) => c.hearingSoon).length;
  const totalExposure = cases
    .filter((c) => c.status === "OPEN" || c.status === "STAYED")
    .reduce((s, c) => s + (Number(c.claim_amount) || 0), 0);
  const totalFees = cases.reduce((s, c) => s + (Number(c.legal_fees_paid) || 0), 0);

  return (
    <div className="space-y-6">
      {/* Print-Only Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Legal &amp; Governance — Litigation, Arbitration &amp; RERA Cases Register
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Legal, Arbitration &amp; RERA Cases
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            RERA Complaints, EPC Arbitrations, Land Disputes, Hearing Dates &amp; Legal Fee Tracking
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
            className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800"
          >
            <Plus className="h-4 w-4" />
            Add Legal Case
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Active / Open Cases</span>
            <Scale className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{openCount}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
            <span>Hearings (&le;7 Days)</span>
            <CalendarClock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{hearingsSoonCount}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
            <span>Active Claim Exposure</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">
            ₹{totalExposure.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Legal Fees Paid</span>
            <BadgeIndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{totalFees.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search Case No, Party, Court, Advocate..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "OPEN", "STAYED", "CLOSED"] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                filterStatus === st ? "bg-sky-700 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {st}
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
              <th className="px-4 py-3">Case No &amp; Type</th>
              <th className="px-4 py-3">Court / Forum &amp; Project</th>
              <th className="px-4 py-3">Opposite Party &amp; Advocate</th>
              <th className="px-4 py-3 text-right">Claim / Fees (₹)</th>
              <th className="px-4 py-3">Next Hearing</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-center print:hidden">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Loading legal cases...
                </td>
              </tr>
            ) : filteredCases.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No legal cases recorded yet.
                </td>
              </tr>
            ) : (
              filteredCases.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="font-mono text-xs font-bold text-sky-700">{row.case_number}</div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      {CASE_TYPES[row.case_type] || row.case_type}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.court_or_forum}</div>
                    <div className="text-xs text-slate-500">{row.project_name || "Corporate"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{row.opposite_party}</div>
                    <div className="text-xs text-slate-500">Adv: {row.advocate_name || "—"}</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="font-bold text-slate-900">
                      ₹{Number(row.claim_amount || 0).toLocaleString("en-IN")}
                    </div>
                    <div className="text-xs text-slate-500">
                      Fees: ₹{Number(row.legal_fees_paid || 0).toLocaleString("en-IN")}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">
                    <div className={row.hearingSoon ? "font-bold text-amber-700" : "text-slate-700"}>
                      {row.next_hearing_date || "Not Scheduled"}
                    </div>
                    {row.hearingSoon && row.daysToHearing !== null && (
                      <div className="text-[11px] font-semibold text-amber-600">
                        In {row.daysToHearing}d
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={row.status}
                      onChange={(e) => handleStatusChange(row.id, e.target.value)}
                      className={`rounded-md border px-2 py-1 text-xs font-semibold print:border-0 ${
                        row.status === "OPEN"
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : row.status === "STAYED"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="STAYED">STAYED</option>
                      <option value="CLOSED">CLOSED</option>
                      <option value="DISMISSED">DISMISSED</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-center print:hidden">
                    <button
                      onClick={() => handleDelete(row.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Print-Only Signature Block */}
      <div className="hidden print:grid mt-16 grid-cols-3 gap-8 text-center text-xs text-slate-800">
        <div className="border-t border-slate-800 pt-2 font-semibold">Legal Coordinator</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Finance Head</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Managing Director</div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Register Legal / RERA Case</h2>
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
                    Case / Petition No
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. RERA/CC/2026/104"
                    value={form.case_number}
                    onChange={(e) => setForm({ ...form, case_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Case Type
                  </label>
                  <select
                    value={form.case_type}
                    onChange={(e) => setForm({ ...form, case_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    {Object.entries(CASE_TYPES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Court / Tribunal / Forum
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. RERA Bihar / Patna High Court"
                    value={form.court_or_forum}
                    onChange={(e) => setForm({ ...form, court_or_forum: e.target.value })}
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
                    Opposite Party / Claimant
                  </label>
                  <input
                    type="text"
                    required
                    value={form.opposite_party}
                    onChange={(e) => setForm({ ...form, opposite_party: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Company Advocate
                  </label>
                  <input
                    type="text"
                    placeholder="Advocate name"
                    value={form.advocate_name}
                    onChange={(e) => setForm({ ...form, advocate_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Claim Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.claim_amount}
                    onChange={(e) => setForm({ ...form, claim_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Legal Fees Paid (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.legal_fees_paid}
                    onChange={(e) => setForm({ ...form, legal_fees_paid: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Next Hearing Date
                  </label>
                  <input
                    type="date"
                    value={form.next_hearing_date}
                    onChange={(e) => setForm({ ...form, next_hearing_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Case Summary / Remarks
                </label>
                <input
                  type="text"
                  placeholder="Current order / stage notes"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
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
                  {submitting ? "Saving..." : "Save Case"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}