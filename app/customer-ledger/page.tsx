"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import {
  FileSearch,
  Users,
  BadgeIndianRupee,
  Printer,
  RefreshCw,
  Search,
  Building2,
  Phone,
  Calendar,
  Receipt,
  CheckCircle2,
  Clock,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface RealEstateUnit {
  id: string;
  project_id: number | null;
  project_name: string | null;
  floor_no: string | null;
  floor_number: number | null;
  unit_number: string;
  unit_type: string | null;
  unit_category: string | null;
  area_sqft: number | null;
  rate_per_sqft: number | null;
  total_price: number | null;
  total_value: number | null;
  amount_received: number | null;
  paid_amount: number | null;
  balance_amount: number | null;
  status: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  booking_date: string | null;
  clp_stage: string | null;
}

interface CustomerReceipt {
  id: string;
  receipt_number: string;
  project_id: number | null;
  unit_number: string;
  customer_name: string | null;
  milestone_stage: string | null;
  payment_date: string;
  payment_mode: string | null;
  transaction_ref: string | null;
  total_amount: number;
  rera_escrow_70: number | null;
  business_account_30: number | null;
  operating_30: number | null;
  status: string | null;
  created_at?: string;
}

interface EnrichedCustomerUnit {
  unit: RealEstateUnit;
  totalCost: number;
  totalReceived: number;
  balanceDue: number;
  collectionPct: number;
  totalEscrow70: number;
  totalOps30: number;
  receipts: Array<CustomerReceipt & { runningBalance: number }>;
}

