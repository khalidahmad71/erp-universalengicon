"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  BadgeIndianRupee,
  Building2,
  Home,
  Layers,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  UserCheck,
} from "lucide-react";

type UserRole =
  | "MD"
  | "ADMIN"
  | "ACCOUNTANT"
  | "SITE_ENGINEER"
  | "VP_PROCUREMENT";

interface ProjectRecord {
  id: string;
  name: string;
  location: string;
  total_floors: number;
  ownership_mode: string;
}

interface RealEstateUnit {
  id: string;
  project_name: string;
  floor_no: number;
  unit_number: string;
  unit_type: string;
  area_sqft: number;
  share_owner: "BUILDER" | "LANDOWNER";
  status: string;
  customer_name: string;
  customer_phone: string;
  total_price: number;
  paid_amount: number;
  balance_amount: number;
  clp_stage: string;
}

interface CustomerReceipt {
  id: string;
  receipt_no: string;
  receipt_date: string;
  project_name: string;
  unit_number: string;
  customer_name: string;
  clp_milestone: string;
  amount: number;
  rera_escrow_70: number;
  operating_30: number;
  payment_mode: string;
  transaction_ref: string;
}

const CLP_MILESTONES = [
  "10% - Booking & Allotment",
  "15% - Agreement for Sale Execution",
  "15% - On Completion of Foundation & Plinth",
  "15% - On Casting of 2nd Floor Roof Slab",
  "15% - On Casting of Top Floor Roof Slab",
  "15% - On Brick Work, Plaster & Flooring",
  "15% - On Possession & Handover",
];

