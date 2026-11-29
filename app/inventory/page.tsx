"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Building2,
  ClipboardList,
  IndianRupee,
  Lock,
  PackageMinus,
  Printer,
  RefreshCw,
  Search,
  Warehouse,
} from "lucide-react";

type UserRole =
  | "MD"
  | "ADMIN"
  | "STORE_MANAGER"
  | "SITE_ENGINEER"
  | "ACCOUNTANT"
  | "VP_PROCUREMENT"
  | "PURCHASE_MANAGER";

interface InventoryItem {
  id: string;
  material_code: string;
  material_name: string;
  category: string;
  unit: string;
  current_stock: number;
  reorder_level: number;
  unit_rate: number;
  location: string;
  updated_at: string;
}

interface MaterialIssueRecord {
  id: string;
  issue_slip_no: string;
  issue_date: string;
  project_name: string;
  contractor_or_engineer: string;
  boq_activity: string;
  material_id: string;
  material_name: string;
  unit: string;
  quantity_issued: number;
  unit_rate: number;
  total_value: number;
  remarks: string;
  issued_by: string;
}

interface ProjectOption {
  id: string;
  name: string;
}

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

export default function CentralStoreInventoryPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    return createClient(url, key);
  }, []);

  const [activeTab, setActiveTab] = useState<"STOCK" | "ISSUES">("STOCK");
  const [userRole, setUserRole] = useState<UserRole>("STORE_MANAGER");
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [lowStockOnly, setLowStockOnly] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Data states
  const [inventoryList, setInventoryList] = useState<InventoryItem[]>([]);
  const [issueHistory, setIssueHistory] = useState<MaterialIssueRecord[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);

  // Issue Material Modal state
  const [issueModalOpen, setIssueModalOpen] = useState<boolean>(false);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>("");
  const [projectName, setProjectName] = useState<string>("");
  const [recipientName, setRecipientName] = useState<string>("");
  const [boqActivity, setBoqActivity] = useState<string>("");
  const [issueQty, setIssueQty] = useState<string>("");
  const [issueDate, setIssueDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [remarks, setRemarks] = useState<string>("");

  // A4 Gate Pass / Issue Slip Print Preview
  const [printSlip, setPrintSlip] = useState<MaterialIssueRecord | null>(null);

  const canIssueMaterial = ["MD", "ADMIN", "STORE_MANAGER"].includes(userRole);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 5000);
  }, []);

  const loadStoreData = useCallback(async () => {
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

      const [invRes, issuesRes, projRes] = await Promise.all([
        supabase
          .from("inventory")
          .select("*")
          .order("material_name", { ascending: true }),
        supabase
          .from("material_issues")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("projects").select("id, name, project_name"),
      ]);

      if (!invRes.error && Array.isArray(invRes.data)) {
        const mappedInv: InventoryItem[] = invRes.data.map(
          (item: Record<string, unknown>) => {
            const idStr = String(item.id || "");
            return {
              id: idStr,
              material_code: String(
                item.material_code ||
                  item.sku ||
                  `MAT-${idStr.slice(0, 5).toUpperCase()}`
              ),
              material_name: String(
                item.material_name || item.name || item.item_name || "Store Material"
              ),
              category: String(item.category || "Civil & Structural"),
              unit: String(item.unit || item.uom || "Units"),
              current_stock: Number(
                item.current_stock ?? item.quantity ?? item.stock_qty ?? 0
              ),
              reorder_level: Number(item.reorder_level ?? item.min_stock ?? 10),
              unit_rate: Number(item.unit_rate ?? item.rate ?? item.avg_rate ?? 0),
              location: String(item.location || "Central Store - Patna"),
              updated_at: String(item.updated_at || item.created_at || ""),
            };
          }
        );
        setInventoryList(mappedInv);
      } else {
        setInventoryList([]);
      }

      if (!issuesRes.error && Array.isArray(issuesRes.data)) {
        const mappedIssues: MaterialIssueRecord[] = issuesRes.data.map(
          (row: Record<string, unknown>) => ({
            id: String(row.id || ""),
            issue_slip_no: String(row.issue_slip_no || ""),
            issue_date: String(row.issue_date || row.created_at || ""),
            project_name: String(row.project_name || ""),
            contractor_or_engineer: String(row.contractor_or_engineer || ""),
            boq_activity: String(row.boq_activity || ""),
            material_id: String(row.material_id || ""),
            material_name: String(row.material_name || ""),
            unit: String(row.unit || "Units"),
            quantity_issued: Number(row.quantity_issued || 0),
            unit_rate: Number(row.unit_rate || 0),
            total_value: Number(row.total_value || 0),
            remarks: String(row.remarks || ""),
            issued_by: String(row.issued_by || "Central Store"),
          })
        );
        setIssueHistory(mappedIssues);
      } else {
        setIssueHistory([]);
      }

      if (!projRes.error && Array.isArray(projRes.data)) {
        const mappedProj: ProjectOption[] = projRes.data
          .map((p: Record<string, unknown>) => ({
            id: String(p.id || ""),
            name: String(p.name || p.project_name || "").trim(),
          }))
          .filter((p) => p.name.length > 0);
        setProjects(mappedProj);
        if (mappedProj.length > 0 && !projectName) {
          setProjectName(mappedProj[0].name);
        }
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Central Store data load karne mein error aaya.";
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  }, [supabase, showToast, projectName]);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  const selectedMaterial = useMemo(
    () => inventoryList.find((m) => m.id === selectedMaterialId) || null,
    [inventoryList, selectedMaterialId]
  );

  const openIssueModalForMaterial = (item?: InventoryItem) => {
    if (!canIssueMaterial) {
      showToast(
        "error",
        "Sirf Store Manager, Admin ya MD hi Central Store se material issue kar sakte hain."
      );
      return;
    }
    if (item) {
      setSelectedMaterialId(item.id);
    } else if (inventoryList.length > 0 && !selectedMaterialId) {
      setSelectedMaterialId(inventoryList[0].id);
    }
    setIssueQty("");
    setRemarks("");
    setIssueModalOpen(true);
  };

  const handleIssueMaterial = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canIssueMaterial) {
      showToast("error", "Material issue karne ki permission nahi hai.");
      return;
    }

    if (!selectedMaterial) {
      showToast("error", "Kripya ek valid store material select karein.");
      return;
    }

    const qtyNum = Number(issueQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      showToast("error", "Issue quantity 0 se zyada honi chahiye.");
      return;
    }

    if (qtyNum > selectedMaterial.current_stock) {
      showToast(
        "error",
        `Insufficient Stock! Available: ${selectedMaterial.current_stock} ${selectedMaterial.unit}`
      );
      return;
    }

    if (!projectName.trim()) {
      showToast("error", "Project / Site ka naam select ya enter karein.");
      return;
    }

    setSubmitting(true);
    const slipNo = `MIS-${new Date().getFullYear()}-${Math.floor(
      10000 + Math.random() * 90000
    )}`;
    const totalVal = Number((qtyNum * selectedMaterial.unit_rate).toFixed(2));
    const remainingStock = Number(
      (selectedMaterial.current_stock - qtyNum).toFixed(3)
    );

    try {
      // 1. Insert Material Issue Slip
      const { error: issueErr } = await supabase.from("material_issues").insert({
        issue_slip_no: slipNo,
        issue_date: issueDate,
        project_name: projectName.trim(),
        contractor_or_engineer: recipientName.trim() || "Site Execution Team",
        boq_activity: boqActivity.trim() || "General Civil Work",
        material_id: selectedMaterial.id,
        material_name: selectedMaterial.material_name,
        unit: selectedMaterial.unit,
        quantity_issued: qtyNum,
        unit_rate: selectedMaterial.unit_rate,
        total_value: totalVal,
        remarks: remarks.trim(),
        issued_by: userRole,
      });

      if (issueErr) {
        throw new Error(issueErr.message);
      }

      // 2. Deduct Stock from Central Store Inventory
      const { error: invErr } = await supabase
        .from("inventory")
        .update({
          current_stock: remainingStock,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedMaterial.id);

      if (invErr) {
        throw new Error(invErr.message);
      }

      // 3. Book Site Consumption Cost in Finance Ledger (if rate > 0)
      if (totalVal > 0) {
        await supabase.from("finance_ledger").insert({
          entry_date: issueDate,
          voucher_type: "SITE_MATERIAL_CONSUMPTION",
          voucher_no: slipNo,
          party_name: projectName.trim(),
          description: `Material Issued (${slipNo}): ${qtyNum} ${selectedMaterial.unit} ${selectedMaterial.material_name} | BOQ: ${
            boqActivity.trim() || "Site Work"
          }`,
          debit_amount: totalVal,
          credit_amount: 0,
          payment_mode: "STORE_ISSUE",
        });
      }

      showToast(
        "success",
        `Issue Slip ${slipNo} generate ho gaya! ${qtyNum} ${selectedMaterial.unit} ${selectedMaterial.material_name} deduct karke site cost book kar diya gaya.`
      );
      setIssueModalOpen(false);
      setIssueQty("");
      setRecipientName("");
      setBoqActivity("");
      setRemarks("");
      await loadStoreData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Material issue fail ho gaya.";
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered Lists
  const filteredStock = inventoryList.filter((item) => {
    if (lowStockOnly && item.current_stock > item.reorder_level) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.material_name.toLowerCase().includes(q) ||
      item.material_code.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q)
    );
  });

  const filteredIssues = issueHistory.filter((row) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      row.issue_slip_no.toLowerCase().includes(q) ||
      row.material_name.toLowerCase().includes(q) ||
      row.project_name.toLowerCase().includes(q) ||
      row.contractor_or_engineer.toLowerCase().includes(q)
    );
  });

  // KPI Summary
  const totalStockValuation = inventoryList.reduce(
    (acc, item) => acc + item.current_stock * item.unit_rate,
    0
  );
  const lowStockCount = inventoryList.filter(
    (item) => item.current_stock <= item.reorder_level
  ).length;
  const totalIssuedValue = issueHistory.reduce(
    (acc, item) => acc + Number(item.total_value || 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* A4 Print CSS */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-a4-issue-slip,
          #printable-a4-issue-slip * {
            visibility: visible;
          }
          #printable-a4-issue-slip {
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
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
            <Warehouse className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • CENTRAL STORE &amp; INVENTORY
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Central Store Stock &amp; Site Material Consumption
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            GRN verified central inventory balance, BOQ-linked site material issue slips
            aur automatic project cost booking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
            <span>Role:</span>
            <select
              value={userRole}
              onChange={(e) => setUserRole(e.target.value as UserRole)}
              className="bg-transparent font-bold text-slate-900 outline-none"
            >
              <option value="STORE_MANAGER">STORE_MANAGER</option>
              <option value="MD">MD</option>
              <option value="ADMIN">ADMIN</option>
              <option value="SITE_ENGINEER">SITE_ENGINEER (View Only)</option>
              <option value="ACCOUNTANT">ACCOUNTANT (View Only)</option>
            </select>
          </div>

          <button
            type="button"
            disabled={!canIssueMaterial}
            onClick={() => openIssueModalForMaterial()}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <PackageMinus className="h-4 w-4" />
            Issue Material to Site
          </button>

          <button
            type="button"
            onClick={loadStoreData}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Role Notice */}
      {!canIssueMaterial && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          <Lock className="h-5 w-5 shrink-0 text-amber-700" />
          <span>
            <strong>View-Only Access ({userRole}):</strong> Aap live store stock aur
            site consumption logs dekh sakte hain, lekin gate pass / material issue sirf{" "}
            <strong>Store Manager / Admin / MD</strong> kar sakte hain.
          </span>
        </div>
      )}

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
              Central Store Stock Valuation
            </span>
            <Boxes className="h-5 w-5 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(totalStockValuation)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Across {inventoryList.length} active store items
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Site Consumption Issued
            </span>
            <IndianRupee className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatINR(totalIssuedValue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {issueHistory.length} Material Issue Slips generated
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Low Stock / Reorder Alerts
            </span>
            <AlertTriangle
              className={`h-5 w-5 ${
                lowStockCount > 0 ? "text-rose-600" : "text-slate-400"
              }`}
            />
          </div>
          <div
            className={`mt-2 text-2xl font-extrabold ${
              lowStockCount > 0 ? "text-rose-700" : "text-slate-900"
            }`}
          >
            {lowStockCount} Items
          </div>
          <p className="mt-1 text-xs text-slate-500">
            At or below minimum reorder threshold
          </p>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="mb-5 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("STOCK")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              activeTab === "STOCK"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Warehouse className="h-4 w-4" />
            Live Central Store Stock ({filteredStock.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ISSUES")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              activeTab === "ISSUES"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Site Material Issue Log ({filteredIssues.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeTab === "STOCK" && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="h-4 w-4 accent-rose-600"
              />
              Low Stock Only
            </label>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search material, slip no, project..."
              className="rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-900"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: LIVE CENTRAL STORE STOCK */}
      {activeTab === "STOCK" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">Code &amp; Material Name</th>
                  <th className="px-4 py-3.5">Category &amp; Store</th>
                  <th className="px-4 py-3.5 text-right">Available Stock</th>
                  <th className="px-4 py-3.5 text-right">Unit Rate</th>
                  <th className="px-4 py-3.5 text-right">Stock Value</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Loading Central Store inventory...
                    </td>
                  </tr>
                ) : filteredStock.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Store mein koi matching material nahi mila. Pehle GRN verify
                      karke stock inward karein.
                    </td>
                  </tr>
                ) : (
                  filteredStock.map((item) => {
                    const isLow = item.current_stock <= item.reorder_level;
                    const isOut = item.current_stock <= 0;
                    const value = item.current_stock * item.unit_rate;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-slate-900">
                            {item.material_name}
                          </div>
                          <div className="text-xs font-semibold text-slate-500">
                            {item.material_code}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-xs font-semibold text-slate-800">
                            {item.category}
                          </div>
                          <div className="text-xs text-slate-500">{item.location}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-extrabold text-slate-900">
                          {item.current_stock.toLocaleString("en-IN")}{" "}
                          <span className="text-xs font-semibold text-slate-500">
                            {item.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right text-slate-700">
                          {formatINR(item.unit_rate)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                          {formatINR(value)}
                        </td>
                        <td className="px-4 py-3.5">
                          {isOut ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800">
                              OUT OF STOCK
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                              LOW STOCK (Min {item.reorder_level})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                              IN STOCK
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={!canIssueMaterial || isOut}
                            onClick={() => openIssueModalForMaterial(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            Issue
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SITE MATERIAL ISSUE LOG */}
      {activeTab === "ISSUES" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">Issue Slip &amp; Date</th>
                  <th className="px-4 py-3.5">Project &amp; BOQ Activity</th>
                  <th className="px-4 py-3.5">Material Issued</th>
                  <th className="px-4 py-3.5 text-right">Quantity</th>
                  <th className="px-4 py-3.5 text-right">Consumption Value</th>
                  <th className="px-4 py-3.5">Issued To</th>
                  <th className="px-4 py-3.5 text-right">Gate Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Loading site consumption history...
                    </td>
                  </tr>
                ) : filteredIssues.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Abhi tak koi Material Issue Slip generate nahi hui hai.
                    </td>
                  </tr>
                ) : (
                  filteredIssues.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        {row.issue_slip_no}
                        <div className="text-xs font-normal text-slate-500">
                          {formatDateIN(row.issue_date)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1 font-semibold text-slate-900">
                          <Building2 className="h-3.5 w-3.5 text-slate-500" />
                          {row.project_name}
                        </div>
                        <div className="text-xs text-slate-500">
                          BOQ: {row.boq_activity || "General Work"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">
                        {row.material_name}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                        {row.quantity_issued.toLocaleString("en-IN")} {row.unit}
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-emerald-700">
                        {formatINR(row.total_value)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                        {row.contractor_or_engineer}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintSlip(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print Slip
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

      {/* ISSUE MATERIAL MODAL */}
      {issueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Central Store Outward Gate Pass
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Issue Material to Site / Contractor
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIssueModalOpen(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleIssueMaterial} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  Select Store Material *
                </label>
                <select
                  value={selectedMaterialId}
                  onChange={(e) => setSelectedMaterialId(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
                >
                  <option value="">-- Choose Material --</option>
                  {inventoryList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.material_name} ({m.material_code}) — Avl: {m.current_stock}{" "}
                      {m.unit}
                    </option>
                  ))}
                </select>
              </div>

              {selectedMaterial && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                  <span>
                    Available Stock:{" "}
                    <strong className="text-slate-900">
                      {selectedMaterial.current_stock} {selectedMaterial.unit}
                    </strong>
                  </span>
                  <span>
                    Issue Rate:{" "}
                    <strong className="text-slate-900">
                      {formatINR(selectedMaterial.unit_rate)} / {selectedMaterial.unit}
                    </strong>
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Destination Project / Site *
                  </label>
                  {projects.length > 0 ? (
                    <select
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="e.g. Sahar Apartment, Patna"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Issue Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Quantity to Issue ({selectedMaterial?.unit || "Units"}) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    max={selectedMaterial?.current_stock || undefined}
                    required
                    value={issueQty}
                    onChange={(e) => setIssueQty(e.target.value)}
                    placeholder="Enter quantity"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-bold outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Site Engineer / Contractor *
                  </label>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="e.g. Apex Civil / Site Eng."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  BOQ Activity / Work Head
                </label>
                <input
                  type="text"
                  value={boqActivity}
                  onChange={(e) => setBoqActivity(e.target.value)}
                  placeholder="e.g. 5th Floor RCC Slab Casting / Foundation PCC"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  Vehicle No / Gate Pass Remarks
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Tractor BR-01-XX-1234 | Chalan Verified"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                <div className="text-xs text-slate-600">
                  Estimated Consumption Value:{" "}
                  <strong className="text-base text-slate-900">
                    {formatINR(
                      Number(issueQty || 0) * (selectedMaterial?.unit_rate || 0)
                    )}
                  </strong>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIssueModalOpen(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-bold text-white shadow transition hover:bg-slate-800 disabled:bg-slate-400"
                  >
                    {submitting ? "Issuing..." : "Confirm & Deduct Stock"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 PRINTABLE MATERIAL ISSUE SLIP / GATE PASS */}
      {printSlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl">
            <div className="no-print flex items-center justify-between rounded-t-2xl border-b border-slate-200 bg-slate-100 px-6 py-3.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                A4 Material Issue Slip &amp; Store Gate Pass
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4" />
                  Print A4 Gate Pass
                </button>
                <button
                  type="button"
                  onClick={() => setPrintSlip(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  Close
                </button>
              </div>
            </div>

            <div id="printable-a4-issue-slip" className="p-8 text-slate-900">
              <div className="border-b-2 border-slate-900 pb-4 text-center">
                <h2 className="text-2xl font-black tracking-wide text-slate-900">
                  UNIVERSAL ENGICON PVT LTD
                </h2>
                <p className="mt-0.5 text-xs font-semibold uppercase tracking-widest text-slate-600">
                  Central Store &amp; Material Management Division • Patna, Bihar
                </p>
              </div>

              <div className="mt-4 bg-slate-900 py-1.5 text-center text-xs font-extrabold uppercase tracking-widest text-white">
                MATERIAL ISSUE SLIP &amp; OUTWARD GATE PASS
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-slate-300 p-4 text-xs">
                <div className="space-y-1.5">
                  <div>
                    <span className="font-bold text-slate-500">Issue Slip No: </span>
                    <span className="font-extrabold text-slate-900">
                      {printSlip.issue_slip_no}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Issue Date: </span>
                    <span className="font-semibold">
                      {formatDateIN(printSlip.issue_date)}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Project / Site: </span>
                    <span className="font-bold">{printSlip.project_name}</span>
                  </div>
                </div>

                <div className="space-y-1.5 border-l border-slate-200 pl-4">
                  <div>
                    <span className="font-bold text-slate-500">Issued To: </span>
                    <span className="font-extrabold text-slate-900">
                      {printSlip.contractor_or_engineer}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">BOQ Activity: </span>
                    <span className="font-semibold">
                      {printSlip.boq_activity || "General Site Work"}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Remarks: </span>
                    <span>{printSlip.remarks || "-"}</span>
                  </div>
                </div>
              </div>

              <table className="mt-6 w-full border-collapse border border-slate-400 text-sm">
                <thead>
                  <tr className="bg-slate-100 text-xs font-bold uppercase text-slate-800">
                    <th className="border border-slate-400 px-3 py-2 text-left">S.No</th>
                    <th className="border border-slate-400 px-3 py-2 text-left">
                      Material Description
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-right">
                      Qty Issued
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-right">
                      Rate (INR)
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-right">
                      Total Value
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 px-3 py-3">1</td>
                    <td className="border border-slate-400 px-3 py-3 font-bold">
                      {printSlip.material_name}
                    </td>
                    <td className="border border-slate-400 px-3 py-3 text-right font-extrabold">
                      {printSlip.quantity_issued.toLocaleString("en-IN")} {printSlip.unit}
                    </td>
                    <td className="border border-slate-400 px-3 py-3 text-right">
                      {formatINR(printSlip.unit_rate)}
                    </td>
                    <td className="border border-slate-400 px-3 py-3 text-right font-extrabold">
                      {formatINR(printSlip.total_value)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-16 grid grid-cols-3 gap-6 text-center text-xs">
                <div className="border-t border-slate-500 pt-2">
                  <div className="font-bold text-slate-900">Store Manager</div>
                  <div className="text-slate-500">Issued &amp; Stock Updated</div>
                </div>
                <div className="border-t border-slate-500 pt-2">
                  <div className="font-bold text-slate-900">Security Gate</div>
                  <div className="text-slate-500">Outward Checked</div>
                </div>
                <div className="border-t border-slate-500 pt-2">
                  <div className="font-bold text-slate-900">Site Engineer / Receiver</div>
                  <div className="text-slate-500">Received in Good Condition</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}