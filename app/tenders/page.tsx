"use client";

import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type TenderStatus =
  | "IDENTIFIED"
  | "STUDYING"
  | "SUBMITTED"
  | "TECHNICAL_OPEN"
  | "FINANCIAL_OPEN"
  | "WON"
  | "LOST"
  | "WITHDRAWN";

type BidType = "ITEM_RATE" | "LUMP_SUM" | "EPC_TURNKEY" | "PERCENTAGE";

interface Tender {
  id: number;
  tender_no: string;
  title: string;
  client_name: string;
  division: string;
  estimated_value: number;
  emd_amount: number;
  submission_deadline: string | null;
  status: TenderStatus;
  bid_type: BidType;
  location: string | null;
  remarks: string | null;
  linked_project_id: number | null;
  created_at: string;
}

interface ProjectOption {
  id: number;
  name?: string;
  project_name?: string;
}

const STATUS_OPTIONS: { value: TenderStatus; label: string; badge: string }[] = [
  { value: "IDENTIFIED", label: "Identified", badge: "bg-slate-100 text-slate-800 border-slate-300" },
  { value: "STUDYING", label: "Studying", badge: "bg-blue-100 text-blue-800 border-blue-300" },
  { value: "SUBMITTED", label: "Submitted", badge: "bg-indigo-100 text-indigo-800 border-indigo-300" },
  { value: "TECHNICAL_OPEN", label: "Tech Open", badge: "bg-amber-100 text-amber-800 border-amber-300" },
  { value: "FINANCIAL_OPEN", label: "Fin Open", badge: "bg-purple-100 text-purple-800 border-purple-300" },
  { value: "WON", label: "Won", badge: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  { value: "LOST", label: "Lost", badge: "bg-rose-100 text-rose-800 border-rose-300" },
  { value: "WITHDRAWN", label: "Withdrawn", badge: "bg-gray-200 text-gray-700 border-gray-300" },
];

const BID_TYPES: { value: BidType; label: string }[] = [
  { value: "ITEM_RATE", label: "Item Rate" },
  { value: "LUMP_SUM", label: "Lump Sum" },
  { value: "EPC_TURNKEY", label: "EPC Turnkey" },
  { value: "PERCENTAGE", label: "Percentage" },
];

const formatINR = (val: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val || 0);

export default function TendersPage() {
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    tender_no: "",
    title: "",
    client_name: "",
    division: "EPC_INFRA",
    estimated_value: "",
    emd_amount: "",
    submission_deadline: "",
    status: "IDENTIFIED" as TenderStatus,
    bid_type: "ITEM_RATE" as BidType,
    location: "",
    linked_project_id: "",
    remarks: "",
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [tendersRes, projectsRes] = await Promise.all([
        supabase
          .from("tenders")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("projects").select("id, name"),
      ]);

      if (tendersRes.error) throw tendersRes.error;
      setTenders((tendersRes.data as Tender[]) || []);

      if (!projectsRes.error && projectsRes.data) {
        setProjects(projectsRes.data as ProjectOption[]);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load tenders.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const payload = {
        tender_no: form.tender_no.trim(),
        title: form.title.trim(),
        client_name: form.client_name.trim(),
        division: form.division,
        estimated_value: Number(form.estimated_value) || 0,
        emd_amount: Number(form.emd_amount) || 0,
        submission_deadline: form.submission_deadline || null,
        status: form.status,
        bid_type: form.bid_type,
        location: form.location.trim() || null,
        linked_project_id: form.linked_project_id
          ? Number(form.linked_project_id)
          : null,
        remarks: form.remarks.trim() || null,
      };

      const { error: insertError } = await supabase
        .from("tenders")
        .insert([payload]);

      if (insertError) throw insertError;

      setSuccess(`Tender "${payload.tender_no}" saved successfully.`);
      setForm({
        tender_no: "",
        title: "",
        client_name: "",
        division: "EPC_INFRA",
        estimated_value: "",
        emd_amount: "",
        submission_deadline: "",
        status: "IDENTIFIED",
        bid_type: "ITEM_RATE",
        location: "",
        linked_project_id: "",
        remarks: "",
      });
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving tender.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: number, newStatus: TenderStatus) => {
    setError(null);
    try {
      const { error: updateError } = await supabase
        .from("tenders")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", id);

      if (updateError) throw updateError;
      setTenders((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t))
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update status.";
      setError(msg);
    }
  };

  const filteredTenders = useMemo(() => {
    return tenders.filter((t) => {
      const matchesStatus =
        statusFilter === "ALL" || t.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        t.tender_no.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.client_name.toLowerCase().includes(q) ||
        (t.location || "").toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [tenders, search, statusFilter]);

  const stats = useMemo(() => {
    const active = tenders.filter((t) =>
      ["IDENTIFIED", "STUDYING", "SUBMITTED", "TECHNICAL_OPEN", "FINANCIAL_OPEN"].includes(
        t.status
      )
    );
    const won = tenders.filter((t) => t.status === "WON");
    const totalPipeline = active.reduce(
      (sum, t) => sum + Number(t.estimated_value || 0),
      0
    );
    const totalEmd = active.reduce(
      (sum, t) => sum + Number(t.emd_amount || 0),
      0
    );
    return {
      total: tenders.length,
      activeCount: active.length,
      wonCount: won.length,
      totalPipeline,
      totalEmd,
    };
  }, [tenders]);

  const getStatusBadge = (status: TenderStatus) =>
    STATUS_OPTIONS.find((s) => s.value === status)?.badge ||
    "bg-slate-100 text-slate-800 border-slate-300";

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* High-Contrast Header */}
      <div className="mb-6 rounded-xl bg-slate-900 px-6 py-5 text-white shadow-md flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
            Universal Engicon Pvt. Ltd. • EPC & Infra Division
          </p>
          <h1 className="text-2xl font-bold tracking-tight">
            Tender & Bid Pipeline
          </h1>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-md transition hover:-translate-y-0.5 hover:bg-amber-400 active:translate-y-0"
        >
          {showForm ? "Close Form" : "+ New Tender"}
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="mb-4 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {success}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Active Tenders
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.activeCount}
          </p>
          <p className="text-xs text-slate-500">Total: {stats.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Pipeline Value
          </p>
          <p className="mt-1 text-2xl font-bold text-indigo-700">
            {formatINR(stats.totalPipeline)}
          </p>
          <p className="text-xs text-slate-500">Active bids</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Active EMD Blocked
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {formatINR(stats.totalEmd)}
          </p>
          <p className="text-xs text-slate-500">Earnest Money</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Tenders Won
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {stats.wonCount}
          </p>
          <p className="text-xs text-slate-500">Converted</p>
        </div>
      </div>

      {/* New Tender Boxed Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-6 rounded-xl border border-slate-300 bg-white p-5 shadow-md"
        >
          <h2 className="mb-4 text-lg font-bold text-slate-900">
            Add New Tender / Bid
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Tender No *
              </label>
              <input
                required
                value={form.tender_no}
                onChange={(e) => setForm({ ...form, tender_no: e.target.value })}
                placeholder="e.g. UEPL/EPC/2026/001"
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Work / Tender Title *
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. 2-Lane Road Construction & Culvert Works"
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Client / Department *
              </label>
              <input
                required
                value={form.client_name}
                onChange={(e) =>
                  setForm({ ...form, client_name: e.target.value })
                }
                placeholder="e.g. RCD Bihar / NHAI"
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Estimated Value (₹) *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.estimated_value}
                onChange={(e) =>
                  setForm({ ...form, estimated_value: e.target.value })
                }
                placeholder="0"
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                EMD Amount (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.emd_amount}
                onChange={(e) =>
                  setForm({ ...form, emd_amount: e.target.value })
                }
                placeholder="0"
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Submission Deadline
              </label>
              <input
                type="date"
                value={form.submission_deadline}
                onChange={(e) =>
                  setForm({ ...form, submission_deadline: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Bid Type
              </label>
              <select
                value={form.bid_type}
                onChange={(e) =>
                  setForm({ ...form, bid_type: e.target.value as BidType })
                }
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              >
                {BID_TYPES.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as TenderStatus })
                }
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Location / District
              </label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Patna, Bihar"
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Link Project (Optional)
              </label>
              <select
                value={form.linked_project_id}
                onChange={(e) =>
                  setForm({ ...form, linked_project_id: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              >
                <option value="">-- Not Linked --</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || p.project_name || `Project #${p.id}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Remarks
              </label>
              <textarea
                rows={2}
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="Key tender conditions, JV partner, pre-bid notes..."
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-6 py-2 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Tender"}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tender no, title, client, location..."
          className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
            <tr>
              <th className="px-4 py-3">Tender No</th>
              <th className="px-4 py-3">Work & Client</th>
              <th className="px-4 py-3">Est. Value</th>
              <th className="px-4 py-3">EMD</th>
              <th className="px-4 py-3">Deadline</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Loading tenders...
                </td>
              </tr>
            ) : filteredTenders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No tenders found. Click &quot;+ New Tender&quot; to add one.
                </td>
              </tr>
            ) : (
              filteredTenders.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                    {t.tender_no}
                    <div className="text-xs font-normal text-slate-500">
                      {t.bid_type.replace("_", " ")}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {t.title}
                    </div>
                    <div className="text-xs text-slate-600">
                      {t.client_name}
                      {t.location ? ` • ${t.location}` : ""}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                    {formatINR(Number(t.estimated_value))}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {formatINR(Number(t.emd_amount))}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {t.submission_deadline || "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <select
                      value={t.status}
                      onChange={(e) =>
                        handleStatusChange(t.id, e.target.value as TenderStatus)
                      }
                      className={`rounded-md border px-2 py-1 text-xs font-semibold ${getStatusBadge(
                        t.status
                      )}`}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}