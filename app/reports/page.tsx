"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import {
  TrendingUp,
  Building2,
  ShieldAlert,
  Download,
  Printer,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  IndianRupee,
  Layers,
} from "lucide-react";
import { supabase } from "@/utils/supabase";

interface BranchRecord {
  id: string;
  branch_code: string;
  branch_name: string;
  city: string;
}

interface ProjectSummary {
  id: number;
  project_code: string;
  name: string;
  location: string;
  branch_code: string;
  status: string;
  sanctioned_boq: number;
  committed_po: number;
  certified_ra: number;
  actual_spend: number;
  variance: number;
}

interface PendingAgingItem {
  id: string;
  type: "PO" | "RA_BILL";
  reference: string;
  party: string;
  branch_code: string;
  amount: number;
  created_at: string;
  hours_pending: number;
}

interface VendorBalance {
  id: string;
  name: string;
  company_name: string;
  opening_balance: number;
  total_credits: number;
  total_debits: number;
}

const formatINR = (val: number): string =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(Number(val) || 0));

export default function FinancialReportsPage() {
  const [loading, setLoading] = useState(true);
  const [selectedBranch, setSelectedBranch] = useState<string>("ALL");
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [boqItems, setBoqItems] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [raBills, setRaBills] = useState<any[]>([]);
  const [payrollEntries, setPayrollEntries] = useState<any[]>([]);
  const [vendorAging, setVendorAging] = useState<VendorBalance[]>([]);

  useEffect(() => {
    fetchExecutiveAnalytics();
  }, []);

  const fetchExecutiveAnalytics = async () => {
    setLoading(true);
    try {
      const [
        { data: branchData },
        { data: projectData },
        { data: boqData },
        { data: poData },
        { data: raData },
        { data: payrollData },
        { data: vendorsData },
        { data: ledgerData },
      ] = await Promise.all([
        supabase.from("branches").select("id, branch_code, branch_name, city").eq("is_active", true),
        supabase.from("projects").select("*").order("id", { ascending: true }),
        supabase.from("boq_items").select("*"),
        supabase.from("purchase_orders").select("*").order("created_at", { ascending: false }),
        supabase.from("ra_bills").select("*").order("created_at", { ascending: false }),
        supabase.from("hr_payroll").select("*"),
        supabase.from("vendors").select("*"),
        supabase.from("vendor_ledger").select("*"),
      ]);

      setBranches(branchData || []);
      setProjects(projectData || []);
      setBoqItems(boqData || []);
      setPurchaseOrders(poData || []);
      setRaBills(raData || []);
      setPayrollEntries(payrollData || []);

      if (vendorsData && vendorsData.length > 0) {
        const calculatedVendors: VendorBalance[] = vendorsData.map((v: any) => {
          const vTxns = (ledgerData || []).filter((t: any) => String(t.vendor_id) === String(v.id));
          const credits = vTxns.reduce((sum: number, t: any) => sum + (Number(t.credit_amount) || 0), 0);
          const debits = vTxns.reduce((sum: number, t: any) => sum + (Number(t.debit_amount) || 0), 0);
          return {
            id: String(v.id),
            name: v.name || "Unnamed Vendor",
            company_name: v.company_name || v.gstin || "—",
            opening_balance: Number(v.opening_balance) || 0,
            total_credits: credits,
            total_debits: debits,
          };
        });
        setVendorAging(calculatedVendors);
      } else {
        setVendorAging([]);
      }
    } catch (error) {
      console.error("Error fetching MD executive analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  // Filtered datasets by branch
  const filteredProjects = useMemo(() => {
    if (selectedBranch === "ALL") return projects;
    return projects.filter((p) => (p.branch_code || "PAT-HQ") === selectedBranch);
  }, [projects, selectedBranch]);

  const filteredPOs = useMemo(() => {
    if (selectedBranch === "ALL") return purchaseOrders;
    return purchaseOrders.filter((po) => (po.branch_code || "PAT-HQ") === selectedBranch);
  }, [purchaseOrders, selectedBranch]);

  const filteredRAs = useMemo(() => {
    if (selectedBranch === "ALL") return raBills;
    const branchProjectIds = new Set(filteredProjects.map((p) => String(p.id)));
    return raBills.filter((ra) => branchProjectIds.has(String(ra.project_id)));
  }, [raBills, filteredProjects, selectedBranch]);

  // Project-wise Budget vs Actual Breakdown
  const projectSummaries: ProjectSummary[] = useMemo(() => {
    return filteredProjects.map((proj) => {
      const pId = String(proj.id);
      const projBoq = boqItems.filter((b) => String(b.project_id) === pId);
      const boqSum = projBoq.reduce(
        (sum, b) => sum + (Number(b.total_amount) || Number(b.quantity || 0) * Number(b.rate || 0)),
        0
      );
      const sanctionedBoq = boqSum > 0 ? boqSum : Number(proj.budget) || 0;

      const projPOs = purchaseOrders.filter(
        (po) =>
          (String(po.project_id) === pId || (po.branch_code || "PAT-HQ") === (proj.branch_code || "PAT-HQ")) &&
          String(po.status || "").toUpperCase() !== "REJECTED"
      );
      const committedPo = projPOs.reduce(
        (sum, po) => sum + (Number(po.grand_total) || Number(po.total_amount) || Number(po.amount) || 0),
        0
      );

      const projRAs = raBills.filter((ra) => String(ra.project_id) === pId);
      const certifiedRa = projRAs.reduce(
        (sum, ra) => sum + (Number(ra.net_payable_amount) || Number(ra.gross_amount) || 0),
        0
      );

      const actualSpend = committedPo + certifiedRa;
      const variance = sanctionedBoq - actualSpend;

      return {
        id: proj.id,
        project_code: proj.project_code || `UE-PRJ-00${proj.id}`,
        name: proj.name,
        location: proj.location || "Patna, Bihar",
        branch_code: proj.branch_code || "PAT-HQ",
        status: proj.status || "ACTIVE",
        sanctioned_boq: sanctionedBoq,
        committed_po: committedPo,
        certified_ra: certifiedRa,
        actual_spend: actualSpend,
        variance,
      };
    });
  }, [filteredProjects, boqItems, purchaseOrders, raBills]);

  // 48-Hour Approval Aging Queue
  const agingItems: PendingAgingItem[] = useMemo(() => {
    const now = Date.now();
    const list: PendingAgingItem[] = [];

    filteredPOs.forEach((po) => {
      const st = String(po.approval_status || po.status || "").toUpperCase();
      if (st.includes("PENDING")) {
        const createdMs = po.created_at ? new Date(po.created_at).getTime() : now;
        const hrs = Math.max(0, Math.floor((now - createdMs) / (1000 * 60 * 60)));
        list.push({
          id: `po-${po.id}`,
          type: "PO",
          reference: po.po_number || `PO-${po.id}`,
          party: po.vendor_name || "Vendor Pending",
          branch_code: po.branch_code || "PAT-HQ",
          amount: Number(po.grand_total) || Number(po.total_amount) || Number(po.amount) || 0,
          created_at: (po.created_at || "").slice(0, 10),
          hours_pending: hrs,
        });
      }
    });

    filteredRAs.forEach((ra) => {
      const st = String(ra.approval_status || ra.status || "").toUpperCase();
      if (st.includes("PENDING")) {
        const createdMs = ra.created_at ? new Date(ra.created_at).getTime() : now;
        const hrs = Math.max(0, Math.floor((now - createdMs) / (1000 * 60 * 60)));
        list.push({
          id: `ra-${ra.id}`,
          type: "RA_BILL",
          reference: ra.bill_no || `RA-${ra.id}`,
          party: ra.contractor_name || "Sub-Contractor",
          branch_code: selectedBranch === "ALL" ? "PAT-HQ" : selectedBranch,
          amount: Number(ra.net_payable_amount) || Number(ra.gross_amount) || 0,
          created_at: (ra.created_at || "").slice(0, 10),
          hours_pending: hrs,
        });
      }
    });

    return list.sort((a, b) => b.hours_pending - a.hours_pending);
  }, [filteredPOs, filteredRAs, selectedBranch]);

  const overdueOver48hCount = agingItems.filter((i) => i.hours_pending >= 48).length;

  // Executive KPIs
  const totalSanctionedBudget = projectSummaries.reduce((s, p) => s + p.sanctioned_boq, 0);
  const totalCommittedPO = filteredPOs
    .filter((po) => String(po.status || "").toUpperCase() !== "REJECTED")
    .reduce((s, po) => s + (Number(po.grand_total) || Number(po.total_amount) || Number(po.amount) || 0), 0);
  const totalCertifiedRA = filteredRAs.reduce(
    (s, ra) => s + (Number(ra.net_payable_amount) || Number(ra.gross_amount) || 0),
    0
  );
  const totalPayroll = payrollEntries.reduce((s, p) => s + (Number(p.net_salary) || 0), 0);
  const totalOutflow = totalCommittedPO + totalCertifiedRA + totalPayroll;

  // Export CSV for CA / Bank Compliance
  const handleExportCSV = () => {
    const headers = [
      "Project Code",
      "Project Name",
      "Branch",
      "Location",
      "Sanctioned BOQ (INR)",
      "Committed POs (INR)",
      "Certified RA Bills (INR)",
      "Total Spend (INR)",
      "Budget Variance (INR)",
    ];
    const rows = projectSummaries.map((p) => [
      p.project_code,
      `"${p.name}"`,
      p.branch_code,
      `"${p.location}"`,
      p.sanctioned_boq,
      p.committed_po,
      p.certified_ra,
      p.actual_spend,
      p.variance,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `UEPL_Executive_Financial_Report_${selectedBranch}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-sky-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Executive Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sticky top-0 z-10 shadow-sm print:hidden">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-black text-slate-900 text-lg">
                MD Executive Command Center &amp; MIS Reports
              </h2>
              <span className="bg-sky-50 text-sky-700 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border border-sky-200">
                LIVE SUPABASE SYNC
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              UNIVERSAL ENGICON PVT. LTD. • Real-Time BOQ Budget, PO/RA Commitments &amp; Approval Aging
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Branch Switcher */}
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-sky-600"
            >
              <option value="ALL">All Regional Branches (India)</option>
              {branches.map((br) => (
                <option key={br.id} value={br.branch_code}>
                  {br.branch_code} — {br.city}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-700 shadow-sm hover:bg-slate-100"
            >
              <Download className="w-3.5 h-3.5 text-sky-600" />
              Export CA CSV
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-[0_2px_0_#0369a1] hover:bg-sky-700"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4 MIS
            </button>
          </div>
        </header>

        <div className="p-6 md:p-8 max-w-7xl mx-auto w-full space-y-6">
          {/* 48-Hour Approval Aging Alert Banner */}
          {agingItems.length > 0 && (
            <div
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                overdueOver48hCount > 0
                  ? "bg-rose-50 border-rose-300 text-rose-950"
                  : "bg-amber-50 border-amber-300 text-amber-950"
              }`}
            >
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    overdueOver48hCount > 0 ? "text-rose-600" : "text-amber-600"
                  }`}
                />
                <div>
                  <p className="text-xs font-black uppercase tracking-wide">
                    {overdueOver48hCount > 0
                      ? `Action Required: ${overdueOver48hCount} Approval(s) Pending Over 48 Hours`
                      : `${agingItems.length} Sanction Request(s) Awaiting Executive Approval`}
                  </p>
                  <p className="text-xs opacity-85 mt-0.5">
                    Pending Purchase Orders and Contractor RA Bills impact site material dispatch and vendor credit cycles.
                  </p>
                </div>
              </div>

              <Link
                href="/md-approvals"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold hover:bg-slate-800 shrink-0"
              >
                Open MD Approval Desk
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* Top Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold text-slate-400 uppercase">Sanctioned BOQ Budget</p>
                <Layers className="w-4 h-4 text-sky-600" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mt-1.5">{formatINR(totalSanctionedBudget)}</h3>
              <p className="text-[11px] text-sky-700 font-bold mt-2">
                Across {filteredProjects.length} Active Site(s)
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold text-slate-400 uppercase">Committed Purchase Orders</p>
                <IndianRupee className="w-4 h-4 text-indigo-600" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mt-1.5">{formatINR(totalCommittedPO)}</h3>
              <p className="text-[11px] text-slate-500 font-semibold mt-2">
                {filteredPOs.length} PO(s) Issued
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold text-slate-400 uppercase">Certified RA Bills</p>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mt-1.5">{formatINR(totalCertifiedRA)}</h3>
              <p className="text-[11px] text-emerald-700 font-bold mt-2">
                {filteredRAs.length} Sub-Contractor Bill(s)
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold text-slate-400 uppercase">Total Project Outflow</p>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mt-1.5">{formatINR(totalOutflow)}</h3>
              <p className="text-[11px] text-slate-500 font-semibold mt-2">
                PO + RA Bills + Payroll ({formatINR(totalPayroll)})
              </p>
            </div>
          </div>

          {/* Section 1: Project-Wise BOQ Budget vs Actual Spend */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider">
                  Project-Wise Budget vs. Actual Commitment Tracker
                </h3>
                <p className="text-xs text-slate-500">
                  Live comparison of Sanctioned BOQ Budget against Purchase Orders and Certified Contractor RA Bills.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white uppercase tracking-wider">
                    <th className="p-3 font-bold">Project / Site</th>
                    <th className="p-3 font-bold">Branch</th>
                    <th className="p-3 font-bold text-right">Sanctioned BOQ</th>
                    <th className="p-3 font-bold text-right">Committed POs</th>
                    <th className="p-3 font-bold text-right">Certified RA Bills</th>
                    <th className="p-3 font-bold text-right">Total Spend</th>
                    <th className="p-3 font-bold text-right">Remaining Budget</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projectSummaries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-400">
                        No active projects found for the selected branch filter.
                      </td>
                    </tr>
                  ) : (
                    projectSummaries.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="p-3">
                          <div className="font-black text-slate-900 flex items-center gap-2">
                            <Building2 size={15} className="text-sky-600 shrink-0" />
                            <span>{p.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 pl-6">
                            {p.project_code} • {p.location}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono font-bold text-[11px]">
                            {p.branch_code}
                          </span>
                        </td>
                        <td className="p-3 text-right font-bold text-slate-800">{formatINR(p.sanctioned_boq)}</td>
                        <td className="p-3 text-right font-semibold text-indigo-700">{formatINR(p.committed_po)}</td>
                        <td className="p-3 text-right font-semibold text-sky-700">{formatINR(p.certified_ra)}</td>
                        <td className="p-3 text-right font-black text-slate-900">{formatINR(p.actual_spend)}</td>
                        <td
                          className={`p-3 text-right font-black ${
                            p.variance < 0 ? "text-rose-600" : "text-emerald-600"
                          }`}
                        >
                          {formatINR(p.variance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Pending Approval Aging Queue */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider">
                  Pending Approval Aging Queue (PO &amp; RA Bills)
                </h3>
                <p className="text-xs text-slate-500">
                  Items pending over 48 hours are flagged in red for immediate MD / VP sanction.
                </p>
              </div>
              <Link
                href="/md-approvals"
                className="text-xs font-extrabold text-sky-700 hover:underline flex items-center gap-1"
              >
                Review All <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 uppercase tracking-wider border-b border-slate-200">
                    <th className="p-3 font-bold">Type</th>
                    <th className="p-3 font-bold">Reference No</th>
                    <th className="p-3 font-bold">Vendor / Contractor</th>
                    <th className="p-3 font-bold">Branch</th>
                    <th className="p-3 font-bold text-right">Amount</th>
                    <th className="p-3 font-bold text-center">Aging</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {agingItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-500">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" /> Zero pending approvals — all queues are clear.
                        </span>
                      </td>
                    </tr>
                  ) : (
                    agingItems.map((item) => {
                      const isOverdue = item.hours_pending >= 48;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                item.type === "PO"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : "bg-sky-100 text-sky-800"
                              }`}
                            >
                              {item.type === "PO" ? "PURCHASE ORDER" : "RA BILL"}
                            </span>
                          </td>
                          <td className="p-3 font-mono font-bold text-slate-900">{item.reference}</td>
                          <td className="p-3 font-semibold text-slate-800">{item.party}</td>
                          <td className="p-3 font-mono text-slate-600">{item.branch_code}</td>
                          <td className="p-3 text-right font-black text-slate-900">{formatINR(item.amount)}</td>
                          <td className="p-3 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                isOverdue
                                  ? "bg-rose-100 text-rose-800 border border-rose-300"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {item.hours_pending}h pending
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Vendor Ledger & Outstanding Payables */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <div>
              <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider">
                Vendor Ledger &amp; Net Outstanding Payables
              </h3>
              <p className="text-xs text-slate-500">
                Real-time supplier credit bills vs. released payments across approved vendors.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white uppercase tracking-wider">
                    <th className="p-3 font-bold">Vendor / Supplier</th>
                    <th className="p-3 font-bold">Company / GSTIN</th>
                    <th className="p-3 font-bold text-right">Billed (Credit)</th>
                    <th className="p-3 font-bold text-right">Paid (Debit)</th>
                    <th className="p-3 font-bold text-right">Net Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendorAging.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-slate-400">
                        No vendor ledger entries recorded yet. Add approved vendors in Vendor Master to track payables.
                      </td>
                    </tr>
                  ) : (
                    vendorAging.map((v) => {
                      const netOutstanding =
                        Number(v.opening_balance) + Number(v.total_credits) - Number(v.total_debits);
                      return (
                        <tr key={v.id} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{v.name}</td>
                          <td className="p-3 text-slate-500">{v.company_name}</td>
                          <td className="p-3 text-right font-bold text-slate-700">{formatINR(v.total_credits)}</td>
                          <td className="p-3 text-right font-bold text-emerald-600">{formatINR(v.total_debits)}</td>
                          <td className="p-3 text-right font-black text-slate-900">{formatINR(netOutstanding)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}