"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Boxes,
  MapPin,
  Recycle,
  BadgeIndianRupee,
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

interface BinScrapRecord {
  id: string;
  record_type: "SCRAP" | "BIN";
  entry_date: string;
  site_name: string | null;
  bin_code: string | null;
  rack_zone: string | null;
  material_name: string;
  qty: number;
  uom: string;
  estimated_value: number;
  disposal_status: string;
  buyer_name: string | null;
  remarks: string | null;
  created_at?: string;
}

export default function ScrapRegisterPage() {
  const [records, setRecords] = useState<BinScrapRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"SCRAP" | "BIN">("SCRAP");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    record_type: "SCRAP" as "SCRAP" | "BIN",
    entry_date: new Date().toISOString().split("T")[0],
    site_name: "Central Store",
    bin_code: "",
    rack_zone: "",
    material_name: "",
    qty: "",
    uom: "KG",
    estimated_value: "",
    disposal_status: "STORED",
    buyer_name: "",
    remarks: "",
  });

  const fetchRecords = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("store_bins_and_scrap")
      .select("*")
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setRecords((data as BinScrapRecord[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const scrapRecords = useMemo(
    () => records.filter((r) => r.record_type === "SCRAP"),
    [records]
  );

  const binRecords = useMemo(
    () => records.filter((r) => r.record_type === "BIN"),
    [records]
  );

  const filteredRecords = useMemo(() => {
    const base = activeTab === "SCRAP" ? scrapRecords : binRecords;
    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (r) =>
        r.material_name?.toLowerCase().includes(q) ||
        r.bin_code?.toLowerCase().includes(q) ||
        r.rack_zone?.toLowerCase().includes(q) ||
        r.site_name?.toLowerCase().includes(q) ||
        r.buyer_name?.toLowerCase().includes(q)
    );
  }, [activeTab, scrapRecords, binRecords, searchQuery]);

  const totalScrapValue = scrapRecords.reduce(
    (sum, r) => sum + (Number(r.estimated_value) || 0),
    0
  );

  const pendingDisposalCount = scrapRecords.filter(
    (r) => r.disposal_status !== "DISPOSED"
  ).length;

  const openModalForTab = (type: "SCRAP" | "BIN") => {
    setErrorMsg(null);
    setForm({
      record_type: type,
      entry_date: new Date().toISOString().split("T")[0],
      site_name: "Central Store",
      bin_code: "",
      rack_zone: "",
      material_name: "",
      qty: "",
      uom: type === "SCRAP" ? "KG" : "NOS",
      estimated_value: "",
      disposal_status: type === "SCRAP" ? "STORED" : "ACTIVE",
      buyer_name: "",
      remarks: "",
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.material_name.trim()) {
      setErrorMsg("Material / Item Name zaroori hai.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("store_bins_and_scrap").insert([
      {
        record_type: form.record_type,
        entry_date: form.entry_date,
        site_name: form.site_name.trim() || "Central Store",
        bin_code: form.bin_code.trim() || null,
        rack_zone: form.rack_zone.trim() || null,
        material_name: form.material_name.trim(),
        qty: Number(form.qty) || 0,
        uom: form.uom.trim() || "KG",
        estimated_value: Number(form.estimated_value) || 0,
        disposal_status: form.disposal_status,
        buyer_name: form.buyer_name.trim() || null,
        remarks: form.remarks.trim() || null,
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setShowModal(false);
    fetchRecords();
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    const { error } = await supabase
      .from("store_bins_and_scrap")
      .update({ disposal_status: nextStatus })
      .eq("id", id);
    if (!error) {
      fetchRecords();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("store_bins_and_scrap")
      .delete()
      .eq("id", id);
    if (!error) {
      fetchRecords();
    }
  };

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Central Store — {activeTab === "SCRAP" ? "Scrap & Salvage Disposal Register" : "Store Bin & Rack Location Master"}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bin Location &amp; Scrap Register
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Warehouse Bin Mapping, Scrap Accumulation &amp; Salvage Disposal Tracking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchRecords}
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
            onClick={() => openModalForTab(activeTab)}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800"
          >
            <Plus className="h-4 w-4" />
            {activeTab === "SCRAP" ? "Add Scrap Entry" : "Add Bin Location"}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Scrap Entries</span>
            <Recycle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{scrapRecords.length}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Pending Disposal</span>
            <Boxes className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{pendingDisposalCount}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Est. Salvage Value</span>
            <BadgeIndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            ₹{totalScrapValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Mapped Bins / Racks</span>
            <MapPin className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-sky-700">{binRecords.length}</p>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            onClick={() => setActiveTab("SCRAP")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
              activeTab === "SCRAP"
                ? "bg-sky-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Scrap &amp; Disposal Register
          </button>
          <button
            onClick={() => setActiveTab("BIN")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
              activeTab === "BIN"
                ? "bg-sky-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Store Bin Locations
          </button>
        </div>

        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search material, bin, zone, site..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
          />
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
            {activeTab === "SCRAP" ? (
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Scrap Material &amp; Site</th>
                <th className="px-4 py-3">Bin / Yard</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Est. Value (₹)</th>
                <th className="px-4 py-3">Buyer / Agency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center print:hidden">Action</th>
              </tr>
            ) : (
              <tr>
                <th className="px-4 py-3">Bin Code</th>
                <th className="px-4 py-3">Rack / Zone</th>
                <th className="px-4 py-3">Store / Site</th>
                <th className="px-4 py-3">Assigned Material</th>
                <th className="px-4 py-3 text-right">Capacity / Qty</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3 text-center print:hidden">Action</th>
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Loading records...
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  {activeTab === "SCRAP"
                    ? "No scrap entries recorded yet."
                    : "No store bin locations mapped yet."}
                </td>
              </tr>
            ) : activeTab === "SCRAP" ? (
              filteredRecords.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">{row.entry_date}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.material_name}</div>
                    <div className="text-xs text-slate-500">{row.site_name || "Central Store"}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {row.bin_code || "—"} {row.rack_zone ? `(${row.rack_zone})` : ""}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                    {Number(row.qty).toLocaleString("en-IN")} {row.uom}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-emerald-700">
                    ₹{Number(row.estimated_value || 0).toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{row.buyer_name || "—"}</td>
                  <td className="px-4 py-3">
                    <select
                      value={row.disposal_status}
                      onChange={(e) => handleStatusChange(row.id, e.target.value)}
                      className={`rounded-md border px-2 py-1 text-xs font-semibold print:border-0 print:bg-transparent ${
                        row.disposal_status === "DISPOSED"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : row.disposal_status === "APPROVED_FOR_SALE"
                          ? "border-sky-200 bg-sky-50 text-sky-700"
                          : "border-amber-200 bg-amber-50 text-amber-700"
                      }`}
                    >
                      <option value="STORED">STORED</option>
                      <option value="APPROVED_FOR_SALE">APPROVED FOR SALE</option>
                      <option value="DISPOSED">DISPOSED</option>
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
            ) : (
              filteredRecords.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-sky-700">
                    {row.bin_code || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.rack_zone || "—"}</td>
                  <td className="px-4 py-3 text-slate-700">{row.site_name || "Central Store"}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{row.material_name}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">
                    {Number(row.qty).toLocaleString("en-IN")} {row.uom}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{row.remarks || "—"}</td>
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
        <div className="border-t border-slate-800 pt-2 font-semibold">Store In-Charge</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Project / Site Manager</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Finance / MD Approval</div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                {form.record_type === "SCRAP" ? "Add Scrap Entry" : "Add Store Bin Location"}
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
                    Date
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
                  {form.record_type === "SCRAP" ? "Scrap Material Description" : "Assigned Material Name"}
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    form.record_type === "SCRAP"
                      ? "e.g. TMT Bar Cut-Pieces / Damaged Shuttering Plates"
                      : "e.g. Plumbing Fittings / Fasteners"
                  }
                  value={form.material_name}
                  onChange={(e) => setForm({ ...form, material_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Bin Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BIN-A04 / SCRAP-Y1"
                    value={form.bin_code}
                    onChange={(e) => setForm({ ...form, bin_code: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Rack / Zone
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Rack-2 / Open Yard"
                    value={form.rack_zone}
                    onChange={(e) => setForm({ ...form, rack_zone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Qty / Capacity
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
                {form.record_type === "SCRAP" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                      Est. Value (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={form.estimated_value}
                      onChange={(e) => setForm({ ...form, estimated_value: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {form.record_type === "SCRAP" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Scrap Buyer / Agency (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Buyer name if sold/disposed"
                    value={form.buyer_name}
                    onChange={(e) => setForm({ ...form, buyer_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Remarks
                </label>
                <input
                  type="text"
                  placeholder="Condition, lot details, or storage notes"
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
                  {submitting ? "Saving..." : "Save Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}