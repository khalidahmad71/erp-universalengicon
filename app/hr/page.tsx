'use client';

import React, { useMemo, useState } from 'react';

type ErpRole =
  | 'SITE_ENGINEER'
  | 'PURCHASE_OFFICER'
  | 'PURCHASE_MANAGER'
  | 'VP_PROCUREMENT'
  | 'FINANCE_ACCOUNTS'
  | 'HR_ADMIN'
  | 'MANAGING_DIRECTOR';

type OnboardingStage = 'HR_DRAFT' | 'DEPT_HEAD_REVIEW' | 'IT_PROVISIONED';

interface StaffMember {
  id: string;
  empCode: string;
  fullName: string;
  department: string;
  designation: string;
  assignedSite: string;
  companyEmail: string;
  role: ErpRole;
  stage: OnboardingStage;
  advanceBalance: number;
}

interface PayrollEntry {
  id: string;
  month: string;
  staffName: string;
  gross: number;
  pfEsic: number;
  advanceDeducted: number;
  netPayable: number;
}

interface AdvanceLogEntry {
  id: string;
  date: string;
  staffName: string;
  type: 'ISSUED' | 'RECOVERED';
  amount: number;
  remarks: string;
}

interface MusterEntry {
  id: string;
  date: string;
  contractor: string;
  site: string;
  trade: string;
  workers: number;
  rate: number;
  total: number;
}

const ROLE_SCOPES: Record<ErpRole, string[]> = {
  SITE_ENGINEER: ['Material Indents', 'Site Execution', 'Finance Payment Check'],
  PURCHASE_OFFICER: ['Material Indents', 'Vendors', 'PO up to ₹20,000'],
  PURCHASE_MANAGER: ['Material Indents', 'Vendors', 'PO ₹20,000 – ₹5,00,000'],
  VP_PROCUREMENT: ['Material Indents', 'Vendors', 'PO Above ₹5,00,000', 'Finance Check'],
  FINANCE_ACCOUNTS: ['Finance Ledger', 'Corporate Payroll', 'RA Billing'],
  HR_ADMIN: ['Staff Onboarding', 'Corporate Payroll', 'Attendance'],
  MANAGING_DIRECTOR: ['All ERP Modules'],
};

function formatINR(val: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
}

