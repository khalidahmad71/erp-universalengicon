import { NextResponse } from "next/server";

export interface RuleEvaluationInput {
  businessModel: "COMMON" | "CONTRACTOR" | "REAL_ESTATE" | "EPC";
  transactionType:
    | "RA_BILL"
    | "CUSTOMER_RECEIPT"
    | "VENDOR_INVOICE"
    | "EPC_BILLING"
    | "REVENUE_RUN";
  transactionDate: string;
  companyCode?: string;
  projectId?: string;
  siteId?: string;
  debitAmount: number;
  creditAmount: number;
  hasApprovedMB?: boolean;
  poQty?: number;
  grnQty?: number;
  invoiceQty?: number;
  isReraProject?: boolean;
  reraEscrowPercent?: number;
  periodStatus?: "OPEN" | "SOFT_CLOSED" | "CLOSED";
  entityType?: "INDIVIDUAL" | "HUF" | "COMPANY" | "FIRM" | "LLP";
  grossAmount?: number;
}

export async function POST(req: Request) {
  try {
    const body: RuleEvaluationInput = await req.json();
    const results: Array<{
      ruleCode: string;
      ruleName: string;
      category: string;
      status: "ALLOW" | "WARNING" | "APPROVAL" | "BLOCK";
      message: string;
      accountingImpact?: string;
    }> = [];

    // 1. COM-ACC-003: Financial Period Lock
    if (body.periodStatus && body.periodStatus !== "OPEN") {
      results.push({
        ruleCode: "COM-ACC-003",
        ruleName: "Closed Financial Period Lock",
        category: "VALIDATION",
        status: "BLOCK",
        message: `Posting blocked: Financial period status is ${body.periodStatus}.`,
      });
    } else {
      results.push({
        ruleCode: "COM-ACC-003",
        ruleName: "Closed Financial Period Lock",
        category: "VALIDATION",
        status: "ALLOW",
        message: "Financial period is OPEN for posting.",
      });
    }

    // 2. COM-ACC-005: Double Entry Balance Check
    const debit = Number(body.debitAmount || 0);
    const credit = Number(body.creditAmount || 0);
    if (debit <= 0 || Math.abs(debit - credit) > 0.0001) {
      results.push({
        ruleCode: "COM-ACC-005",
        ruleName: "Double Entry Debit = Credit Check",
        category: "VALIDATION",
        status: "BLOCK",
        message: `Unbalanced entry: Debit (₹${debit.toLocaleString("en-IN")}) ≠ Credit (₹${credit.toLocaleString("en-IN")}).`,
      });
    } else {
      results.push({
        ruleCode: "COM-ACC-005",
        ruleName: "Double Entry Debit = Credit Check",
        category: "VALIDATION",
        status: "ALLOW",
        message: `Balanced voucher (₹${debit.toLocaleString("en-IN")}).`,
      });
    }

    // 3. CON-001 / Project Mapping
    if (!body.projectId || !body.projectId.trim()) {
      results.push({
        ruleCode: "CON-001",
        ruleName: "Project Dimension Mandatory",
        category: "VALIDATION",
        status: "BLOCK",
        message: "Project mapping is mandatory for operational transactions.",
      });
    }

    // 4. Contractor RA Bill Rules (CON-007, CON-010, TDS Section 393)
    if (body.transactionType === "RA_BILL") {
      if (!body.hasApprovedMB) {
        results.push({
          ruleCode: "CON-007",
          ruleName: "Approved Measurement Book Mandatory",
          category: "VALIDATION",
          status: "BLOCK",
          message: "RA Bill blocked: Approved Measurement Book (MB) reference missing.",
        });
      } else {
        results.push({
          ruleCode: "CON-007",
          ruleName: "Approved Measurement Book Mandatory",
          category: "VALIDATION",
          status: "ALLOW",
          message: "Verified against approved Measurement Book.",
        });
      }

      const gross = Number(body.grossAmount || debit);
      const retention = Math.round(gross * 0.05 * 100) / 100;
      const tdsRate =
        body.entityType === "INDIVIDUAL" || body.entityType === "HUF" ? 0.01 : 0.02;
      const tds = gross >= 30000 ? Math.round(gross * tdsRate * 100) / 100 : 0;

      results.push({
        ruleCode: "CON-010 / TAX-393",
        ruleName: "Retention (5%) & Income-tax Act 2025 Sec 393 TDS",
        category: "ACCOUNTING & TAX",
        status: "APPROVAL",
        message: `Auto-computed Retention: ₹${retention.toLocaleString("en-IN")} | Sec 393 TDS (${tdsRate * 100}%): ₹${tds.toLocaleString("en-IN")}. Routed for QS/Finance Approval.`,
        accountingImpact: `Dr Project WIP ₹${gross.toLocaleString("en-IN")} | Cr Retention ₹${retention.toLocaleString("en-IN")} | Cr TDS Payable ₹${tds.toLocaleString("en-IN")} | Cr Contractor Payable ₹${(gross - retention - tds).toLocaleString("en-IN")}`,
      });
    }

    // 5. Real Estate RERA 70/30 Rule (REA-017)
    if (body.transactionType === "CUSTOMER_RECEIPT" && body.isReraProject) {
      const escrowPct = Number(body.reraEscrowPercent ?? 70);
      if (escrowPct < 70) {
        results.push({
          ruleCode: "REA-017",
          ruleName: "RERA Section 4(2)(l)(D) 70% Separate Account",
          category: "ACCOUNTING",
          status: "BLOCK",
          message: `Statutory Violation: RERA Separate Account allocation (${escrowPct}%) cannot be less than 70%.`,
        });
      } else {
        const reraAmt = Math.round(debit * 0.7 * 100) / 100;
        const opAmt = Math.round((debit - reraAmt) * 100) / 100;
        results.push({
          ruleCode: "REA-017",
          ruleName: "RERA Section 4(2)(l)(D) 70% Separate Account",
          category: "ACCOUNTING",
          status: "ALLOW",
          message: `70% RERA Separate Account: ₹${reraAmt.toLocaleString("en-IN")} | 30% Operating Account: ₹${opAmt.toLocaleString("en-IN")}.`,
          accountingImpact: `Dr RERA 70% Bank ₹${reraAmt.toLocaleString("en-IN")} & Dr Operating 30% Bank ₹${opAmt.toLocaleString("en-IN")} | Cr Customer Booking Advance ₹${debit.toLocaleString("en-IN")}`,
        });
      }
    }

    // 6. Procurement 3-Way Matching (MAT-007)
    if (body.transactionType === "VENDOR_INVOICE") {
      const po = Number(body.poQty || 0);
      const grn = Number(body.grnQty || 0);
      const inv = Number(body.invoiceQty || 0);

      if (inv > grn || inv > po) {
        results.push({
          ruleCode: "MAT-007",
          ruleName: "Three-Way Matching (PO vs GRN vs Invoice)",
          category: "VALIDATION",
          status: "BLOCK",
          message: `3-Way Match Failed: Invoice Qty (${inv}) exceeds GRN Qty (${grn}) / PO Qty (${po}).`,
        });
      } else {
        results.push({
          ruleCode: "MAT-007",
          ruleName: "Three-Way Matching (PO vs GRN vs Invoice)",
          category: "VALIDATION",
          status: "ALLOW",
          message: `3-Way Match Passed (PO: ${po}, GRN: ${grn}, Invoice: ${inv}).`,
        });
      }
    }

    const overallDecision = results.some((r) => r.status === "BLOCK")
      ? "BLOCK"
      : results.some((r) => r.status === "APPROVAL")
      ? "APPROVAL"
      : results.some((r) => r.status === "WARNING")
      ? "WARNING"
      : "ALLOW";

    return NextResponse.json({
      success: true,
      overallDecision,
      evaluatedAt: new Date().toISOString(),
      results,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Rule engine evaluation failed" },
      { status: 500 }
    );
  }
}
