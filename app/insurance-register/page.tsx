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
  FileCheck2,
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

interface InsurancePolicy {
  id: string;
  policy_number: string;
  policy_type: string;
  insurer_name: string;
  project_id: number | null;
  project_name: string | null;
  asset_or_scope: string;
  sum_insured: number;
  premium_amount: number;
  start_date: string;
  expiry_date: string;
  broker_or_agent: string | null;
  claim_status: string;
  status: string;
  remarks: string | null;
  created_at?: string;
}

const POLICY_TYPE_LABELS: Record<string, string> = {
  CAR: "CAR (Contractors All Risk)",
  WC: "WC (Workmen Compensation)",
  CPM: "CPM (Plant & Machinery)",
  VEHICLE: "Vehicle / Fleet Policy",
  FIRE_STORE: "Fire / Central Store",
  GROUP_MEDICLAIM: "Group Mediclaim / GPA",
};

export default function InsuranceRegisterPage() {
  const [policies, setPolicies] = useState<InsurancePolicy[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ACTIVE" | "EXPIRING" | "EXPIRED" | "RENEWED">("ALL");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    policy_number: "",
    policy_type: "CAR",
    insurer_name: "",
    project_id: "",
    asset_or_scope: "",
    sum_insured: "",
    premium_amount: "",
    start_date: todayStr,
    expiry_date: "",
    broker_or_agent: "",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [polRes, projRes] = await Promise.all([
        supabase
          .from("insurance_policies")
          .select("*")
          .order("expiry_date", { ascending: true })
          .order("created_at", { ascending: false }),
        supabase.from("projects").select("*").order("id", { ascending: true }),
      ]);

      if (polRes.error) setErrorMsg(polRes.error.message);
      else setPolicies((polRes.data as InsurancePolicy[]) || []);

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

  const enrichedPolicies = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return policies.map((p) => {
      let computedStatus: "ACTIVE" | "EXPIRING" | "EXPIRED" | "RENEWED" = "ACTIVE";
      let daysLeft = 0;

      if (p.status === "RENEWED" || p.status === "CANCELLED") {
        computedStatus = "RENEWED";
      } else if (p.expiry_date) {
        const exp = new Date(p.expiry_date);
        exp.setHours(0, 0, 0, 0);
        daysLeft = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysLeft < 0) {
          computedStatus = "EXPIRED";
        } else if (daysLeft <= 30) {
          computedStatus = "EXPIRING";
        }
      }

      return {
        ...p,
        computedStatus,
        daysLeft,
      };
    });
  }, [policies]);

  const filteredPolicies = useMemo(() => {
    return enrichedPolicies.filter((p) => {
      if (filterStatus !== "ALL" && p.computedStatus !== filterStatus) return false;
      if (filterType !== "ALL" && p.policy_type !== filterType) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.policy_number?.toLowerCase().includes(q) ||
        p.insurer_name?.toLowerCase().includes(q) ||
        p.asset_or_scope?.toLowerCase().includes(q) ||
        p.project_name?.toLowerCase().includes(q) ||
        p.broker_or_agent?.toLowerCase().includes(q)
      );
    });
  }, [enrichedPolicies, filterStatus, filterType, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.policy_number.trim() || !form.insurer_name.trim() || !form.asset_or_scope.trim() || !form.expiry_date) {
      setErrorMsg("Policy Number, Insurer Name, Coverage Scope aur Expiry Date zaroori hai.");
      return;
    }

    const selectedProj = projects.find((p) => String(p.id) === form.project_id);
    const projLabel = selectedProj
      ? selectedProj.project_name || selectedProj.name || `Project #${selectedProj.id}`
      : "Corporate / All Sites";

    setSubmitting(true);
    const { error } = await supabase.from("insurance_policies").insert([
      {
        policy_number: form.policy_number.trim().toUpperCase(),
        policy_type: form.policy_type,
        insurer_name: form.insurer_name.trim(),
        project_id: form.project_id ? Number(form.project_id) : null,
        project_name: projLabel,
        asset_or_scope: form.asset_or_scope.trim(),
        sum_insured: Number(form.sum_insured) || 0,
        premium_amount: Number(form.premium_amount) || 0,
        start_date: form.start_date || todayStr,
        expiry_date: form.expiry_date,
        broker_or_agent: form.broker_or_agent.trim() || null,
        claim_status: "NO_CLAIM",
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
      policy_number: "",
      policy_type: "CAR",
      insurer_name: "",
      project_id: "",
      asset_or_scope: "",
      sum_insured: "",
      premium_amount: "",
      start_date: todayStr,
      expiry_date: "",
      broker_or_agent: "",
      remarks: "",
    });
    fetchData();
  };

  const handleClaimChange = async (id: string, nextClaim: string) => {
    const { error } = await supabase
      .from("insurance_policies")
      .update({ claim_status: nextClaim })
      .eq("id", id);
    if (!error) fetchData();
  };

  const handleMarkRenewed = async (id: string) => {
    const { error } = await supabase
      .from("insurance_policies")
      .update({ status: "RENEWED" })
      .eq("id", id);
    if (!error) fetchData();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("insurance_policies").delete().eq("id", id);
    if (!error) fetchData();
  };

  const totalSumInsured = enrichedPolicies
    .filter((p) => p.computedStatus === "ACTIVE" || p.computedStatus === "EXPIRING")
    .reduce((sum, p) => sum + (Number(p.sum_insured) || 0), 0);

  const totalAnnualPremium = enrichedPolicies
    .filter((p) => p.computedStatus === "ACTIVE" || p.computedStatus === "EXPIRING")
    .reduce((sum, p) => sum + (Number(p.premium_amount) || 0), 0);

  const expiringCount = enrichedPolicies.filter((p) => p.computedStatus === "EXPIRING").length;
  const expiredCount = enrichedPolicies.filter((p) => p.computedStatus === "EXPIRED").length;

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Finance &amp; Risk Governance — Insurance, CAR &amp; Workmen Compensation (WC) Policy Register
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Insurance &amp; CAR / WC Policy Register
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Contractors All Risk (CAR), Workmen Compensation (WC), Plant &amp; Machinery, Fleet &amp; Fire Policies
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
            Add Insurance Policy
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Active Sum Insured</span>
            <ShieldCheck className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{totalSumInsured.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Active Premium Outlay</span>
            <BadgeIndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            ₹{totalAnnualPremium.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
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
            <span>Expired Policies</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{expiredCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search Policy No, Insurer, Project..."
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
            <option value="ALL">All Policy Types</option>
            {Object.entries(POLICY_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "ACTIVE", "EXPIRING", "EXPIRED", "RENEWED"] as const).map((st) => (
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
              <th className="px-4 py-3">Policy No &amp; Type</th>
              <th className="px-4 py-3">Insurer &amp; Project</th>
              <th className="px-4 py-3">Covered Asset / Scope</th>
              <th className="px-4 py-3 text-right">Sum Insured / Premium</th>
              <th className="px-4 py-3">Validity</th>
              <th className="px-4 py-3">Claim / Status</th>
              <th className="px-4 py-3 text-center print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Loading insurance policies...
                </td>
              </tr>
            ) : filteredPolicies.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No insurance policies registered yet. Click &quot;Add Insurance Policy&quot; to begin.
                </td>
              </tr>
            ) : (
              filteredPolicies.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="font-mono text-xs font-bold text-sky-700">{row.policy_number}</div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      {row.policy_type}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.insurer_name}</div>
                    <div className="text-xs text-slate-500">{row.project_name || "Corporate"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{row.asset_or_scope}</div>
                    {row.broker_or_agent && (
                      <div className="text-xs text-slate-400">Agent: {row.broker_or_agent}</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="font-bold text-slate-900">
                      ₹{Number(row.sum_insured || 0).toLocaleString("en-IN")}
                    </div>
                    <div className="text-xs text-emerald-700">
                      Prem: ₹{Number(row.premium_amount || 0).toLocaleString("en-IN")}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                    <div>From: {row.start_date}</div>
                    <div className={row.computedStatus === "EXPIRED" ? "font-bold text-rose-700" : "font-semibold"}>
                      To: {row.expiry_date}
                    </div>
                    {row.computedStatus === "EXPIRING" && (
                      <div className="text-[11px] font-semibold text-amber-600">
                        In {row.daysLeft} days
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      {row.computedStatus === "EXPIRED" ? (
                        <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          EXPIRED
                        </span>
                      ) : row.computedStatus === "EXPIRING" ? (
                        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                          EXPIRING SOON
                        </span>
                      ) : row.computedStatus === "RENEWED" ? (
                        <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                          RENEWED
                        </span>
                      ) : (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          ACTIVE
                        </span>
                      )}

                      <select
                        value={row.claim_status}
                        onChange={(e) => handleClaimChange(row.id, e.target.value)}
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 print:border-0"
                      >
                        <option value="NO_CLAIM">No Claim</option>
                        <option value="CLAIM_FILED">Claim Filed</option>
                        <option value="SETTLED">Claim Settled</option>
                      </select>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-center print:hidden">
                    <div className="flex items-center justify-center gap-1.5">
                      {row.computedStatus !== "RENEWED" && (
                        <button
                          onClick={() => handleMarkRenewed(row.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100"
                        >
                          <FileCheck2 className="h-3 w-3" />
                          Renewed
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
        <div className="border-t border-slate-800 pt-2 font-semibold">Admin / Risk Coordinator</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Finance Head</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Managing Director</div>
      </div>

      {/* Modal: Add Insurance Policy */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Register Insurance / CAR / WC Policy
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
                    Policy Type
                  </label>
                  <select
                    value={form.policy_type}
                    onChange={(e) => setForm({ ...form, policy_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    {Object.entries(POLICY_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Policy Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. NIA/CAR/2026/00912"
                    value={form.policy_number}
                    onChange={(e) => setForm({ ...form, policy_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Insurer / Company Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. New India Assurance / HDFC ERGO"
                    value={form.insurer_name}
                    onChange={(e) => setForm({ ...form, insurer_name: e.target.value })}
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
                    <option value="">Corporate / All Sites</option>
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
                  Covered Asset / Workforce / Scope
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 50 Site Workers WC Policy / Transit Mixer BR-01-GA-4521"
                  value={form.asset_or_scope}
                  onChange={(e) => setForm({ ...form, asset_or_scope: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Sum Insured (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.sum_insured}
                    onChange={(e) => setForm({ ...form, sum_insured: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Premium Paid (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.premium_amount}
                    onChange={(e) => setForm({ ...form, premium_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Policy Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-sky-700">
                    Policy Expiry Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    className="w-full rounded-lg border border-sky-400 px-3 py-2 text-sm font-semibold focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Broker / Agent Contact
                  </label>
                  <input
                    type="text"
                    placeholder="Agent name & phone"
                    value={form.broker_or_agent}
                    onChange={(e) => setForm({ ...form, broker_or_agent: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="Endorsement / Hypothecation details"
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
                  {submitting ? "Saving..." : "Save Policy"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}