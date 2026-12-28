"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import {
  Truck,
  Scale,
  CheckCircle2,
  Clock,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
  Warehouse,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface GateEntryRecord {
  id: string;
  gate_entry_no: string;
  entry_date: string;
  site_name: string | null;
  vehicle_number: string;
  driver_name: string | null;
  vendor_name: string | null;
  po_number: string | null;
  challan_number: string | null;
  material_desc: string;
  gross_weight: number;
  tare_weight: number;
  net_weight: number;
  weight_uom: string;
  security_guard: string | null;
  status: string;
  remarks: string | null;
  created_at?: string;
}

export default function GateEntryPage() {
  const [records, setRecords] = useState<GateEntryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "IN_YARD" | "GRN_DONE" | "EXITED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<GateEntryRecord | null>(null);

  const [form, setForm] = useState({
    gate_entry_no: "",
    entry_date: new Date().toISOString().split("T")[0],
    site_name: "Central Store",
    vehicle_number: "",
    driver_name: "",
    vendor_name: "",
    po_number: "",
    challan_number: "",
    material_desc: "",
    gross_weight: "",
    tare_weight: "",
    weight_uom: "MT",
    security_guard: "",
    remarks: "",
  });

  const fetchRecords = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("store_gate_entries")
      .select("*")
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setRecords((data as GateEntryRecord[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const computedNetWeight = useMemo(() => {
    const gross = Number(form.gross_weight) || 0;
    const tare = Number(form.tare_weight) || 0;
    return Math.max(0, Number((gross - tare).toFixed(3)));
  }, [form.gross_weight, form.tare_weight]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (filterStatus !== "ALL" && r.status !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.gate_entry_no?.toLowerCase().includes(q) ||
        r.vehicle_number?.toLowerCase().includes(q) ||
        r.vendor_name?.toLowerCase().includes(q) ||
        r.po_number?.toLowerCase().includes(q) ||
        r.material_desc?.toLowerCase().includes(q) ||
        r.challan_number?.toLowerCase().includes(q)
      );
    });
  }, [records, filterStatus, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.vehicle_number.trim() || !form.material_desc.trim()) {
      setErrorMsg("Vehicle Number aur Material Description zaroori hai.");
      return;
    }

    const gross = Number(form.gross_weight) || 0;
    const tare = Number(form.tare_weight) || 0;
    if (tare > gross && gross > 0) {
      setErrorMsg("Tare Weight, Gross Weight se zyada nahi ho sakta.");
      return;
    }

    setSubmitting(true);
    const gateNo =
      form.gate_entry_no.trim() ||
      `GE-${new Date().getFullYear().toString().slice(-2)}-${Date.now().toString().slice(-5)}`;

    const { error } = await supabase.from("store_gate_entries").insert([
      {
        gate_entry_no: gateNo,
        entry_date: form.entry_date,
        site_name: form.site_name.trim() || "Central Store",
        vehicle_number: form.vehicle_number.trim().toUpperCase(),
        driver_name: form.driver_name.trim() || null,
        vendor_name: form.vendor_name.trim() || null,
        po_number: form.po_number.trim() || null,
        challan_number: form.challan_number.trim() || null,
        material_desc: form.material_desc.trim(),
        gross_weight: gross,
        tare_weight: tare,
        net_weight: computedNetWeight,
        weight_uom: form.weight_uom || "MT",
        security_guard: form.security_guard.trim() || null,
        status: "IN_YARD",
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
      gate_entry_no: "",
      entry_date: new Date().toISOString().split("T")[0],
      site_name: "Central Store",
      vehicle_number: "",
      driver_name: "",
      vendor_name: "",
      po_number: "",
      challan_number: "",
      material_desc: "",
      gross_weight: "",
      tare_weight: "",
      weight_uom: "MT",
      security_guard: "",
      remarks: "",
    });
    fetchRecords();
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    const { error } = await supabase
      .from("store_gate_entries")
      .update({ status: nextStatus })
      .eq("id", id);
    if (!error) {
      fetchRecords();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("store_gate_entries")
      .delete()
      .eq("id", id);
    if (!error) {
      fetchRecords();
    }
  };

  const handlePrintSlip = (record: GateEntryRecord) => {
    setPrintRecord(record);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const inYardCount = records.filter((r) => r.status === "IN_YARD").length;
  const grnDoneCount = records.filter((r) => r.status === "GRN_DONE").length;
  const totalNetMT = records.reduce(
    (sum, r) => sum + (r.weight_uom === "MT" ? Number(r.net_weight) || 0 : (Number(r.net_weight) || 0) / 1000),
    0
  );

  return (
    <div className="space-y-6">
      {/* A4 Printable Gate Entry & Weighbridge Slip */}
      {printRecord && (
        <div className="hidden print:block p-6 text-slate-900">
          <div className="border-b-2 border-slate-900 pb-4 text-center">
            <h1 className="text-2xl font-bold tracking-wide">UNIVERSAL ENGICON PVT LTD</h1>
            <p className="text-xs text-slate-600">
              EPC Infrastructure, Civil Construction &amp; Real Estate Development
            </p>
            <h2 className="mt-2 inline-block border border-slate-800 px-4 py-1 text-sm font-bold uppercase">
              Gate Entry &amp; Weighbridge Slip
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p><strong>Gate Entry No:</strong> {printRecord.gate_entry_no}</p>
              <p><strong>Date:</strong> {printRecord.entry_date}</p>
              <p><strong>Site / Store:</strong> {printRecord.site_name || "Central Store"}</p>
              <p><strong>Vehicle No:</strong> {printRecord.vehicle_number}</p>
            </div>
            <div>
              <p><strong>Vendor:</strong> {printRecord.vendor_name || "—"}</p>
              <p><strong>PO Number:</strong> {printRecord.po_number || "—"}</p>
              <p><strong>Challan / Invoice No:</strong> {printRecord.challan_number || "—"}</p>
              <p><strong>Driver:</strong> {printRecord.driver_name || "—"}</p>
            </div>
          </div>

          <table className="mt-6 w-full border-collapse border border-slate-800 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-3 py-2 text-left">Material Description</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Gross Wt</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Tare Wt</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Net Wt</th>
                <th className="border border-slate-800 px-3 py-2 text-left">Unit</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-800 px-3 py-2 font-medium">{printRecord.material_desc}</td>
                <td className="border border-slate-800 px-3 py-2 text-right">{printRecord.gross_weight}</td>
                <td className="border border-slate-800 px-3 py-2 text-right">{printRecord.tare_weight}</td>
                <td className="border border-slate-800 px-3 py-2 text-right font-bold">{printRecord.net_weight}</td>
                <td className="border border-slate-800 px-3 py-2">{printRecord.weight_uom}</td>
              </tr>
            </tbody>
          </table>

          <p className="mt-4 text-xs text-slate-700">
            <strong>Security Guard:</strong> {printRecord.security_guard || "—"} |{" "}
            <strong>Remarks:</strong> {printRecord.remarks || "—"}
          </p>

          <div className="mt-16 grid grid-cols-3 gap-6 text-center text-xs">
            <div className="border-t border-slate-800 pt-2 font-semibold">Security Gate Officer</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Weighbridge Operator</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Store In-Charge</div>
          </div>
        </div>
      )}

      {/* Main Screen UI */}
      <div className="space-y-6 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Gate Entry &amp; Weighbridge Register
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Inward Vehicle Log, Gross/Tare Weighment &amp; Pre-GRN Security Verification
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchRecords}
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
              New Gate Entry
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total Entries</span>
              <Truck className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{records.length}</p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
              <span>Vehicles In Yard</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-700">{inYardCount}</p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
              <span>GRN Completed</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700">{grnDoneCount}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total Net Weight</span>
              <Scale className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-sky-700">
              {totalNetMT.toLocaleString("en-IN", { maximumFractionDigits: 2 })} MT
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search Gate No, Vehicle, PO, Vendor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {(["ALL", "IN_YARD", "GRN_DONE", "EXITED"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  filterStatus === st
                    ? "bg-sky-700 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {st.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Gate No &amp; Date</th>
                <th className="px-4 py-3">Vehicle &amp; Driver</th>
                <th className="px-4 py-3">Vendor &amp; PO / Challan</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3 text-right">Net Weight</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading gate entries...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No gate entries logged yet.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono text-xs font-bold text-sky-700">{row.gate_entry_no}</div>
                      <div className="text-xs text-slate-500">{row.entry_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{row.vehicle_number}</div>
                      <div className="text-xs text-slate-500">{row.driver_name || "—"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{row.vendor_name || "—"}</div>
                      <div className="text-xs text-slate-500">
                        PO: {row.po_number || "—"} • Ch: {row.challan_number || "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{row.material_desc}</div>
                      <div className="text-xs text-slate-500">{row.site_name || "Central Store"}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="font-bold text-slate-900">
                        {Number(row.net_weight || 0).toLocaleString("en-IN")} {row.weight_uom}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        G: {row.gross_weight} / T: {row.tare_weight}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        onChange={(e) => handleStatusChange(row.id, e.target.value)}
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                          row.status === "GRN_DONE"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : row.status === "EXITED"
                            ? "border-slate-200 bg-slate-100 text-slate-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                      >
                        <option value="IN_YARD">IN YARD</option>
                        <option value="GRN_DONE">GRN DONE</option>
                        <option value="EXITED">EXITED</option>
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {row.status === "IN_YARD" && (
                          <Link
                            href="/store"
                            className="inline-flex items-center gap-1 rounded-md bg-sky-700 px-2 py-1 text-xs font-medium text-white hover:bg-sky-800"
                          >
                            <Warehouse className="h-3 w-3" />
                            GRN
                          </Link>
                        )}
                        <button
                          onClick={() => handlePrintSlip(row)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <Printer className="h-3 w-3" />
                          Slip
                        </button>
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
      </div>

      {/* Modal: New Gate Entry */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Log Inward Vehicle &amp; Weighbridge Entry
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
                    Entry Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.entry_date}
                    onChange={(e) => setForm({ ...form, entry_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Vehicle No
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="BR-01-GA-4521"
                    value={form.vehicle_number}
                    onChange={(e) => setForm({ ...form, vehicle_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Site / Store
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
                    Vendor / Supplier Name
                  </label>
                  <input
                    type="text"
                    placeholder="Supplier name"
                    value={form.vendor_name}
                    onChange={(e) => setForm({ ...form, vendor_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Material Description
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 20mm Aggregate / OPC Cement"
                    value={form.material_desc}
                    onChange={(e) => setForm({ ...form, material_desc: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    PO Number
                  </label>
                  <input
                    type="text"
                    placeholder="PO-26-001"
                    value={form.po_number}
                    onChange={(e) => setForm({ ...form, po_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Challan / Inv No
                  </label>
                  <input
                    type="text"
                    placeholder="DC-4421"
                    value={form.challan_number}
                    onChange={(e) => setForm({ ...form, challan_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Driver Name
                  </label>
                  <input
                    type="text"
                    placeholder="Driver name"
                    value={form.driver_name}
                    onChange={(e) => setForm({ ...form, driver_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Weighbridge Inputs */}
              <div className="grid grid-cols-4 gap-3 rounded-lg border border-sky-100 bg-sky-50/50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Gross Wt
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    value={form.gross_weight}
                    onChange={(e) => setForm({ ...form, gross_weight: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Tare Wt
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    value={form.tare_weight}
                    onChange={(e) => setForm({ ...form, tare_weight: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-sky-700">
                    Net Wt (Auto)
                  </label>
                  <div className="rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-sm font-bold text-sky-800">
                    {computedNetWeight}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Unit
                  </label>
                  <select
                    value={form.weight_uom}
                    onChange={(e) => setForm({ ...form, weight_uom: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="MT">MT</option>
                    <option value="KG">KG</option>
                    <option value="NOS">NOS</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Security Guard Name
                  </label>
                  <input
                    type="text"
                    placeholder="Guard on duty"
                    value={form.security_guard}
                    onChange={(e) => setForm({ ...form, security_guard: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="Seal OK / Weighbridge slip no"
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
                  {submitting ? "Saving..." : "Save Gate Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}