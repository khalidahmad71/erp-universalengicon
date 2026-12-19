import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireRole } from "@/lib/session";

export interface PayrollInputItem {
  employeeCode: string;
  employeeName: string;
  designation: string;
  department: string;
  projectSite: string;
  costAllocation: "PROJECT_WIP" | "HO_OVERHEAD";
  daysWorked: number;
  totalDays: number;
  monthlyBasic: number;
  monthlyHra: number;
  monthlySiteAllowance: number;
  pfApplicable: boolean;
  esicApplicable: boolean;
  stateCode: "BR" | "WB" | "JH" | "UP" | "DL";
  monthlyTdsSec392: number;
  advanceRecovery: number;
}

function computeProfessionalTax(stateCode: string, gross: number): number {
  if (stateCode === "DL" || stateCode === "UP") return 0; // No PT in Delhi / UP
  if (stateCode === "BR") {
    // Bihar Professional Tax Slab (Annualized > ₹3L => ₹2,500/yr ≈ ₹208/mo)
    const annual = gross * 12;
    if (annual <= 300000) return 0;
    if (annual <= 500000) return 83;
    if (annual <= 1000000) return 167;
    return 208;
  }
  if (stateCode === "WB" || stateCode === "JH") {
    if (gross <= 10000) return 0;
    if (gross <= 15000) return 110;
    if (gross <= 25000) return 130;
    if (gross <= 40000) return 150;
    return 200;
  }
  return 0;
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["HR_MANAGER", "FINANCE_HEAD", "ACCOUNTANT"]);
  if (auth instanceof Response) return auth;

  try {
    const { payrollMonth, items, postToLedger } = (await req.json()) as {
      payrollMonth: string;
      items: PayrollInputItem[];
      postToLedger: boolean;
    };

    if (!payrollMonth || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Payroll month aur kam se kam 1 employee record zaroori hai." },
        { status: 400 }
      );
    }

    const computedRows = items.map((emp) => {
      const ratio = emp.totalDays > 0 ? Math.min(1, Math.max(0, emp.daysWorked / emp.totalDays)) : 1;
      const basic = Math.round(emp.monthlyBasic * ratio);
      const hra = Math.round(emp.monthlyHra * ratio);
      const siteAllowance = Math.round(emp.monthlySiteAllowance * ratio);
      const grossEarnings = basic + hra + siteAllowance;

      // EPF: 12% Employee, 13% Employer (capped on ₹15,000 basic wage ceiling if applicable)
      const pfWage = Math.min(basic, 15000);
      const epfEmployee = emp.pfApplicable ? Math.round(pfWage * 0.12) : 0;
      const epfEmployer = emp.pfApplicable ? Math.round(pfWage * 0.13) : 0;

      // ESIC: Applicable if Gross <= ₹21,000 (0.75% Employee, 3.25% Employer)
      const isEsicEligible = emp.esicApplicable && grossEarnings <= 21000;
      const esicEmployee = isEsicEligible ? Math.ceil(grossEarnings * 0.0075) : 0;
      const esicEmployer = isEsicEligible ? Math.ceil(grossEarnings * 0.0325) : 0;

      const professionalTax = computeProfessionalTax(emp.stateCode, grossEarnings);
      const tdsSec392 = Math.round(emp.monthlyTdsSec392 || 0);
      const advanceRecovery = Math.round(emp.advanceRecovery || 0);

      const totalDeductions =
        epfEmployee + esicEmployee + professionalTax + tdsSec392 + advanceRecovery;
      const netPayable = Math.max(0, grossEarnings - totalDeductions);

      return {
        ...emp,
        basic,
        hra,
        siteAllowance,
        grossEarnings,
        epfEmployee,
        epfEmployer,
        esicEmployee,
        esicEmployer,
        professionalTax,
        tdsSec392,
        advanceRecovery,
        totalDeductions,
        netPayable,
      };
    });

    const summary = computedRows.reduce(
      (acc, r) => {
        acc.totalGross += r.grossEarnings;
        acc.totalEmployerContrib += r.epfEmployer + r.esicEmployer;
        acc.totalEpfPayable += r.epfEmployee + r.epfEmployer;
        acc.totalEsicPayable += r.esicEmployee + r.esicEmployer;
        acc.totalPtPayable += r.professionalTax;
        acc.totalTdsPayable += r.tdsSec392;
        acc.totalAdvanceRecovered += r.advanceRecovery;
        acc.totalNetSalaryPayable += r.netPayable;
        if (r.costAllocation === "PROJECT_WIP") {
          acc.wipCost += r.grossEarnings + r.epfEmployer + r.esicEmployer;
        } else {
          acc.hoOverheadCost += r.grossEarnings + r.epfEmployer + r.esicEmployer;
        }
        return acc;
      },
      {
        totalGross: 0,
        totalEmployerContrib: 0,
        totalEpfPayable: 0,
        totalEsicPayable: 0,
        totalPtPayable: 0,
        totalTdsPayable: 0,
        totalAdvanceRecovered: 0,
        totalNetSalaryPayable: 0,
        wipCost: 0,
        hoOverheadCost: 0,
      }
    );

    const voucherNo = `JV-PAY-${payrollMonth.replace("-", "")}-${Math.floor(100 + Math.random() * 899)}`;

    if (postToLedger) {
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } }
      );

      // Upsert Payroll Register Rows
      const upsertPayload = computedRows.map((r) => ({
        payroll_month: payrollMonth,
        employee_code: r.employeeCode,
        employee_name: r.employeeName,
        designation: r.designation,
        department: r.department,
        project_site: r.projectSite,
        cost_allocation: r.costAllocation,
        days_worked: r.daysWorked,
        total_days: r.totalDays,
        basic_salary: r.basic,
        hra: r.hra,
        site_allowance: r.siteAllowance,
        gross_earnings: r.grossEarnings,
        epf_employee: r.epfEmployee,
        epf_employer: r.epfEmployer,
        esic_employee: r.esicEmployee,
        esic_employer: r.esicEmployer,
        professional_tax: r.professionalTax,
        tds_sec392: r.tdsSec392,
        advance_recovery: r.advanceRecovery,
        net_payable: r.netPayable,
        payment_status: "POSTED_TO_LEDGER",
        voucher_no: voucherNo,
      }));

      await supabaseAdmin
        .from("corporate_hr_payroll")
        .upsert(upsertPayload, { onConflict: "payroll_month,employee_code" });

      // Post Double-Entry Lines to finance_ledger
      const entryDate = new Date().toISOString().slice(0, 10);
      const ledgerLines: any[] = [];

      if (summary.wipCost > 0) {
        ledgerLines.push({
          voucher_type: "PAYROLL_JV",
          voucher_no: voucherNo,
          entry_date: entryDate,
          account_head: "Direct Site Salaries & Wages (Project WIP)",
          debit: summary.wipCost,
          credit: 0,
          narration: `Payroll ${payrollMonth} Site Staff Cost (Gross + Employer PF/ESIC)`,
        });
      }
      if (summary.hoOverheadCost > 0) {
        ledgerLines.push({
          voucher_type: "PAYROLL_JV",
          voucher_no: voucherNo,
          entry_date: entryDate,
          account_head: "Head Office Salaries & Benefits (Indirect Overhead)",
          debit: summary.hoOverheadCost,
          credit: 0,
          narration: `Payroll ${payrollMonth} Patna HO Staff Cost`,
        });
      }
      if (summary.totalNetSalaryPayable > 0) {
        ledgerLines.push({
          voucher_type: "PAYROLL_JV",
          voucher_no: voucherNo,
          entry_date: entryDate,
          account_head: "Net Salary Payable",
          debit: 0,
          credit: summary.totalNetSalaryPayable,
          narration: `Net Salary Payable for ${payrollMonth}`,
        });
      }
      if (summary.totalEpfPayable > 0) {
        ledgerLines.push({
          voucher_type: "PAYROLL_JV",
          voucher_no: voucherNo,
          entry_date: entryDate,
          account_head: "EPF Statutory Payable (EE 12% + ER 13%)",
          debit: 0,
          credit: summary.totalEpfPayable,
          narration: `EPF Challan Liability for ${payrollMonth}`,
        });
      }
      if (summary.totalEsicPayable > 0) {
        ledgerLines.push({
          voucher_type: "PAYROLL_JV",
          voucher_no: voucherNo,
          entry_date: entryDate,
          account_head: "ESIC Statutory Payable (EE 0.75% + ER 3.25%)",
          debit: 0,
          credit: summary.totalEsicPayable,
          narration: `ESIC Liability for ${payrollMonth}`,
        });
      }
      if (summary.totalPtPayable > 0) {
        ledgerLines.push({
          voucher_type: "PAYROLL_JV",
          voucher_no: voucherNo,
          entry_date: entryDate,
          account_head: "Professional Tax Payable",
          debit: 0,
          credit: summary.totalPtPayable,
          narration: `State PT Liability for ${payrollMonth}`,
        });
      }
      if (summary.totalTdsPayable > 0) {
        ledgerLines.push({
          voucher_type: "PAYROLL_JV",
          voucher_no: voucherNo,
          entry_date: entryDate,
          account_head: "Salary TDS Payable (Sec 392)",
          debit: 0,
          credit: summary.totalTdsPayable,
          narration: `Income-tax Act 2025 Sec 392 Salary TDS for ${payrollMonth}`,
        });
      }
      if (summary.totalAdvanceRecovered > 0) {
        ledgerLines.push({
          voucher_type: "PAYROLL_JV",
          voucher_no: voucherNo,
          entry_date: entryDate,
          account_head: "Staff Salary Advance (Recovered)",
          debit: 0,
          credit: summary.totalAdvanceRecovered,
          narration: `Staff Advance Recovery for ${payrollMonth}`,
        });
      }

      if (ledgerLines.length > 0) {
        const { error: ledErr } = await supabaseAdmin
          .from("finance_ledger")
          .insert(ledgerLines);
        if (ledErr) {
          return NextResponse.json(
            { success: false, error: `Finance Ledger Error: ${ledErr.message}` },
            { status: 400 }
          );
        }
      }
    }

    return NextResponse.json({
      success: true,
      posted: postToLedger,
      voucherNo,
      summary,
      rows: computedRows,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Payroll engine error" },
      { status: 500 }
    );
  }
}
