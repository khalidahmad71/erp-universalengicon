"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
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

interface StockMovement {
  id: string;
  movement_type: string;
  material_code: string;
  material_name: string;
  uom: string;
  qty: number;
  unit_rate: number;
}

interface StockAuditRecord {
  id: string;
  audit_date: string;
  site_name: string | null;
  material_code: string;
  material_name: string;
  uom: string;
  book_qty: number;
  physical_qty: number;
  variance_qty: number;
  unit_rate: number;
  variance_value: number;
  auditor_name: string | null;
  status: string;
  remarks: string | null;
  created_at?: string;
}

export default function StockAuditPage() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [audits, setAudits] = useState<StockAuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "SHORTAGE" | "EXCESS" | "MATCHED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    audit_date: new Date().toISOString().split("T")[0],
    site_name: "Central Store",
    material_code: "",
    material_name: "",
    uom: "NOS",
    book_qty: "0",
    physical_qty: "",
    unit_rate: "0",
    auditor_name: "",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [movRes, auditRes] = await Promise.all([
        supabase
          .from("stock_movements")
          .select("id, movement_type, material_code, material_name, uom, qty, unit_rate"),
        supabase
          .from("physical_stock_audits")
          .select("*")
          .order("audit_date", { ascending: false })
          .order("created_at", { ascending: false }),
      ]);

      if (!movRes.error && movRes.data) {
        setMovements(movRes.data as StockMovement[]);
      }

      if (auditRes.error) {
        setErrorMsg(auditRes.error.message);
      } else {
        setAudits((auditRes.data as StockAuditRecord[]) || []);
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

  // Live Book Stock Map from stock_movements
  const bookStockMap = useMemo(() => {
    const map = new Map<
      string,
      { code: string; uom: string; qty: number; avgRate: number; inQty: number; inVal: number }
    >();

    movements.forEach((m) => {
      const key = (m.material_name || "").trim().toLowerCase();
      if (!key) return;
      const existing = map.get(key) || {
        code: m.material_code || "GEN",
        uom: m.uom || "NOS",
        qty: 0,
        avgRate: 0,
        inQty: 0,
        inVal: 0,
      };

      const qty = Number(m.qty) || 0;
      const rate = Number(m.unit_rate) || 0;

      if (["122", "201", "221", "301-OUT"].includes(m.movement_type)) {
        existing.qty -= qty;
      } else {
        existing.qty += qty;
        if (m.movement_type === "101") {
          existing.inQty += qty;
          existing.inVal += qty * rate;
        }
      }

      existing.avgRate = existing.inQty > 0 ? existing.inVal / existing.inQty : rate;
      map.set(key, existing);
    });

    return map;
  }, [movements]);

  const knownMaterials = useMemo(() => {
    const names = new Set<string>();
    movements.forEach((m) => {
      if (m.material_name) names.add(m.material_name);
    });
    return Array.from(names).sort();
  }, [movements]);

  const handleMaterialSelect = (name: string) => {
    const live = bookStockMap.get(name.trim().toLowerCase());
    if (live) {
      setForm((prev) => ({
        ...prev,
        material_name: name,
        material_code: live.code,
        uom: live.uom,
        book_qty: Math.max(0, live.qty).toString(),
        unit_rate: live.avgRate ? live.avgRate.toFixed(2) : "0",
      }));
    } else {
      setForm((prev) => ({ ...prev, material_name: name }));
    }
  };

  const previewVariance = useMemo(() => {
    const book = Number(form.book_qty) || 0;
    const phys = Number(form.physical_qty);
    const rate = Number(form.unit_rate) || 0;
    if (form.physical_qty === "" || isNaN(phys)) {
      return { qty: 0, val: 0, status: "MATCHED" as const };
    }
    const diff = phys - book;
    const status =
      diff < 0 ? ("SHORTAGE" as const) : diff > 0 ? ("EXCESS" as const) : ("MATCHED" as const);
    return { qty: diff, val: diff * rate, status };
  }, [form.book_qty, form.physical_qty, form.unit_rate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.material_name.trim() || form.physical_qty === "") {
      setErrorMsg("Material Name aur Physical Count zaroori hai.");
      return;
    }

    const bookNum = Number(form.book_qty) || 0;
    const physNum = Number(form.physical_qty) || 0;
    const rateNum = Number(form.unit_rate) || 0;
    const varQty = physNum - bookNum;
    const varVal = varQty * rateNum;
    const status = varQty < 0 ? "SHORTAGE" : varQty > 0 ? "EXCESS" : "MATCHED";

    setSubmitting(true);
    const { error } = await supabase.from("physical_stock_audits").insert([
      {
        audit_date: form.audit_date,
        site_name: form.site_name.trim() || "Central Store",
        material_code: form.material_code.trim() || "GEN",
        material_name: form.material_name.trim(),
        uom: form.uom.trim() || "NOS",
        book_qty: bookNum,
        physical_qty: physNum,
        variance_qty: varQty,
        unit_rate: rateNum,
        variance_value: varVal,
        auditor_name: form.auditor_name.trim() || null,
        status,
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
      audit_date: new Date().toISOString().split("T")[0],
      site_name: "Central Store",
      material_code: "",
      material_name: "",
      uom: "NOS",
      book_qty: "0",
      physical_qty: "",
      unit_rate: "0",
      auditor_name: "",
      remarks: "",
    });
    fetchData();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("physical_stock_audits")
      .delete()
      .eq("id", id);
    if (!error) {
      fetchData();
    }
  };

  const filteredAudits = useMemo(() => {
    return audits.filter((a) => {
      if (filterStatus !== "ALL" && a.status !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        a.material_name?.toLowerCase().includes(q) ||
        a.material_code?.toLowerCase().includes(q) ||
        a.site_name?.toLowerCase().includes(q) ||
        a.auditor_name?.toLowerCase().includes(q)
      );
    });
  }, [audits, filterStatus, searchQuery]);

  const shortageCount = audits.filter((a) => a.status === "SHORTAGE").length;
  const excessCount = audits.filter((a) => a.status === "EXCESS").length;
  const matchedCount = audits.filter((a) => a.status === "MATCHED").length;
  const netVarianceValue = audits.reduce((sum, a) => sum + (Number(a.variance_value) || 0), 0);

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Central Store — Physical Stock Verification &amp; Audit Reconciliation Report
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Physical Stock Audit
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Book Stock vs Physical Count Verification &amp; Variance Valuation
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
            Print Audit Sheet
          </button>

          <button
            onClick={() => {
              setErrorMsg(null);
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800"
          >
            <Plus className="h-4 w-4" />
            Record Audit Count
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
            <span>Shortages</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{shortageCount}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
            <span>Excess Found</span>
            <TrendingUp className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{excessCount}</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Matched</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{matchedCount}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Net Variance Value</span>
            <ClipboardCheck className="h-4 w-4 text-slate-400" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold ${
              netVarianceValue < 0
                ? "text-rose-700"
                : netVarianceValue > 0
                ? "text-amber-700"
                : "text-slate-900"
            }`}
          >
            ₹{netVarianceValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search material, site, auditor..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "SHORTAGE", "EXCESS", "MATCHED"] as const).map((st) => (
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

      {/* Audit Register Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Material &amp; Site</th>
              <th className="px-4 py-3 text-right">Book Qty</th>
              <th className="px-4 py-3 text-right">Physical Qty</th>
              <th className="px-4 py-3 text-right">Variance</th>
              <th className="px-4 py-3 text-right">Variance Value (₹)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Auditor</th>
              <th className="px-4 py-3 text-center print:hidden">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                  Loading physical stock audits...
                </td>
              </tr>
            ) : filteredAudits.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                  No stock audit records found. Click &quot;Record Audit Count&quot; to start.
                </td>
              </tr>
            ) : (
              filteredAudits.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {row.audit_date}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.material_name}</div>
                    <div className="text-xs text-slate-500">
                      {row.material_code} • {row.site_name || "Central Store"}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                    {Number(row.book_qty).toLocaleString("en-IN")} {row.uom}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                    {Number(row.physical_qty).toLocaleString("en-IN")} {row.uom}
                  </td>
                  <td
                    className={`whitespace-nowrap px-4 py-3 text-right font-bold ${
                      row.variance_qty < 0
                        ? "text-rose-700"
                        : row.variance_qty > 0
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {row.variance_qty > 0 ? "+" : ""}
                    {Number(row.variance_qty).toLocaleString("en-IN")}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-800">
                    ₹{Number(row.variance_value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {row.status === "SHORTAGE" ? (
                      <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                        SHORTAGE
                      </span>
                    ) : row.status === "EXCESS" ? (
                      <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                        EXCESS
                      </span>
                    ) : (
                      <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                        MATCHED
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {row.auditor_name || "—"}
                  </td>
                  <td className="px-4 py-3 text-center print:hidden">
                    <button
                      onClick={() => handleDelete(row.id)}
                      title="Delete audit record"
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
        <div className="border-t border-slate-800 pt-2 font-semibold">Store In-Charge</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Site Engineer / Project Manager</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Finance &amp; Internal Auditor</div>
      </div>

      {/* Modal: Record Physical Audit */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Record Physical Stock Audit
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
                    Audit Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.audit_date}
                    onChange={(e) => setForm({ ...form, audit_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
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
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Material Name
                </label>
                <input
                  list="audit-materials"
                  required
                  placeholder="Select from live stock or type material"
                  value={form.material_name}
                  onChange={(e) => handleMaterialSelect(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
                <datalist id="audit-materials">
                  {knownMaterials.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Book Qty (Live)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.book_qty}
                    onChange={(e) => setForm({ ...form, book_qty: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-sky-700">
                    Physical Count
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.physical_qty}
                    onChange={(e) => setForm({ ...form, physical_qty: e.target.value })}
                    className="w-full rounded-lg border border-sky-400 px-3 py-2 text-sm font-semibold focus:border-sky-600 focus:outline-none"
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

              {/* Live Variance Preview */}
              {form.physical_qty !== "" && (
                <div
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold ${
                    previewVariance.status === "SHORTAGE"
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : previewVariance.status === "EXCESS"
                      ? "border-amber-200 bg-amber-50 text-amber-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <span>
                    Variance: {previewVariance.qty > 0 ? "+" : ""}
                    {previewVariance.qty} {form.uom} ({previewVariance.status})
                  </span>
                  <span>
                    Value: ₹{previewVariance.val.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Auditor Name
                  </label>
                  <input
                    type="text"
                    placeholder="Verified by"
                    value={form.auditor_name}
                    onChange={(e) => setForm({ ...form, auditor_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="Reason for variance (if any)"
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
                  {submitting ? "Saving..." : "Save Audit Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}