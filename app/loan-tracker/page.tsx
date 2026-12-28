"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Landmark,
  BadgeIndianRupee,
  CalendarClock,
  CheckCircle2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
  CreditCard,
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

interface LoanFacility {
  id: string;
  loan_account_no: string;
  facility_type: string;
  lender_name: string;
  asset_or_purpose: string;
  project_id: number | null;
  project_name: string | null;
  sanctioned_amount: number;
  outstanding_amount: number;
  interest_rate_pct: number;
  emi_amount: number;
  emi_due_day: number | null;
  start_date: string;
  maturity_date: string | null;
  last_emi_paid_date: string | null;
  status: string;
  remarks: string | null;
  created_at?: string;
}

const FACILITY_LABELS: Record<string, string> = {
  EQUIPMENT_EMI: "Equipment / Machinery EMI",
  CC_OD_LIMIT: "Bank CC / OD Limit",
  TERM_LOAN: "Corporate Term Loan",
  PROJECT_FINANCE: "Project Finance",
  VEHICLE_LOAN: "Vehicle / Fleet Loan",
};

export default function LoanTrackerPage() {
  const [loans, setLoans] = useState<LoanFacility[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ACTIVE" | "CLOSED">("ALL");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    loan_account_no: "",
    facility_type: "EQUIPMENT_EMI",
    lender_name: "",
    asset_or_purpose: "",
    project_id: "",
    sanctioned_amount: "",
    outstanding_amount: "",
    interest_rate_pct: "9.5",
    emi_amount: "",
    emi_due_day: "5",
    start_date: todayStr,
    maturity_date: "",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [loanRes, projRes] = await Promise.all([
        supabase
          .from("loan_and_credit_facilities")
          .select("*")
          .order("status", { ascending: true })
          .order("emi_due_day", { ascending: true })
          .order("created_at", { ascending: false }),
        supabase.from("projects").select("*").order("id", { ascending: true }),
      ]);

      if (loanRes.error) setErrorMsg(loanRes.error.message);
      else setLoans((loanRes.data as LoanFacility[]) || []);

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

  const filteredLoans = useMemo(() => {
    return loans.filter((l) => {
      if (filterStatus !== "ALL") {
        if (filterStatus === "ACTIVE" && l.status !== "ACTIVE") return false;
        if (filterStatus === "CLOSED" && l.status === "ACTIVE") return false;
      }
      if (filterType !== "ALL" && l.facility_type !== filterType) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        l.loan_account_no?.toLowerCase().includes(q) ||
        l.lender_name?.toLowerCase().includes(q) ||
        l.asset_or_purpose?.toLowerCase().includes(q) ||
        l.project_name?.toLowerCase().includes(q)
      );
    });
  }, [loans, filterStatus, filterType, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const sanctioned = Number(form.sanctioned_amount) || 0;
    const outstanding =
      form.outstanding_amount === "" ? sanctioned : Number(form.outstanding_amount) || 0;

    if (!form.loan_account_no.trim() || !form.lender_name.trim() || !form.asset_or_purpose.trim() || sanctioned <= 0) {
      setErrorMsg("Loan A/c No, Lender Name, Asset/Purpose aur Sanctioned Amount (> 0) zaroori hai.");
      return;
    }

    const selectedProj = projects.find((p) => String(p.id) === form.project_id);
    const projLabel = selectedProj
      ? selectedProj.project_name || selectedProj.name || `Project #${selectedProj.id}`
      : "Corporate / General";

    setSubmitting(true);
    const { error } = await supabase.from("loan_and_credit_facilities").insert([
      {
        loan_account_no: form.loan_account_no.trim().toUpperCase(),
        facility_type: form.facility_type,
        lender_name: form.lender_name.trim(),
        asset_or_purpose: form.asset_or_purpose.trim(),
        project_id: form.project_id ? Number(form.project_id) : null,
        project_name: projLabel,
        sanctioned_amount: sanctioned,
        outstanding_amount: outstanding,
        interest_rate_pct: Number(form.interest_rate_pct) || 0,
        emi_amount: Number(form.emi_amount) || 0,
        emi_due_day: form.emi_due_day ? Number(form.emi_due_day) : null,
        start_date: form.start_date || todayStr,
        maturity_date: form.maturity_date || null,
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
      loan_account_no: "",
      facility_type: "EQUIPMENT_EMI",
      lender_name: "",
      asset_or_purpose: "",
      project_id: "",
      sanctioned_amount: "",
      outstanding_amount: "",
      interest_rate_pct: "9.5",
      emi_amount: "",
      emi_due_day: "5",
      start_date: todayStr,
      maturity_date: "",
      remarks: "",
    });
    fetchData();
  };

  const handleLogEmiPaid = async (loan: LoanFacility) => {
    const emi = Number(loan.emi_amount) || 0;
    const nextOutstanding = Math.max(0, Number((Number(loan.outstanding_amount || 0) - emi).toFixed(2)));
    const nextStatus = nextOutstanding <= 0 ? "CLOSED" : "ACTIVE";

    const { error } = await supabase
      .from("loan_and_credit_facilities")
      .update({
        outstanding_amount: nextOutstanding,
        last_emi_paid_date: new Date().toISOString().split("T")[0],
        status: nextStatus,
      })
      .eq("id", loan.id);

    if (!error) fetchData();
  };

  const handleCloseLoan = async (id: string) => {
    const { error } = await supabase
      .from("loan_and_credit_facilities")
      .update({ status: "CLOSED", outstanding_amount: 0 })
      .eq("id", id);
    if (!error) fetchData();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("loan_and_credit_facilities").delete().eq("id", id);
    if (!error) fetchData();
  };

  const activeLoans = loans.filter((l) => l.status === "ACTIVE");
  const totalSanctioned = activeLoans.reduce((s, l) => s + (Number(l.sanctioned_amount) || 0), 0);
  const totalOutstanding = activeLoans.reduce((s, l) => s + (Number(l.outstanding_amount) || 0), 0);
  const monthlyEmiCommitment = activeLoans.reduce((s, l) => s + (Number(l.emi_amount) || 0), 0);

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Corporate Finance — Equipment EMI, Term Loans &amp; Credit Limit Statement
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Loans, Equipment EMI &amp; Credit Limits
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Machinery EMIs, Bank CC/OD Limit Utilization, Term Loans &amp; Monthly Debt Servicing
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
            Add Loan / Credit Limit
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Sanctioned / Limit</span>
            <Landmark className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{totalSanctioned.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
            <span>Total Outstanding / Used</span>
            <CreditCard className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">
            ₹{totalOutstanding.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
            <span>Monthly EMI Outflow</span>
            <CalendarClock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            ₹{monthlyEmiCommitment.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Active Facilities</span>
            <BadgeIndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{activeLoans.length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search Loan No, Bank, Asset..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-56 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">All Facility Types</option>
            {Object.entries(FACILITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "ACTIVE", "CLOSED"] as const).map((st) => (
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
              <th className="px-4 py-3">Loan A/c &amp; Lender</th>
              <th className="px-4 py-3">Asset / Purpose &amp; Type</th>
              <th className="px-4 py-3 text-right">Sanctioned (₹)</th>
              <th className="px-4 py-3 text-right">Outstanding (₹)</th>
              <th className="px-4 py-3 text-right">Monthly EMI / Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-center print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Loading loans &amp; credit facilities...
                </td>
              </tr>
            ) : filteredLoans.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No loans or credit limits recorded yet. Click &quot;Add Loan / Credit Limit&quot; to begin.
                </td>
              </tr>
            ) : (
              filteredLoans.map((row) => {
                const sanctioned = Number(row.sanctioned_amount) || 0;
                const outstanding = Number(row.outstanding_amount) || 0;
                const utilPct = sanctioned > 0 ? Math.min(100, (outstanding / sanctioned) * 100) : 0;

                return (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono text-xs font-bold text-sky-700">{row.loan_account_no}</div>
                      <div className="text-xs font-medium text-slate-700">{row.lender_name}</div>
                      <div className="text-[11px] text-slate-400">ROI: {row.interest_rate_pct}% p.a.</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{row.asset_or_purpose}</div>
                      <div className="text-xs text-slate-500">
                        {FACILITY_LABELS[row.facility_type] || row.facility_type} • {row.project_name || "Corporate"}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                      ₹{sanctioned.toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="font-bold text-slate-900">
                        ₹{outstanding.toLocaleString("en-IN")}
                      </div>
                      <div className="mt-1 h-1.5 w-24 ml-auto overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full ${
                            utilPct > 85 ? "bg-rose-600" : "bg-sky-600"
                          }`}
                          style={{ width: `${utilPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs">
                      <div className="font-bold text-amber-700">
                        {Number(row.emi_amount) > 0
                          ? `₹${Number(row.emi_amount).toLocaleString("en-IN")}`
                          : "Interest Only"}
                      </div>
                      {row.emi_due_day && (
                        <div className="text-slate-500">Due: {row.emi_due_day}th / month</div>
                      )}
                      {row.last_emi_paid_date && (
                        <div className="text-[10px] text-emerald-700">
                          Last: {row.last_emi_paid_date}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.status === "ACTIVE" ? (
                        <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700">
                          ACTIVE
                        </span>
                      ) : (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          CLOSED
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center print:hidden">
                      <div className="flex items-center justify-center gap-1.5">
                        {row.status === "ACTIVE" && Number(row.emi_amount) > 0 && (
                          <button
                            onClick={() => handleLogEmiPaid(row)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Pay EMI
                          </button>
                        )}
                        {row.status === "ACTIVE" && (
                          <button
                            onClick={() => handleCloseLoan(row.id)}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Close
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
                );
              })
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

      {/* Modal: Add Loan / Credit Facility */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Add Loan, Equipment EMI or Credit Limit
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
                    Facility Type
                  </label>
                  <select
                    value={form.facility_type}
                    onChange={(e) => setForm({ ...form, facility_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    {Object.entries(FACILITY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Loan / Limit Account No
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HDFC-EQP-90214"
                    value={form.loan_account_no}
                    onChange={(e) => setForm({ ...form, loan_account_no: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Bank / NBFC Lender
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HDFC Bank / Tata Capital / SBI"
                    value={form.lender_name}
                    onChange={(e) => setForm({ ...form, lender_name: e.target.value })}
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

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Financed Asset / Purpose
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. JCB 3DX Backhoe Loader / Working Capital CC Limit"
                  value={form.asset_or_purpose}
                  onChange={(e) => setForm({ ...form, asset_or_purpose: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Sanctioned / Limit (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.sanctioned_amount}
                    onChange={(e) => setForm({ ...form, sanctioned_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Current Outstanding (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="Same as sanctioned if new"
                    value={form.outstanding_amount}
                    onChange={(e) => setForm({ ...form, outstanding_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Interest Rate (% p.a.)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.interest_rate_pct}
                    onChange={(e) => setForm({ ...form, interest_rate_pct: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Monthly EMI (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="0 for CC/OD"
                    value={form.emi_amount}
                    onChange={(e) => setForm({ ...form, emi_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    EMI Due Day (1–31)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={form.emi_due_day}
                    onChange={(e) => setForm({ ...form, emi_due_day: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Maturity Date
                  </label>
                  <input
                    type="date"
                    value={form.maturity_date}
                    onChange={(e) => setForm({ ...form, maturity_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Remarks / Collateral Details
                </label>
                <input
                  type="text"
                  placeholder="Hypothecation / Security / ECS Bank A/c"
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
                  {submitting ? "Saving..." : "Save Facility"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}