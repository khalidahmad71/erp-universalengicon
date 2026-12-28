"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Wrench,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface ToolsRgpRecord {
  id: string;
  rgp_number: string;
  issue_date: string;
  expected_return_date: string | null;
  actual_return_date: string | null;
  site_name: string | null;
  issued_to: string;
  item_name: string;
  qty: number;
  uom: string;
  condition_out: string | null;
  status: string;
  remarks: string | null;
  created_at?: string;
}

export default function ToolsRgpPage() {
  const [records, setRecords] = useState<ToolsRgpRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ISSUED" | "OVERDUE" | "RETURNED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<ToolsRgpRecord | null>(null);

  const [form, setForm] = useState({
    rgp_number: "",
    issue_date: new Date().toISOString().split("T")[0],
    expected_return_date: "",
    site_name: "Central Store",
    issued_to: "",
    item_name: "",
    qty: "",
    uom: "NOS",
    condition_out: "Good / Working",
    remarks: "",
  });

  const fetchRecords = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("tools_rgp_register")
      .select("*")
      .order("issue_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setRecords((data as ToolsRgpRecord[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const todayStr = new Date().toISOString().split("T")[0];

  const enrichedRecords = useMemo(() => {
    return records.map((r) => {
      const isOverdue =
        r.status !== "RETURNED" &&
        Boolean(r.expected_return_date) &&
        (r.expected_return_date as string) < todayStr;
      return {
        ...r,
        computed_status: r.status === "RETURNED" ? "RETURNED" : isOverdue ? "OVERDUE" : "ISSUED",
      };
    });
  }, [records, todayStr]);

  const filteredRecords = useMemo(() => {
    return enrichedRecords.filter((r) => {
      if (filterStatus !== "ALL" && r.computed_status !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.rgp_number?.toLowerCase().includes(q) ||
        r.item_name?.toLowerCase().includes(q) ||
        r.issued_to?.toLowerCase().includes(q) ||
        r.site_name?.toLowerCase().includes(q)
      );
    });
  }, [enrichedRecords, filterStatus, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.item_name.trim() || !form.issued_to.trim() || !Number(form.qty)) {
      setErrorMsg("Item Name, Issued To, aur valid Quantity zaroori hai.");
      return;
    }

    setSubmitting(true);
    const rgpNo =
      form.rgp_number.trim() ||
      `RGP-${new Date().getFullYear().toString().slice(-2)}-${Date.now().toString().slice(-5)}`;

    const { error } = await supabase.from("tools_rgp_register").insert([
      {
        rgp_number: rgpNo,
        issue_date: form.issue_date,
        expected_return_date: form.expected_return_date || null,
        site_name: form.site_name.trim() || "Central Store",
        issued_to: form.issued_to.trim(),
        item_name: form.item_name.trim(),
        qty: Number(form.qty),
        uom: form.uom.trim() || "NOS",
        condition_out: form.condition_out.trim() || "Good / Working",
        status: "ISSUED",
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
      rgp_number: "",
      issue_date: new Date().toISOString().split("T")[0],
      expected_return_date: "",
      site_name: "Central Store",
      issued_to: "",
      item_name: "",
      qty: "",
      uom: "NOS",
      condition_out: "Good / Working",
      remarks: "",
    });
    fetchRecords();
  };

  const handleMarkReturned = async (id: string) => {
    const { error } = await supabase
      .from("tools_rgp_register")
      .update({
        status: "RETURNED",
        actual_return_date: new Date().toISOString().split("T")[0],
      })
      .eq("id", id);

    if (!error) {
      fetchRecords();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("tools_rgp_register")
      .delete()
      .eq("id", id);
    if (!error) {
      fetchRecords();
    }
  };

  const handlePrintRgp = (record: ToolsRgpRecord) => {
    setPrintRecord(record);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const issuedCount = enrichedRecords.filter((r) => r.computed_status === "ISSUED").length;
  const overdueCount = enrichedRecords.filter((r) => r.computed_status === "OVERDUE").length;
  const returnedCount = enrichedRecords.filter((r) => r.computed_status === "RETURNED").length;

  return (
    <div className="space-y-6">
      {/* A4 Printable Returnable Gate Pass (Visible Only on Print) */}
      {printRecord && (
        <div className="hidden print:block p-6 text-slate-900">
          <div className="border-b-2 border-slate-900 pb-4 text-center">
            <h1 className="text-2xl font-bold tracking-wide">UNIVERSAL ENGICON PVT LTD</h1>
            <p className="text-xs text-slate-600">
              EPC Infrastructure, Civil Construction &amp; Real Estate Development
            </p>
            <h2 className="mt-2 inline-block border border-slate-800 px-4 py-1 text-sm font-bold uppercase">
              Returnable Gate Pass (RGP — Tools &amp; Shuttering)
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p><strong>RGP Number:</strong> {printRecord.rgp_number}</p>
              <p><strong>Issue Date:</strong> {printRecord.issue_date}</p>
              <p><strong>Expected Return:</strong> {printRecord.expected_return_date || "—"}</p>
            </div>
            <div>
              <p><strong>Issuing Store / Site:</strong> {printRecord.site_name || "Central Store"}</p>
              <p><strong>Issued To (Person / Agency):</strong> {printRecord.issued_to}</p>
              <p><strong>Status:</strong> {printRecord.status}</p>
            </div>
          </div>

          <table className="mt-6 w-full border-collapse border border-slate-800 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-3 py-2 text-left">Tool / Shuttering Description</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Qty</th>
                <th className="border border-slate-800 px-3 py-2 text-left">UOM</th>
                <th className="border border-slate-800 px-3 py-2 text-left">Condition at Issue</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-800 px-3 py-2 font-medium">{printRecord.item_name}</td>
                <td className="border border-slate-800 px-3 py-2 text-right">{printRecord.qty}</td>
                <td className="border border-slate-800 px-3 py-2">{printRecord.uom}</td>
                <td className="border border-slate-800 px-3 py-2">{printRecord.condition_out || "Good"}</td>
              </tr>
            </tbody>
          </table>

          <p className="mt-4 text-xs text-slate-700">
            <strong>Remarks:</strong> {printRecord.remarks || "—"}
          </p>

          <div className="mt-16 grid grid-cols-3 gap-6 text-center text-xs">
            <div className="border-t border-slate-800 pt-2 font-semibold">Store In-Charge</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Security Gate Verification</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Receiver Signature</div>
          </div>
        </div>
      )}

      {/* Main Screen UI */}
      <div className="space-y-6 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Tools &amp; Shuttering (RGP)
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Returnable Gate Pass Register for Site Tools, Vibrators, Props &amp; Shuttering Plates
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
              Issue New RGP
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total RGP Passes</span>
              <Wrench className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{records.length}</p>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-sky-700">
              <span>Active Issued</span>
              <Clock className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-sky-700">{issuedCount}</p>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
              <span>Overdue Returns</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-rose-700">{overdueCount}</p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
              <span>Returned / Closed</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700">{returnedCount}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search RGP No, item, contractor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {(["ALL", "ISSUED", "OVERDUE", "RETURNED"] as const).map((st) => (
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
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">RGP No &amp; Date</th>
                <th className="px-4 py-3">Tool / Shuttering Item</th>
                <th className="px-4 py-3">Issued To &amp; Site</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3">Return Due / Actual</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading RGP register...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No Returnable Gate Passes recorded yet.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono text-xs font-bold text-sky-700">{row.rgp_number}</div>
                      <div className="text-xs text-slate-500">{row.issue_date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{row.item_name}</div>
                      <div className="text-xs text-slate-500">{row.condition_out || "Good"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{row.issued_to}</div>
                      <div className="text-xs text-slate-500">{row.site_name || "Central Store"}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                      {Number(row.qty).toLocaleString("en-IN")} {row.uom}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      <div>Due: {row.expected_return_date || "—"}</div>
                      {row.actual_return_date && (
                        <div className="text-emerald-700 font-medium">
                          Ret: {row.actual_return_date}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.computed_status === "OVERDUE" ? (
                        <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                          OVERDUE
                        </span>
                      ) : row.computed_status === "RETURNED" ? (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          RETURNED
                        </span>
                      ) : (
                        <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700">
                          ISSUED
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {row.computed_status !== "RETURNED" && (
                          <button
                            onClick={() => handleMarkReturned(row.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Return
                          </button>
                        )}
                        <button
                          onClick={() => handlePrintRgp(row)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <Printer className="h-3 w-3" />
                          Print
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

      {/* Modal: Issue New RGP */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Issue Returnable Gate Pass (RGP)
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
                    Issue Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.issue_date}
                    onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Expected Return Date
                  </label>
                  <input
                    type="date"
                    value={form.expected_return_date}
                    onChange={(e) => setForm({ ...form, expected_return_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Tool / Shuttering Item Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MS Shuttering Plates 2x3 / Needle Vibrator"
                  value={form.item_name}
                  onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Issued To (Contractor / Staff)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Contractor / Site Engg"
                    value={form.issued_to}
                    onChange={(e) => setForm({ ...form, issued_to: e.target.value })}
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
                    Condition
                  </label>
                  <input
                    type="text"
                    value={form.condition_out}
                    onChange={(e) => setForm({ ...form, condition_out: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    RGP Number (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={form.rgp_number}
                    onChange={(e) => setForm({ ...form, rgp_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="Purpose / Repair / Site use"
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
                  {submitting ? "Issuing..." : "Issue RGP"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}