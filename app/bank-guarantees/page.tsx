"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ShieldCheck,
  AlertTriangle,
  Clock,
  BadgeIndianRupee,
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

interface BankGuaranteeRecord {
  id: string;
  project_id: number | null;
  division: string | null;
  instrument_type: string;
  bg_number: string;
  issuing_bank: string;
  beneficiary_name: string;
  amount: number;
  cash_margin_pct: number;
  cash_margin_amount: number;
  issue_date: string | null;
  expiry_date: string | null;
  claim_expiry_date: string | null;
  status: string;
  remarks: string | null;
  created_at?: string;
}

export default function BankGuaranteesPage() {
  const [records, setRecords] = useState<BankGuaranteeRecord[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ACTIVE" | "EXPIRING" | "EXPIRED" | "RELEASED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    project_id: "",
    division: "EPC & Infra",
    instrument_type: "PBG",
    bg_number: "",
    issuing_bank: "",
    beneficiary_name: "",
    amount: "",
    cash_margin_pct: "10",
    issue_date: new Date().toISOString().split("T")[0],
    expiry_date: "",
    claim_expiry_date: "",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [bgRes, projRes] = await Promise.all([
        supabase
          .from("bank_guarantees")
          .select("*")
          .order("expiry_date", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: false }),
        supabase.from("projects").select("*").order("id", { ascending: true }),
      ]);

      if (bgRes.error) {
        setErrorMsg(bgRes.error.message);
      } else {
        setRecords((bgRes.data as BankGuaranteeRecord[]) || []);
      }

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

  const projectMap = useMemo(() => {
    const map = new Map<number, string>();
    projects.forEach((p) => {
      map.set(p.id, p.project_name || p.name || `Project #${p.id}`);
    });
    return map;
  }, [projects]);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const enrichedRecords = useMemo(() => {
    return records.map((r) => {
      let computedStatus: "ACTIVE" | "EXPIRING" | "EXPIRED" | "RELEASED" = "ACTIVE";

      if (r.status === "RELEASED" || r.status === "INVOKED") {
        computedStatus = "RELEASED";
      } else if (r.expiry_date) {
        const exp = new Date(r.expiry_date);
        exp.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) {
          computedStatus = "EXPIRED";
        } else if (diffDays <= 30) {
          computedStatus = "EXPIRING";
        }
      }

      return {
        ...r,
        project_label: r.project_id ? projectMap.get(r.project_id) || `Project #${r.project_id}` : "Corporate / General",
        computedStatus,
      };
    });
  }, [records, projectMap, today]);

  const filteredRecords = useMemo(() => {
    return enrichedRecords.filter((r) => {
      if (filterStatus !== "ALL" && r.computedStatus !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.bg_number?.toLowerCase().includes(q) ||
        r.issuing_bank?.toLowerCase().includes(q) ||
        r.beneficiary_name?.toLowerCase().includes(q) ||
        r.instrument_type?.toLowerCase().includes(q) ||
        r.project_label?.toLowerCase().includes(q)
      );
    });
  }, [enrichedRecords, filterStatus, searchQuery]);

  const computedMarginAmount = useMemo(() => {
    const amt = Number(form.amount) || 0;
    const pct = Number(form.cash_margin_pct) || 0;
    return Number(((amt * pct) / 100).toFixed(2));
  }, [form.amount, form.cash_margin_pct]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const amtNum = Number(form.amount);
    if (!form.bg_number.trim() || !form.issuing_bank.trim() || !form.beneficiary_name.trim() || !amtNum || amtNum <= 0) {
      setErrorMsg("BG/EMD Number, Issuing Bank, Beneficiary Name aur valid Amount (> 0) zaroori hai.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("bank_guarantees").insert([
      {
        project_id: form.project_id ? Number(form.project_id) : null,
        division: form.division,
        instrument_type: form.instrument_type,
        bg_number: form.bg_number.trim().toUpperCase(),
        issuing_bank: form.issuing_bank.trim(),
        beneficiary_name: form.beneficiary_name.trim(),
        amount: amtNum,
        cash_margin_pct: Number(form.cash_margin_pct) || 0,
        cash_margin_amount: computedMarginAmount,
        issue_date: form.issue_date || null,
        expiry_date: form.expiry_date || null,
        claim_expiry_date: form.claim_expiry_date || null,
        status: "ACTIVE",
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
      division: "EPC & Infra",
      instrument_type: "PBG",
      bg_number: "",
      issuing_bank: "",
      beneficiary_name: "",
      amount: "",
      cash_margin_pct: "10",
      issue_date: new Date().toISOString().split("T")[0],
      expiry_date: "",
      claim_expiry_date: "",
      remarks: "",
    });
    fetchData();
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    const { error } = await supabase
      .from("bank_guarantees")
      .update({ status: nextStatus })
      .eq("id", id);
    if (!error) {
      fetchData();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("bank_guarantees")
      .delete()
      .eq("id", id);
    if (!error) {
      fetchData();
    }
  };

  const activeExposure = enrichedRecords
    .filter((r) => r.computedStatus !== "RELEASED")
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const totalMarginLocked = enrichedRecords
    .filter((r) => r.computedStatus !== "RELEASED")
    .reduce((sum, r) => sum + (Number(r.cash_margin_amount) || 0), 0);

  const expiringCount = enrichedRecords.filter((r) => r.computedStatus === "EXPIRING").length;
  const expiredCount = enrichedRecords.filter((r) => r.computedStatus === "EXPIRED").length;

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Finance &amp; EPC Governance — Bank Guarantee (BG) &amp; Tender EMD Register
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            BG &amp; Tender EMD Register
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Performance BGs, Tender EMDs, Advance Guarantees, Cash Margin Lock &amp; Expiry Tracking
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
            Add BG / EMD
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Active BG / EMD Exposure</span>
            <ShieldCheck className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{activeExposure.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Cash Margin Locked</span>
            <BadgeIndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            ₹{totalMarginLocked.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
            <span>Expiring (&le;30 Days)</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{expiringCount}</p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
            <span>Expired / Overdue</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{expiredCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search BG No, Bank, Beneficiary, Project..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "ACTIVE", "EXPIRING", "EXPIRED", "RELEASED"] as const).map((st) => (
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
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 print:hidden">
          {errorMsg}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">BG / EMD No &amp; Type</th>
              <th className="px-4 py-3">Project &amp; Division</th>
              <th className="px-4 py-3">Issuing Bank &amp; Beneficiary</th>
              <th className="px-4 py-3 text-right">Amount (₹)</th>
              <th className="px-4 py-3 text-right">Cash Margin</th>
              <th className="px-4 py-3">Expiry / Claim Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-center print:hidden">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Loading Bank Guarantees &amp; EMDs...
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No Bank Guarantees or EMDs recorded yet.
                </td>
              </tr>
            ) : (
              filteredRecords.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="font-mono text-xs font-bold text-sky-700">{row.bg_number}</div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      {row.instrument_type}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.project_label}</div>
                    <div className="text-xs text-slate-500">{row.division || "EPC & Infra"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{row.issuing_bank}</div>
                    <div className="text-xs text-slate-500">To: {row.beneficiary_name}</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                    ₹{Number(row.amount || 0).toLocaleString("en-IN")}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-700">
                    <div className="font-semibold text-emerald-700">
                      ₹{Number(row.cash_margin_amount || 0).toLocaleString("en-IN")}
                    </div>
                    <div className="text-slate-400">({row.cash_margin_pct || 0}%)</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                    <div className={row.computedStatus === "EXPIRED" ? "font-bold text-rose-700" : ""}>
                      Exp: {row.expiry_date || "—"}
                    </div>
                    <div className="text-slate-400">Claim: {row.claim_expiry_date || "—"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={row.status}
                      onChange={(e) => handleStatusChange(row.id, e.target.value)}
                      className={`rounded-md border px-2 py-1 text-xs font-semibold print:border-0 print:bg-transparent ${
                        row.computedStatus === "EXPIRED"
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : row.computedStatus === "EXPIRING"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : row.computedStatus === "RELEASED"
                          ? "border-slate-200 bg-slate-100 text-slate-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="RELEASED">RELEASED</option>
                      <option value="INVOKED">INVOKED</option>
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
        <div className="border-t border-slate-800 pt-2 font-semibold">Prepared By (Accounts)</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Finance Head</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Managing Director</div>
      </div>

      {/* Modal: Add BG / EMD */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Register Bank Guarantee / Tender EMD
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Instrument Type
                  </label>
                  <select
                    value={form.instrument_type}
                    onChange={(e) => setForm({ ...form, instrument_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="PBG">Performance BG (PBG)</option>
                    <option value="EMD">Tender EMD</option>
                    <option value="APG">Advance Payment BG</option>
                    <option value="RETENTION_BG">Retention BG</option>
                    <option value="FD_LIEN">FD / TDR Lien</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Division
                  </label>
                  <select
                    value={form.division}
                    onChange={(e) => setForm({ ...form, division: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="EPC & Infra">EPC &amp; Infra</option>
                    <option value="Real Estate">Real Estate</option>
                    <option value="Corporate">Corporate</option>
                  </select>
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
                    BG / EMD Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SBI/BG/2026/00142"
                    value={form.bg_number}
                    onChange={(e) => setForm({ ...form, bg_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Issuing Bank
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. State Bank of India, Patna"
                    value={form.issuing_bank}
                    onChange={(e) => setForm({ ...form, issuing_bank: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Beneficiary / Authority Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Executive Engineer, RCD Bihar / NHAI"
                  value={form.beneficiary_name}
                  onChange={(e) => setForm({ ...form, beneficiary_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-sky-100 bg-sky-50/50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    BG Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Cash Margin %
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.cash_margin_pct}
                    onChange={(e) => setForm({ ...form, cash_margin_pct: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-emerald-700">
                    Margin Locked (Auto)
                  </label>
                  <div className="rounded-md border border-emerald-200 bg-white px-2.5 py-1.5 text-sm font-bold text-emerald-700">
                    ₹{computedMarginAmount.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={form.issue_date}
                    onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Claim Expiry Date
                  </label>
                  <input
                    type="date"
                    value={form.claim_expiry_date}
                    onChange={(e) => setForm({ ...form, claim_expiry_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Remarks / Tender Ref
                </label>
                <input
                  type="text"
                  placeholder="Tender NIT No, Renewal notes, or Bank limit details"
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
                  {submitting ? "Saving..." : "Save BG / EMD"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}