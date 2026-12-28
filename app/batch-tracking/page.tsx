"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ClipboardCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
  Layers,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface MaterialBatch {
  id: string;
  batch_no: string;
  heat_no: string | null;
  material_name: string;
  material_code: string | null;
  site_name: string | null;
  grn_number: string | null;
  mfg_date: string | null;
  expiry_date: string | null;
  received_qty: number;
  remaining_qty: number;
  uom: string;
  mtc_number: string | null;
  qc_status: string;
  status: string;
  remarks: string | null;
  created_at?: string;
}

export default function BatchTrackingPage() {
  const [batches, setBatches] = useState<MaterialBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ACTIVE" | "EXPIRING" | "EXPIRED" | "CONSUMED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    batch_no: "",
    heat_no: "",
    material_name: "",
    material_code: "",
    site_name: "Central Store",
    grn_number: "",
    mfg_date: new Date().toISOString().split("T")[0],
    expiry_date: "",
    received_qty: "",
    uom: "BAGS",
    mtc_number: "",
    qc_status: "APPROVED",
    remarks: "",
  });

  const fetchBatches = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("material_batches")
      .select("*")
      .order("expiry_date", { ascending: true, nullsFirst: false })
      .order("mfg_date", { ascending: true });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setBatches((data as MaterialBatch[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchBatches();
  }, []);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  // Compute live expiry status & FIFO priority per material
  const enrichedBatches = useMemo(() => {
    const firstActiveByMaterial = new Set<string>();

    return batches.map((b) => {
      let computedStatus: "ACTIVE" | "EXPIRING" | "EXPIRED" | "CONSUMED" = "ACTIVE";

      if (b.status === "CONSUMED" || Number(b.remaining_qty) <= 0) {
        computedStatus = "CONSUMED";
      } else if (b.expiry_date) {
        const exp = new Date(b.expiry_date);
        exp.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) {
          computedStatus = "EXPIRED";
        } else if (diffDays <= 30) {
          computedStatus = "EXPIRING";
        }
      }

      const matKey = (b.material_name || "").trim().toLowerCase();
      let isFifoFirst = false;
      if (
        (computedStatus === "ACTIVE" || computedStatus === "EXPIRING") &&
        matKey &&
        !firstActiveByMaterial.has(matKey)
      ) {
        firstActiveByMaterial.add(matKey);
        isFifoFirst = true;
      }

      return {
        ...b,
        computedStatus,
        isFifoFirst,
      };
    });
  }, [batches, today]);

  const filteredBatches = useMemo(() => {
    return enrichedBatches.filter((b) => {
      if (filterStatus !== "ALL" && b.computedStatus !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        b.batch_no?.toLowerCase().includes(q) ||
        b.heat_no?.toLowerCase().includes(q) ||
        b.material_name?.toLowerCase().includes(q) ||
        b.grn_number?.toLowerCase().includes(q) ||
        b.mtc_number?.toLowerCase().includes(q) ||
        b.site_name?.toLowerCase().includes(q)
      );
    });
  }, [enrichedBatches, filterStatus, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const qtyNum = Number(form.received_qty);
    if (!form.batch_no.trim() || !form.material_name.trim() || !qtyNum || qtyNum <= 0) {
      setErrorMsg("Batch No, Material Name, aur valid Quantity (> 0) zaroori hai.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("material_batches").insert([
      {
        batch_no: form.batch_no.trim().toUpperCase(),
        heat_no: form.heat_no.trim().toUpperCase() || null,
        material_name: form.material_name.trim(),
        material_code: form.material_code.trim() || "GEN",
        site_name: form.site_name.trim() || "Central Store",
        grn_number: form.grn_number.trim() || null,
        mfg_date: form.mfg_date || null,
        expiry_date: form.expiry_date || null,
        received_qty: qtyNum,
        remaining_qty: qtyNum,
        uom: form.uom.trim() || "BAGS",
        mtc_number: form.mtc_number.trim() || null,
        qc_status: form.qc_status,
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
      batch_no: "",
      heat_no: "",
      material_name: "",
      material_code: "",
      site_name: "Central Store",
      grn_number: "",
      mfg_date: new Date().toISOString().split("T")[0],
      expiry_date: "",
      received_qty: "",
      uom: "BAGS",
      mtc_number: "",
      qc_status: "APPROVED",
      remarks: "",
    });
    fetchBatches();
  };

  const handleMarkConsumed = async (id: string) => {
    const { error } = await supabase
      .from("material_batches")
      .update({ status: "CONSUMED", remaining_qty: 0 })
      .eq("id", id);
    if (!error) {
      fetchBatches();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("material_batches")
      .delete()
      .eq("id", id);
    if (!error) {
      fetchBatches();
    }
  };

  const activeCount = enrichedBatches.filter((b) => b.computedStatus === "ACTIVE").length;
  const expiringCount = enrichedBatches.filter((b) => b.computedStatus === "EXPIRING").length;
  const expiredCount = enrichedBatches.filter((b) => b.computedStatus === "EXPIRED").length;

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Central Store &amp; QC — Material Batch, Heat No &amp; FIFO Register
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Batch / Heat No &amp; FIFO Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Cement Shelf-Life Monitoring, TMT Steel Heat Numbers, MTC Traceability &amp; FIFO Queue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchBatches}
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
            Register Batch / Heat No
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Batches</span>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{batches.length}</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Active Healthy</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{activeCount}</p>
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
            <span>Expired (QC Hold)</span>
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
            placeholder="Search Batch, Heat No, MTC, Material..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
          {(["ALL", "ACTIVE", "EXPIRING", "EXPIRED", "CONSUMED"] as const).map((st) => (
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

      {/* Batch Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Batch / Heat No</th>
              <th className="px-4 py-3">Material &amp; Site</th>
              <th className="px-4 py-3">Mfg / Expiry Date</th>
              <th className="px-4 py-3 text-right">Remaining / Recd</th>
              <th className="px-4 py-3">MTC / GRN</th>
              <th className="px-4 py-3">Status &amp; FIFO</th>
              <th className="px-4 py-3 text-center print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Loading material batches...
                </td>
              </tr>
            ) : filteredBatches.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No batch or heat numbers registered yet.
                </td>
              </tr>
            ) : (
              filteredBatches.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="font-mono text-xs font-bold text-sky-700">{row.batch_no}</div>
                    {row.heat_no && (
                      <div className="font-mono text-[11px] text-slate-500">
                        Heat: {row.heat_no}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.material_name}</div>
                    <div className="text-xs text-slate-500">{row.site_name || "Central Store"}</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                    <div>Mfg: {row.mfg_date || "—"}</div>
                    <div className={row.computedStatus === "EXPIRED" ? "font-bold text-rose-700" : ""}>
                      Exp: {row.expiry_date || "No Expiry"}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="font-bold text-slate-900">
                      {Number(row.remaining_qty).toLocaleString("en-IN")} {row.uom}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      of {Number(row.received_qty).toLocaleString("en-IN")}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>MTC: {row.mtc_number || "—"}</div>
                    <div className="text-slate-400">GRN: {row.grn_number || "—"}</div>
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
                      ) : row.computedStatus === "CONSUMED" ? (
                        <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                          CONSUMED
                        </span>
                      ) : (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          ACTIVE
                        </span>
                      )}

                      {row.isFifoFirst && (
                        <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">
                          ISSUE FIRST (FIFO)
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-center print:hidden">
                    <div className="flex items-center justify-center gap-1.5">
                      {row.computedStatus !== "CONSUMED" && (
                        <button
                          onClick={() => handleMarkConsumed(row.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          <ClipboardCheck className="h-3 w-3" />
                          Consumed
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
        <div className="border-t border-slate-800 pt-2 font-semibold">Store In-Charge</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">QA / QC Engineer</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Project Manager</div>
      </div>

      {/* Modal: Register Batch / Heat No */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Register Material Batch / Heat Number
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
                    Batch / Lot No
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BATCH-WK48-26"
                    value={form.batch_no}
                    onChange={(e) => setForm({ ...form, batch_no: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Heat No (For Steel / TMT)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. HT-99210"
                    value={form.heat_no}
                    onChange={(e) => setForm({ ...form, heat_no: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Material Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. OPC 53 Cement / Fe550D 16mm TMT"
                    value={form.material_name}
                    onChange={(e) => setForm({ ...form, material_name: e.target.value })}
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Mfg Date
                  </label>
                  <input
                    type="date"
                    value={form.mfg_date}
                    onChange={(e) => setForm({ ...form, mfg_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Expiry / Shelf-Life Date
                  </label>
                  <input
                    type="date"
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Received Qty
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.received_qty}
                    onChange={(e) => setForm({ ...form, received_qty: e.target.value })}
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
                    QC Status
                  </label>
                  <select
                    value={form.qc_status}
                    onChange={(e) => setForm({ ...form, qc_status: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="APPROVED">APPROVED</option>
                    <option value="PENDING_TEST">PENDING TEST</option>
                    <option value="HOLD">QC HOLD</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    MTC / Test Cert No
                  </label>
                  <input
                    type="text"
                    placeholder="Manufacturer Test Cert No"
                    value={form.mtc_number}
                    onChange={(e) => setForm({ ...form, mtc_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    GRN Reference
                  </label>
                  <input
                    type="text"
                    placeholder="GRN-26-001"
                    value={form.grn_number}
                    onChange={(e) => setForm({ ...form, grn_number: e.target.value })}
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
                  {submitting ? "Saving..." : "Save Batch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}