export default function HrCompletePage() {
  const [staffList, setStaffList] = useState<StaffMember[]>([
    {
      id: 'st-101',
      empCode: 'UE-EMP-101',
      fullName: 'Rahul Verma',
      department: 'Engineering',
      designation: 'Site Engineer',
      assignedSite: 'Sahar Apartment (Patna)',
      companyEmail: 'rahul.verma@universalengicon.com',
      role: 'SITE_ENGINEER',
      stage: 'IT_PROVISIONED',
      advanceBalance: 15000,
    },
    {
      id: 'st-102',
      empCode: 'UE-EMP-102',
      fullName: 'Ananya Sen',
      department: 'Real Estate & Sales',
      designation: 'Project Coordinator',
      assignedSite: 'Kolkata Residential Site',
      companyEmail: 'pending@universalengicon.com',
      role: 'SITE_ENGINEER',
      stage: 'DEPT_HEAD_REVIEW',
      advanceBalance: 10000,
    },
    {
      id: 'st-103',
      empCode: 'UE-EMP-103',
      fullName: 'Vikramaditya Singh',
      department: 'Procurement',
      designation: 'Purchase Officer',
      assignedSite: 'Patna HQ',
      companyEmail: 'pending@universalengicon.com',
      role: 'PURCHASE_OFFICER',
      stage: 'HR_DRAFT',
      advanceBalance: 5000,
    },
  ]);

  const [selectedStaffId, setSelectedStaffId] = useState<string>('st-101');
  const [banner, setBanner] = useState<string>(
    'Loaded: Staff Onboarding + Corporate Payroll + Salary Advance Ledger + Labour Muster Roll.'
  );

  // Onboarding Form States (HR -> Dept Head -> IT)
  const [newHireName, setNewHireName] = useState('');
  const [newHireDept, setNewHireDept] = useState('Engineering');
  const [newHireSite, setNewHireSite] = useState('Sahar Apartment (Patna)');
  const [hodDesignation, setHodDesignation] = useState('Site Engineer');
  const [itEmail, setItEmail] = useState('rahul.verma@universalengicon.com');
  const [itRole, setItRole] = useState<ErpRole>('SITE_ENGINEER');

  // Corporate Payroll States
  const [payMonth, setPayMonth] = useState('2026-11');
  const [basicPay, setBasicPay] = useState('25000');
  const [hraPay, setHraPay] = useState('10000');
  const [siteAllow, setSiteAllow] = useState('5000');
  const [pfEsic, setPfEsic] = useState('3000');
  const [payrollAdvDed, setPayrollAdvDed] = useState('5000');
  const [payrollHistory, setPayrollHistory] = useState<PayrollEntry[]>([
    {
      id: 'pr-1',
      month: '2026-10',
      staffName: 'Rahul Verma',
      gross: 40000,
      pfEsic: 3000,
      advanceDeducted: 5000,
      netPayable: 32000,
    },
  ]);

  // Salary Advance Ledger States
  const [advType, setAdvType] = useState<'ISSUED' | 'RECOVERED'>('ISSUED');
  const [advAmount, setAdvAmount] = useState('10000');
  const [advDate, setAdvDate] = useState('2026-11-29');
  const [advRemarks, setAdvRemarks] = useState('Site mobilization advance');
  const [advanceLogs, setAdvanceLogs] = useState<AdvanceLogEntry[]>([
    {
      id: 'al-1',
      date: '2026-10-15',
      staffName: 'Rahul Verma',
      type: 'ISSUED',
      amount: 20000,
      remarks: 'Initial site advance',
    },
    {
      id: 'al-2',
      date: '2026-10-31',
      staffName: 'Rahul Verma',
      type: 'RECOVERED',
      amount: 5000,
      remarks: 'Oct 2026 payroll deduction',
    },
  ]);

  // Contractor Labour Muster Roll States
  const [contractorName, setContractorName] = useState('Apex Civil & Infra Works');
  const [musterSite, setMusterSite] = useState('Sahar Apartment (Patna)');
  const [musterTrade, setMusterTrade] = useState('Mason (Rajmistri)');
  const [musterWorkers, setMusterWorkers] = useState('14');
  const [musterRate, setMusterRate] = useState('600');
  const [musterDate, setMusterDate] = useState('2026-11-29');
  const [musterEntries, setMusterEntries] = useState<MusterEntry[]>([
    {
      id: 'ms-1',
      date: '2026-11-29',
      contractor: 'Apex Civil & Infra Works',
      site: 'Sahar Apartment (Patna)',
      trade: 'Mason (Rajmistri)',
      workers: 14,
      rate: 600,
      total: 8400,
    },
  ]);

  const activeStaff = useMemo(
    () => staffList.find((s) => s.id === selectedStaffId) || staffList[0],
    [staffList, selectedStaffId]
  );

  function handleSelectStaff(id: string) {
    setSelectedStaffId(id);
    const found = staffList.find((s) => s.id === id);
    if (found) {
      setHodDesignation(found.designation);
      setItEmail(found.companyEmail);
      setItRole(found.role);
      setPayrollAdvDed(String(Math.min(found.advanceBalance, 5000)));
    }
  }

  // Step 1: HR Creates New Staff
  function handleHrAddStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!newHireName.trim()) return;
    const created: StaffMember = {
      id: `st-${Date.now()}`,
      empCode: `UE-EMP-${101 + staffList.length}`,
      fullName: newHireName.trim(),
      department: newHireDept,
      designation: 'Pending HOD Assignment',
      assignedSite: newHireSite,
      companyEmail: 'pending@universalengicon.com',
      role: 'SITE_ENGINEER',
      stage: 'DEPT_HEAD_REVIEW',
      advanceBalance: 0,
    };
    setStaffList((prev) => [...prev, created]);
    setSelectedStaffId(created.id);
    setNewHireName('');
    setBanner(`HR added ${created.fullName} (${created.empCode}) → Sent to Dept Head.`);
  }

  // Step 2: Dept Head Assigns Designation & Site
  function handleDeptHeadAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id
          ? {
              ...s,
              designation: hodDesignation.trim() || s.designation,
              assignedSite: newHireSite,
              stage: 'IT_PROVISIONED',
            }
          : s
      )
    );
    setBanner(`Dept Head set "${hodDesignation}" for ${activeStaff.fullName} → Sent to IT.`);
  }

  // Step 3: IT Sets Company Email & Role Scope
  function handleItProvision(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id
          ? {
              ...s,
              companyEmail: itEmail.trim() || s.companyEmail,
              role: itRole,
              stage: 'IT_PROVISIONED',
            }
          : s
      )
    );
    setBanner(`IT activated ${itEmail} with role ${itRole} for ${activeStaff.fullName}.`);
  }

  // Corporate Payroll Generation
  const grossPreview =
    (Number(basicPay) || 0) + (Number(hraPay) || 0) + (Number(siteAllow) || 0);
  const advDedPreview = Math.min(
    Math.max(Number(payrollAdvDed) || 0, 0),
    activeStaff ? activeStaff.advanceBalance : 0
  );
  const netPreview = Math.max(grossPreview - (Number(pfEsic) || 0) - advDedPreview, 0);

  function handleGeneratePayroll(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    const gross =
      (Number(basicPay) || 0) + (Number(hraPay) || 0) + (Number(siteAllow) || 0);
    const ded = Number(pfEsic) || 0;
    const advUsed = Math.min(
      Math.max(Number(payrollAdvDed) || 0, 0),
      activeStaff.advanceBalance
    );
    const net = Math.max(gross - ded - advUsed, 0);
    const nextAdvance = Math.max(activeStaff.advanceBalance - advUsed, 0);

    setPayrollHistory((prev) => [
      {
        id: `pr-${Date.now()}`,
        month: payMonth,
        staffName: activeStaff.fullName,
        gross,
        pfEsic: ded,
        advanceDeducted: advUsed,
        netPayable: net,
      },
      ...prev,
    ]);

    if (advUsed > 0) {
      setAdvanceLogs((prev) => [
        {
          id: `al-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          staffName: activeStaff.fullName,
          type: 'RECOVERED',
          amount: advUsed,
          remarks: `Corporate payroll recovery (${payMonth})`,
        },
        ...prev,
      ]);
    }

    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id ? { ...s, advanceBalance: nextAdvance } : s
      )
    );
    setPayrollAdvDed(String(Math.min(nextAdvance, 5000)));
    setBanner(
      `Payroll generated for ${activeStaff.fullName} (${payMonth}): Net ${formatINR(
        net
      )}, Remaining Advance ${formatINR(nextAdvance)}.`
    );
  }

  // Advance Ledger Entry
  function handleSaveAdvanceEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    const amt = Math.max(Number(advAmount) || 0, 0);
    if (amt <= 0) return;

    const actualAmt =
      advType === 'RECOVERED' ? Math.min(amt, activeStaff.advanceBalance) : amt;

    const nextBal =
      advType === 'ISSUED'
        ? activeStaff.advanceBalance + actualAmt
        : Math.max(activeStaff.advanceBalance - actualAmt, 0);

    setAdvanceLogs((prev) => [
      {
        id: `al-${Date.now()}`,
        date: advDate,
        staffName: activeStaff.fullName,
        type: advType,
        amount: actualAmt,
        remarks: advRemarks.trim() || advType,
      },
      ...prev,
    ]);

    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id ? { ...s, advanceBalance: nextBal } : s
      )
    );
    setBanner(
      `Advance ${advType} (${formatINR(actualAmt)}) logged for ${
        activeStaff.fullName
      }. Balance: ${formatINR(nextBal)}.`
    );
  }

  // Labour Muster Roll Entry
  function handleAddMusterEntry(e: React.FormEvent) {
    e.preventDefault();
    const w = Math.max(Number(musterWorkers) || 1, 1);
    const r = Math.max(Number(musterRate) || 0, 0);
    const total = w * r;
    setMusterEntries((prev) => [
      {
        id: `ms-${Date.now()}`,
        date: musterDate,
        contractor: contractorName.trim() || 'Site Contractor',
        site: musterSite.trim() || 'Patna Site',
        trade: musterTrade.trim() || 'Labour',
        workers: w,
        rate: r,
        total,
      },
      ...prev,
    ]);
    setBanner(`Muster added: ${w} ${musterTrade} (${formatINR(total)}).`);
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-900 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Staff Dropdown */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
              UNIVERSAL ENGICON PVT LTD • FULL HR &amp; PAYROLL SUITE
            </p>
            <h1 className="text-2xl font-bold">
              Staff Onboarding, Corporate Payroll, Advance Ledger &amp; Labour Muster
            </h1>
          </div>

          <div className="w-full lg:w-96">
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Select Staff Member (Dropdown)
            </label>
            <select
              value={selectedStaffId}
              onChange={(e) => handleSelectStaff(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-[#FAF8F5] px-3 py-2 text-sm font-semibold"
            >
              {staffList.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.empCode} — {st.fullName} ({st.role} • Adv: {formatINR(st.advanceBalance)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          {banner}
        </div>

        {/* 1. STAFF ONBOARDING (HR -> DEPT HEAD -> IT) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">
              1. Staff Onboarding &amp; Role Access ({activeStaff?.fullName})
            </h2>
            <span className="text-xs font-bold px-2.5 py-1 rounded bg-slate-100">
              Stage: {activeStaff?.stage} • Role: {activeStaff?.role}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form
              onSubmit={handleHrAddStaff}
              className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-[#FAF8F5]/50"
            >
              <div className="text-xs font-bold uppercase text-amber-800">
                Step A: HR New Staff Entry
              </div>
              <input
                type="text"
                value={newHireName}
                onChange={(e) => setNewHireName(e.target.value)}
                placeholder="New Staff Full Name *"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newHireDept}
                  onChange={(e) => setNewHireDept(e.target.value)}
                  placeholder="Department"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newHireSite}
                  onChange={(e) => setNewHireSite(e.target.value)}
                  placeholder="Site"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-slate-900 text-white text-xs font-semibold py-2"
              >
                HR Save &amp; Send to Dept Head
              </button>
            </form>

            <form
              onSubmit={handleDeptHeadAssign}
              className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-[#FAF8F5]/50"
            >
              <div className="text-xs font-bold uppercase text-blue-800">
                Step B: Dept Head Designation &amp; Site
              </div>
              <input
                type="text"
                value={hodDesignation}
                onChange={(e) => setHodDesignation(e.target.value)}
                placeholder="Designation (e.g., Site Engineer)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={newHireSite}
                onChange={(e) => setNewHireSite(e.target.value)}
                placeholder="Assigned Site"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-blue-700 text-white text-xs font-semibold py-2"
              >
                Dept Head Forward to IT
              </button>
            </form>

            <form
              onSubmit={handleItProvision}
              className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-[#FAF8F5]/50"
            >
              <div className="text-xs font-bold uppercase text-emerald-800">
                Step C: IT Email &amp; Restricted Role
              </div>
              <input
                type="email"
                value={itEmail}
                onChange={(e) => setItEmail(e.target.value)}
                placeholder="name@universalengicon.com"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <select
                value={itRole}
                onChange={(e) => setItRole(e.target.value as ErpRole)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="SITE_ENGINEER">SITE_ENGINEER (Restricted)</option>
                <option value="PURCHASE_OFFICER">PURCHASE_OFFICER (Up to ₹20k)</option>
                <option value="PURCHASE_MANAGER">PURCHASE_MANAGER (₹20k–₹5L)</option>
                <option value="VP_PROCUREMENT">VP_PROCUREMENT (Above ₹5L)</option>
                <option value="FINANCE_ACCOUNTS">FINANCE_ACCOUNTS</option>
                <option value="HR_ADMIN">HR_ADMIN</option>
                <option value="MANAGING_DIRECTOR">MANAGING_DIRECTOR</option>
              </select>
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-700 text-white text-xs font-semibold py-2"
              >
                IT Activate Access
              </button>
            </form>
          </div>

          <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <strong>Allowed Modules for {activeStaff?.role}:</strong>{' '}
            {(ROLE_SCOPES[activeStaff?.role || 'SITE_ENGINEER'] || []).join(' • ')}
          </div>
        </div>

        {/* 2. CORPORATE PAYROLL & ADVANCE DEDUCTION */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">
              2. Corporate Payroll ({activeStaff?.fullName})
            </h2>
            <div className="text-sm font-bold text-emerald-800">
              Preview Net Payable: {formatINR(netPreview)} | Pending Advance:{' '}
              <span className="text-rose-700">
                {formatINR(activeStaff?.advanceBalance || 0)}
              </span>
            </div>
          </div>

          <form
            onSubmit={handleGeneratePayroll}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 items-end"
          >
            <input
              type="month"
              value={payMonth}
              onChange={(e) => setPayMonth(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              type="number"
              value={basicPay}
              onChange={(e) => setBasicPay(e.target.value)}
              placeholder="Basic ₹"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              type="number"
              value={hraPay}
              onChange={(e) => setHraPay(e.target.value)}
              placeholder="HRA ₹"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              type="number"
              value={siteAllow}
              onChange={(e) => setSiteAllow(e.target.value)}
              placeholder="Site Allow ₹"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              type="number"
              value={pfEsic}
              onChange={(e) => setPfEsic(e.target.value)}
              placeholder="PF/ESIC ₹"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              type="number"
              value={payrollAdvDed}
              onChange={(e) => setPayrollAdvDed(e.target.value)}
              placeholder="Advance Ded ₹"
              className="rounded-lg border border-rose-300 px-2.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 text-white text-sm font-semibold py-2 px-3"
            >
              Run Payroll
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                <tr>
                  <th className="py-2 px-3">Month</th>
                  <th className="py-2 px-3">Staff</th>
                  <th className="py-2 px-3">Gross</th>
                  <th className="py-2 px-3">PF/ESIC</th>
                  <th className="py-2 px-3">Advance Ded.</th>
                  <th className="py-2 px-3">Net Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payrollHistory.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 px-3 text-xs font-medium">{p.month}</td>
                    <td className="py-2 px-3 text-xs font-semibold">{p.staffName}</td>
                    <td className="py-2 px-3 text-xs">{formatINR(p.gross)}</td>
                    <td className="py-2 px-3 text-xs">{formatINR(p.pfEsic)}</td>
                    <td className="py-2 px-3 text-xs text-rose-700 font-semibold">
                      -{formatINR(p.advanceDeducted)}
                    </td>
                    <td className="py-2 px-3 font-bold text-emerald-800">
                      {formatINR(p.netPayable)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. SALARY ADVANCE LEDGER */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">
              3. Salary Advance &amp; Recovery Ledger ({activeStaff?.fullName})
            </h2>
            <span className="text-sm font-bold text-rose-700">
              Current Advance Balance: {formatINR(activeStaff?.advanceBalance || 0)}
            </span>
          </div>

          <form
            onSubmit={handleSaveAdvanceEntry}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <select
              value={advType}
              onChange={(e) => setAdvType(e.target.value as 'ISSUED' | 'RECOVERED')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ISSUED">ISSUED (Give Advance)</option>
              <option value="RECOVERED">RECOVERED (Deduct)</option>
            </select>
            <input
              type="number"
              value={advAmount}
              onChange={(e) => setAdvAmount(e.target.value)}
              placeholder="Amount ₹"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={advDate}
              onChange={(e) => setAdvDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={advRemarks}
              onChange={(e) => setAdvRemarks(e.target.value)}
              placeholder="Remarks"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-amber-700 text-white text-sm font-semibold py-2 px-3"
            >
              Save Advance Log
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Staff</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Remarks</th>
                  <th className="py-2 px-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {advanceLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 px-3 text-xs">{a.date}</td>
                    <td className="py-2 px-3 text-xs font-semibold">{a.staffName}</td>
                    <td className="py-2 px-3 text-xs font-bold">{a.type}</td>
                    <td className="py-2 px-3 text-xs">{a.remarks}</td>
                    <td className="py-2 px-3 font-bold">{formatINR(a.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. CONTRACTOR LABOUR MUSTER ROLL */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-bold">4. Contractor Labour Muster Roll</h2>

          <form
            onSubmit={handleAddMusterEntry}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
          >
            <input
              type="text"
              value={contractorName}
              onChange={(e) => setContractorName(e.target.value)}
              placeholder="Contractor"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={musterSite}
              onChange={(e) => setMusterSite(e.target.value)}
              placeholder="Site"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={musterTrade}
              onChange={(e) => setMusterTrade(e.target.value)}
              placeholder="Trade"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={musterWorkers}
                onChange={(e) => setMusterWorkers(e.target.value)}
                placeholder="Workers"
                className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
              />
              <input
                type="number"
                value={musterRate}
                onChange={(e) => setMusterRate(e.target.value)}
                placeholder="Rate ₹"
                className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
              />
            </div>
            <input
              type="date"
              value={musterDate}
              onChange={(e) => setMusterDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-700 text-white text-sm font-semibold py-2 px-3"
            >
              Add Muster
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Contractor &amp; Site</th>
                  <th className="py-2 px-3">Trade</th>
                  <th className="py-2 px-3">Workers</th>
                  <th className="py-2 px-3">Rate</th>
                  <th className="py-2 px-3">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {musterEntries.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 px-3 text-xs">{m.date}</td>
                    <td className="py-2 px-3 text-xs font-medium">
                      {m.contractor} ({m.site})
                    </td>
                    <td className="py-2 px-3 text-xs">{m.trade}</td>
                    <td className="py-2 px-3 font-bold">{m.workers}</td>
                    <td className="py-2 px-3 text-xs">{formatINR(m.rate)}</td>
                    <td className="py-2 px-3 font-bold">{formatINR(m.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}