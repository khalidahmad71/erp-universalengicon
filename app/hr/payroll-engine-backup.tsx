'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Calculator,
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  Send,
  Plus,
  Trash2,
  UserPlus,
  Building2,
  X,
} from 'lucide-react';

const CONSTRUCTION_DESIGNATIONS = [
  'Project Director',
  'Construction Manager',
  'Project Manager (Civil)',
  'Assistant Project Manager (APM)',
  'Senior Civil Site Engineer',
  'Junior Civil Site Engineer',
  'Electrical Engineer',
  'MEP / Plumbing Engineer',
  'QS / Billing Engineer',
  'QA / QC Engineer',
  'Safety Officer (EHS)',
  'Site Supervisor',
  'General Foreman',
  'Land & RERA Liaison Officer',
  'Central Store Keeper',
  'Purchase Officer',
  'Senior GST & Project Accountant',
  'Real Estate Sales Manager',
  'HR & Admin Executive',
];

interface StaffPayrollRow {
  employeeCode: string;
  employeeName: string;
  designation: string;
  department: string;
  projectSite: string;
  costAllocation: 'PROJECT_WIP' | 'HO_OVERHEAD';
  daysWorked: number;
  totalDays: number;
  monthlyBasic: number;
  monthlyHra: number;
  monthlySiteAllowance: number;
  pfApplicable: boolean;
  esicApplicable: boolean;
  stateCode: 'BR' | 'WB' | 'JH' | 'UP' | 'DL';
  monthlyTdsSec392: number;
  advanceRecovery: number;
}

const DEFAULT_STAFF: StaffPayrollRow[] = [
  {
    employeeCode: 'UEPL-ENG-001',
    employeeName: 'Er. Rakesh Verma',
    designation: 'Senior Project Manager',
    department: 'Civil Execution',
    projectSite: 'PAT-SITE-01',
    costAllocation: 'PROJECT_WIP',
    daysWorked: 30,
    totalDays: 30,
    monthlyBasic: 45000,
    monthlyHra: 18000,
    monthlySiteAllowance: 12000,
    pfApplicable: true,
    esicApplicable: false,
    stateCode: 'BR',
    monthlyTdsSec392: 3500,
    advanceRecovery: 5000,
  },
  {
    employeeCode: 'UEPL-STR-002',
    employeeName: 'Santosh Kumar Singh',
    designation: 'Central Store Keeper',
    department: 'Stores & Inventory',
    projectSite: 'PAT-SITE-01',
    costAllocation: 'PROJECT_WIP',
    daysWorked: 28,
    totalDays: 30,
    monthlyBasic: 12000,
    monthlyHra: 4500,
    monthlySiteAllowance: 2500,
    pfApplicable: true,
    esicApplicable: true,
    stateCode: 'BR',
    monthlyTdsSec392: 0,
    advanceRecovery: 1000,
  },
  {
    employeeCode: 'UEPL-ACC-003',
    employeeName: 'Priya Kumari',
    designation: 'Senior GST & Project Accountant',
    department: 'Finance & Accounts',
    projectSite: 'PAT-HQ',
    costAllocation: 'HO_OVERHEAD',
    daysWorked: 30,
    totalDays: 30,
    monthlyBasic: 28000,
    monthlyHra: 11200,
    monthlySiteAllowance: 4800,
    pfApplicable: true,
    esicApplicable: false,
    stateCode: 'BR',
    monthlyTdsSec392: 800,
    advanceRecovery: 0,
  },
];

