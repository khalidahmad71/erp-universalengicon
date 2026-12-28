"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface StockMovement {
  id: string;
  movement_type: string;
  material_code: string;
  material_name: string;
  uom: string;
  qty: number;
}

interface ReorderRule {
  id: string;
  material_code: string;
  material_name: string;
  uom: string;
  min_level: number;
  reorder_level: number;
  max_level: number;
  lead_time_days: number;
  site_name?: string | null;
  remarks?: string | null;
}

interface AlertRow extends ReorderRule {
  current_stock: number;
  shortfall_qty: number;
  status: "CRITICAL" | "REORDER" | "HEALTHY";
}

export default function ReorderAlertsPage() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [rules, setRules] = useState<ReorderRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "CRITICAL" | "REORDER" | "HEALTHY">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    material_code: "",
    material_name: "",
    uom: "NOS",
    min_level: "",
    reorder_level: "",
    max_level: "",
    lead_time_days: "7",
    site_name: "Central Store",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [movRes, ruleRes] = await Promise.all([
        supabase
          .from("stock_movements")
          .select("id, movement_type, material_code, material_name, uom, qty"),
        supabase
          .from("material_reorder_levels")
          .select("*")
          .order("material_name", { ascending: true }),
      ]);

      if (!movRes.error && movRes.data) {
        setMovements(movRes.data as StockMovement[]);
      }

      if (ruleRes.error) {
        setErrorMsg(ruleRes.error.message);
      } else {
        setRules((ruleRes.data as ReorderRule[]) || []);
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

  // Calculate live closing stock per material from stock_movements
  const liveStockMap = useMemo(() => {
    const map = new Map<string, { code: string; uom: string; qty: number }>();
    movements.forEach((m) => {
      const key = (m.material_name || "").trim().toLowerCase();
      if (!key) return;
      const existing = map.get(key) || {
        code: m.material_code || "GEN",
        uom: m.uom || "NOS",
        qty: 0,
      };
      const qty = Number(m.qty) || 0;
      if (["122", "201", "221", "301-OUT"].includes(m.movement_type)) {
        existing.qty -= qty;
      } else {
        existing.qty += qty;
      }
      map.set(key, existing);
    });
    return map;
  }, [movements]);

  // Combine rules with live stock
  const alertRows = useMemo<AlertRow[]>(() => {
    return rules.map((r) => {
      const live = liveStockMap.get((r.material_name || "").trim().toLowerCase());
      const current_stock = live ? Math.max(0, live.qty) : 0;
      const minLvl = Number(r.min_level) || 0;
      const reorderLvl = Number(r.reorder_level) || 0;
      const maxLvl = Number(r.max_level) || reorderLvl;

      let status: "CRITICAL" | "REORDER" | "HEALTHY" = "HEALTHY";
      if (current_stock <= minLvl) {
        status = "CRITICAL";
      } else if (current_stock <= reorderLvl) {
        status = "REORDER";
      }

      const shortfall_qty =
        status === "HEALTHY" ? 0 : Math.max(0, maxLvl - current_stock);

      return {
        ...r,
        current_stock,
        shortfall_qty,
        status,
      };
    });
  }, [rules, liveStockMap]);

  const filteredRows = useMemo(() => {
    return alertRows.filter((row) => {
      if (filterStatus !== "ALL" && row.status !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        row.material_name?.toLowerCase().includes(q) ||
        row.material_code?.toLowerCase().includes(q) ||
        row.site_name?.toLowerCase().includes(q)
      );
    });
  }, [alertRows, filterStatus, searchQuery]);

  const knownMaterials = useMemo(() => {
    const names = new Set<string>();
    movements.forEach((m) => {
      if (m.material_name) names.add(m.material_name);
    });
    return Array.from(names).sort();
  }, [movements]);

  const handleMaterialChange = (name: string) => {
    const live = liveStockMap.get(name.trim().toLowerCase());
    setForm((prev) => ({
      ...prev,
      material_name: name,
      material_code: live ? live.code : prev.material_code,
      uom: live ? live.uom : prev.uom,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.material_name.trim()) {
      setErrorMsg("Material Name zaroori hai.");
      return;
    }

    const minLvl = Number(form.min_level) || 0;
    const reorderLvl = Number(form.reorder_level) || 0;
    const maxLvl = Number(form.max_level) || reorderLvl;

    if (reorderLvl < minLvl) {
      setErrorMsg("Reorder Level, Min Level se kam nahi ho sakta.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("material_reorder_levels").insert([
      {
        material_code: form.material_code.trim() || "GEN",
        material_name: form.material_name.trim(),
        uom: form.uom.trim() || "NOS",
        min_level: minLvl,
        reorder_level: reorderLvl,
        max_level: maxLvl,
        lead_time_days: Number(form.lead_time_days) || 7,
        site_name: form.site_name.trim() || "Central Store",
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
      material_code: "",
      material_name: "",
      uom: "NOS",
      min_level: "",
      reorder_level: "",
      max_level: "",
      lead_time_days: "7",
      site_name: "Central Store",
      remarks: "",
    });
    fetchData();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("material_reorder_levels")
      .delete()
      .eq("id", id);
    if (!error) {
      fetchData();
    }
  };

  const criticalCount = alertRows.filter((r) => r.status === "CRITICAL").length;
  const reorderCount = alertRows.filter((r) => r.status === "REORDER").length;
  const healthyCount = alertRows.filter((r) => r.status === "HEALTHY").length;

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Central Store — Low-Stock &amp; Reorder Replenishment Report
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Generated on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reorder &amp; Low-Stock Alerts
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live Stock Threshold Monitoring &amp; Automated Replenishment Triggers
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
            Add Reorder Rule
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 print:hidden">
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
            <span>Critical (Below Min)</span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{criticalCount}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
            <span>Reorder Needed</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{reorderCount}</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Healthy Stock</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{healthyCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search material or site..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "CRITICAL", "REORDER", "HEALTHY"] as const).map((st) => (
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

      {/* Alerts Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Material</th>
              <th className="px-4 py-3 text-right">Live Stock</th>
              <th className="px-4 py-3 text-right">Min Level</th>
              <th className="px-4 py-3 text-right">Reorder Level</th>
              <th className="px-4 py-3 text-right">Suggested Order</th>
              <th className="px-4 py-3 text-center">Lead Time</th>
              <th className="px-4 py-3 text-center print:hidden">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Checking live stock against reorder levels...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No reorder rules configured yet. Click &quot;Add Reorder Rule&quot; to begin.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3">
                    {row.status === "CRITICAL" ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                        CRITICAL
                      </span>
                    ) : row.status === "REORDER" ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                        REORDER
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                        HEALTHY
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.material_name}</div>
                    <div className="text-xs text-slate-500">
                      {row.material_code} • {row.site_name || "Central Store"}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                    {row.current_stock.toLocaleString("en-IN")} {row.uom}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                    {Number(row.min_level).toLocaleString("en-IN")}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                    {Number(row.reorder_level).toLocaleString("en-IN")}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-sky-700">
                    {row.shortfall_qty > 0
                      ? `${row.shortfall_qty.toLocaleString("en-IN")} ${row.uom}`
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-center text-xs text-slate-600">
                    {row.lead_time_days || 7} days
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-center print:hidden">
                    <div className="flex items-center justify-center gap-2">
                      {row.status !== "HEALTHY" && (
                        <Link
                          href="/mr"
                          className="inline-flex items-center gap-1 rounded-md bg-sky-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-sky-800"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" />
                          Raise MR
                        </Link>
                      )}
                      <button
                        onClick={() => handleDelete(row.id)}
                        title="Delete rule"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Add Reorder Rule */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Configure Material Reorder Level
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
                  Material Name
                </label>
                <input
                  list="reorder-materials"
                  required
                  placeholder="Select or type material name"
                  value={form.material_name}
                  onChange={(e) => handleMaterialChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
                <datalist id="reorder-materials">
                  {knownMaterials.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Code
                  </label>
                  <input
                    type="text"
                    placeholder="GEN"
                    value={form.material_code}
                    onChange={(e) => setForm({ ...form, material_code: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    UOM
                  </label>
                  <input
                    type="text"
                    value={form.uom}
                    onChange={(e) => setForm({ ...form, uom: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Lead Time (Days)
                  </label>
                  <input
                    type="number"
                    value={form.lead_time_days}
                    onChange={(e) => setForm({ ...form, lead_time_days: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-rose-600">
                    Min Level
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.min_level}
                    onChange={(e) => setForm({ ...form, min_level: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-amber-600">
                    Reorder Level
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.reorder_level}
                    onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-emerald-600">
                    Max Level
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.max_level}
                    onChange={(e) => setForm({ ...form, max_level: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Store / Site Name
                </label>
                <input
                  type="text"
                  value={form.site_name}
                  onChange={(e) => setForm({ ...form, site_name: e.target.value })}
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
                  {submitting ? "Saving..." : "Save Rule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}