export default function CustomerLedgerPage() {
  const [units, setUnits] = useState<RealEstateUnit[]>([]);
  const [receipts, setReceipts] = useState<CustomerReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [unitRes, recRes] = await Promise.all([
        supabase
          .from("real_estate_units")
          .select("*")
          .order("project_name", { ascending: true })
          .order("unit_number", { ascending: true }),
        supabase
          .from("customer_receipts")
          .select("*")
          .order("payment_date", { ascending: true })
          .order("created_at", { ascending: true }),
      ]);

      if (unitRes.error) {
        setErrorMsg(unitRes.error.message);
      } else {
        setUnits((unitRes.data as RealEstateUnit[]) || []);
      }

      if (recRes.error) {
        setErrorMsg(recRes.error.message);
      } else {
        setReceipts((recRes.data as CustomerReceipt[]) || []);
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

  // Build live customer ledger per booked unit
  const customerLedgers = useMemo<EnrichedCustomerUnit[]>(() => {
    const bookedUnits = units.filter(
      (u) =>
        (u.customer_name && u.customer_name.trim() !== "") ||
        (u.status && !["AVAILABLE", "VACANT", "UNSOLD"].includes(u.status.toUpperCase()))
    );

    return bookedUnits.map((unit) => {
      const totalCost = Number(unit.total_price ?? unit.total_value ?? 0);

      const unitReceipts = receipts.filter((r) => {
        const sameUnit =
          (r.unit_number || "").trim().toLowerCase() ===
          (unit.unit_number || "").trim().toLowerCase();
        if (!sameUnit) return false;
        if (unit.project_id && r.project_id) {
          return Number(unit.project_id) === Number(r.project_id);
        }
        return true;
      });

      let runningPaid = 0;
      let totalEscrow70 = 0;
      let totalOps30 = 0;

      const ledgerRows = unitReceipts.map((r) => {
        const amt = Number(r.total_amount) || 0;
        runningPaid += amt;
        totalEscrow70 += Number(r.rera_escrow_70 ?? amt * 0.7);
        totalOps30 += Number(r.business_account_30 ?? r.operating_30 ?? amt * 0.3);
        return {
          ...r,
          runningBalance: Math.max(0, totalCost - runningPaid),
        };
      });

      const totalReceived =
        runningPaid > 0
          ? runningPaid
          : Number(unit.paid_amount ?? unit.amount_received ?? 0);
      const balanceDue = Math.max(0, totalCost - totalReceived);
      const collectionPct = totalCost > 0 ? Math.min(100, (totalReceived / totalCost) * 100) : 0;

      return {
        unit,
        totalCost,
        totalReceived,
        balanceDue,
        collectionPct,
        totalEscrow70,
        totalOps30,
        receipts: ledgerRows,
      };
    });
  }, [units, receipts]);

  const filteredLedgers = useMemo(() => {
    if (!searchQuery.trim()) return customerLedgers;
    const q = searchQuery.toLowerCase();
    return customerLedgers.filter(
      (c) =>
        c.unit.customer_name?.toLowerCase().includes(q) ||
        c.unit.unit_number?.toLowerCase().includes(q) ||
        c.unit.project_name?.toLowerCase().includes(q) ||
        c.unit.customer_phone?.toLowerCase().includes(q)
    );
  }, [customerLedgers, searchQuery]);

  // Auto-select first customer if none selected
  useEffect(() => {
    if (!selectedUnitId && filteredLedgers.length > 0) {
      setSelectedUnitId(filteredLedgers[0].unit.id);
    }
  }, [filteredLedgers, selectedUnitId]);

  const activeLedger = useMemo(
    () =>
      customerLedgers.find((c) => c.unit.id === selectedUnitId) ||
      filteredLedgers[0] ||
      null,
    [customerLedgers, filteredLedgers, selectedUnitId]
  );

  // Portfolio-level KPIs
  const totalSalesValue = customerLedgers.reduce((s, c) => s + c.totalCost, 0);
  const totalCollected = customerLedgers.reduce((s, c) => s + c.totalReceived, 0);
  const totalReceivable = customerLedgers.reduce((s, c) => s + c.balanceDue, 0);

  return (
    <div className="space-y-6">
      {/* Header (Screen Only) */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Customer Ledger &amp; Statement of Account
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live Buyer Ledgers, Milestone Receipts, Running Balance &amp; RERA 70/30 Escrow Split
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

          <Link
            href="/customer-payments"
            className="inline-flex items-center gap-2 rounded-lg border border-teal-700 bg-white px-3.5 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50"
          >
            <Receipt className="h-4 w-4" />
            Record Receipt
          </Link>

          <button
            onClick={() => window.print()}
            disabled={!activeLedger}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print Statement (A4)
          </button>
        </div>
      </div>

      {/* Portfolio KPIs (Screen Only) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Booked Customers</span>
            <Users className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{customerLedgers.length}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Agreement Value</span>
            <Building2 className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{totalSalesValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Total Collected</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            ₹{totalCollected.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
            <span>Balance Receivable</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            ₹{totalReceivable.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 print:hidden">
          {errorMsg}
        </div>
      )}

      {/* Main Split View: Left Customer List + Right Statement of Account */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Directory (Hidden on Print) */}
        <div className="lg:col-span-4 space-y-3 print:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search buyer, unit no, project..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="max-h-[620px] space-y-2 overflow-y-auto pr-1">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                Loading live customer accounts...
              </div>
            ) : filteredLedgers.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No booked customer units found in database. Book a unit in{" "}
                <Link href="/sales" className="font-semibold text-teal-700 underline">
                  Unit Matrix &amp; Sales
                </Link>{" "}
                to view its ledger here.
              </div>
            ) : (
              filteredLedgers.map((item) => {
                const isSelected = activeLedger?.unit.id === item.unit.id;
                return (
                  <button
                    key={item.unit.id}
                    type="button"
                    onClick={() => setSelectedUnitId(item.unit.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? "border-teal-600 bg-teal-50/70 shadow-sm"
                        : "border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {item.unit.customer_name || "Unnamed Buyer"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.unit.unit_number} • {item.unit.project_name || "Real Estate Project"}
                        </p>
                      </div>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        {item.collectionPct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                      <span className="text-emerald-700 font-medium">
                        Paid: ₹{item.totalReceived.toLocaleString("en-IN")}
                      </span>
                      <span className="text-amber-700 font-semibold">
                        Due: ₹{item.balanceDue.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel: Detailed Statement of Account (Full Width on Print) */}
        <div className="lg:col-span-8 print:col-span-12">
          {!activeLedger ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
              <FileSearch className="mb-2 h-8 w-8 text-slate-300" />
              <p className="text-sm font-medium">Select a customer from the left to view their Statement of Account.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm print:border-0 print:p-0 print:shadow-none">
              {/* Print-Only Corporate Letterhead */}
              <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6 text-center">
                <h1 className="text-2xl font-bold tracking-wide text-slate-900">
                  UNIVERSAL ENGICON PVT LTD
                </h1>
                <p className="text-xs text-slate-600">
                  Real Estate Development &amp; EPC Infrastructure
                </p>
                <h2 className="mt-2 inline-block border border-slate-800 px-4 py-1 text-xs font-bold uppercase">
                  Customer Statement of Account (SOA)
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  Statement Date: {new Date().toLocaleDateString("en-IN")}
                </p>
              </div>

              {/* Customer & Unit Header */}
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {activeLedger.unit.customer_name || "Customer"}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5 text-teal-600" />
                      {activeLedger.unit.project_name || "Project"} — Unit {activeLedger.unit.unit_number}
                    </span>
                    {activeLedger.unit.customer_phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {activeLedger.unit.customer_phone}
                      </span>
                    )}
                    {activeLedger.unit.booking_date && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        Booked: {activeLedger.unit.booking_date}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-left sm:text-right text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">
                    {activeLedger.unit.unit_type || activeLedger.unit.unit_category || "Unit"}
                    {activeLedger.unit.area_sqft ? ` (${activeLedger.unit.area_sqft} Sq.Ft.)` : ""}
                  </p>
                  <p className="mt-0.5">
                    CLP Stage: <span className="font-medium text-teal-700">{activeLedger.unit.clp_stage || activeLedger.unit.status || "Booked"}</span>
                  </p>
                </div>
              </div>

              {/* Account Financial Summary */}
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Agreement Value</p>
                  <p className="mt-1 text-base font-bold text-slate-900">
                    ₹{activeLedger.totalCost.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-emerald-700">Total Received</p>
                  <p className="mt-1 text-base font-bold text-emerald-700">
                    ₹{activeLedger.totalReceived.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-amber-700">Balance Due</p>
                  <p className="mt-1 text-base font-bold text-amber-700">
                    ₹{activeLedger.balanceDue.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-teal-700">RERA 70% Escrow</p>
                  <p className="mt-1 text-base font-bold text-teal-800">
                    ₹{activeLedger.totalEscrow70.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                  </p>
                </div>
              </div>

              {/* Receipt Ledger Table */}
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-y border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Receipt No</th>
                      <th className="px-3 py-2.5">Milestone Stage</th>
                      <th className="px-3 py-2.5">Mode / Ref</th>
                      <th className="px-3 py-2.5 text-right">Amount (₹)</th>
                      <th className="px-3 py-2.5 text-right">Balance (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeLedger.receipts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                          No payment receipts recorded for this unit yet.
                        </td>
                      </tr>
                    ) : (
                      activeLedger.receipts.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                            {rec.payment_date}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs font-semibold text-teal-700">
                            {rec.receipt_number}
                          </td>
                          <td className="px-3 py-2.5 text-slate-800">
                            {rec.milestone_stage || "Installment Payment"}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">
                            <div>{rec.payment_mode || "—"}</div>
                            <div className="font-mono text-slate-400">{rec.transaction_ref || ""}</div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-emerald-700">
                            ₹{Number(rec.total_amount || 0).toLocaleString("en-IN")}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium text-slate-900">
                            ₹{rec.runningBalance.toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Print-Only Signature Block */}
              <div className="hidden print:grid mt-16 grid-cols-3 gap-8 text-center text-xs text-slate-800">
                <div className="border-t border-slate-800 pt-2 font-semibold">Prepared By (CRM / Accounts)</div>
                <div className="border-t border-slate-800 pt-2 font-semibold">Finance Head</div>
                <div className="border-t border-slate-800 pt-2 font-semibold">Authorized Signatory</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}