export default function HRAndPayrollEnginePage() {
  const [payrollMonth, setPayrollMonth] = useState('2026-12');
  const [staffList, setStaffList] = useState<StaffPayrollRow[]>(DEFAULT_STAFF);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [payslipRow, setPayslipRow] = useState<any>(null);

  const handleAddStaff = () => {
    const nextIdx = staffList.length + 1;
    setStaffList([
      ...staffList,
      {
        employeeCode: `UEPL-STF-00${nextIdx}`,
        employeeName: '',
        designation: 'Site Engineer',
        department: 'Civil Execution',
        projectSite: 'PAT-SITE-01',
        costAllocation: 'PROJECT_WIP',
        daysWorked: 30,
        totalDays: 30,
        monthlyBasic: 20000,
        monthlyHra: 8000,
        monthlySiteAllowance: 4000,
        pfApplicable: true,
        esicApplicable: false,
        stateCode: 'BR',
        monthlyTdsSec392: 0,
        advanceRecovery: 0,
      },
    ]);
  };

  const updateRow = (idx: number, field: keyof StaffPayrollRow, value: any) => {
    const copy = [...staffList];
    copy[idx] = { ...copy[idx], [field]: value };
    setStaffList(copy);
  };

  const removeRow = (idx: number) => {
    setStaffList(staffList.filter((_, i) => i !== idx));
  };

  const runPayroll = async (postToLedger: boolean) => {
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const validItems = staffList.filter((s) => s.employeeName.trim() !== '');
    if (validItems.length === 0) {
      setLoading(false);
      setErrorMsg('Kam se kam ek employee ka naam enter karein.');
      return;
    }

    try {
      const res = await fetch('/api/v1/payroll/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payrollMonth,
          items: validItems,
          postToLedger,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Payroll calculation failed');
      } else {
        setResult(data);
        if (postToLedger) {
          setSuccessMsg(
            `Payroll Posted! Journal Voucher ${data.voucherNo} successfully finance_ledger mein post ho gaya hai.`
          );
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-indigo-900 text-white rounded-xl shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
              HR &amp; Statutory Payroll Engine
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • EPF (12%+13%) • ESIC (0.75%+3.25%) • State PT • Sec 392 TDS • Auto GL Posting
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/hr-provisioning"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs md:text-sm font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100"
          >
            <UserPlus className="w-4 h-4" />
            HR → IT Login Provisioning
          </Link>

          <input
            type="month"
            value={payrollMonth}
            onChange={(e) => setPayrollMonth(e.target.value)}
            className="px-3 py-2 text-sm font-bold border border-slate-300 rounded-lg bg-white"
          />

          <button
            type="button"
            onClick={handleAddStaff}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs md:text-sm font-bold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
          >
            <Plus className="w-4 h-4" />
            Add Staff
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Attendance & Salary Input Sheet */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden mb-6">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold uppercase text-slate-800">
              Monthly Attendance, Allowances &amp; Deduction Register ({payrollMonth})
            </h2>
            <p className="text-xs text-slate-500">
              Site staff cost seedha <strong>Project WIP</strong> mein aur HO staff cost{' '}
              <strong>HO Overhead</strong> mein allocate hoga
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => runPayroll(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs md:text-sm font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-lg shadow-sm"
            >
              <Calculator className="w-4 h-4" />
              Preview Salary &amp; Deductions
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => runPayroll(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs md:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-sm"
            >
              <Send className="w-4 h-4" />
              Post Payroll to Finance Ledger
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                <th className="py-3 px-3">Emp Code &amp; Name</th>
                <th className="py-3 px-3">Site &amp; Cost Head</th>
                <th className="py-3 px-3">Days</th>
                <th className="py-3 px-3">Basic (₹)</th>
                <th className="py-3 px-3">HRA (₹)</th>
                <th className="py-3 px-3">Site Allow (₹)</th>
                <th className="py-3 px-3">PF / ESIC / State</th>
                <th className="py-3 px-3">TDS 392 (₹)</th>
                <th className="py-3 px-3">Adv Rec (₹)</th>
                <th className="py-3 px-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {staffList.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 space-y-1">
                    <input
                      type="text"
                      value={row.employeeCode}
                      onChange={(e) => updateRow(idx, 'employeeCode', e.target.value)}
                      className="w-28 px-2 py-1 border border-slate-300 rounded font-mono font-bold"
                    />
                    <input
                      type="text"
                      value={row.employeeName}
                      placeholder="Employee Name"
                      onChange={(e) => updateRow(idx, 'employeeName', e.target.value)}
                      className="w-44 block px-2 py-1 border border-slate-300 rounded font-semibold"
                    />
                    <select
                      value={row.designation}
                      onChange={(e) => updateRow(idx, 'designation', e.target.value)}
                      className="w-44 block px-2 py-1 border border-slate-300 rounded bg-slate-50 text-[11px] font-medium"
                    >
                      {CONSTRUCTION_DESIGNATIONS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-3 space-y-1">
                    <input
                      type="text"
                      value={row.projectSite}
                      onChange={(e) => updateRow(idx, 'projectSite', e.target.value)}
                      className="w-28 px-2 py-1 border border-slate-300 rounded font-mono"
                    />
                    <select
                      value={row.costAllocation}
                      onChange={(e) =>
                        updateRow(idx, 'costAllocation', e.target.value as any)
                      }
                      className="w-32 block px-2 py-1 border border-slate-300 rounded bg-white"
                    >
                      <option value="PROJECT_WIP">Project WIP</option>
                      <option value="HO_OVERHEAD">HO Overhead</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      max={31}
                      value={row.daysWorked}
                      onChange={(e) => updateRow(idx, 'daysWorked', Number(e.target.value))}
                      className="w-14 px-2 py-1 border border-slate-300 rounded font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      value={row.monthlyBasic}
                      onChange={(e) => updateRow(idx, 'monthlyBasic', Number(e.target.value))}
                      className="w-24 px-2 py-1 border border-slate-300 rounded font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      value={row.monthlyHra}
                      onChange={(e) => updateRow(idx, 'monthlyHra', Number(e.target.value))}
                      className="w-20 px-2 py-1 border border-slate-300 rounded font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      value={row.monthlySiteAllowance}
                      onChange={(e) =>
                        updateRow(idx, 'monthlySiteAllowance', Number(e.target.value))
                      }
                      className="w-20 px-2 py-1 border border-slate-300 rounded font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-3 space-y-1">
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={row.pfApplicable}
                          onChange={(e) => updateRow(idx, 'pfApplicable', e.target.checked)}
                        />
                        PF
                      </label>
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={row.esicApplicable}
                          onChange={(e) =>
                            updateRow(idx, 'esicApplicable', e.target.checked)
                          }
                        />
                        ESIC
                      </label>
                    </div>
                    <select
                      value={row.stateCode}
                      onChange={(e) => updateRow(idx, 'stateCode', e.target.value as any)}
                      className="w-24 px-1.5 py-0.5 border border-slate-300 rounded bg-white"
                    >
                      <option value="BR">Bihar (PT)</option>
                      <option value="WB">WB (PT)</option>
                      <option value="JH">Jharkhand</option>
                      <option value="UP">UP (Nil)</option>
                      <option value="DL">Delhi (Nil)</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      value={row.monthlyTdsSec392}
                      onChange={(e) =>
                        updateRow(idx, 'monthlyTdsSec392', Number(e.target.value))
                      }
                      className="w-20 px-2 py-1 border border-slate-300 rounded font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      value={row.advanceRecovery}
                      onChange={(e) =>
                        updateRow(idx, 'advanceRecovery', Number(e.target.value))
                      }
                      className="w-20 px-2 py-1 border border-slate-300 rounded font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Computed Statutory Register & Ledger Summary */}
      {result && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs font-bold uppercase text-slate-500">Gross Earnings</div>
              <div className="text-xl font-extrabold text-slate-900 mt-1">
                ₹{result.summary.totalGross.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-sm">
              <div className="text-xs font-bold uppercase text-indigo-700">
                Total EPF (EE+ER)
              </div>
              <div className="text-xl font-extrabold text-indigo-950 mt-1">
                ₹{result.summary.totalEpfPayable.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-sky-200 shadow-sm">
              <div className="text-xs font-bold uppercase text-sky-700">
                ESIC + State PT
              </div>
              <div className="text-xl font-extrabold text-sky-950 mt-1">
                ₹
                {(
                  result.summary.totalEsicPayable + result.summary.totalPtPayable
                ).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-sm">
              <div className="text-xs font-bold uppercase text-amber-700">
                TDS 392 + Adv Rec
              </div>
              <div className="text-xl font-extrabold text-amber-950 mt-1">
                ₹
                {(
                  result.summary.totalTdsPayable + result.summary.totalAdvanceRecovered
                ).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-emerald-300 shadow-sm">
              <div className="text-xs font-bold uppercase text-emerald-700">
                Net Bank Payout
              </div>
              <div className="text-xl font-extrabold text-emerald-900 mt-1">
                ₹{result.summary.totalNetSalaryPayable.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase text-slate-900">
                Processed Payroll Sheet &amp; Statutory Breakup ({result.voucherNo})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Gross</th>
                    <th className="py-3 px-4">EPF (EE/ER)</th>
                    <th className="py-3 px-4">ESIC (EE/ER)</th>
                    <th className="py-3 px-4">PT</th>
                    <th className="py-3 px-4">TDS 392</th>
                    <th className="py-3 px-4">Adv Rec</th>
                    <th className="py-3 px-4">Net Payable</th>
                    <th className="py-3 px-4 text-right">Payslip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {result.rows.map((r: any, i: number) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{r.employeeName}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.employeeCode} • {r.projectSite}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">
                        ₹{r.grossEarnings.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        ₹{r.epfEmployee} / ₹{r.epfEmployer}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        ₹{r.esicEmployee} / ₹{r.esicEmployer}
                      </td>
                      <td className="py-3 px-4 font-mono">₹{r.professionalTax}</td>
                      <td className="py-3 px-4 font-mono">₹{r.tdsSec392}</td>
                      <td className="py-3 px-4 font-mono">₹{r.advanceRecovery}</td>
                      <td className="py-3 px-4 font-mono font-extrabold text-emerald-800">
                        ₹{r.netPayable.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setPayslipRow(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 text-white rounded font-semibold hover:bg-slate-800"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Payslip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Printable Corporate Payslip Modal */}
      {payslipRow && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-300 shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-sm font-extrabold">UNIVERSAL ENGICON PVT LTD</h3>
                  <p className="text-[11px] text-slate-300">
                    Salary Slip for {payrollMonth} • Patna Head Office
                  </p>
                </div>
              </div>
              <button onClick={() => setPayslipRow(null)}>
                <X className="w-4 h-4 text-slate-300" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-500">Employee:</span>{' '}
                  <strong>{payslipRow.employeeName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Emp ID:</span>{' '}
                  <strong className="font-mono">{payslipRow.employeeCode}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Site / Dept:</span>{' '}
                  <strong>
                    {payslipRow.projectSite} ({payslipRow.department})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Paid Days:</span>{' '}
                  <strong>
                    {payslipRow.daysWorked} / {payslipRow.totalDays}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                  <div className="font-extrabold uppercase text-slate-700 border-b pb-1">
                    Earnings
                  </div>
                  <div className="flex justify-between">
                    <span>Basic Wage</span>
                    <span className="font-mono">₹{payslipRow.basic.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>HRA</span>
                    <span className="font-mono">₹{payslipRow.hra.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Site / Project Allowance</span>
                    <span className="font-mono">
                      ₹{payslipRow.siteAllowance.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between font-extrabold border-t pt-1">
                    <span>Gross Earnings</span>
                    <span className="font-mono">
                      ₹{payslipRow.grossEarnings.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
                  <div className="font-extrabold uppercase text-slate-700 border-b pb-1">
                    Statutory &amp; Deductions
                  </div>
                  <div className="flex justify-between">
                    <span>EPF (12%)</span>
                    <span className="font-mono">₹{payslipRow.epfEmployee}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>ESIC (0.75%)</span>
                    <span className="font-mono">₹{payslipRow.esicEmployee}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Professional Tax</span>
                    <span className="font-mono">₹{payslipRow.professionalTax}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>TDS (Sec 392)</span>
                    <span className="font-mono">₹{payslipRow.tdsSec392}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Salary Advance Recovery</span>
                    <span className="font-mono">₹{payslipRow.advanceRecovery}</span>
                  </div>
                  <div className="flex justify-between font-extrabold border-t pt-1 text-rose-700">
                    <span>Total Deductions</span>
                    <span className="font-mono">
                      ₹{payslipRow.totalDeductions.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between">
                <span className="font-extrabold text-emerald-950 uppercase">
                  Net Salary Payable
                </span>
                <span className="text-lg font-extrabold font-mono text-emerald-900">
                  ₹{payslipRow.netPayable.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white font-bold rounded-lg"
                >
                  <Printer className="w-4 h-4" />
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

