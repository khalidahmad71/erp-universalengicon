"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  Users,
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

interface VendorRating {
  id: string;
  vendor_name: string;
  category: string;
  project_name: string | null;
  review_period: string;
  quality_score: number;
  delivery_score: number;
  safety_score: number;
  overall_score: number;
  rating_band: string;
  remarks: string | null;
  created_at?: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  MATERIAL_SUPPLIER: "Material Supplier",
  CIVIL_CONTRACTOR: "Civil Sub-Contractor",
  MEP_CONTRACTOR: "MEP / Electrical",
  TRANSPORT_LOGISTICS: "Transport / Machinery",
};

export default function VendorRatingPage() {
  const [ratings, setRatings] = useState<VendorRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterBand, setFilterBand] = useState<"ALL" | "PREFERRED" | "APPROVED" | "WATCHLIST" | "BLACKLISTED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    vendor_name: "",
    category: "MATERIAL_SUPPLIER",
    project_name: "",
    review_period: "Q4 2026",
    quality_score: "8",
    delivery_score: "8",
    safety_score: "8",
    remarks: "",
  });

  const fetchRatings = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("vendor_performance_ratings")
      .select("*")
      .order("overall_score", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) setErrorMsg(error.message);
    else setRatings((data as VendorRating[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchRatings();
  }, []);

  const calcScore = useMemo(() => {
    const q = Math.min(10, Math.max(0, Number(form.quality_score) || 0));
    const d = Math.min(10, Math.max(0, Number(form.delivery_score) || 0));
    const s = Math.min(10, Math.max(0, Number(form.safety_score) || 0));
    const avg = Number(((q + d + s) / 3).toFixed(1));
    const band =
      avg >= 8.5 ? "PREFERRED" : avg >= 6.5 ? "APPROVED" : avg >= 4.5 ? "WATCHLIST" : "BLACKLISTED";
    return { avg, band };
  }, [form.quality_score, form.delivery_score, form.safety_score]);

  const filteredRatings = useMemo(() => {
    return ratings.filter((r) => {
      if (filterBand !== "ALL" && r.rating_band !== filterBand) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.vendor_name?.toLowerCase().includes(q) ||
        r.project_name?.toLowerCase().includes(q) ||
        r.review_period?.toLowerCase().includes(q)
      );
    });
  }, [ratings, filterBand, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.vendor_name.trim() || !form.review_period.trim()) {
      setErrorMsg("Vendor Name aur Review Period zaroori hai.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("vendor_performance_ratings").insert([
      {
        vendor_name: form.vendor_name.trim(),
        category: form.category,
        project_name: form.project_name.trim() || "All Sites",
        review_period: form.review_period.trim(),
        quality_score: Number(form.quality_score) || 0,
        delivery_score: Number(form.delivery_score) || 0,
        safety_score: Number(form.safety_score) || 0,
        overall_score: calcScore.avg,
        rating_band: calcScore.band,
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
      vendor_name: "",
      category: "MATERIAL_SUPPLIER",
      project_name: "",
      review_period: "Q4 2026",
      quality_score: "8",
      delivery_score: "8",
      safety_score: "8",
      remarks: "",
    });
    fetchRatings();
  };

  const handleBandChange = async (id: string, nextBand: string) => {
    const { error } = await supabase
      .from("vendor_performance_ratings")
      .update({ rating_band: nextBand })
      .eq("id", id);
    if (!error) fetchRatings();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("vendor_performance_ratings").delete().eq("id", id);
    if (!error) fetchRatings();
  };

  const preferredCount = ratings.filter((r) => r.rating_band === "PREFERRED").length;
  const riskCount = ratings.filter(
    (r) => r.rating_band === "WATCHLIST" || r.rating_band === "BLACKLISTED"
  ).length;
  const avgOverall =
    ratings.length > 0
      ? (ratings.reduce((s, r) => s + Number(r.overall_score || 0), 0) / ratings.length).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      {/* Print-Only Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Procurement Governance — Vendor &amp; Contractor Performance Scorecard
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Vendor &amp; Contractor Performance Rating
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Quality, On-Time Delivery &amp; Safety Scoring — Preferred / Watchlist / Blacklist Control
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchRatings}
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
            Rate Vendor / Contractor
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Evaluated Vendors</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{ratings.length}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Preferred (A+ Grade)</span>
            <Award className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{preferredCount}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
            <span>Watchlist / Blacklisted</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{riskCount}</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-sky-700">
            <span>Avg Fleet Score</span>
            <CheckCircle2 className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-sky-700">{avgOverall} / 10</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search vendor, site, period..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "PREFERRED", "APPROVED", "WATCHLIST", "BLACKLISTED"] as const).map((b) => (
            <button
              key={b}
              onClick={() => setFilterBand(b)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                filterBand === b ? "bg-sky-700 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {b}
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
              <th className="px-4 py-3">Vendor / Contractor</th>
              <th className="px-4 py-3">Project &amp; Period</th>
              <th className="px-4 py-3 text-center">Quality</th>
              <th className="px-4 py-3 text-center">Delivery</th>
              <th className="px-4 py-3 text-center">Safety</th>
              <th className="px-4 py-3 text-center">Overall</th>
              <th className="px-4 py-3">Status Band</th>
              <th className="px-4 py-3 text-center print:hidden">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Loading vendor scorecards...
                </td>
              </tr>
            ) : filteredRatings.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No vendor ratings recorded yet.
                </td>
              </tr>
            ) : (
              filteredRatings.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{row.vendor_name}</div>
                    <div className="text-xs text-slate-500">
                      {CATEGORY_LABELS[row.category] || row.category}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div className="font-medium text-slate-800">{row.project_name || "All Sites"}</div>
                    <div>{row.review_period}</div>
                  </td>
                  <td className="px-4 py-3 text-center font-medium">{row.quality_score}</td>
                  <td className="px-4 py-3 text-center font-medium">{row.delivery_score}</td>
                  <td className="px-4 py-3 text-center font-medium">{row.safety_score}</td>
                  <td className="px-4 py-3 text-center font-bold text-sky-700">
                    {row.overall_score} / 10
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={row.rating_band}
                      onChange={(e) => handleBandChange(row.id, e.target.value)}
                      className={`rounded-md border px-2 py-1 text-xs font-semibold print:border-0 ${
                        row.rating_band === "PREFERRED"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : row.rating_band === "APPROVED"
                          ? "border-sky-200 bg-sky-50 text-sky-700"
                          : row.rating_band === "WATCHLIST"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                      }`}
                    >
                      <option value="PREFERRED">PREFERRED</option>
                      <option value="APPROVED">APPROVED</option>
                      <option value="WATCHLIST">WATCHLIST</option>
                      <option value="BLACKLISTED">BLACKLISTED</option>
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
        <div className="border-t border-slate-800 pt-2 font-semibold">Purchase Manager</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">VP Procurement</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Managing Director</div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Evaluate Vendor / Contractor</h2>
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
                  Vendor / Contractor Name
                </label>
                <input
                  type="text"
                  required
                  value={form.vendor_name}
                  onChange={(e) => setForm({ ...form, vendor_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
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
                    Project / Site
                  </label>
                  <input
                    type="text"
                    placeholder="Site name"
                    value={form.project_name}
                    onChange={(e) => setForm({ ...form, project_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Period
                  </label>
                  <input
                    type="text"
                    required
                    value={form.review_period}
                    onChange={(e) => setForm({ ...form, review_period: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 rounded-lg border border-sky-100 bg-sky-50/50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Quality (0–10)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.5"
                    value={form.quality_score}
                    onChange={(e) => setForm({ ...form, quality_score: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Delivery (0–10)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.5"
                    value={form.delivery_score}
                    onChange={(e) => setForm({ ...form, delivery_score: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Safety (0–10)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.5"
                    value={form.safety_score}
                    onChange={(e) => setForm({ ...form, safety_score: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold">
                <span>Auto Overall Score: {calcScore.avg} / 10</span>
                <span className="text-sky-700">Suggested Band: {calcScore.band}</span>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Remarks
                </label>
                <input
                  type="text"
                  placeholder="Material quality, delay reasons, or safety audit feedback"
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
                  {submitting ? "Saving..." : "Save Scorecard"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}