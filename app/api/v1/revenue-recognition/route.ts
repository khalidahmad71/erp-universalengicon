import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === "COMPUTE_IND_AS_115") {
      const contractValue = Number(body.contractValue || 0);
      const approvedVariation = Number(body.approvedVariation || 0);
      const totalTransactionPrice = contractValue + approvedVariation;

      const estimatedTotalCost = Number(body.estimatedTotalCost || 0);
      const actualCostIncurred = Number(body.actualCostIncurred || 0);
      const ineligibleAdvanceOrStock = Number(body.ineligibleAdvanceOrStock || 0);
      const previouslyRecognized = Number(body.previouslyRecognized || 0);
      const totalBilledToDate = Number(body.totalBilledToDate || 0);

      if (totalTransactionPrice <= 0 || estimatedTotalCost <= 0) {
        return NextResponse.json(
          { success: false, error: "Transaction Price aur Estimated Total Cost 0 se zyada hona chahiye." },
          { status: 400 }
        );
      }

      const eligibleCostToDate = Math.max(0, actualCostIncurred - ineligibleAdvanceOrStock);
      const rawProgress = (eligibleCostToDate / estimatedTotalCost) * 100;
      const progressPercent = Math.min(100, Math.round(rawProgress * 10000) / 10000);

      const cumulativeRevenue = Math.round((totalTransactionPrice * progressPercent) / 100 * 100) / 100;
      const currentPeriodRevenue = Math.round((cumulativeRevenue - previouslyRecognized) * 100) / 100;

      // Contract Asset (Unbilled) vs Contract Liability (Advance/Over-billed)
      const netContractPosition = Math.round((cumulativeRevenue - totalBilledToDate) * 100) / 100;
      const contractAsset = netContractPosition > 0 ? netContractPosition : 0;
      const contractLiability = netContractPosition < 0 ? Math.abs(netContractPosition) : 0;

      // Expected Contract Loss Check (Onerous Contract Provision)
      const expectedLoss =
        estimatedTotalCost > totalTransactionPrice
          ? Math.round((estimatedTotalCost - totalTransactionPrice) * 100) / 100
          : 0;

      return NextResponse.json({
        success: true,
        calculation: {
          totalTransactionPrice,
          eligibleCostToDate,
          costToComplete: Math.max(0, estimatedTotalCost - eligibleCostToDate),
          progressPercent,
          cumulativeRevenue,
          previouslyRecognized,
          currentPeriodRevenue,
          contractAsset,
          contractLiability,
          expectedLoss,
          journalEntry:
            currentPeriodRevenue >= 0
              ? `Dr Unbilled Receivable / Contract Asset ₹${currentPeriodRevenue.toLocaleString("en-IN")} | Cr Contract / RE Revenue ₹${currentPeriodRevenue.toLocaleString("en-IN")}`
              : `Dr Contract / RE Revenue ₹${Math.abs(currentPeriodRevenue).toLocaleString("en-IN")} | Cr Contract Liability ₹${Math.abs(currentPeriodRevenue).toLocaleString("en-IN")}`,
        },
      });
    }

    if (action === "VALIDATE_RERA_WITHDRAWAL") {
      const totalRera70Deposited = Number(body.totalRera70Deposited || 0);
      const alreadyWithdrawn = Number(body.alreadyWithdrawn || 0);
      const requestedWithdrawal = Number(body.requestedWithdrawal || 0);
      const certifiedCompletionPct = Number(body.certifiedCompletionPct || 0);

      const engCert = (body.engineerCertNo || "").trim();
      const archCert = (body.architectCertNo || "").trim();
      const caCert = (body.caCertNo || "").trim();

      const missingCerts: string[] = [];
      if (!engCert) missingCerts.push("Site Engineer Certificate");
      if (!archCert) missingCerts.push("Project Architect Certificate");
      if (!caCert) missingCerts.push("Chartered Accountant (Form-3) Certificate");

      if (missingCerts.length > 0) {
        return NextResponse.json({
          success: false,
          status: "BLOCK",
          error: `REA-018 BLOCKED: RERA 70% Escrow withdrawal ke liye mandatory certificates missing hain — ${missingCerts.join(", ")}.`,
        });
      }

      // Proportionate withdrawal cap based on certified project completion %
      const maxPermissibleCumulative =
        Math.round(((totalRera70Deposited * certifiedCompletionPct) / 100) * 100) / 100;
      const availableBalance = Math.max(0, maxPermissibleCumulative - alreadyWithdrawn);

      if (requestedWithdrawal <= 0 || requestedWithdrawal > availableBalance) {
        return NextResponse.json({
          success: false,
          status: "BLOCK",
          error: `REA-018 CAP EXCEEDED: Certified completion (${certifiedCompletionPct}%) ke anusar maximum available withdrawal ₹${availableBalance.toLocaleString("en-IN")} hai.`,
        });
      }

      return NextResponse.json({
        success: true,
        status: "APPROVED_FOR_TREASURY",
        availableBalanceAfter: availableBalance - requestedWithdrawal,
        journalEntry: `Dr Construction / Land Cost Vendor Payable ₹${requestedWithdrawal.toLocaleString("en-IN")} | Cr RERA Designated Separate Account (70%) ₹${requestedWithdrawal.toLocaleString("en-IN")}`,
      });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Server error" },
      { status: 500 }
    );
  }
}
