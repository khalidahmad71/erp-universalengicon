"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Plus,
  Printer,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface StockMovement {
  id: string;
  movement_date: string;
  movement_type: string;
  material_code: string;
  material_name: string;
  uom: string;
  qty: number;
  unit_rate: number;
  reference_doc: string;
  wbs_code: string | null;
  cost_center_code: string | null;
  remarks: string | null;
  created_at: string;
}

interface StockSummaryRow {
  material_code: string;
  material_name: string;
  uom: string;
  total_in: number;
  total_out: number;
  closing_qty: number;
  avg_rate: number;
  closing_value: number;
}

const MOVEMENT_LABELS: Record<string, { label: string; badge: string; dir: "IN" | "OUT" }> = {
  "101": {
    label: "101 — GRN Receipt",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dir: "IN",
  },
  "122": {
    label: "122 — RTV / Debit Note",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    dir: "OUT",
  },
  "201": {
    label: "201 — Issue to Cost Center",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dir: "OUT",
  },
  "221": {
    label: "221 — Issue to Project (WBS)",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dir: "OUT",
  },
};

export default function StockLedgerPage() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"ledger" | "summary">("ledger");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    movement_date: new Date().toISOString().split("T")[0],
    movement_type: "221",
    material_code: "",
    material_name: "",
    uom: "NOS",
    qty: "",
    unit_rate: "",
    reference_doc: "",
    wbs_code: "",
    cost_center_code: "",
    remarks: "",
  });

  const fetchMovements = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("stock_movements")
      .select("*")
      .order("movement_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setMovements((data as StockMovement[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMovements();
  }, []);

  // Live Stock Summary Calculation
  const stockSummary = useMemo<StockSummaryRow[]>(() => {
    const map = new Map<string, StockSummaryRow & { in_value: number }>();

    movements.forEach((m) => {
      const key = `${m.material_code || "GEN"}__${m.material_name}`;
      const existing = map.get(key) || {
        material_code: m.material_code || "GEN",
        material_name: m.material_name,
        uom: m.uom || "NOS",
        total_in: 0,
        total_out: 0,
        closing_qty: 0,
        avg_rate: 0,
        closing_value: 0,
        in_value: 0,
      };

      const qty = Number(m.qty) || 0;
      const rate = Number(m.unit_rate) || 0;
      const isOut = ["122", "201", "221"].includes(m.movement_type);

      if (isOut) {
        existing.total_out += qty;
      } else {
        existing.total_in += qty;
        existing.in_value += qty * rate;
      }

      existing.closing_qty = existing.total_in - existing.total_out;
      existing.avg_rate = existing.total_in > 0 ? existing.in_value / existing.total_in : rate;
      existing.closing_value = Math.max(0, existing.closing_qty * existing.avg_rate);

      map.set(key, existing);
    });

    return Array.from(map.values()).sort((a, b) =>
      a.material_name.localeCompare(b.material_name)
    );
  }, [movements]);

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      if (filterType !== "ALL" && m.movement_type !== filterType) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        m.material_name?.toLowerCase().includes(q) ||
        m.material_code?.toLowerCase().includes(q) ||
        m.reference_doc?.toLowerCase().includes(q) ||
        m.wbs_code?.toLowerCase().includes(q) ||
        m.cost_center_code?.toLowerCase().includes(q)
      );
    });
  }, [movements, filterType, searchQuery]);

  const handleSelectMaterial = (materialName: string) => {
    const found = stockSummary.find((s) => s.material_name === materialName);
    if (found) {
      setForm((prev) => ({
        ...prev,
        material_code: found.material_code,
        material_name: found.material_name,
        uom: found.uom,
        unit_rate: found.avg_rate ? found.avg_rate.toFixed(2) : "",
      }));
    } else {
      setForm((prev) => ({ ...prev, material_name: materialName }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const qtyNum = Number(form.qty);
    if (!form.material_name.trim() || !qtyNum || qtyNum <= 0) {
      setErrorMsg("Material name aur valid quantity (> 0) zaroori hai.");
      return;
    }

    // Check available stock for OUT movements (122, 201, 221)
    const stockItem = stockSummary.find(
      (s) =>
        s.material_name.toLowerCase() === form.material_name.trim().toLowerCase()
    );
    if (stockItem && qtyNum > stockItem.closing_qty) {
      setErrorMsg(
        `Insufficient stock! Available: ${stockItem.closing_qty} ${stockItem.uom}`
      );
      return;
    }

    setSubmitting(true);
    const autoRef =
      form.reference_doc.trim() ||
      `${form.movement_type === "122" ? "RTV" : "ISS"}-${Date.now().toString().slice(-6)}`;

    const { error } = await supabase.from("stock_movements").insert([
      {
        movement_date: form.movement_date,
        movement_type: form.movement_type,
        material_code: form.material_code.trim() || "GEN",
        material_name: form.material_name.trim(),
        uom: form.uom.trim() || "NOS",
        qty: qtyNum,
        unit_rate: Number(form.unit_rate) || 0,
        reference_doc: autoRef,
        wbs_code: form.wbs_code.trim() || null,
        cost_center_code: form.cost_center_code.trim() || null,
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
      movement_date: new Date().toISOString().split("T")[0],
      movement_type: "221",
      material_code: "",
      material_name: "",
      uom: "NOS",
      qty: "",
      unit_rate: "",
      reference_doc: "",
      wbs_code: "",
      cost_center_code: "",
      remarks: "",
    });
    fetchMovements();
  };

  const totalInventoryValue = stockSummary.reduce((acc, s) => acc + s.closing_value, 0);

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-800 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Central Store — Stock Ledger & Material Movement Register
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Central Store Stock Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            GRN Receipts (101), RTV Debit Notes (122) & Site Material Issues (201 / 221)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchMovements}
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
            Post Issue / RTV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Movements</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{movements.length}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>GRN Receipts (101)</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {movements.filter((m) => m.movement_type === "101").length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Issues & RTV (201/221/122)</span>
            <ArrowUpRight className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-sky-700">
            {movements.filter((m) => ["122", "201", "221"].includes(m.movement_type)).length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Closing Stock Value</span>
            <RotateCcw className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{totalInventoryValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            onClick={() => setActiveTab("ledger")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
              activeTab === "ledger"
                ? "bg-sky-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Movement Ledger
          </button>
          <button
            onClick={() => setActiveTab("summary")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
              activeTab === "summary"
                ? "bg-sky-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Closing Stock Summary
          </button>
        </div>

        {activeTab === "ledger" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search material, GRN, WBS..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-60 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="101">101 — GRN Receipt</option>
              <option value="221">221 — Issue to Project (WBS)</option>
              <option value="201">201 — Issue to Cost Center</option>
              <option value="122">122 — RTV / Debit Note</option>
            </select>
          </div>
        )}
      </div>

      {/* Table Content */}
      {activeTab === "ledger" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Rate (₹)</th>
                <th className="px-4 py-3">Ref Doc</th>
                <th className="px-4 py-3">WBS / Cost Center</th>
                <th className="px-4 py-3">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading stock movements...
                  </td>
                </tr>
              ) : filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No stock movements recorded yet.
                  </td>
                </tr>
              ) : (
                filteredMovements.map((m) => {
                  const meta = MOVEMENT_LABELS[m.movement_type] || {
                    label: m.movement_type,
                    badge: "bg-slate-100 text-slate-700 border-slate-200",
                    dir: "IN",
                  };
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {m.movement_date}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{m.material_name}</div>
                        <div className="text-xs text-slate-500">{m.material_code}</div>
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                          meta.dir === "OUT" ? "text-rose-700" : "text-emerald-700"
                        }`}
                      >
                        {meta.dir === "OUT" ? "-" : "+"}
                        {Number(m.qty).toLocaleString("en-IN")} {m.uom}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                        ₹{Number(m.unit_rate || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {m.reference_doc}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {m.wbs_code || "—"} / {m.cost_center_code || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {m.remarks || "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Material Name</th>
                <th className="px-4 py-3">UOM</th>
                <th className="px-4 py-3 text-right">Total IN (101)</th>
                <th className="px-4 py-3 text-right">Total OUT</th>
                <th className="px-4 py-3 text-right">Closing Stock</th>
                <th className="px-4 py-3 text-right">Avg Rate (₹)</th>
                <th className="px-4 py-3 text-right">Stock Value (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stockSummary.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No inventory summary available yet.
                  </td>
                </tr>
              ) : (
                stockSummary.map((row) => (
                  <tr key={`${row.material_code}-${row.material_name}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {row.material_code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{row.material_name}</td>
                    <td className="px-4 py-3 text-slate-600">{row.uom}</td>
                    <td className="px-4 py-3 text-right text-emerald-700">
                      {row.total_in.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-700">
                      {row.total_out.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {row.closing_qty.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      ₹{row.avg_rate.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      ₹{row.closing_value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: Post Material Issue (201/221) or RTV Debit Note (122) */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Post Material Issue / RTV Debit Note
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {errorMsg && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Movement Type
                  </label>
                  <select
                    value={form.movement_type}
                    onChange={(e) => setForm({ ...form, movement_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="221">221 — Issue to Project (WBS)</option>
                    <option value="201">201 — Issue to Cost Center</option>
                    <option value="122">122 — RTV / Debit Note</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Movement Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.movement_date}
                    onChange={(e) => setForm({ ...form, movement_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Material Name
                </label>
                <input
                  list="available-materials"
                  required
                  placeholder="Select from stock or type material name"
                  value={form.material_name}
                  onChange={(e) => handleSelectMaterial(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
                <datalist id="available-materials">
                  {stockSummary.map((s) => (
                    <option key={s.material_name} value={s.material_name}>
                      Avail: {s.closing_qty} {s.uom}
                    </option>
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Qty
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.qty}
                    onChange={(e) => setForm({ ...form, qty: e.target.value })}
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
                    Unit Rate (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.unit_rate}
                    onChange={(e) => setForm({ ...form, unit_rate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    WBS / Project Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PRJ-01 / WBS-RCC"
                    value={form.wbs_code}
                    onChange={(e) => setForm({ ...form, wbs_code: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Cost Center / Site Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Patna Site / Central Yard"
                    value={form.cost_center_code}
                    onChange={(e) => setForm({ ...form, cost_center_code: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Reference Doc (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={form.reference_doc}
                    onChange={(e) => setForm({ ...form, reference_doc: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Remarks / Reason
                  </label>
                  <input
                    type="text"
                    placeholder="Issued to contractor / Damaged RTV"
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
                  {submitting ? "Posting..." : "Post Movement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}