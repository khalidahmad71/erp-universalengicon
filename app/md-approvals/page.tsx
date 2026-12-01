"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { logAuditEvent } from "@/lib/auditLogger";
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  HardHat,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";

type UserRole =
  | "MD"
  | "ADMIN"
  | "VP_PROCUREMENT"
  | "ACCOUNTANT"
  | "PURCHASE_MANAGER"
  | "PURCHASE_OFFICER"
  | "SITE_ENGINEER"
  | "STORE_MANAGER";

interface ExecutiveApprovalItem {
  id: string;
  sourceTable: "purchase_orders" | "ra_bills" | "approval_requests";
  category: "HIGH_VALUE_PO" | "CONTRACTOR_RA" | "FUND_RELEASE";
  refNo: string;
  title: string;
  partyName: string;
  projectName: string;
  branchCode: string;
  amount: number;
  requestedBy: string;
  createdAt: string;
  status: string;
  mdRemarks: string;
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

export default function MDExecutiveApprovalPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    return createClient(url, key);
  }, []);

  const [userRole, setUserRole] = useState<UserRole>("MD");
  const [userEmail, setUserEmail] = useState<string>("khalidahmad@universalengicon.com");
  const [loading, setLoading] = useState<boolean>(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "HIGH_VALUE_PO" | "CONTRACTOR_RA" | "FUND_RELEASE"
  >("ALL");
  const [statusTab, setStatusTab] = useState<"PENDING" | "DECIDED">("PENDING");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Decision Modal State
  const [decisionModal, setDecisionModal] = useState<{
    item: ExecutiveApprovalItem;
    action: "APPROVE" | "REJECT";
  } | null>(null);
  const [remarksInput, setRemarksInput] = useState<string>("");

  const [queueItems, setQueueItems] = useState<ExecutiveApprovalItem[]>([]);

  const isMDAuthorized = ["MD", "ADMIN"].includes(userRole);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 5000);
  }, []);

  const loadExecutiveQueue = useCallback(async () => {
    setLoading(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (authData?.user) {
        if (authData.user.email) {
          setUserEmail(authData.user.email);
        }
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (profile?.role) {
          setUserRole(String(profile.role).toUpperCase() as UserRole);
        }
      }

      const [poRes, raRes, reqRes] = await Promise.all([
        supabase
          .from("purchase_orders")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("ra_bills")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("approval_requests")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      const combined: ExecutiveApprovalItem[] = [];

      // 1. High-Value Purchase Orders (> ₹10,00,000 or explicitly flagged PENDING_MD)
      if (!poRes.error && Array.isArray(poRes.data)) {
        poRes.data.forEach((p: Record<string, unknown>) => {
          const idStr = String(p.id || "");
          const amount = Number(p.total_amount ?? p.grand_total ?? p.amount ?? 0);
          const st = String(p.status || "PENDING").toUpperCase();
          const needsMD =
            amount > 1000000 ||
            st === "PENDING_MD" ||
            st === "MD_APPROVAL_REQUIRED" ||
            Boolean(p.md_approved_by);

          if (needsMD) {
            const normalizedStatus = ["APPROVED", "REJECTED"].includes(st)
              ? st
              : "PENDING_MD";

            combined.push({
              id: idStr,
              sourceTable: "purchase_orders",
              category: "HIGH_VALUE_PO",
              refNo: String(p.po_number || `PO-${idStr.slice(0, 6).toUpperCase()}`),
              title: "High-Value Capital / Material Purchase Order (> ₹10L)",
              partyName: String(
                p.vendor_name || p.supplier_name || "Registered Vendor"
              ),
              projectName: String(p.project_name || p.site_name || "SAHAR APARTMENT"),
              branchCode: String(p.branch_code || "PAT-HQ"),
              amount,
              requestedBy: String(p.created_by_role || "VP_PROCUREMENT"),
              createdAt: String(p.created_at || ""),
              status: normalizedStatus,
              mdRemarks: String(p.md_remarks || ""),
            });
          }
        });
      }

      // 2. Contractor RA Bills
      if (!raRes.error && Array.isArray(raRes.data)) {
        raRes.data.forEach((r: Record<string, unknown>) => {
          const idStr = String(r.id || "");
          const gross = Number(
            r.gross_amount ?? r.work_done_amount ?? r.bill_amount ?? 0
          );
          const gst = Number(r.gst_amount ?? 0);
          const tds = Number(r.tds_amount ?? 0);
          const retention = Number(r.retention_amount ?? 0);
          const net = Number(
            r.net_payable ?? r.net_payable_amount ?? r.net_amount ?? gross + gst - tds - retention
          );
          const st = String(r.status || "PENDING").toUpperCase();

          const normalizedStatus = ["APPROVED", "CERTIFIED", "VERIFIED"].includes(st)
            ? "APPROVED"
            : st === "REJECTED"
            ? "REJECTED"
            : "PENDING_MD";

          combined.push({
            id: idStr,
            sourceTable: "ra_bills",
            category: "CONTRACTOR_RA",
            refNo: String(
              r.ra_number || r.bill_no || r.bill_number || `RA-${idStr.slice(0, 6).toUpperCase()}`
            ),
            title: "Contractor Running Account (RA) Bill Sign-Off",
            partyName: String(r.contractor_name || r.vendor_name || "Sub-Contractor"),
            projectName: String(r.project_name || r.site_name || "SAHAR APARTMENT"),
            branchCode: String(r.branch_code || "PAT-HQ"),
            amount: net,
            requestedBy: String(r.submitted_by || "Billing / Site Engineer"),
            createdAt: String(r.bill_date || r.created_at || ""),
            status: normalizedStatus,
            mdRemarks: String(r.md_remarks || ""),
          });
        });
      }

      // 3. Special Treasury / Fund Release Requests (approval_requests)
      if (!reqRes.error && Array.isArray(reqRes.data)) {
        reqRes.data.forEach((a: Record<string, unknown>) => {
          const idStr = String(a.id || "");
          const st = String(a.status || "PENDING").toUpperCase();
          const normalizedStatus = ["APPROVED", "REJECTED"].includes(st)
            ? st
            : "PENDING_MD";

          combined.push({
            id: idStr,
            sourceTable: "approval_requests",
            category: "FUND_RELEASE",
            refNo: String(
              a.request_no || a.reference_no || `REQ-${idStr.slice(0, 6).toUpperCase()}`
            ),
            title: String(a.title || a.request_type || "Executive Fund Authorization"),
            partyName: String(a.party_name || a.vendor_name || "Treasury / Site"),
            projectName: String(a.project_name || "Corporate / Active Site"),
            branchCode: String(a.branch_code || "PAT-HQ"),
            amount: Number(a.amount ?? a.total_amount ?? 0),
            requestedBy: String(a.requested_by || "Accounts / Operations"),
            createdAt: String(a.created_at || ""),
            status: normalizedStatus,
            mdRemarks: String(a.remarks || a.md_remarks || ""),
          });
        });
      }

      setQueueItems(combined);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "MD Approval Queue load karne mein error aaya.";
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  }, [supabase, showToast]);

  useEffect(() => {
    loadExecutiveQueue();
  }, [loadExecutiveQueue]);

  const handleExecuteDecision = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!decisionModal) return;

    if (!isMDAuthorized) {
      showToast(
        "error",
        "Unauthorized: Sirf Managing Director (MD) hi executive approval/rejection kar sakte hain."
      );
      return;
    }

    const { item, action } = decisionModal;
    const finalStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
    const noteText =
      remarksInput.trim() ||
      (action === "APPROVE"
        ? "Approved by Managing Director"
        : "Rejected by Managing Director");

    setProcessingId(item.id);

    try {
      // 1. Update target source table
      const { error: updateErr } = await supabase
        .from(item.sourceTable)
        .update({
          status: finalStatus,
        })
        .eq("id", item.id);

      if (updateErr) {
        throw new Error(updateErr.message);
      }

      // 2. Write standardized immutable audit record via central auditLogger
      await logAuditEvent({
        action: `MD_${finalStatus}_${item.category}`,
        module:
          item.sourceTable === "purchase_orders"
            ? "PURCHASE_ORDERS"
            : item.sourceTable === "ra_bills"
            ? "RA_BILLING"
            : "MD_EXECUTIVE_APPROVALS",
        recordId: item.refNo,
        branchCode: item.branchCode,
        details: {
          source_table: item.sourceTable,
          record_db_id: item.id,
          decision: finalStatus,
          party_name: item.partyName,
          project_name: item.projectName,
          amount: item.amount,
          authorized_by: userEmail,
          md_remarks: noteText,
        },
      });

      showToast(
        "success",
        `${item.refNo} (${formatINR(item.amount)}) ${
          finalStatus === "APPROVED" ? "MD Approved" : "Rejected"
        } ho gaya aur audit log mein record ho gaya.`
      );
      setDecisionModal(null);
      setRemarksInput("");
      await loadExecutiveQueue();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Decision update karne mein error aaya.";
      showToast("error", msg);
    } finally {
      setProcessingId(null);
    }
  };

  // Filtered Queue
  const filteredItems = queueItems.filter((item) => {
    const isPending = item.status === "PENDING_MD";
    if (statusTab === "PENDING" && !isPending) return false;
    if (statusTab === "DECIDED" && isPending) return false;
    if (activeFilter !== "ALL" && item.category !== activeFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.refNo.toLowerCase().includes(q) ||
      item.partyName.toLowerCase().includes(q) ||
      item.projectName.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q)
    );
  });

  // Executive KPIs
  const pendingItems = queueItems.filter((i) => i.status === "PENDING_MD");
  const pendingTotalValue = pendingItems.reduce((acc, i) => acc + i.amount, 0);
  const pendingPOValue = pendingItems
    .filter((i) => i.category === "HIGH_VALUE_PO")
    .reduce((acc, i) => acc + i.amount, 0);
  const pendingRAValue = pendingItems
    .filter((i) => i.category === "CONTRACTOR_RA")
    .reduce((acc, i) => acc + i.amount, 0);

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* Executive Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
            <Sparkles className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • MANAGING DIRECTOR DESK
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            MD Executive Approval Center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            High-value Purchase Orders (&gt; ₹10,00,000), Contractor RA Bills, aur
            major treasury authorizations ka single-click executive sign-off.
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
              <option value="MD">MD (Managing Director)</option>
              <option value="ADMIN">ADMIN</option>
              <option value="VP_PROCUREMENT">VP_PROCUREMENT (View Only)</option>
              <option value="ACCOUNTANT">ACCOUNTANT (View Only)</option>
              <option value="SITE_ENGINEER">SITE_ENGINEER (View Only)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={loadExecutiveQueue}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Non-MD Lock Notice */}
      {!isMDAuthorized && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900">
          <Lock className="h-5 w-5 shrink-0 text-rose-700" />
          <span>
            <strong>MD Executive Sign-Off Locked ({userRole}):</strong> Is screen par
            final approval sirf <strong>Managing Director (Mohammad Khalid Ahmad)</strong>{" "}
            kar sakte hain.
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

      {/* Executive KPI Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Awaiting MD Sign-Off
            </span>
            <ShieldAlert className="h-5 w-5 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(pendingTotalValue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {pendingItems.length} executive items pending review
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              High-Value POs (&gt; ₹10 Lakhs)
            </span>
            <FileCheck2 className="h-5 w-5 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(pendingPOValue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Escalated above VP Procurement limit
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Contractor RA Bills Pending
            </span>
            <HardHat className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(pendingRAValue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Net certified payable awaiting release nod
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="mb-5 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStatusTab("PENDING")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${
              statusTab === "PENDING"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Clock className="h-4 w-4" />
            Pending Sign-Off ({pendingItems.length})
          </button>

          <button
            type="button"
            onClick={() => setStatusTab("DECIDED")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${
              statusTab === "DECIDED"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <BadgeCheck className="h-4 w-4" />
            Approved / Rejected History
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activeFilter}
            onChange={(e) =>
              setActiveFilter(
                e.target.value as
                  | "ALL"
                  | "HIGH_VALUE_PO"
                  | "CONTRACTOR_RA"
                  | "FUND_RELEASE"
              )
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-slate-900"
          >
            <option value="ALL">All Categories</option>
            <option value="HIGH_VALUE_PO">High-Value POs (&gt; ₹10L)</option>
            <option value="CONTRACTOR_RA">Contractor RA Bills</option>
            <option value="FUND_RELEASE">Treasury Fund Requests</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ref, vendor, project..."
              className="rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Executive Approval Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
              <tr>
                <th className="px-4 py-3.5">Reference &amp; Date</th>
                <th className="px-4 py-3.5">Category &amp; Description</th>
                <th className="px-4 py-3.5">Party &amp; Project</th>
                <th className="px-4 py-3.5 text-right">Amount</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">MD Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Loading MD Executive Approval Queue...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Is category mein abhi koi pending executive item nahi hai.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isPending = item.status === "PENDING_MD";
                  return (
                    <tr key={`${item.sourceTable}-${item.id}`} className="hover:bg-slate-50">
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        {item.refNo}
                        <div className="text-xs font-normal text-slate-500">
                          {formatDateIN(item.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold uppercase ${
                            item.category === "HIGH_VALUE_PO"
                              ? "bg-blue-100 text-blue-800"
                              : item.category === "CONTRACTOR_RA"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-purple-100 text-purple-800"
                          }`}
                        >
                          {item.category.replace("_", " ")}
                        </span>
                        <div className="mt-1 font-medium text-slate-800">{item.title}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {item.partyName}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <Building2 className="h-3.5 w-3.5" />
                          {item.projectName}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right text-base font-extrabold text-slate-900">
                        {formatINR(item.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.status === "APPROVED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            MD APPROVED
                          </span>
                        ) : item.status === "REJECTED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800">
                            <XCircle className="h-3.5 w-3.5" />
                            REJECTED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                            <AlertCircle className="h-3.5 w-3.5" />
                            AWAITING MD
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {isPending ? (
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={!isMDAuthorized}
                              onClick={() => {
                                setRemarksInput("");
                                setDecisionModal({ item, action: "APPROVE" });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={!isMDAuthorized}
                              onClick={() => {
                                setRemarksInput("");
                                setDecisionModal({ item, action: "REJECT" });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-slate-400">
                            Signed Off
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MD SIGN-OFF CONFIRMATION MODAL */}
      {decisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    decisionModal.action === "APPROVE"
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  Managing Director Final Authorization
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {decisionModal.action === "APPROVE" ? "Approve" : "Reject"}{" "}
                  {decisionModal.item.refNo}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDecisionModal(null)}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleExecuteDecision} className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Vendor / Contractor</span>
                  <span>Project</span>
                </div>
                <div className="mt-1 flex justify-between text-sm font-bold text-slate-900">
                  <span>{decisionModal.item.partyName}</span>
                  <span>{decisionModal.item.projectName}</span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-xs font-bold uppercase text-slate-600">
                    Authorized Amount
                  </span>
                  <span className="text-xl font-extrabold text-slate-900">
                    {formatINR(decisionModal.item.amount)}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  Executive Remarks / Instruction (Optional)
                </label>
                <textarea
                  rows={3}
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  placeholder="e.g. Approved for immediate site execution & RTGS release..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingId === decisionModal.item.id}
                  className={`rounded-lg px-5 py-2 text-sm font-bold text-white shadow transition disabled:bg-slate-400 ${
                    decisionModal.action === "APPROVE"
                      ? "bg-emerald-700 hover:bg-emerald-800"
                      : "bg-rose-700 hover:bg-rose-800"
                  }`}
                >
                  {processingId === decisionModal.item.id
                    ? "Recording Sign-Off..."
                    : decisionModal.action === "APPROVE"
                    ? "Confirm MD Approval"
                    : "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}