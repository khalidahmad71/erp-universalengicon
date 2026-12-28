"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowLeftRight,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Truck,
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

interface ProjectOption {
  id: string;
  name?: string;
  project_name?: string;
}

interface StockAvailability {
  material_code: string;
  material_name: string;
  uom: string;
  available_qty: number;
  avg_rate: number;
}

export default function StockTransferPage() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<StockMovement | null>(null);

  const [form, setForm] = useState({
    movement_date: new Date().toISOString().split("T")[0],
    stn_number: "",
    from_site: "",
    to_site: "",
    material_code: "",
    material_name: "",
    uom: "NOS",
    qty: "",
    unit_rate: "",
    vehicle_no: "",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [movRes, projRes] = await Promise.all([
        supabase
          .from("stock_movements")
          .select("*")
          .order("movement_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase.from("projects").select("*"),
      ]);

      if (movRes.error) {
        setErrorMsg(movRes.error.message);
      } else {
        setMovements((movRes.data as StockMovement[]) || []);
      }

      if (!projRes.error && projRes.data) {
        const names = (projRes.data as ProjectOption[])
          .map((p) => p.project_name || p.name || "")
          .filter(Boolean);
        setProjects(Array.from(new Set(["Central Store", ...names])));
      } else {
        setProjects(["Central Store"]);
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

  // Calculate available stock across movements
  const stockAvailability = useMemo<StockAvailability[]>(() => {
    const map = new Map<string, StockAvailability & { in_qty: number; in_val: number }>();

    movements.forEach((m) => {
      const key = m.material_name;
      const existing = map.get(key) || {
        material_code: m.material_code || "GEN",
        material_name: m.material_name,
        uom: m.uom || "NOS",
        available_qty: 0,
        avg_rate: 0,
        in_qty: 0,
        in_val: 0,
      };

      const qty = Number(m.qty) || 0;
      const rate = Number(m.unit_rate) || 0;

      if (["122", "201", "221", "301-OUT"].includes(m.movement_type)) {
        existing.available_qty -= qty;
      } else {
        existing.available_qty += qty;
        if (m.movement_type === "101") {
          existing.in_qty += qty;
          existing.in_val += qty * rate;
        }
      }

      existing.avg_rate = existing.in_qty > 0 ? existing.in_val / existing.in_qty : rate;
      map.set(key, existing);
    });

    return Array.from(map.values()).sort((a, b) =>
      a.material_name.localeCompare(b.material_name)
    );
  }, [movements]);

  // Filter only 301 transfer records (show 301-OUT as primary STN row)
  const transferRecords = useMemo(() => {
    return movements.filter((m) => {
      const isTransfer =
        m.movement_type === "301" || m.movement_type === "301-OUT";
      if (!isTransfer) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        m.reference_doc?.toLowerCase().includes(q) ||
        m.material_name?.toLowerCase().includes(q) ||
        m.cost_center_code?.toLowerCase().includes(q) ||
        m.wbs_code?.toLowerCase().includes(q) ||
        m.remarks?.toLowerCase().includes(q)
      );
    });
  }, [movements, searchQuery]);

  const handleSelectMaterial = (materialName: string) => {
    const found = stockAvailability.find((s) => s.material_name === materialName);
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
    if (!form.from_site.trim() || !form.to_site.trim()) {
      setErrorMsg("From Site aur To Site dono zaroori hain.");
      return;
    }
    if (form.from_site.trim().toLowerCase() === form.to_site.trim().toLowerCase()) {
      setErrorMsg("From Site aur To Site same nahi ho sakte.");
      return;
    }
    if (!form.material_name.trim() || !qtyNum || qtyNum <= 0) {
      setErrorMsg("Valid material aur quantity (> 0) enter karein.");
      return;
    }

    const stockItem = stockAvailability.find(
      (s) => s.material_name.toLowerCase() === form.material_name.trim().toLowerCase()
    );
    if (stockItem && qtyNum > stockItem.available_qty) {
      setErrorMsg(
        `Insufficient stock! Available: ${stockItem.available_qty} ${stockItem.uom}`
      );
      return;
    }

    setSubmitting(true);
    const stnRef =
      form.stn_number.trim() ||
      `STN-${new Date().getFullYear().toString().slice(-2)}-${Date.now().toString().slice(-5)}`;

    const combinedRemarks = [
      `From: ${form.from_site.trim()} -> To: ${form.to_site.trim()}`,
      form.vehicle_no.trim() ? `Vehicle: ${form.vehicle_no.trim()}` : "",
      form.remarks.trim(),
    ]
      .filter(Boolean)
      .join(" | ");

    // Insert paired 301-OUT (Source) and 301-IN (Destination)
    const { error } = await supabase.from("stock_movements").insert([
      {
        movement_date: form.movement_date,
        movement_type: "301-OUT",
        material_code: form.material_code.trim() || "GEN",
        material_name: form.material_name.trim(),
        uom: form.uom.trim() || "NOS",
        qty: qtyNum,
        unit_rate: Number(form.unit_rate) || 0,
        reference_doc: stnRef,
        wbs_code: form.to_site.trim(),
        cost_center_code: form.from_site.trim(),
        remarks: combinedRemarks,
      },
      {
        movement_date: form.movement_date,
        movement_type: "301-IN",
        material_code: form.material_code.trim() || "GEN",
        material_name: form.material_name.trim(),
        uom: form.uom.trim() || "NOS",
        qty: qtyNum,
        unit_rate: Number(form.unit_rate) || 0,
        reference_doc: stnRef,
        wbs_code: form.to_site.trim(),
        cost_center_code: form.to_site.trim(),
        remarks: combinedRemarks,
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
      stn_number: "",
      from_site: "",
      to_site: "",
      material_code: "",
      material_name: "",
      uom: "NOS",
      qty: "",
      unit_rate: "",
      vehicle_no: "",
      remarks: "",
    });
    fetchData();
  };

  const handlePrintSTN = (record: StockMovement) => {
    setPrintRecord(record);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const totalTransferValue = transferRecords.reduce(
    (sum, r) => sum + (Number(r.qty) || 0) * (Number(r.unit_rate) || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* A4 Printable STN Challan (Visible Only on Print) */}
      {printRecord && (
        <div className="hidden print:block p-6 text-slate-900">
          <div className="border-b-2 border-slate-900 pb-4 text-center">
            <h1 className="text-2xl font-bold tracking-wide">UNIVERSAL ENGICON PVT LTD</h1>
            <p className="text-xs text-slate-600">
              EPC Infrastructure, Civil Construction &amp; Real Estate Development
            </p>
            <h2 className="mt-2 inline-block border border-slate-800 px-4 py-1 text-sm font-bold uppercase">
              Stock Transfer Note (STN — Movement 301)
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p><strong>STN Number:</strong> {printRecord.reference_doc}</p>
              <p><strong>Transfer Date:</strong> {printRecord.movement_date}</p>
            </div>
            <div>
              <p><strong>From Site / Store:</strong> {printRecord.cost_center_code || "—"}</p>
              <p><strong>To Site / Project:</strong> {printRecord.wbs_code || "—"}</p>
            </div>
          </div>

          <table className="mt-6 w-full border-collapse border border-slate-800 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-3 py-2 text-left">Code</th>
                <th className="border border-slate-800 px-3 py-2 text-left">Material Description</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Qty</th>
                <th className="border border-slate-800 px-3 py-2 text-left">UOM</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Rate (₹)</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Value (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-800 px-3 py-2">{printRecord.material_code}</td>
                <td className="border border-slate-800 px-3 py-2">{printRecord.material_name}</td>
                <td className="border border-slate-800 px-3 py-2 text-right">{printRecord.qty}</td>
                <td className="border border-slate-800 px-3 py-2">{printRecord.uom}</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printRecord.unit_rate || 0).toLocaleString("en-IN")}
                </td>
                <td className="border border-slate-800 px-3 py-2 text-right font-semibold">
                  ₹{((Number(printRecord.qty) || 0) * (Number(printRecord.unit_rate) || 0)).toLocaleString("en-IN")}
                </td>
              </tr>
            </tbody>
          </table>

          <p className="mt-4 text-xs text-slate-700">
            <strong>Remarks / Transport Details:</strong> {printRecord.remarks || "—"}
          </p>

          <div className="mt-16 grid grid-cols-3 gap-6 text-center text-xs">
            <div className="border-t border-slate-800 pt-2 font-semibold">Dispatched By (Site/Store)</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Store In-Charge</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Received By (Destination Site)</div>
          </div>
        </div>
      )}

      {/* Main Screen UI (Hidden on Print) */}
      <div className="space-y-6 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Stock Transfer Note (STN 301)
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Inter-Site &amp; Central Store Material Transfers with A4 Challan Print
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchData}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              onClick={() => {
                setErrorMsg(null);
                setShowModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800"
            >
              <Plus className="h-4 w-4" />
              New Stock Transfer (301)
            </button>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total STN Transfers</span>
              <ArrowLeftRight className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{transferRecords.length}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total Transferred Value</span>
              <Truck className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              ₹{totalTransferValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-500">
              Active Sites / Stores
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{projects.length}</p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search STN No, Material, Site..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>

        {/* Transfer Register Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">STN No</th>
                <th className="px-4 py-3">From Site</th>
                <th className="px-4 py-3">To Site</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Value (₹)</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading stock transfers...
                  </td>
                </tr>
              ) : transferRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No inter-site stock transfers recorded yet.
                  </td>
                </tr>
              ) : (
                transferRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {rec.movement_date}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-sky-700">
                      {rec.reference_doc}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{rec.cost_center_code || "—"}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{rec.wbs_code || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{rec.material_name}</div>
                      <div className="text-xs text-slate-500">{rec.material_code}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                      {Number(rec.qty).toLocaleString("en-IN")} {rec.uom}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                      ₹{((Number(rec.qty) || 0) * (Number(rec.unit_rate) || 0)).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handlePrintSTN(rec)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print STN
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: New Stock Transfer (301) */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Create Inter-Site Stock Transfer (STN 301)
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
                    Transfer Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.movement_date}
                    onChange={(e) => setForm({ ...form, movement_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    STN Number (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={form.stn_number}
                    onChange={(e) => setForm({ ...form, stn_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    From Site / Store
                  </label>
                  <input
                    list="site-options"
                    required
                    placeholder="Select or type source site"
                    value={form.from_site}
                    onChange={(e) => setForm({ ...form, from_site: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    To Site / Project
                  </label>
                  <input
                    list="site-options"
                    required
                    placeholder="Select or type destination site"
                    value={form.to_site}
                    onChange={(e) => setForm({ ...form, to_site: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <datalist id="site-options">
                  {projects.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Material Name
                </label>
                <input
                  list="stn-materials"
                  required
                  placeholder="Select material from stock"
                  value={form.material_name}
                  onChange={(e) => handleSelectMaterial(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
                <datalist id="stn-materials">
                  {stockAvailability.map((s) => (
                    <option key={s.material_name} value={s.material_name}>
                      Avail: {s.available_qty} {s.uom}
                    </option>
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Transfer Qty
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
                    Vehicle / Transport No
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BR-01-GA-4521"
                    value={form.vehicle_no}
                    onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="Urgent site requirement"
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
                  {submitting ? "Posting..." : "Post STN 301"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}