const formatINR = (val: number | string | null | undefined): string => {
  const num = Number(val || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
};

const formatDateIN = (raw: string | null | undefined): string => {
  if (!raw) return "-";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function RealEstateSalesPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    return createClient(url, key);
  }, []);

  const [userRole, setUserRole] = useState<UserRole>("MD");
  const [activeTab, setActiveTab] = useState<"MATRIX" | "RECEIPTS">("MATRIX");
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Projects & Filters
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("Sahar Apartment");
  const [shareFilter, setShareFilter] = useState<"ALL" | "BUILDER" | "LANDOWNER">(
    "ALL"
  );
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Units & Receipts
  const [units, setUnits] = useState<RealEstateUnit[]>([]);
  const [receipts, setReceipts] = useState<CustomerReceipt[]>([]);

  // Add Unit Modal State
  const [addUnitOpen, setAddUnitOpen] = useState<boolean>(false);
  const [newFloorNo, setNewFloorNo] = useState<string>("3");
  const [newUnitNo, setNewUnitNo] = useState<string>("");
  const [newUnitType, setNewUnitType] = useState<string>("3 BHK Residential Flat");
  const [newAreaSqft, setNewAreaSqft] = useState<string>("1450");
  const [newShareOwner, setNewShareOwner] = useState<"BUILDER" | "LANDOWNER">(
    "BUILDER"
  );
  const [newTotalPrice, setNewTotalPrice] = useState<string>("");

  // Book Unit Modal State
  const [bookUnit, setBookUnit] = useState<RealEstateUnit | null>(null);
  const [custName, setCustName] = useState<string>("");
  const [custPhone, setCustPhone] = useState<string>("");
  const [dealPrice, setDealPrice] = useState<string>("");

  // Post CLP Receipt Modal State
  const [receiptUnit, setReceiptUnit] = useState<RealEstateUnit | null>(null);
  const [receiptAmount, setReceiptAmount] = useState<string>("");
  const [receiptMode, setReceiptMode] = useState<"RTGS" | "NEFT" | "CHEQUE" | "UPI">(
    "RTGS"
  );
  const [receiptRef, setReceiptRef] = useState<string>("");
  const [clpMilestone, setClpMilestone] = useState<string>(CLP_MILESTONES[0]);
  const [receiptDate, setReceiptDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  // A4 Receipt Print Modal
  const [printReceipt, setPrintReceipt] = useState<CustomerReceipt | null>(null);

  const canManageSales = ["MD", "ADMIN", "ACCOUNTANT"].includes(userRole);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 5000);
  }, []);

  const loadSalesData = useCallback(async () => {
    setLoading(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (authData?.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (profile?.role) {
          setUserRole(String(profile.role).toUpperCase() as UserRole);
        }
      }

      const [projRes, unitRes, rcpRes] = await Promise.all([
        supabase.from("projects").select("*").order("created_at", { ascending: true }),
        supabase
          .from("real_estate_units")
          .select("*")
          .order("floor_no", { ascending: true })
          .order("unit_number", { ascending: true }),
        supabase
          .from("customer_receipts")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      if (!projRes.error && Array.isArray(projRes.data)) {
        const cleanProjects: ProjectRecord[] = projRes.data
          .map((p: Record<string, unknown>) => ({
            id: String(p.id || ""),
            name: String(p.name || p.project_name || "").trim(),
            location: String(p.location || "Patna, Bihar"),
            total_floors: Number(p.total_floors || 5),
            ownership_mode: String(p.ownership_mode || "JDA"),
          }))
          .filter(
            (p) =>
              p.name.length > 0 &&
              !p.name.toLowerCase().includes("godrej zen estate")
          );

        if (cleanProjects.length > 0) {
          setProjects(cleanProjects);
          if (!cleanProjects.some((p) => p.name === selectedProject)) {
            setSelectedProject(cleanProjects[0].name);
          }
        } else {
          setProjects([
            {
              id: "default-sahar",
              name: "Sahar Apartment",
              location: "Patna, Bihar",
              total_floors: 5,
              ownership_mode: "JDA",
            },
          ]);
        }
      }

      if (!unitRes.error && Array.isArray(unitRes.data)) {
        const mappedUnits: RealEstateUnit[] = unitRes.data
          .filter(
            (u: Record<string, unknown>) =>
              !String(u.project_name || "")
                .toLowerCase()
                .includes("godrej zen estate")
          )
          .map((u: Record<string, unknown>) => {
            const total = Number(u.total_price ?? u.agreement_value ?? 0);
            const paid = Number(u.paid_amount ?? u.received_amount ?? 0);
            const bal = Number(
              u.balance_amount ?? Math.max(total - paid, 0)
            );
            const ownerRaw = String(u.share_owner || "BUILDER").toUpperCase();
            return {
              id: String(u.id || ""),
              project_name: String(u.project_name || "Sahar Apartment"),
              floor_no: Number(u.floor_no ?? 1),
              unit_number: String(u.unit_number || u.flat_no || ""),
              unit_type: String(u.unit_type || "Residential Flat"),
              area_sqft: Number(u.area_sqft ?? 0),
              share_owner: ownerRaw === "LANDOWNER" ? "LANDOWNER" : "BUILDER",
              status: String(u.status || "AVAILABLE").toUpperCase(),
              customer_name: String(u.customer_name || ""),
              customer_phone: String(u.customer_phone || ""),
              total_price: total,
              paid_amount: paid,
              balance_amount: bal,
              clp_stage: String(u.clp_stage || "Booking / Agreement"),
            };
          });
        setUnits(mappedUnits);
      } else {
        setUnits([]);
      }

      if (!rcpRes.error && Array.isArray(rcpRes.data)) {
        const mappedRcp: CustomerReceipt[] = rcpRes.data.map(
          (r: Record<string, unknown>) => {
            const amt = Number(r.amount || 0);
            const rera70 =
              Number(r.rera_escrow_70 || 0) > 0
                ? Number(r.rera_escrow_70)
                : Math.round(amt * 0.7 * 100) / 100;
            const oper30 =
              Number(r.operating_30 || 0) > 0
                ? Number(r.operating_30)
                : Math.round((amt - rera70) * 100) / 100;

            return {
              id: String(r.id || ""),
              receipt_no: String(r.receipt_no || ""),
              receipt_date: String(r.receipt_date || r.created_at || ""),
              project_name: String(r.project_name || "Sahar Apartment"),
              unit_number: String(r.unit_number || ""),
              customer_name: String(r.customer_name || ""),
              clp_milestone: String(r.clp_milestone || ""),
              amount: amt,
              rera_escrow_70: rera70,
              operating_30: oper30,
              payment_mode: String(r.payment_mode || ""),
              transaction_ref: String(r.transaction_ref || ""),
            };
          }
        );
        setReceipts(mappedRcp);
      } else {
        setReceipts([]);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Real Estate Sales data load karne mein error aaya.";
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  }, [supabase, showToast, selectedProject]);

  useEffect(() => {
    loadSalesData();
  }, [loadSalesData]);

  // Create New Unit in Matrix
  const handleCreateUnit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canManageSales) {
      showToast("error", "Unit add karne ki permission nahi hai.");
      return;
    }

    if (!newUnitNo.trim()) {
      showToast("error", "Unit / Flat number enter karein (jaise 302).");
      return;
    }

    setSubmitting(true);
    const priceNum = Number(newTotalPrice || 0);

    try {
      const { error } = await supabase.from("real_estate_units").insert({
        project_name: selectedProject,
        floor_no: Number(newFloorNo || 1),
        unit_number: newUnitNo.trim().toUpperCase(),
        unit_type: newUnitType,
        area_sqft: Number(newAreaSqft || 0),
        share_owner: newShareOwner,
        status: "AVAILABLE",
        total_price: priceNum,
        paid_amount: 0,
        balance_amount: priceNum,
        clp_stage: "Available Inventory",
      });

      if (error) {
        throw new Error(error.message);
      }

      showToast(
        "success",
        `Unit ${newUnitNo.trim().toUpperCase()} (${newShareOwner} Share) ${selectedProject} mein add ho gaya.`
      );
      setAddUnitOpen(false);
      setNewUnitNo("");
      setNewTotalPrice("");
      await loadSalesData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Unit save karne mein error aaya.";
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Book Available Unit
  const handleConfirmBooking = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!bookUnit || !canManageSales) return;

    if (!custName.trim()) {
      showToast("error", "Customer ka poora naam zaroori hai.");
      return;
    }

    setSubmitting(true);
    const finalPrice = Number(dealPrice || bookUnit.total_price || 0);

    try {
      const { error } = await supabase
        .from("real_estate_units")
        .update({
          status: "BOOKED",
          customer_name: custName.trim(),
          customer_phone: custPhone.trim(),
          total_price: finalPrice,
          balance_amount: Math.max(finalPrice - bookUnit.paid_amount, 0),
          clp_stage: CLP_MILESTONES[0],
        })
        .eq("id", bookUnit.id);

      if (error) {
        throw new Error(error.message);
      }

      showToast(
        "success",
        `Unit ${bookUnit.unit_number} (${custName.trim()}) ke naam par book ho gaya.`
      );
      setBookUnit(null);
      setCustName("");
      setCustPhone("");
      await loadSalesData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Booking save karne mein error aaya.";
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Post Atomic Customer CLP Receipt via RPC
  const handlePostReceipt = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!receiptUnit || !canManageSales) return;

    const amt = Number(receiptAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast("error", "Valid receipt amount enter karein.");
      return;
    }

    if (!receiptRef.trim()) {
      showToast("error", "Cheque / UTR / Transaction Reference zaroori hai.");
      return;
    }

    setSubmitting(true);
    try {
      const { data: receiptNo, error: rpcErr } = await supabase.rpc(
        "post_customer_payment",
        {
          p_unit_id: receiptUnit.id,
          p_amount: amt,
          p_payment_mode: receiptMode,
          p_transaction_ref: receiptRef.trim(),
          p_clp_milestone: clpMilestone,
          p_receipt_date: receiptDate,
        }
      );

      if (rpcErr) {
        throw new Error(rpcErr.message);
      }

      showToast(
        "success",
        `Receipt ${receiptNo} (${formatINR(
          amt
        )}) post ho gaya — RERA 70% Escrow & 30% Operating ledger updated.`
      );
      setReceiptUnit(null);
      setReceiptAmount("");
      setReceiptRef("");
      await loadSalesData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "CLP Receipt post karne mein error aaya.";
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Project-filtered units
  const projectUnits = units.filter((u) => {
    if (
      selectedProject &&
      u.project_name.toLowerCase() !== selectedProject.toLowerCase()
    ) {
      return false;
    }
    if (shareFilter !== "ALL" && u.share_owner !== shareFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      u.unit_number.toLowerCase().includes(q) ||
      u.customer_name.toLowerCase().includes(q) ||
      u.unit_type.toLowerCase().includes(q)
    );
  });

  // Group units by floor
  const floorsMap = useMemo(() => {
    const map = new Map<number, RealEstateUnit[]>();
    projectUnits.forEach((u) => {
      const list = map.get(u.floor_no) || [];
      list.push(u);
      map.set(u.floor_no, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [projectUnits]);

  // KPI Metrics (Builder Share Focus)
  const builderUnits = units.filter(
    (u) =>
      u.project_name.toLowerCase() === selectedProject.toLowerCase() &&
      u.share_owner === "BUILDER"
  );
  const totalSalesValue = builderUnits.reduce((acc, u) => acc + u.total_price, 0);
  const totalCollected = builderUnits.reduce((acc, u) => acc + u.paid_amount, 0);
  const totalReceivable = builderUnits.reduce((acc, u) => acc + u.balance_amount, 0);

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* Print CSS for A4 Customer Receipt */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-a4-receipt,
          #printable-a4-receipt * {
            visibility: visible;
          }
          #printable-a4-receipt {
            position: fixed;
            left: 0;
            top: 0;
            width: 210mm;
            min-height: 297mm;
            padding: 14mm;
            background: #ffffff !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
            <Building2 className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • REAL ESTATE SALES &amp; CLP LEDGER
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Project Unit Matrix &amp; Construction Linked Plan (CLP)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Dynamic Floor Matrix, JDA Builder vs Landowner Share tracking, unit booking
            aur atomic <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">post_customer_payment</code> RERA 70:30 split ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
            <span>Project:</span>
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="bg-transparent font-bold text-slate-900 outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={!canManageSales}
            onClick={() => setAddUnitOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Plus className="h-4 w-4" />
            Add Floor Unit
          </button>

          <button
            type="button"
            onClick={loadSalesData}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`mb-6 rounded-xl border px-4 py-3 text-sm font-semibold shadow-sm ${
            toast.type === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-rose-300 bg-rose-50 text-rose-900"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Builder Share Inventory Value
            </span>
            <Home className="h-5 w-5 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(totalSalesValue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {builderUnits.length} Builder Share Units in {selectedProject}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              CLP Collections Received
            </span>
            <BadgeIndianRupee className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatINR(totalCollected)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            RERA 70% Escrow ({formatINR(totalCollected * 0.7)}) • 30% Operating (
            {formatINR(totalCollected * 0.3)})
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Balance CLP Receivable
            </span>
            <Layers className="h-5 w-5 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700">
            {formatINR(totalReceivable)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Upcoming slab &amp; possession milestones
          </p>
        </div>
      </div>

      {/* Navigation & Filter Bar */}
      <div className="mb-5 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("MATRIX")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${
              activeTab === "MATRIX"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Building2 className="h-4 w-4" />
            Floor &amp; Unit Matrix ({projectUnits.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("RECEIPTS")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${
              activeTab === "RECEIPTS"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Receipt className="h-4 w-4" />
            Customer CLP Receipts ({receipts.length})
          </button>
        </div>

        {activeTab === "MATRIX" && (
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={shareFilter}
              onChange={(e) =>
                setShareFilter(e.target.value as "ALL" | "BUILDER" | "LANDOWNER")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-slate-900"
            >
              <option value="ALL">All JDA Shares</option>
              <option value="BUILDER">Builder Share Only</option>
              <option value="LANDOWNER">Landowner Share Only</option>
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search unit 302, customer..."
                className="rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-900"
              />
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: FLOOR & UNIT MATRIX */}
      {activeTab === "MATRIX" && (
        <div className="space-y-6">
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500">
              Loading {selectedProject} Unit Matrix...
            </div>
          ) : floorsMap.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500">
              <strong>{selectedProject}</strong> mein abhi koi unit add nahi hua hai.
              Upar <strong>Add Floor Unit</strong> button se units (jaise 101, 201,
              302) add karein.
            </div>
          ) : (
            floorsMap.map(([floorNo, floorUnits]) => (
              <div
                key={floorNo}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-5 py-3">
                  <div className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                    {floorNo === 0 ? "Ground / Commercial Floor" : `Floor ${floorNo}`}
                  </div>
                  <span className="text-xs font-bold text-slate-600">
                    {floorUnits.length} Units
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 lg:grid-cols-3">
                  {floorUnits.map((unit) => {
                    const isLandowner = unit.share_owner === "LANDOWNER";
                    const isBooked =
                      unit.status === "BOOKED" || unit.status === "SOLD_PAID";

                    return (
                      <div
                        key={unit.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                          isLandowner
                            ? "border-purple-200 bg-purple-50/40"
                            : isBooked
                            ? "border-emerald-300 bg-emerald-50/30"
                            : "border-slate-200 bg-white hover:border-slate-400"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-lg font-black text-slate-900">
                              Unit {unit.unit_number}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                isLandowner
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-blue-100 text-blue-800"
                              }`}
                            >
                              {unit.share_owner} SHARE
                            </span>
                          </div>

                          <div className="mt-1 text-xs font-medium text-slate-600">
                            {unit.unit_type} • {unit.area_sqft} sq.ft.
                          </div>

                          {isLandowner ? (
                            <div className="mt-4 rounded-lg border border-purple-200 bg-white p-3 text-xs text-purple-900">
                              Landowner Allocation (JDA Share) — Non-builder inventory.
                            </div>
                          ) : isBooked ? (
                            <div className="mt-3 space-y-1.5 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                                <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                                {unit.customer_name}
                              </div>
                              <div className="text-slate-500">
                                Stage: <strong>{unit.clp_stage}</strong>
                              </div>
                              <div className="mt-2 flex justify-between border-t border-slate-100 pt-2">
                                <span>Deal: {formatINR(unit.total_price)}</span>
                                <span className="font-bold text-emerald-700">
                                  Paid: {formatINR(unit.paid_amount)}
                                </span>
                              </div>
                              <div className="flex justify-between font-bold text-amber-800">
                                <span>Balance Due:</span>
                                <span>{formatINR(unit.balance_amount)}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-xs">
                              <div className="font-bold text-slate-700">
                                Available for Sale
                              </div>
                              <div className="mt-0.5 text-slate-500">
                                Base Value: {formatINR(unit.total_price)}
                              </div>
                            </div>
                          )}
                        </div>

                        {!isLandowner && (
                          <div className="mt-4 flex justify-end gap-2">
                            {!isBooked ? (
                              <button
                                type="button"
                                disabled={!canManageSales}
                                onClick={() => {
                                  setBookUnit(unit);
                                  setDealPrice(String(unit.total_price || ""));
                                }}
                                className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:bg-slate-300"
                              >
                                Book Unit
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!canManageSales}
                                onClick={() => {
                                  setReceiptUnit(unit);
                                  setReceiptAmount("");
                                  setReceiptRef("");
                                }}
                                className="w-full rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:bg-slate-300"
                              >
                                + Post CLP Receipt
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: CUSTOMER CLP RECEIPTS */}
      {activeTab === "RECEIPTS" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">Receipt No &amp; Date</th>
                  <th className="px-4 py-3.5">Project &amp; Unit</th>
                  <th className="px-4 py-3.5">Customer Name</th>
                  <th className="px-4 py-3.5">CLP Milestone &amp; RERA Split</th>
                  <th className="px-4 py-3.5 text-right">Amount Received</th>
                  <th className="px-4 py-3.5 text-right">A4 Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {receipts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Abhi tak koi customer CLP receipt post nahi hui hai.
                    </td>
                  </tr>
                ) : (
                  receipts.map((rcp) => (
                    <tr key={rcp.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        {rcp.receipt_no}
                        <div className="text-xs font-normal text-slate-500">
                          {formatDateIN(rcp.receipt_date)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">
                          Unit {rcp.unit_number}
                        </div>
                        <div className="text-xs text-slate-500">{rcp.project_name}</div>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">
                        {rcp.customer_name}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <div>{rcp.clp_milestone}</div>
                        <div className="text-slate-400">
                          {rcp.payment_mode} • {rcp.transaction_ref}
                        </div>
                        <div className="mt-0.5 font-semibold text-blue-700">
                          70% RERA: {formatINR(rcp.rera_escrow_70)} | 30% Operating:{" "}
                          {formatINR(rcp.operating_30)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-emerald-700">
                        {formatINR(rcp.amount)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintReceipt(rcp)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print A4
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL 1: ADD FLOOR UNIT */}
      {addUnitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  {selectedProject} • Inventory Setup
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Add Unit to Floor Matrix
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAddUnitOpen(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUnit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Floor Number *
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="40"
                    required
                    value={newFloorNo}
                    onChange={(e) => setNewFloorNo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Unit / Flat No *
                  </label>
                  <input
                    type="text"
                    required
                    value={newUnitNo}
                    onChange={(e) => setNewUnitNo(e.target.value)}
                    placeholder="e.g. 302"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Unit Category
                  </label>
                  <select
                    value={newUnitType}
                    onChange={(e) => setNewUnitType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                  >
                    <option value="2 BHK Residential Flat">2 BHK Residential Flat</option>
                    <option value="3 BHK Residential Flat">3 BHK Residential Flat</option>
                    <option value="4 BHK Duplex / Penthouse">
                      4 BHK Duplex / Penthouse
                    </option>
                    <option value="Commercial Shop / Showroom">
                      Commercial Shop / Showroom
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    JDA Share Allocation *
                  </label>
                  <select
                    value={newShareOwner}
                    onChange={(e) =>
                      setNewShareOwner(e.target.value as "BUILDER" | "LANDOWNER")
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-slate-900"
                  >
                    <option value="BUILDER">BUILDER SHARE</option>
                    <option value="LANDOWNER">LANDOWNER SHARE</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Super Built-Up Area (Sq.Ft)
                  </label>
                  <input
                    type="number"
                    value={newAreaSqft}
                    onChange={(e) => setNewAreaSqft(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Base Sale Price (INR)
                  </label>
                  <input
                    type="number"
                    value={newTotalPrice}
                    onChange={(e) => setNewTotalPrice(e.target.value)}
                    placeholder="e.g. 6500000"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAddUnitOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:bg-slate-400"
                >
                  {submitting ? "Saving..." : "Save Unit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: BOOK UNIT */}
      {bookUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-slate-900">
              Book Unit {bookUnit.unit_number} — {bookUnit.project_name}
            </h2>
            <form onSubmit={handleConfirmBooking} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  Customer Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  Mobile Number
                </label>
                <input
                  type="text"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  Final Agreement Value (INR) *
                </label>
                <input
                  type="number"
                  required
                  value={dealPrice}
                  onChange={(e) => setDealPrice(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold outline-none focus:border-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookUnit(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-bold text-white"
                >
                  {submitting ? "Booking..." : "Confirm Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: POST ATOMIC CLP RECEIPT */}
      {receiptUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="border-b border-slate-200 pb-3">
              <span className="text-xs font-bold uppercase text-emerald-700">
                Atomic Customer Payment Posting (RERA 70:30 Auto-Split)
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">
                Unit {receiptUnit.unit_number} — {receiptUnit.customer_name}
              </h2>
              <p className="text-xs text-slate-500">
                Current Balance Due:{" "}
                <strong>{formatINR(receiptUnit.balance_amount)}</strong>
              </p>
            </div>

            <form onSubmit={handlePostReceipt} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  CLP Construction Milestone *
                </label>
                <select
                  value={clpMilestone}
                  onChange={(e) => setClpMilestone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900"
                >
                  {CLP_MILESTONES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Amount Received (INR) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={receiptAmount}
                    onChange={(e) => setReceiptAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Receipt Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={receiptDate}
                    onChange={(e) => setReceiptDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Payment Mode
                  </label>
                  <select
                    value={receiptMode}
                    onChange={(e) =>
                      setReceiptMode(
                        e.target.value as "RTGS" | "NEFT" | "CHEQUE" | "UPI"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900"
                  >
                    <option value="RTGS">RTGS</option>
                    <option value="NEFT">NEFT</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    UTR / Cheque No *
                  </label>
                  <input
                    type="text"
                    required
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReceiptUnit(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-800"
                >
                  {submitting ? "Posting..." : "Post Receipt & Update Ledger"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 PRINTABLE CUSTOMER PAYMENT RECEIPT */}
      {printReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl">
            <div className="no-print flex items-center justify-between rounded-t-2xl border-b border-slate-200 bg-slate-100 px-6 py-3.5">
              <span className="text-xs font-bold uppercase text-slate-700">
                A4 Customer Payment Receipt Preview
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white"
                >
                  <Printer className="h-4 w-4" />
                  Print A4 Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setPrintReceipt(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
                >
                  Close
                </button>
              </div>
            </div>

            <div id="printable-a4-receipt" className="p-8 text-slate-900">
              <div className="border-b-2 border-slate-900 pb-4 text-center">
                <h2 className="text-2xl font-black tracking-wide">
                  UNIVERSAL ENGICON PVT LTD
                </h2>
                <p className="mt-0.5 text-xs font-semibold uppercase tracking-widest text-slate-600">
                  Real Estate &amp; Infrastructure Developers • Patna, Bihar
                </p>
              </div>

              <div className="mt-4 bg-slate-900 py-1.5 text-center text-xs font-extrabold uppercase tracking-widest text-white">
                OFFICIAL CUSTOMER PAYMENT RECEIPT
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-slate-300 p-4 text-xs">
                <div className="space-y-1.5">
                  <div>
                    <span className="font-bold text-slate-500">Receipt No: </span>
                    <span className="font-extrabold">{printReceipt.receipt_no}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Receipt Date: </span>
                    <span>{formatDateIN(printReceipt.receipt_date)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Project: </span>
                    <span className="font-bold">{printReceipt.project_name}</span>
                  </div>
                </div>
                <div className="space-y-1.5 border-l border-slate-200 pl-4">
                  <div>
                    <span className="font-bold text-slate-500">Customer: </span>
                    <span className="font-extrabold">{printReceipt.customer_name}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Allotted Unit: </span>
                    <span className="font-bold">Unit {printReceipt.unit_number}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Instrument / Ref: </span>
                    <span>
                      {printReceipt.payment_mode} — {printReceipt.transaction_ref}
                    </span>
                  </div>
                </div>
              </div>

              <table className="mt-6 w-full border-collapse border border-slate-400 text-sm">
                <thead>
                  <tr className="bg-slate-100 text-xs font-bold uppercase">
                    <th className="border border-slate-400 px-3 py-2 text-left">
                      Payment Milestone / Particulars
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-right">
                      Amount Received (INR)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 px-3 py-4 font-semibold">
                      Received towards {printReceipt.project_name} (Unit{" "}
                      {printReceipt.unit_number}) — {printReceipt.clp_milestone}
                    </td>
                    <td className="border border-slate-400 px-3 py-4 text-right text-base font-extrabold">
                      {formatINR(printReceipt.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* RERA Section 4(2)(l)(D) 70:30 Escrow Allocation Summary */}
              <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs">
                <div className="font-extrabold uppercase tracking-wider text-slate-800">
                  RERA Compliance &amp; Fund Allocation Breakdown
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-3 text-slate-700">
                  <div>
                    <span className="font-semibold">70% RERA Designated Escrow A/c: </span>
                    <span className="font-extrabold text-slate-950">
                      {formatINR(printReceipt.rera_escrow_70)}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold">30% Company Operating A/c: </span>
                    <span className="font-extrabold text-slate-950">
                      {formatINR(printReceipt.operating_30)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-16 flex justify-between text-xs">
                <div className="border-t border-slate-500 px-6 pt-2 text-center">
                  Customer / Allottee Signature
                </div>
                <div className="border-t border-slate-500 px-6 pt-2 text-center font-bold">
                  Authorized Signatory — UNIVERSAL ENGICON PVT LTD
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}