"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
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

interface PurchaseOrder {
  id: number;
  po_number: string;
  vendor_name: string | null;
  grand_total: number | null;
  total_amount: number | null;
  amount: number | null;
}

interface GrnRecord {
  id: number;
  grn_number: string;
  po_number: string | null;
  project_name: string | null;
  vendor_name: string | null;
  total_value: number | null;
  taxable_value: number | null;
  gst_amount: number | null;
}

interface VendorBill {
  id: number;
  invoice_number: string;
  invoice_date: string | null;
  po_number: string | null;
  grn_number: string | null;
  project_name: string | null;
  vendor_name: string | null;
  po_amount: number | null;
  grn_amount: number | null;
  taxable_amount: number | null;
  gst_amount: number | null;
  total_amount: number | null;
  tds_pct: number | null;
  tds_amount: number | null;
  net_payable: number | null;
  amount_paid: number | null;
  variance_amount: number | null;
  match_status: string | null;
  status: string | null;
  remarks: string | null;
  created_at?: string;
}

export default function VendorBillsMatchingPage() {
  const [bills, setBills] = useState<VendorBill[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [grns, setGrns] = useState<GrnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMatch, setFilterMatch] = useState<"ALL" | "MATCHED" | "VARIANCE_HOLD" | "PAID">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [printBill, setPrintBill] = useState<VendorBill | null>(null);

  const [form, setForm] = useState({
    invoice_number: "",
    invoice_date: new Date().toISOString().split("T")[0],
    po_number: "",
    grn_number: "",
    project_name: "",
    vendor_name: "",
    po_amount: "0",
    grn_amount: "0",
    taxable_amount: "",
    gst_amount: "",
    tds_pct: "2",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [billRes, poRes, grnRes] = await Promise.all([
        supabase
          .from("vendor_bills")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("purchase_orders")
          .select("id, po_number, vendor_name, grand_total, total_amount, amount")
          .order("id", { ascending: false }),
        supabase
          .from("goods_receipt_notes")
          .select("id, grn_number, po_number, project_name, vendor_name, total_value, taxable_value, gst_amount")
          .order("id", { ascending: false }),
      ]);

      if (billRes.error) setErrorMsg(billRes.error.message);
      else setBills((billRes.data as VendorBill[]) || []);

      if (!poRes.error && poRes.data) setPos(poRes.data as PurchaseOrder[]);
      if (!grnRes.error && grnRes.data) setGrns(grnRes.data as GrnRecord[]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // GRNs matching selected PO
  const linkedGrns = useMemo(() => {
    if (!form.po_number) return grns;
    return grns.filter(
      (g) => (g.po_number || "").trim().toLowerCase() === form.po_number.trim().toLowerCase()
    );
  }, [grns, form.po_number]);

  const handleSelectPO = (poNo: string) => {
    const foundPo = pos.find((p) => p.po_number === poNo);
    const matchingGrns = grns.filter(
      (g) => (g.po_number || "").trim().toLowerCase() === poNo.trim().toLowerCase()
    );
    const totalGrnVal = matchingGrns.reduce((sum, g) => sum + (Number(g.total_value) || 0), 0);
    const poVal = Number(foundPo?.grand_total ?? foundPo?.total_amount ?? foundPo?.amount ?? 0);

    setForm((prev) => ({
      ...prev,
      po_number: poNo,
      vendor_name: foundPo?.vendor_name || matchingGrns[0]?.vendor_name || prev.vendor_name,
      project_name: matchingGrns[0]?.project_name || prev.project_name,
      po_amount: poVal.toString(),
      grn_number: matchingGrns.length === 1 ? matchingGrns[0].grn_number : "",
      grn_amount: totalGrnVal.toString(),
    }));
  };

  const handleSelectGRN = (grnNo: string) => {
    const foundGrn = grns.find((g) => g.grn_number === grnNo);
    if (foundGrn) {
      setForm((prev) => ({
        ...prev,
        grn_number: grnNo,
        grn_amount: Number(foundGrn.total_value || 0).toString(),
        project_name: foundGrn.project_name || prev.project_name,
        taxable_amount: foundGrn.taxable_value ? String(foundGrn.taxable_value) : prev.taxable_amount,
        gst_amount: foundGrn.gst_amount ? String(foundGrn.gst_amount) : prev.gst_amount,
      }));
    } else {
      setForm((prev) => ({ ...prev, grn_number: grnNo }));
    }
  };

  // Live 3-Way Match & TDS Calculation
  const calc = useMemo(() => {
    const taxable = Number(form.taxable_amount) || 0;
    const gst = Number(form.gst_amount) || 0;
    const totalBill = Number((taxable + gst).toFixed(2));
    const tdsPct = Number(form.tds_pct) || 0;
    const tdsAmt = Number(((taxable * tdsPct) / 100).toFixed(2));
    const netPayable = Math.max(0, Number((totalBill - tdsAmt).toFixed(2)));

    const poAmt = Number(form.po_amount) || 0;
    const grnAmt = Number(form.grn_amount) || 0;

    // Reference benchmark is GRN value if present, else PO value
    const benchmark = grnAmt > 0 ? grnAmt : poAmt;
    const variance = benchmark > 0 ? Number((totalBill - benchmark).toFixed(2)) : 0;

    // Tolerance ₹10 for rounding differences
    const isVarianceHold =
      (grnAmt > 0 && totalBill > grnAmt + 10) ||
      (poAmt > 0 && totalBill > poAmt + 10);

    return {
      totalBill,
      tdsAmt,
      netPayable,
      variance,
      matchStatus: isVarianceHold ? "VARIANCE_HOLD" : "MATCHED",
    };
  }, [form.taxable_amount, form.gst_amount, form.tds_pct, form.po_amount, form.grn_amount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.invoice_number.trim() || !form.vendor_name.trim() || calc.totalBill <= 0) {
      setErrorMsg("Vendor Invoice Number, Vendor Name aur valid Bill Amount (> 0) zaroori hai.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("vendor_bills").insert([
      {
        invoice_number: form.invoice_number.trim().toUpperCase(),
        invoice_date: form.invoice_date,
        po_number: form.po_number.trim() || null,
        grn_number: form.grn_number.trim() || null,
        project_name: form.project_name.trim() || null,
        vendor_name: form.vendor_name.trim(),
        po_amount: Number(form.po_amount) || 0,
        grn_amount: Number(form.grn_amount) || 0,
        taxable_amount: Number(form.taxable_amount) || 0,
        gst_amount: Number(form.gst_amount) || 0,
        total_amount: calc.totalBill,
        tds_pct: Number(form.tds_pct) || 0,
        tds_amount: calc.tdsAmt,
        net_payable: calc.netPayable,
        amount_paid: 0,
        variance_amount: calc.variance,
        match_status: calc.matchStatus,
        status: calc.matchStatus === "VARIANCE_HOLD" ? "HOLD" : "APPROVED",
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
      invoice_number: "",
      invoice_date: new Date().toISOString().split("T")[0],
      po_number: "",
      grn_number: "",
      project_name: "",
      vendor_name: "",
      po_amount: "0",
      grn_amount: "0",
      taxable_amount: "",
      gst_amount: "",
      tds_pct: "2",
      remarks: "",
    });
    fetchData();
  };

  const handleMarkPaid = async (bill: VendorBill) => {
    const { error } = await supabase
      .from("vendor_bills")
      .update({
        status: "PAID",
        amount_paid: bill.net_payable ?? bill.total_amount ?? 0,
      })
      .eq("id", bill.id);
    if (!error) fetchData();
  };

  const handleApproveOverride = async (id: number) => {
    const { error } = await supabase
      .from("vendor_bills")
      .update({
        status: "APPROVED",
        match_status: "MATCHED",
      })
      .eq("id", id);
    if (!error) fetchData();
  };

  const handleDelete = async (id: number) => {
    const { error } = await supabase.from("vendor_bills").delete().eq("id", id);
    if (!error) fetchData();
  };

  const handlePrintVoucher = (bill: VendorBill) => {
    setPrintBill(bill);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (filterMatch === "PAID" && b.status !== "PAID") return false;
      if (filterMatch === "MATCHED" && (b.match_status !== "MATCHED" || b.status === "PAID")) return false;
      if (filterMatch === "VARIANCE_HOLD" && b.match_status !== "VARIANCE_HOLD") return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        b.invoice_number?.toLowerCase().includes(q) ||
        b.po_number?.toLowerCase().includes(q) ||
        b.grn_number?.toLowerCase().includes(q) ||
        b.vendor_name?.toLowerCase().includes(q)
      );
    });
  }, [bills, filterMatch, searchQuery]);

  const totalPendingPayable = bills
    .filter((b) => b.status !== "PAID")
    .reduce((sum, b) => sum + (Number(b.net_payable ?? b.total_amount) || 0), 0);
  const holdCount = bills.filter((b) => b.match_status === "VARIANCE_HOLD" && b.status !== "PAID").length;
  const matchedCount = bills.filter((b) => b.match_status === "MATCHED" && b.status !== "PAID").length;
  const paidTotal = bills
    .filter((b) => b.status === "PAID")
    .reduce((sum, b) => sum + (Number(b.amount_paid ?? b.net_payable ?? b.total_amount) || 0), 0);

  return (
    <div className="space-y-6">
      {/* A4 Printable Payment Voucher */}
      {printBill && (
        <div className="hidden print:block p-6 text-slate-900">
          <div className="border-b-2 border-slate-900 pb-4 text-center">
            <h1 className="text-2xl font-bold tracking-wide">UNIVERSAL ENGICON PVT LTD</h1>
            <p className="text-xs text-slate-600">
              EPC Infrastructure, Civil Construction &amp; Real Estate Development
            </p>
            <h2 className="mt-2 inline-block border border-slate-800 px-4 py-1 text-sm font-bold uppercase">
              3-Way Matched Vendor Payment Voucher
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p><strong>Vendor Name:</strong> {printBill.vendor_name}</p>
              <p><strong>Invoice No:</strong> {printBill.invoice_number}</p>
              <p><strong>Invoice Date:</strong> {printBill.invoice_date || "—"}</p>
            </div>
            <div>
              <p><strong>PO Reference:</strong> {printBill.po_number || "—"}</p>
              <p><strong>GRN Reference:</strong> {printBill.grn_number || "—"}</p>
              <p><strong>Project / Site:</strong> {printBill.project_name || "Corporate"}</p>
            </div>
          </div>

          <table className="mt-6 w-full border-collapse border border-slate-800 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-3 py-2 text-left">Particulars</th>
                <th className="border border-slate-800 px-3 py-2 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-800 px-3 py-2">PO Value / GRN Certified Value</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  PO: ₹{Number(printBill.po_amount || 0).toLocaleString("en-IN")} | GRN: ₹{Number(printBill.grn_amount || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-2">Taxable Bill Value</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printBill.taxable_amount || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-2">GST Amount</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printBill.gst_amount || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-2 font-semibold">Gross Invoice Total</td>
                <td className="border border-slate-800 px-3 py-2 text-right font-semibold">
                  ₹{Number(printBill.total_amount || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-2">Less: TDS ({printBill.tds_pct || 0}%)</td>
                <td className="border border-slate-800 px-3 py-2 text-right text-rose-700">
                  -₹{Number(printBill.tds_amount || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="border border-slate-800 px-3 py-2">Net Payable Amount</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printBill.net_payable ?? printBill.total_amount ?? 0).toLocaleString("en-IN")}
                </td>
              </tr>
            </tbody>
          </table>

          <p className="mt-4 text-xs text-slate-700">
            <strong>3-Way Match Status:</strong> {printBill.match_status} |{" "}
            <strong>Remarks:</strong> {printBill.remarks || "—"}
          </p>

          <div className="mt-16 grid grid-cols-3 gap-6 text-center text-xs">
            <div className="border-t border-slate-800 pt-2 font-semibold">Prepared By (Accounts)</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Verified By (Finance Head)</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Approved By (Managing Director)</div>
          </div>
        </div>
      )}

      {/* Main Screen UI */}
      <div className="space-y-6 print:hidden">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              3-Way Invoice Matching (PO vs GRN vs Bill)
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Automated Variance Control, GST/TDS Deduction &amp; Vendor Payment Voucher Approval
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
              Post Vendor Bill
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Pending Net Payable</span>
              <BadgeIndianRupee className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              ₹{totalPendingPayable.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
              <span>3-Way Matched (Ready)</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700">{matchedCount}</p>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
              <span>Variance Hold</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-rose-700">{holdCount}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total Paid</span>
              <FileCheck2 className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              ₹{paidTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search Invoice, PO, GRN, Vendor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
            {(["ALL", "MATCHED", "VARIANCE_HOLD", "PAID"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterMatch(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  filterMatch === st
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
                <th className="px-4 py-3">Invoice &amp; Date</th>
                <th className="px-4 py-3">Vendor &amp; PO / GRN</th>
                <th className="px-4 py-3 text-right">PO / GRN Value</th>
                <th className="px-4 py-3 text-right">Bill Gross (₹)</th>
                <th className="px-4 py-3 text-right">Net Payable (After TDS)</th>
                <th className="px-4 py-3">3-Way Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading vendor bills...
                  </td>
                </tr>
              ) : filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No vendor bills recorded yet. Click &quot;Post Vendor Bill&quot; to run 3-way matching.
                  </td>
                </tr>
              ) : (
                filteredBills.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono text-xs font-bold text-sky-700">{b.invoice_number}</div>
                      <div className="text-xs text-slate-500">{b.invoice_date || "—"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{b.vendor_name}</div>
                      <div className="text-xs text-slate-500">
                        PO: {b.po_number || "—"} • GRN: {b.grn_number || "—"}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-600">
                      <div>PO: ₹{Number(b.po_amount || 0).toLocaleString("en-IN")}</div>
                      <div>GRN: ₹{Number(b.grn_amount || 0).toLocaleString("en-IN")}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-800">
                      ₹{Number(b.total_amount || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="font-bold text-slate-900">
                        ₹{Number(b.net_payable ?? b.total_amount ?? 0).toLocaleString("en-IN")}
                      </div>
                      {Number(b.tds_amount || 0) > 0 && (
                        <div className="text-[11px] text-slate-500">
                          TDS: ₹{Number(b.tds_amount).toLocaleString("en-IN")}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {b.status === "PAID" ? (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          PAID
                        </span>
                      ) : b.match_status === "VARIANCE_HOLD" ? (
                        <div>
                          <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                            VARIANCE HOLD
                          </span>
                          <div className="mt-0.5 text-[10px] font-semibold text-rose-600">
                            +₹{Number(b.variance_amount || 0).toLocaleString("en-IN")} over
                          </div>
                        </div>
                      ) : (
                        <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700">
                          3-WAY MATCHED
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {b.status !== "PAID" && b.match_status === "VARIANCE_HOLD" && (
                          <button
                            onClick={() => handleApproveOverride(b.id)}
                            className="rounded-md bg-amber-600 px-2 py-1 text-xs font-medium text-white hover:bg-amber-700"
                          >
                            MD Release
                          </button>
                        )}
                        {b.status !== "PAID" && b.match_status !== "VARIANCE_HOLD" && (
                          <button
                            onClick={() => handleMarkPaid(b)}
                            className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          onClick={() => handlePrintVoucher(b)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <Printer className="h-3 w-3" />
                          Voucher
                        </button>
                        <button
                          onClick={() => handleDelete(b.id)}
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

      {/* Modal: Post Vendor Bill with Live 3-Way Match */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Post Vendor Invoice (3-Way Match)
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
                    Link Purchase Order (PO)
                  </label>
                  <select
                    value={form.po_number}
                    onChange={(e) => handleSelectPO(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">Select PO (or leave blank)</option>
                    {pos.map((p) => (
                      <option key={p.id} value={p.po_number}>
                        {p.po_number} — {p.vendor_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Link GRN Reference
                  </label>
                  <select
                    value={form.grn_number}
                    onChange={(e) => handleSelectGRN(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">All Linked GRNs / Select GRN</option>
                    {linkedGrns.map((g) => (
                      <option key={g.id} value={g.grn_number}>
                        {g.grn_number} (₹{Number(g.total_value || 0).toLocaleString("en-IN")})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Vendor Invoice No
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="INV-26-0041"
                    value={form.invoice_number}
                    onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.invoice_date}
                    onChange={(e) => setForm({ ...form, invoice_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Vendor Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.vendor_name}
                    onChange={(e) => setForm({ ...form, vendor_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* PO & GRN Benchmarks */}
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-500">PO Authorized Value: </span>
                  <span className="font-bold text-slate-900">
                    ₹{Number(form.po_amount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">GRN Certified Value: </span>
                  <span className="font-bold text-slate-900">
                    ₹{Number(form.grn_amount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Taxable Value (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.taxable_amount}
                    onChange={(e) => setForm({ ...form, taxable_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    GST Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.gst_amount}
                    onChange={(e) => setForm({ ...form, gst_amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    TDS % (194C / 194J)
                  </label>
                  <select
                    value={form.tds_pct}
                    onChange={(e) => setForm({ ...form, tds_pct: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="0">0% (Goods / Exempt)</option>
                    <option value="1">1% (194C Individual)</option>
                    <option value="2">2% (194C Company)</option>
                    <option value="10">10% (194J Professional)</option>
                  </select>
                </div>
              </div>

              {/* Live Match Verdict Banner */}
              <div
                className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold ${
                  calc.matchStatus === "VARIANCE_HOLD"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                <div>
                  <div>
                    Verdict: {calc.matchStatus === "VARIANCE_HOLD" ? "VARIANCE HOLD (Exceeds PO/GRN)" : "3-WAY MATCHED"}
                  </div>
                  <div>Gross: ₹{calc.totalBill.toLocaleString("en-IN")} | TDS: ₹{calc.tdsAmt.toLocaleString("en-IN")}</div>
                </div>
                <div className="text-right text-sm font-bold">
                  Net: ₹{calc.netPayable.toLocaleString("en-IN")}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Remarks
                </label>
                <input
                  type="text"
                  placeholder="Bill verification notes"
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
                  {submitting ? "Posting..." : "Post & Verify Bill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}