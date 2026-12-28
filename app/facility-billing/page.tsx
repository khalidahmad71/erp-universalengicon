"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Building2,
  BadgeIndianRupee,
  CheckCircle2,
  Clock,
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

interface CamBill {
  id: string;
  bill_number: string;
  billing_month: string;
  project_name: string;
  unit_number: string;
  resident_name: string;
  area_sqft: number;
  cam_rate_sqft: number;
  cam_amount: number;
  dg_water_charges: number;
  total_bill: number;
  amount_paid: number;
  due_date: string;
  status: string;
  remarks: string | null;
  created_at?: string;
}

export default function FacilityBillingPage() {
  const [bills, setBills] = useState<CamBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "UNPAID" | "PAID">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [printBill, setPrintBill] = useState<CamBill | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    billing_month: "December 2026",
    project_name: "",
    unit_number: "",
    resident_name: "",
    area_sqft: "",
    cam_rate_sqft: "3.5",
    dg_water_charges: "0",
    due_date: todayStr,
    remarks: "",
  });

  const fetchBills = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("facility_cam_billing")
      .select("*")
      .order("due_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) setErrorMsg(error.message);
    else setBills((data as CamBill[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchBills();
  }, []);

  const calc = useMemo(() => {
    const area = Number(form.area_sqft) || 0;
    const rate = Number(form.cam_rate_sqft) || 0;
    const camAmt = Number((area * rate).toFixed(2));
    const dgWater = Number(form.dg_water_charges) || 0;
    const total = Number((camAmt + dgWater).toFixed(2));
    return { camAmt, total };
  }, [form.area_sqft, form.cam_rate_sqft, form.dg_water_charges]);

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (filterStatus === "UNPAID" && b.status === "PAID") return false;
      if (filterStatus === "PAID" && b.status !== "PAID") return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        b.bill_number?.toLowerCase().includes(q) ||
        b.unit_number?.toLowerCase().includes(q) ||
        b.resident_name?.toLowerCase().includes(q) ||
        b.project_name?.toLowerCase().includes(q) ||
        b.billing_month?.toLowerCase().includes(q)
      );
    });
  }, [bills, filterStatus, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.project_name.trim() || !form.unit_number.trim() || !form.resident_name.trim() || calc.total <= 0) {
      setErrorMsg("Project, Unit No, Resident Name aur valid Bill Amount (> 0) zaroori hai.");
      return;
    }

    const billNo = `CAM-${new Date().getFullYear().toString().slice(-2)}-${Date.now().toString().slice(-5)}`;

    setSubmitting(true);
    const { error } = await supabase.from("facility_cam_billing").insert([
      {
        bill_number: billNo,
        billing_month: form.billing_month.trim(),
        project_name: form.project_name.trim(),
        unit_number: form.unit_number.trim().toUpperCase(),
        resident_name: form.resident_name.trim(),
        area_sqft: Number(form.area_sqft) || 0,
        cam_rate_sqft: Number(form.cam_rate_sqft) || 0,
        cam_amount: calc.camAmt,
        dg_water_charges: Number(form.dg_water_charges) || 0,
        total_bill: calc.total,
        amount_paid: 0,
        due_date: form.due_date || todayStr,
        status: "UNPAID",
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
      billing_month: "December 2026",
      project_name: "",
      unit_number: "",
      resident_name: "",
      area_sqft: "",
      cam_rate_sqft: "3.5",
      dg_water_charges: "0",
      due_date: todayStr,
      remarks: "",
    });
    fetchBills();
  };

  const handleMarkPaid = async (bill: CamBill) => {
    const { error } = await supabase
      .from("facility_cam_billing")
      .update({ status: "PAID", amount_paid: bill.total_bill })
      .eq("id", bill.id);
    if (!error) fetchBills();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("facility_cam_billing").delete().eq("id", id);
    if (!error) fetchBills();
  };

  const handlePrint = (bill: CamBill) => {
    setPrintBill(bill);
    setTimeout(() => window.print(), 150);
  };

  const totalBilled = bills.reduce((s, b) => s + Number(b.total_bill || 0), 0);
  const totalCollected = bills.reduce((s, b) => s + Number(b.amount_paid || 0), 0);
  const pendingDues = Math.max(0, totalBilled - totalCollected);
  const unpaidCount = bills.filter((b) => b.status !== "PAID").length;

  return (
    <div className="space-y-6">
      {/* A4 Printable Maintenance Bill */}
      {printBill && (
        <div className="hidden print:block p-6 text-slate-900">
          <div className="border-b-2 border-slate-900 pb-4 text-center">
            <h1 className="text-2xl font-bold tracking-wide">UNIVERSAL ENGICON PVT LTD</h1>
            <p className="text-xs text-slate-600">
              Facility Management Division — Society Maintenance &amp; CAM Bill
            </p>
            <h2 className="mt-2 inline-block border border-slate-800 px-4 py-1 text-sm font-bold uppercase">
              Maintenance Invoice — {printBill.billing_month}
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p><strong>Bill No:</strong> {printBill.bill_number}</p>
              <p><strong>Project:</strong> {printBill.project_name}</p>
              <p><strong>Unit / Flat No:</strong> {printBill.unit_number}</p>
            </div>
            <div>
              <p><strong>Resident / Owner:</strong> {printBill.resident_name}</p>
              <p><strong>Due Date:</strong> {printBill.due_date}</p>
              <p><strong>Status:</strong> {printBill.status}</p>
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
                <td className="border border-slate-800 px-3 py-2">
                  CAM Charges ({printBill.area_sqft} Sq.Ft. × ₹{printBill.cam_rate_sqft}/Sq.Ft.)
                </td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printBill.cam_amount || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-2">DG Power Backup &amp; Water Charges</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printBill.dg_water_charges || 0).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="border border-slate-800 px-3 py-2">Total Payable Amount</td>
                <td className="border border-slate-800 px-3 py-2 text-right">
                  ₹{Number(printBill.total_bill || 0).toLocaleString("en-IN")}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mt-16 grid grid-cols-2 gap-8 text-center text-xs">
            <div className="border-t border-slate-800 pt-2 font-semibold">Facility Manager</div>
            <div className="border-t border-slate-800 pt-2 font-semibold">Authorized Signatory</div>
          </div>
        </div>
      )}

      {/* Main Screen UI */}
      <div className="space-y-6 print:hidden">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Society Maintenance &amp; CAM Billing
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Monthly Common Area Maintenance (CAM), DG Backup, Water Charges &amp; Collection Tracking
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchBills}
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
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Generate CAM Bill
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total Billed</span>
              <Building2 className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              ₹{totalBilled.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
              <span>Collected</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700">
              ₹{totalCollected.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
              <span>Pending Dues</span>
              <BadgeIndianRupee className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-700">
              ₹{pendingDues.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
              <span>Unpaid Units</span>
              <Clock className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-rose-700">{unpaidCount}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search Bill No, Unit, Resident, Month..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {(["ALL", "UNPAID", "PAID"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  filterStatus === st ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-50"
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
                <th className="px-4 py-3">Bill No &amp; Month</th>
                <th className="px-4 py-3">Unit &amp; Resident</th>
                <th className="px-4 py-3 text-right">CAM + DG/Water</th>
                <th className="px-4 py-3 text-right">Total Bill (₹)</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading CAM bills...
                  </td>
                </tr>
              ) : filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No maintenance bills generated yet.
                  </td>
                </tr>
              ) : (
                filteredBills.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono text-xs font-bold text-teal-700">{row.bill_number}</div>
                      <div className="text-xs text-slate-500">{row.billing_month}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {row.unit_number} — {row.resident_name}
                      </div>
                      <div className="text-xs text-slate-500">{row.project_name}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-600">
                      <div>CAM: ₹{Number(row.cam_amount).toLocaleString("en-IN")}</div>
                      <div>DG/Water: ₹{Number(row.dg_water_charges).toLocaleString("en-IN")}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                      ₹{Number(row.total_bill).toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {row.due_date}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.status === "PAID" ? (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          PAID
                        </span>
                      ) : (
                        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                          UNPAID
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {row.status !== "PAID" && (
                          <button
                            onClick={() => handleMarkPaid(row)}
                            className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          onClick={() => handlePrint(row)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                        >
                          <Printer className="h-3 w-3" />
                          Bill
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

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Generate Society CAM Bill</h2>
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
                    Project / Society Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.project_name}
                    onChange={(e) => setForm({ ...form, project_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Billing Month
                  </label>
                  <input
                    type="text"
                    required
                    value={form.billing_month}
                    onChange={(e) => setForm({ ...form, billing_month: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Unit / Flat No
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. A-502"
                    value={form.unit_number}
                    onChange={(e) => setForm({ ...form, unit_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Resident / Owner Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.resident_name}
                    onChange={(e) => setForm({ ...form, resident_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 rounded-lg border border-teal-100 bg-teal-50/50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Area (Sq.Ft.)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.area_sqft}
                    onChange={(e) => setForm({ ...form, area_sqft: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    Rate / Sq.Ft. (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.cam_rate_sqft}
                    onChange={(e) => setForm({ ...form, cam_rate_sqft: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-600">
                    DG / Water (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.dg_water_charges}
                    onChange={(e) => setForm({ ...form, dg_water_charges: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold">
                <span>CAM: ₹{calc.camAmt.toLocaleString("en-IN")}</span>
                <span className="text-sm font-bold text-teal-800">
                  Total Bill: ₹{calc.total.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Remarks
                  </label>
                  <input
                    type="text"
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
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
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting ? "Generating..." : "Generate Bill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}