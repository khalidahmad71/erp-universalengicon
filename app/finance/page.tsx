"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileSpreadsheet,
  HardHat,
  IndianRupee,
  Landmark,
  Lock,
  Printer,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Wallet,
} from "lucide-react";

type UserRole =
  | "MD"
  | "ADMIN"
  | "ACCOUNTANT"
  | "VP_PROCUREMENT"
  | "PURCHASE_MANAGER"
  | "PURCHASE_OFFICER"
  | "SITE_ENGINEER"
  | "STORE_MANAGER";

interface VendorPaymentItem {
  id: string;
  po_number: string;
  po_date: string;
  vendor_name: string;
  vendor_gstin: string;
  vendor_code: string;
  project_name: string;
  subtotal_amount: number;
  gst_type: "CGST_SGST" | "IGST";
  gst_rate: number;
  gst_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_amount: number;
  status: string;
  grn_verified: boolean;
  grn_number: string;
  payment_status: string;
  created_at: string;
}

interface ContractorRABill {
  id: string;
  ra_number: string;
  contractor_name: string;
  contractor_code: string;
  project_name: string;
  bill_date: string;
  gross_amount: number;
  gst_amount: number;
  tds_amount: number;
  retention_amount: number;
  net_payable: number;
  status: string;
  payment_status: string;
  payment_mode: string;
  payment_ref: string;
  paid_at: string;
}

interface CustomerReceiptGSTItem {
  id: string;
  receipt_no: string;
  receipt_date: string;
  customer_name: string;
  project_name: string;
  unit_no: string;
  base_amount: number;
  gst_rate: number;
  gst_amount: number;
  total_received: number;
}

interface LedgerEntry {
  id: string;
  entry_date: string;
  voucher_type: string;
  voucher_no: string;
  party_name: string;
  description: string;
  debit_amount: number;
  credit_amount: number;
  payment_mode: string;
}

interface SelectedPaymentItem {
  kind: "VENDOR_PO" | "CONTRACTOR_RA";
  id: string;
  refNo: string;
  partyName: string;
  projectName: string;
  amount: number;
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

function getMonthKey(rawDate?: string | null): string {
  if (!rawDate) return "";
  const s = String(rawDate).trim();
  if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function FinanceTreasuryPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    return createClient(url, key);
  }, []);

  const [activeTab, setActiveTab] = useState<
    "GST_RECON" | "CONTRACTOR_RA" | "VENDOR_PO" | "LEDGER"
  >("GST_RECON");
  const [userRole, setUserRole] = useState<UserRole>("MD");
  const [loading, setLoading] = useState<boolean>(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "PAID" | "ALL">("PENDING");
  const [gstPeriod, setGstPeriod] = useState<string>("ALL");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Payment modal state
  const [selectedItem, setSelectedItem] = useState<SelectedPaymentItem | null>(null);
  const [paymentMode, setPaymentMode] = useState<"NEFT" | "RTGS" | "CHEQUE" | "UPI">(
    "RTGS"
  );
  const [paymentRef, setPaymentRef] = useState<string>("");
  const [bankAccount, setBankAccount] = useState<string>(
    "HDFC Bank - Universal Engicon Main A/c"
  );

  // A4 Printable RA Bill Modal State
  const [printRA, setPrintRA] = useState<ContractorRABill | null>(null);

  // Data states
  const [vendorPOs, setVendorPOs] = useState<VendorPaymentItem[]>([]);
  const [raBills, setRaBills] = useState<ContractorRABill[]>([]);
  const [customerReceipts, setCustomerReceipts] = useState<CustomerReceiptGSTItem[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);

  const isViewOnly = userRole === "SITE_ENGINEER";
  const canReleasePayment = ["MD", "ADMIN", "ACCOUNTANT"].includes(userRole);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 5000);
  }, []);

  const loadFinanceData = useCallback(async () => {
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

      const [poRes, grnRes, raRes, ledgerRes, custRecRes] = await Promise.all([
        supabase
          .from("purchase_orders")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("goods_receipt_notes")
          .select("id, po_id, po_number, grn_number, status"),
        supabase
          .from("ra_bills")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("finance_ledger")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("customer_receipts")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      const grnByPoId = new Map<string, { grn_number: string; verified: boolean }>();
      const grnByPoNo = new Map<string, { grn_number: string; verified: boolean }>();

      if (!grnRes.error && Array.isArray(grnRes.data)) {
        grnRes.data.forEach((g: Record<string, unknown>) => {
          const st = String(g.status || "").toUpperCase();
          const verified = ["VERIFIED", "APPROVED", "COMPLETED"].includes(st);
          const grnNo = String(g.grn_number || "GRN-VERIFIED");
          if (g.po_id) {
            grnByPoId.set(String(g.po_id), { grn_number: grnNo, verified });
          }
          if (g.po_number) {
            grnByPoNo.set(String(g.po_number), { grn_number: grnNo, verified });
          }
        });
      }

      if (!poRes.error && Array.isArray(poRes.data)) {
        const mappedPOs: VendorPaymentItem[] = poRes.data
          .filter((p: Record<string, unknown>) =>
            ["APPROVED", "PARTIALLY_RECEIVED", "COMPLETED"].includes(
              String(p.status || "").toUpperCase()
            )
          )
          .map((p: Record<string, unknown>) => {
            const idStr = String(p.id || "");
            const poNo = String(
              p.po_number || `PO-${idStr.slice(0, 6).toUpperCase()}`
            );
            const grnMatch = grnByPoId.get(idStr) || grnByPoNo.get(poNo);
            const totalAmt = Number(p.grand_total ?? p.total_amount ?? p.amount ?? 0);
            const subAmt = Number(p.subtotal ?? p.sub_total ?? 0);
            const gstAmt = Number(
              p.gst_amount ?? p.total_gst ?? (subAmt > 0 ? totalAmt - subAmt : 0)
            );
            const effectiveSub =
              subAmt > 0 ? subAmt : Number((totalAmt - gstAmt).toFixed(2));
            const rawGstin = String(p.vendor_gstin || "").trim().toUpperCase();
            const inferredGstType =
              p.gst_type === "IGST" ||
              (rawGstin.length >= 2 && !rawGstin.startsWith("10"))
                ? "IGST"
                : "CGST_SGST";

            const cgst =
              inferredGstType === "CGST_SGST"
                ? Number(p.cgst_amount ?? (gstAmt / 2).toFixed(2))
                : 0;
            const sgst =
              inferredGstType === "CGST_SGST"
                ? Number(p.sgst_amount ?? (gstAmt - cgst).toFixed(2))
                : 0;
            const igst =
              inferredGstType === "IGST" ? Number(p.igst_amount ?? gstAmt) : 0;

            return {
              id: idStr,
              po_number: poNo,
              po_date: String(p.po_date || p.created_at || ""),
              vendor_name: String(
                p.vendor_name || p.supplier_name || "Registered Vendor"
              ),
              vendor_gstin: rawGstin,
              vendor_code: String(p.vendor_code || ""),
              project_name: String(p.project_name || p.site_name || "General Site"),
              subtotal_amount: effectiveSub,
              gst_type: inferredGstType,
              gst_rate: Number(p.gst_rate ?? 18),
              gst_amount: Number(gstAmt.toFixed(2)),
              cgst_amount: cgst,
              sgst_amount: sgst,
              igst_amount: igst,
              total_amount: totalAmt,
              status: String(p.status || "APPROVED").toUpperCase(),
              grn_verified: Boolean(grnMatch?.verified || p.grn_verified),
              grn_number: String(grnMatch?.grn_number || p.grn_number || ""),
              payment_status: String(p.payment_status || "UNPAID").toUpperCase(),
              created_at: String(p.created_at || ""),
            };
          });
        setVendorPOs(mappedPOs);
      } else {
        setVendorPOs([]);
      }

      if (!raRes.error && Array.isArray(raRes.data)) {
        const mappedRA: ContractorRABill[] = raRes.data.map(
          (r: Record<string, unknown>) => {
            const idStr = String(r.id || "");
            const gross = Number(
              r.gross_amount ?? r.work_done_amount ?? r.bill_amount ?? 0
            );
            const gst = Number(r.gst_amount ?? 0);
            const tds = Number(r.tds_amount ?? 0);
            const retention = Number(r.retention_amount ?? 0);
            const computedNet = gross + gst - tds - retention;
            const net = Number(r.net_payable ?? r.net_amount ?? computedNet);

            return {
              id: idStr,
              ra_number: String(
                r.ra_number || r.bill_number || `RA-${idStr.slice(0, 6).toUpperCase()}`
              ),
              contractor_name: String(
                r.contractor_name || r.vendor_name || "Sub-Contractor"
              ),
              contractor_code: String(r.contractor_code || r.vendor_code || ""),
              project_name: String(r.project_name || r.site_name || "Active Project"),
              bill_date: String(r.bill_date || r.created_at || ""),
              gross_amount: gross,
              gst_amount: gst,
              tds_amount: tds,
              retention_amount: retention,
              net_payable: net,
              status: String(r.status || "APPROVED").toUpperCase(),
              payment_status: String(r.payment_status || "UNPAID").toUpperCase(),
              payment_mode: String(r.payment_mode || ""),
              payment_ref: String(r.payment_ref || ""),
              paid_at: String(r.paid_at || ""),
            };
          }
        );
        setRaBills(mappedRA);
      } else {
        setRaBills([]);
      }

      if (!custRecRes.error && Array.isArray(custRecRes.data)) {
        const mappedReceipts: CustomerReceiptGSTItem[] = custRecRes.data.map(
          (c: Record<string, unknown>) => {
            const idStr = String(c.id || "");
            const totalRec = Number(
              c.amount_received ?? c.total_amount ?? c.amount ?? 0
            );
            const gstRate = Number(c.gst_rate ?? 5); // 5% standard non-affordable residential / 1% affordable
            const explicitGst = Number(c.gst_amount ?? 0);
            const baseAmt =
              explicitGst > 0
                ? Number((totalRec - explicitGst).toFixed(2))
                : Number((totalRec / (1 + gstRate / 100)).toFixed(2));
            const computedGst =
              explicitGst > 0
                ? explicitGst
                : Number((totalRec - baseAmt).toFixed(2));

            return {
              id: idStr,
              receipt_no: String(
                c.receipt_no || c.receipt_number || `REC-${idStr.slice(0, 6).toUpperCase()}`
              ),
              receipt_date: String(c.receipt_date || c.created_at || ""),
              customer_name: String(c.customer_name || c.buyer_name || "Flat Buyer"),
              project_name: String(c.project_name || "Real Estate Project"),
              unit_no: String(c.unit_no || c.flat_no || "-"),
              base_amount: baseAmt,
              gst_rate: gstRate,
              gst_amount: computedGst,
              total_received: totalRec,
            };
          }
        );
        setCustomerReceipts(mappedReceipts);
      } else {
        setCustomerReceipts([]);
      }

      if (!ledgerRes.error && Array.isArray(ledgerRes.data)) {
        const mappedLedger: LedgerEntry[] = ledgerRes.data.map(
          (l: Record<string, unknown>) => ({
            id: String(l.id || ""),
            entry_date: String(
              l.entry_date || l.created_at || new Date().toISOString()
            ),
            voucher_type: String(l.voucher_type || "PAYMENT"),
            voucher_no: String(l.voucher_no || l.reference_no || ""),
            party_name: String(l.party_name || l.account_head || "Treasury Account"),
            description: String(l.description || l.narration || ""),
            debit_amount: Number(l.debit_amount ?? l.amount ?? 0),
            credit_amount: Number(l.credit_amount ?? 0),
            payment_mode: String(l.payment_mode || ""),
          })
        );
        setLedgerEntries(mappedLedger);
      } else {
        setLedgerEntries([]);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Finance data load karne mein error aaya.";
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  }, [supabase, showToast]);

  useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

  // Available GST filing months across POs, RA Bills, and Customer Receipts
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    vendorPOs.forEach((p) => {
      const m = getMonthKey(p.po_date || p.created_at);
      if (m) set.add(m);
    });
    raBills.forEach((r) => {
      const m = getMonthKey(r.bill_date);
      if (m) set.add(m);
    });
    customerReceipts.forEach((c) => {
      const m = getMonthKey(c.receipt_date);
      if (m) set.add(m);
    });
    return Array.from(set).sort().reverse();
  }, [vendorPOs, raBills, customerReceipts]);

  // GST Reconciliation Calculations (GSTR-1 Output, GSTR-2B Input ITC, GSTR-3B Net)
  const gstSummary = useMemo(() => {
    const inPeriod = (dt?: string) =>
      gstPeriod === "ALL" ? true : getMonthKey(dt) === gstPeriod;

    const periodPOs = vendorPOs.filter((p) => inPeriod(p.po_date || p.created_at));
    const eligiblePOs = periodPOs.filter((p) => p.grn_verified);
    const pendingGrnPOs = periodPOs.filter((p) => !p.grn_verified);

    const eligibleItcCgst = eligiblePOs.reduce((s, p) => s + p.cgst_amount, 0);
    const eligibleItcSgst = eligiblePOs.reduce((s, p) => s + p.sgst_amount, 0);
    const eligibleItcIgst = eligiblePOs.reduce((s, p) => s + p.igst_amount, 0);
    const totalEligibleItc = eligiblePOs.reduce((s, p) => s + p.gst_amount, 0);
    const pendingItcAmount = pendingGrnPOs.reduce((s, p) => s + p.gst_amount, 0);

    const periodReceipts = customerReceipts.filter((c) => inPeriod(c.receipt_date));
    const periodRA = raBills.filter(
      (r) =>
        ["APPROVED", "VERIFIED", "CERTIFIED"].includes(r.status) &&
        inPeriod(r.bill_date)
    );

    const outputGstReceipts = periodReceipts.reduce((s, c) => s + c.gst_amount, 0);
    const outputGstRA = periodRA.reduce((s, r) => s + r.gst_amount, 0);
    const totalOutputGst = outputGstReceipts + outputGstRA;

    const outputCgst = Number((totalOutputGst / 2).toFixed(2));
    const outputSgst = Number((totalOutputGst - outputCgst).toFixed(2));

    const netGstPayable = Number((totalOutputGst - totalEligibleItc).toFixed(2));

    return {
      periodPOs,
      eligiblePOs,
      pendingGrnPOs,
      eligibleItcCgst,
      eligibleItcSgst,
      eligibleItcIgst,
      totalEligibleItc,
      pendingItcAmount,
      periodReceipts,
      periodRA,
      outputGstReceipts,
      outputGstRA,
      totalOutputGst,
      outputCgst,
      outputSgst,
      netGstPayable,
    };
  }, [vendorPOs, customerReceipts, raBills, gstPeriod]);

  const handleExportGstCsv = () => {
    const lines = [
      ["UNIVERSAL ENGICON PVT LTD — GST RECONCILIATION SUMMARY", `Period: ${gstPeriod}`],
      [],
      ["SECTION 1: GSTR-2B INPUT TAX CREDIT (APPROVED POs)"],
      [
        "PO Number",
        "Date",
        "Vendor Name",
        "Vendor GSTIN",
        "Project",
        "Taxable Base (INR)",
        "CGST (INR)",
        "SGST (INR)",
        "IGST (INR)",
        "Total GST (INR)",
        "ITC Status",
      ],
      ...gstSummary.periodPOs.map((p) => [
        p.po_number,
        p.po_date || p.created_at.slice(0, 10),
        `"${p.vendor_name}"`,
        p.vendor_gstin || "UNREGISTERED",
        `"${p.project_name}"`,
        p.subtotal_amount.toFixed(2),
        p.cgst_amount.toFixed(2),
        p.sgst_amount.toFixed(2),
        p.igst_amount.toFixed(2),
        p.gst_amount.toFixed(2),
        p.grn_verified ? `ELIGIBLE (${p.grn_number || "GRN OK"})` : "HELD (AWAITING GRN)",
      ]),
      [],
      ["SECTION 2: GSTR-1 OUTPUT GST LIABILITY (RECEIPTS & RA BILLS)"],
      ["Ref No", "Date", "Party / Customer", "Project", "Taxable Value (INR)", "Output GST (INR)"],
      ...gstSummary.periodReceipts.map((c) => [
        c.receipt_no,
        c.receipt_date.slice(0, 10),
        `"${c.customer_name} (${c.unit_no})"`,
        `"${c.project_name}"`,
        c.base_amount.toFixed(2),
        c.gst_amount.toFixed(2),
      ]),
      ...gstSummary.periodRA.map((r) => [
        r.ra_number,
        r.bill_date.slice(0, 10),
        `"${r.contractor_name}"`,
        `"${r.project_name}"`,
        r.gross_amount.toFixed(2),
        r.gst_amount.toFixed(2),
      ]),
      [],
      ["GSTR-3B NET SUMMARY"],
      ["Total Output GST Liability", gstSummary.totalOutputGst.toFixed(2)],
      ["Total Eligible Input Tax Credit (ITC)", gstSummary.totalEligibleItc.toFixed(2)],
      ["ITC On Hold (Pending GRN)", gstSummary.pendingItcAmount.toFixed(2)],
      [
        gstSummary.netGstPayable >= 0
          ? "Net Cash GST Payable (GSTR-3B)"
          : "Excess ITC Carry Forward",
        Math.abs(gstSummary.netGstPayable).toFixed(2),
      ],
    ];

    const csvContent = lines.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `UEPL_GST_Reconciliation_${gstPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmRelease = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedItem) return;

    if (!canReleasePayment || isViewOnly) {
      showToast("error", "Aapke role ko payment release karne ki anumati nahi hai.");
      return;
    }

    if (!paymentRef.trim()) {
      showToast("error", "UTR / Cheque / Transaction Reference number zaroori hai.");
      return;
    }

    setSubmittingId(selectedItem.id);
    const nowIso = new Date().toISOString();
    const voucherNo = `VCH-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000
    )}`;

    try {
      if (selectedItem.kind === "CONTRACTOR_RA") {
        const { error: updateErr } = await supabase
          .from("ra_bills")
          .update({
            payment_status: "PAID",
            payment_mode: paymentMode,
            payment_ref: paymentRef.trim(),
            paid_at: nowIso,
          })
          .eq("id", selectedItem.id);

        if (updateErr) {
          throw new Error(updateErr.message);
        }

        const { error: ledgerErr } = await supabase.from("finance_ledger").insert({
          entry_date: nowIso.slice(0, 10),
          voucher_type: "CONTRACTOR_RA_PAYMENT",
          voucher_no: voucherNo,
          party_name: selectedItem.partyName,
          description: `RA Bill Payment Released (${selectedItem.refNo}) | Project: ${selectedItem.projectName} | Bank: ${bankAccount} | Ref: ${paymentRef.trim()}`,
          debit_amount: selectedItem.amount,
          credit_amount: 0,
          payment_mode: paymentMode,
        });

        if (ledgerErr) {
          throw new Error(ledgerErr.message);
        }
      } else {
        const { error: poErr } = await supabase
          .from("purchase_orders")
          .update({
            payment_status: "PAID",
          })
          .eq("id", selectedItem.id);

        if (poErr) {
          throw new Error(poErr.message);
        }

        const { error: ledgerErr } = await supabase.from("finance_ledger").insert({
          entry_date: nowIso.slice(0, 10),
          voucher_type: "VENDOR_PO_PAYMENT",
          voucher_no: voucherNo,
          party_name: selectedItem.partyName,
          description: `Vendor PO Payment Released (${selectedItem.refNo}) | Project: ${selectedItem.projectName} | Bank: ${bankAccount} | Ref: ${paymentRef.trim()}`,
          debit_amount: selectedItem.amount,
          credit_amount: 0,
          payment_mode: paymentMode,
        });

        if (ledgerErr) {
          throw new Error(ledgerErr.message);
        }
      }

      showToast(
        "success",
        `${selectedItem.refNo} ka payment (${formatINR(
          selectedItem.amount
        )}) release ho gaya aur Voucher ${voucherNo} post ho gaya.`
      );
      setSelectedItem(null);
      setPaymentRef("");
      await loadFinanceData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Payment release fail ho gaya.";
      showToast("error", msg);
    } finally {
      setSubmittingId(null);
    }
  };

  const filteredRA = raBills.filter((r) => {
    const isApproved = ["APPROVED", "VERIFIED", "CERTIFIED"].includes(r.status);
    if (!isApproved) return false;
    const isPaid = r.payment_status === "PAID";
    if (statusFilter === "PENDING" && isPaid) return false;
    if (statusFilter === "PAID" && !isPaid) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      r.ra_number.toLowerCase().includes(q) ||
      r.contractor_name.toLowerCase().includes(q) ||
      r.project_name.toLowerCase().includes(q)
    );
  });

  const filteredPO = vendorPOs.filter((p) => {
    const isPaid = p.payment_status === "PAID";
    if (statusFilter === "PENDING" && isPaid) return false;
    if (statusFilter === "PAID" && !isPaid) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      p.po_number.toLowerCase().includes(q) ||
      p.vendor_name.toLowerCase().includes(q) ||
      p.project_name.toLowerCase().includes(q)
    );
  });

  const pendingVendorTotal = vendorPOs
    .filter((p) => p.payment_status !== "PAID" && p.grn_verified)
    .reduce((acc, item) => acc + item.total_amount, 0);

  const pendingRATotal = raBills
    .filter(
      (r) =>
        ["APPROVED", "VERIFIED", "CERTIFIED"].includes(r.status) &&
        r.payment_status !== "PAID"
    )
    .reduce((acc, item) => acc + item.net_payable, 0);

  const totalDisbursed = ledgerEntries.reduce(
    (acc, item) => acc + Number(item.debit_amount || 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* Print Styles for A4 RA Bill Sheet */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-a4-ra-bill,
          #printable-a4-ra-bill * {
            visibility: visible;
          }
          #printable-a4-ra-bill {
            position: fixed;
            left: 0;
            top: 0;
            width: 210mm;
            min-height: 297mm;
            padding: 14mm;
            background: #ffffff !important;
            box-shadow: none !important;
            border: none !important;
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
            <Landmark className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • FINANCE, GST &amp; TREASURY LEDGER
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            GST Reconciliation (GSTR-1 / 2B / 3B) &amp; Payment Gate
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Approved PO + Verified GRN Input Tax Credit (ITC), Real Estate / RA Output GST,
            aur 3-Way Vendor Disbursement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
            <span>Active Role:</span>
            <select
              value={userRole}
              onChange={(e) => setUserRole(e.target.value as UserRole)}
              className="bg-transparent font-bold text-slate-900 outline-none"
            >
              <option value="MD">MD</option>
              <option value="ACCOUNTANT">ACCOUNTANT</option>
              <option value="ADMIN">ADMIN</option>
              <option value="VP_PROCUREMENT">VP_PROCUREMENT</option>
              <option value="SITE_ENGINEER">SITE_ENGINEER (View Only)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={loadFinanceData}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Role Notice for Site Engineer */}
      {isViewOnly && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          <Lock className="h-5 w-5 shrink-0 text-amber-700" />
          <span>
            <strong>SITE_ENGINEER View-Only Mode:</strong> Aap GST aur payment status dekh
            sakte hain, lekin treasury payment release sirf{" "}
            <strong>MD / Accountant / Admin</strong> kar sakte hain.
          </span>
        </div>
      )}

      {/* Toast Notification */}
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
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Eligible Input GST (GSTR-2B)
            </span>
            <ArrowDownLeft className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(gstSummary.totalEligibleItc)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            GRN Verified ITC • Held: {formatINR(gstSummary.pendingItcAmount)}
          </p>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Output GST Liability (GSTR-1)
            </span>
            <ArrowUpRight className="h-5 w-5 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(gstSummary.totalOutputGst)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Receipts + Certified RA Bills
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
              {gstSummary.netGstPayable >= 0
                ? "Net GST Payable (GSTR-3B)"
                : "Net ITC Credit Balance"}
            </span>
            <Scale className="h-5 w-5 text-amber-600" />
          </div>
          <div
            className={`mt-2 text-2xl font-extrabold ${
              gstSummary.netGstPayable >= 0 ? "text-rose-700" : "text-emerald-700"
            }`}
          >
            {formatINR(Math.abs(gstSummary.netGstPayable))}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Output GST minus Verified ITC
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Treasury Payables Ready
            </span>
            <Wallet className="h-5 w-5 text-slate-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(pendingRATotal + pendingVendorTotal)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Disbursed: {formatINR(totalDisbursed)}
          </p>
        </div>
      </div>

      {/* Navigation Tabs & Filters */}
      <div className="mb-5 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("GST_RECON")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              activeTab === "GST_RECON"
                ? "bg-indigo-700 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            GST Ledger &amp; Reconciliation
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("CONTRACTOR_RA")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              activeTab === "CONTRACTOR_RA"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <HardHat className="h-4 w-4" />
            Contractor RA Bills ({filteredRA.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("VENDOR_PO")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              activeTab === "VENDOR_PO"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <FileCheck2 className="h-4 w-4" />
            Vendor PO &amp; GRN Gate ({filteredPO.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("LEDGER")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              activeTab === "LEDGER"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <IndianRupee className="h-4 w-4" />
            Finance Ledger Vouchers ({ledgerEntries.length})
          </button>
        </div>

        {activeTab === "GST_RECON" ? (
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={gstPeriod}
              onChange={(e) => setGstPeriod(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-600"
            >
              <option value="ALL">All Filing Periods (Cumulative)</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  Return Period: {m}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportGstCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-800"
            >
              <Download className="h-4 w-4" />
              Export GSTR CSV
            </button>
          </div>
        ) : activeTab !== "LEDGER" ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search RA / PO / Party / Site..."
                className="rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "PENDING" | "PAID" | "ALL")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-slate-900"
            >
              <option value="PENDING">Pending Release</option>
              <option value="PAID">Paid / Released</option>
              <option value="ALL">All Records</option>
            </select>
          </div>
        ) : null}
      </div>

      {/* TAB 0: GST RECONCILIATION (GSTR-1, GSTR-2B ITC & GSTR-3B SET-OFF) */}
      {activeTab === "GST_RECON" && (
        <div className="space-y-6">
          {/* GSTR-3B Set-Off Summary Matrix */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-indigo-50/70 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-indigo-950">
                  GSTR-3B Tax Set-Off &amp; Reconciliation Summary
                </h2>
                <p className="text-xs text-slate-600">
                  Sirf GRN-verified Approved Purchase Orders ka GST hi Eligible Input Tax Credit (ITC) mein claim hota hai.
                </p>
              </div>
              <span className="rounded-md bg-indigo-700 px-3 py-1 text-xs font-bold text-white">
                Period: {gstPeriod}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                  <tr>
                    <th className="px-4 py-3">Tax Head</th>
                    <th className="px-4 py-3 text-right">Output GST (GSTR-1)</th>
                    <th className="px-4 py-3 text-right">Eligible ITC (GRN Verified)</th>
                    <th className="px-4 py-3 text-right">ITC On Hold (Pending GRN)</th>
                    <th className="px-4 py-3 text-right">Net Payable / (Credit)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-4 py-3 font-bold text-slate-800">CGST (Central GST)</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatINR(gstSummary.outputCgst)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {formatINR(gstSummary.eligibleItcCgst)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-amber-700">
                      {formatINR(
                        gstSummary.pendingGrnPOs.reduce((s, p) => s + p.cgst_amount, 0)
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      {formatINR(gstSummary.outputCgst - gstSummary.eligibleItcCgst)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-bold text-slate-800">SGST (Bihar State GST)</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatINR(gstSummary.outputSgst)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {formatINR(gstSummary.eligibleItcSgst)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-amber-700">
                      {formatINR(
                        gstSummary.pendingGrnPOs.reduce((s, p) => s + p.sgst_amount, 0)
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      {formatINR(gstSummary.outputSgst - gstSummary.eligibleItcSgst)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-bold text-slate-800">IGST (Inter-State GST)</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(0)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {formatINR(gstSummary.eligibleItcIgst)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-amber-700">
                      {formatINR(
                        gstSummary.pendingGrnPOs.reduce((s, p) => s + p.igst_amount, 0)
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      {formatINR(-gstSummary.eligibleItcIgst)}
                    </td>
                  </tr>
                  <tr className="bg-slate-100 font-extrabold text-slate-900">
                    <td className="px-4 py-3.5">TOTAL GST POSITION</td>
                    <td className="px-4 py-3.5 text-right">
                      {formatINR(gstSummary.totalOutputGst)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-emerald-800">
                      {formatINR(gstSummary.totalEligibleItc)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-amber-800">
                      {formatINR(gstSummary.pendingItcAmount)}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right ${
                        gstSummary.netGstPayable >= 0 ? "text-rose-700" : "text-emerald-700"
                      }`}
                    >
                      {formatINR(gstSummary.netGstPayable)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* GSTR-2B Input Tax Credit Register (From Approved POs + GRN Status) */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-slate-100 px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                GSTR-2B Purchase &amp; Input Tax Credit (ITC) Register ({gstSummary.periodPOs.length} POs)
              </h3>
              <span className="text-xs font-semibold text-slate-500">
                Auto-synced from Purchase Orders &amp; Central Store GRN
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">PO Number</th>
                    <th className="px-4 py-3">Vendor &amp; GSTIN</th>
                    <th className="px-4 py-3">Project</th>
                    <th className="px-4 py-3 text-right">Taxable Value</th>
                    <th className="px-4 py-3 text-right">CGST</th>
                    <th className="px-4 py-3 text-right">SGST</th>
                    <th className="px-4 py-3 text-right">IGST</th>
                    <th className="px-4 py-3 text-right">Total GST</th>
                    <th className="px-4 py-3">ITC Eligibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {gstSummary.periodPOs.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                        Is period mein koi Approved Purchase Order nahi mila.
                      </td>
                    </tr>
                  ) : (
                    gstSummary.periodPOs.map((po) => (
                      <tr key={po.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-bold text-indigo-700">
                          {po.po_number}
                          <div className="text-[11px] font-normal text-slate-500">
                            {formatDateIN(po.po_date || po.created_at)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{po.vendor_name}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {po.vendor_gstin || "GSTIN Pending"}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{po.project_name}</td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {formatINR(po.subtotal_amount)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700">
                          {formatINR(po.cgst_amount)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700">
                          {formatINR(po.sgst_amount)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700">
                          {formatINR(po.igst_amount)}
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-slate-900">
                          {formatINR(po.gst_amount)}
                        </td>
                        <td className="px-4 py-3">
                          {po.grn_verified ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Eligible ({po.grn_number || "GRN OK"})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                              <Clock className="h-3 w-3" />
                              Held (Awaiting GRN)
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* GSTR-1 Output GST Register (Real Estate Receipts + RA Bills) */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-slate-100 px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                GSTR-1 Output GST Register (Real Estate Receipts &amp; RA Bills)
              </h3>
              <span className="text-xs font-bold text-indigo-800">
                Total Output GST: {formatINR(gstSummary.totalOutputGst)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Voucher / Receipt No</th>
                    <th className="px-4 py-3">Source Type</th>
                    <th className="px-4 py-3">Customer / Party</th>
                    <th className="px-4 py-3">Project / Unit</th>
                    <th className="px-4 py-3 text-right">Taxable Value</th>
                    <th className="px-4 py-3 text-right">Output GST</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {gstSummary.periodReceipts.length === 0 &&
                  gstSummary.periodRA.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        Is period mein koi Real Estate Receipt ya Certified RA Bill GST record nahi hai.
                      </td>
                    </tr>
                  ) : (
                    <>
                      {gstSummary.periodReceipts.map((rec) => (
                        <tr key={`rec-${rec.id}`} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {rec.receipt_no}
                            <div className="text-[11px] font-normal text-slate-500">
                              {formatDateIN(rec.receipt_date)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">
                              REAL ESTATE RECEIPT ({rec.gst_rate}%)
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {rec.customer_name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {rec.project_name} {rec.unit_no !== "-" ? `• Unit ${rec.unit_no}` : ""}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {formatINR(rec.base_amount)}
                          </td>
                          <td className="px-4 py-3 text-right font-extrabold text-indigo-800">
                            {formatINR(rec.gst_amount)}
                          </td>
                        </tr>
                      ))}
                      {gstSummary.periodRA.map((ra) => (
                        <tr key={`ra-${ra.id}`} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {ra.ra_number}
                            <div className="text-[11px] font-normal text-slate-500">
                              {formatDateIN(ra.bill_date)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded bg-amber-50 px-2 py-0.5 font-bold text-amber-800">
                              CONTRACTOR RA BILL
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {ra.contractor_name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{ra.project_name}</td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {formatINR(ra.gross_amount)}
                          </td>
                          <td className="px-4 py-3 text-right font-extrabold text-indigo-800">
                            {formatINR(ra.gst_amount)}
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: CONTRACTOR RA BILL PAYMENT RELEASE */}
      {activeTab === "CONTRACTOR_RA" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">RA Bill No</th>
                  <th className="px-4 py-3.5">Contractor &amp; Project</th>
                  <th className="px-4 py-3.5 text-right">Gross + GST</th>
                  <th className="px-4 py-3.5 text-right">TDS &amp; Retention</th>
                  <th className="px-4 py-3.5 text-right">Net Payable</th>
                  <th className="px-4 py-3.5">Payment Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Loading certified Contractor RA Bills...
                    </td>
                  </tr>
                ) : filteredRA.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Koi matching Approved Contractor RA Bill nahi mila. Pehle{" "}
                      <strong>/billings</strong> se RA Bill approve karein.
                    </td>
                  </tr>
                ) : (
                  filteredRA.map((ra) => {
                    const isPaid = ra.payment_status === "PAID";
                    return (
                      <tr key={ra.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3.5 font-bold text-slate-900">
                          {ra.ra_number}
                          <div className="text-xs font-normal text-slate-500">
                            {formatDateIN(ra.bill_date)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">
                            {ra.contractor_name}
                          </div>
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Building2 className="h-3.5 w-3.5" />
                            {ra.project_name}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="font-semibold text-slate-800">
                            {formatINR(ra.gross_amount)}
                          </div>
                          <div className="text-xs text-slate-500">
                            + GST: {formatINR(ra.gst_amount)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs">
                          <div className="text-rose-700">
                            - TDS: {formatINR(ra.tds_amount)}
                          </div>
                          <div className="text-amber-700">
                            - Ret: {formatINR(ra.retention_amount)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right text-base font-extrabold text-slate-900">
                          {formatINR(ra.net_payable)}
                        </td>
                        <td className="px-4 py-3.5">
                          {isPaid ? (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                PAID ({ra.payment_mode || "BANK"})
                              </span>
                              {ra.payment_ref && (
                                <div className="mt-1 text-xs text-slate-500">
                                  Ref: {ra.payment_ref}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                              <Clock className="h-3.5 w-3.5" />
                              READY FOR RELEASE
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setPrintRA(ra)}
                              title="Print A4 RA Certificate"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-100"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              Print A4
                            </button>

                            {!isPaid && (
                              <button
                                type="button"
                                disabled={!canReleasePayment || isViewOnly}
                                onClick={() =>
                                  setSelectedItem({
                                    kind: "CONTRACTOR_RA",
                                    id: ra.id,
                                    refNo: ra.ra_number,
                                    partyName: ra.contractor_name,
                                    projectName: ra.project_name || "Active Project",
                                    amount: ra.net_payable,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                Release
                              </button>
                            )}
                          </div>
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

      {/* TAB 2: VENDOR PO & GRN PAYMENT GATE */}
      {activeTab === "VENDOR_PO" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">PO Number</th>
                  <th className="px-4 py-3.5">Vendor &amp; Site</th>
                  <th className="px-4 py-3.5">3-Way Gate (PO + GRN)</th>
                  <th className="px-4 py-3.5 text-right">PO Amount (Incl. GST)</th>
                  <th className="px-4 py-3.5">Payment Status</th>
                  <th className="px-4 py-3.5 text-right">Treasury Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Loading Vendor Purchase Orders...
                    </td>
                  </tr>
                ) : filteredPO.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Koi matching Approved Purchase Order nahi mila.
                    </td>
                  </tr>
                ) : (
                  filteredPO.map((po) => {
                    const isPaid = po.payment_status === "PAID";
                    const gateOpen = po.grn_verified;
                    return (
                      <tr key={po.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3.5 font-bold text-slate-900">
                          {po.po_number}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">
                            {po.vendor_name}
                          </div>
                          <div className="text-xs text-slate-500">{po.project_name}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          {gateOpen ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              GRN Verified ({po.grn_number || "OK"})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800">
                              <Lock className="h-3.5 w-3.5" />
                              Awaiting Central Store GRN
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="font-extrabold text-slate-900">
                            {formatINR(po.total_amount)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Base {formatINR(po.subtotal_amount)} + GST{" "}
                            {formatINR(po.gst_amount)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          {isPaid ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                              PAID
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700">
                              UNPAID
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {isPaid ? (
                            <span className="text-xs font-semibold text-slate-400">
                              Settled
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!gateOpen || !canReleasePayment || isViewOnly}
                              onClick={() =>
                                setSelectedItem({
                                  kind: "VENDOR_PO",
                                  id: po.id,
                                  refNo: po.po_number,
                                  partyName: po.vendor_name,
                                  projectName: po.project_name || "General Site",
                                  amount: po.total_amount,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              {gateOpen ? "Pay Vendor" : "GRN Locked"}
                            </button>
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
      )}

      {/* TAB 3: FINANCE LEDGER VOUCHERS */}
      {activeTab === "LEDGER" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Voucher Type</th>
                  <th className="px-4 py-3.5">Party / Account</th>
                  <th className="px-4 py-3.5">Narration</th>
                  <th className="px-4 py-3.5 text-right">Debit (Outflow)</th>
                  <th className="px-4 py-3.5 text-right">Credit (Inflow)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ledgerEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Finance Ledger mein abhi koi entry nahi hai.
                    </td>
                  </tr>
                ) : (
                  ledgerEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        {formatDateIN(entry.entry_date)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-slate-100 px-2 py-1 text-xs font-bold text-slate-800">
                          {entry.voucher_type}
                        </span>
                        {entry.voucher_no && (
                          <div className="mt-0.5 text-xs text-slate-500">
                            {entry.voucher_no}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {entry.party_name}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {entry.description}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-rose-700">
                        {entry.debit_amount > 0 ? formatINR(entry.debit_amount) : "-"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">
                        {entry.credit_amount > 0 ? formatINR(entry.credit_amount) : "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAYMENT RELEASE MODAL */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Treasury Payment Authorization
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Release {selectedItem.refNo}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmRelease} className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Beneficiary Party</span>
                  <span>Project / Site</span>
                </div>
                <div className="mt-1 flex justify-between text-sm font-bold text-slate-900">
                  <span>{selectedItem.partyName}</span>
                  <span>{selectedItem.projectName}</span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-xs font-bold uppercase text-slate-600">
                    Net Disbursement Amount
                  </span>
                  <span className="text-xl font-extrabold text-emerald-700">
                    {formatINR(selectedItem.amount)}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  Company Bank Account
                </label>
                <select
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
                >
                  <option value="HDFC Bank - Universal Engicon Main A/c">
                    HDFC Bank - Universal Engicon Main A/c
                  </option>
                  <option value="ICICI Bank - Project Escrow A/c">
                    ICICI Bank - Project Escrow A/c
                  </option>
                  <option value="SBI Corporate Current A/c - Patna">
                    SBI Corporate Current A/c - Patna
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) =>
                      setPaymentMode(
                        e.target.value as "NEFT" | "RTGS" | "CHEQUE" | "UPI"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
                  >
                    <option value="RTGS">RTGS</option>
                    <option value="NEFT">NEFT</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="UPI">Corporate UPI</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    UTR / Cheque Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g. HDFCR520261129..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingId === selectedItem.id}
                  className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-emerald-800 disabled:bg-slate-400"
                >
                  {submittingId === selectedItem.id
                    ? "Posting Voucher..."
                    : "Confirm & Post to Ledger"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 PRINTABLE CONTRACTOR RA BILL & PAYMENT CERTIFICATE MODAL */}
      {printRA && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-100 px-6 py-3.5 rounded-t-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                A4 Print Preview — Contractor RA Bill Certificate
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4" />
                  Print / Save A4 PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintRA(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  Close
                </button>
              </div>
            </div>

            <div id="printable-a4-ra-bill" className="p-8 text-slate-900">
              <div className="border-b-2 border-slate-900 pb-4 text-center">
                <h2 className="text-2xl font-black tracking-wide text-slate-900">
                  UNIVERSAL ENGICON PVT LTD
                </h2>
                <p className="mt-0.5 text-xs font-semibold uppercase tracking-widest text-slate-600">
                  Civil Construction, Infrastructure &amp; Real Estate Developers
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Registered Office: Patna, Bihar, India • Corporate ERP Certified Voucher
                </p>
              </div>

              <div className="mt-4 bg-slate-900 py-1.5 text-center text-xs font-extrabold uppercase tracking-widest text-white">
                CONTRACTOR RUNNING ACCOUNT (RA) BILL &amp; PAYMENT CERTIFICATE
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-slate-300 p-4 text-xs">
                <div className="space-y-1.5">
                  <div>
                    <span className="font-bold text-slate-500">RA Bill Number: </span>
                    <span className="font-extrabold text-slate-900">
                      {printRA.ra_number}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Bill Date: </span>
                    <span className="font-semibold">
                      {formatDateIN(printRA.bill_date)}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Project / Site: </span>
                    <span className="font-bold">{printRA.project_name}</span>
                  </div>
                </div>

                <div className="space-y-1.5 border-l border-slate-200 pl-4">
                  <div>
                    <span className="font-bold text-slate-500">Sub-Contractor: </span>
                    <span className="font-extrabold text-slate-900">
                      {printRA.contractor_name}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Certification Status: </span>
                    <span className="font-bold text-emerald-700">{printRA.status}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Payment Status: </span>
                    <span className="font-bold">
                      {printRA.payment_status}
                      {printRA.payment_ref
                        ? ` (${printRA.payment_mode} - ${printRA.payment_ref})`
                        : ""}
                    </span>
                  </div>
                </div>
              </div>

              <table className="mt-6 w-full border-collapse border border-slate-400 text-sm">
                <thead>
                  <tr className="bg-slate-100 text-xs font-bold uppercase text-slate-800">
                    <th className="border border-slate-400 px-3 py-2 text-left">S.No</th>
                    <th className="border border-slate-400 px-3 py-2 text-left">
                      Billing Abstract &amp; Statutory Deductions
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-right">
                      Amount (INR)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 px-3 py-2.5">1</td>
                    <td className="border border-slate-400 px-3 py-2.5 font-semibold">
                      Gross Value of Certified Work Done (BOQ / DPR Sync)
                    </td>
                    <td className="border border-slate-400 px-3 py-2.5 text-right font-bold">
                      {formatINR(printRA.gross_amount)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 px-3 py-2.5">2</td>
                    <td className="border border-slate-400 px-3 py-2.5">
                      Add: Applicable GST
                    </td>
                    <td className="border border-slate-400 px-3 py-2.5 text-right font-semibold text-slate-800">
                      + {formatINR(printRA.gst_amount)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 px-3 py-2.5">3</td>
                    <td className="border border-slate-400 px-3 py-2.5 text-rose-800">
                      Less: Income Tax TDS Deduction (Sec 194C)
                    </td>
                    <td className="border border-slate-400 px-3 py-2.5 text-right font-semibold text-rose-800">
                      - {formatINR(printRA.tds_amount)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 px-3 py-2.5">4</td>
                    <td className="border border-slate-400 px-3 py-2.5 text-amber-800">
                      Less: Security / Retention Money Deducted
                    </td>
                    <td className="border border-slate-400 px-3 py-2.5 text-right font-semibold text-amber-800">
                      - {formatINR(printRA.retention_amount)}
                    </td>
                  </tr>
                  <tr className="bg-slate-100 text-base font-extrabold">
                    <td colSpan={2} className="border border-slate-400 px-3 py-3 text-right">
                      NET PAYABLE AMOUNT CERTIFIED
                    </td>
                    <td className="border border-slate-400 px-3 py-3 text-right text-slate-950">
                      {formatINR(printRA.net_payable)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <p className="mt-5 text-xs leading-relaxed text-slate-600">
                Certified that the quantities billed above have been physically verified on
                site against approved BOQ/DPR measurements and quality standards of{" "}
                <strong>UNIVERSAL ENGICON PVT LTD</strong>.
              </p>

              <div className="mt-16 grid grid-cols-3 gap-6 text-center text-xs">
                <div className="border-t border-slate-500 pt-2">
                  <div className="font-bold text-slate-900">Site / Billing Engineer</div>
                  <div className="text-slate-500">Measurement &amp; DPR Verified</div>
                </div>
                <div className="border-t border-slate-500 pt-2">
                  <div className="font-bold text-slate-900">Accounts &amp; Finance</div>
                  <div className="text-slate-500">Tax &amp; Ledger Checked</div>
                </div>
                <div className="border-t border-slate-500 pt-2">
                  <div className="font-bold text-slate-900">Managing Director</div>
                  <div className="text-slate-500">UNIVERSAL ENGICON PVT LTD</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}