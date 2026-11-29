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

interface StaffMember {
  id: string;
  empCode: string;
  fullName: string;
  department: string;
  designation: string;
  assignedSite: string;
  companyEmail: string;
  role: ErpRole;
  advanceBalance: number;
}

interface PayrollRow {
  id: string;
  month: string;
  staffName: string;
  gross: number;
  pfEsic: number;
  advanceDeducted: number;
  netPayable: number;
}

interface AdvanceRow {
  id: string;
  date: string;
  staffName: string;
  type: 'ISSUED' | 'RECOVERED';
  amount: number;
  remarks: string;
}

interface MusterRow {
  id: string;
  date: string;
  contractor: string;
  site: string;
  trade: string;
  workers: number;
  rate: number;
  total: number;
}

const ROLE_MODULES: Record<ErpRole, string[]> = {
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

export default function HrPage() {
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
      advanceBalance: 15000,
    },
    {
      id: 'st-102',
      empCode: 'UE-EMP-102',
      fullName: 'Ananya Sen',
      department: 'Real Estate & Sales',
      designation: 'Project Coordinator',
      assignedSite: 'Kolkata Residential Site',
      companyEmail: 'ananya.sen@universalengicon.com',
      role: 'SITE_ENGINEER',
      advanceBalance: 10000,
    },
    {
      id: 'st-103',
      empCode: 'UE-EMP-103',
      fullName: 'Vikramaditya Singh',
      department: 'Procurement',
      designation: 'Purchase Officer',
      assignedSite: 'Patna HQ',
      companyEmail: 'vikram.singh@universalengicon.com',
      role: 'PURCHASE_OFFICER',
      advanceBalance: 5000,
    },
  ]);

  const [selectedStaffId, setSelectedStaffId] = useState<string>('st-101');
  const [statusNote, setStatusNote] = useState<string>('');

  // Onboarding Form State (HR -> Dept Head -> IT)
  const [newName, setNewName] = useState('');
  const [newDept, setNewDept] = useState('Engineering');
  const [newSite, setNewSite] = useState('Sahar Apartment (Patna)');
  const [designation, setDesignation] = useState('Site Engineer');
  const [companyEmail, setCompanyEmail] = useState('rahul.verma@universalengicon.com');
  const [role, setRole] = useState<ErpRole>('SITE_ENGINEER');

  // Payroll Form State
  const [payMonth, setPayMonth] = useState('2026-11');
  const [basic, setBasic] = useState('25000');
  const [hra, setHra] = useState('10000');
  const [siteAllow, setSiteAllow] = useState('5000');
  const [pfEsic, setPfEsic] = useState('3000');
  const [advDeduction, setAdvDeduction] = useState('5000');
  const [payrollRows, setPayrollRows] = useState<PayrollRow[]>([]);

  // Advance Ledger Form State
  const [advType, setAdvType] = useState<'ISSUED' | 'RECOVERED'>('ISSUED');
  const [advAmount, setAdvAmount] = useState('10000');
  const [advDate, setAdvDate] = useState('2026-11-29');
  const [advRemarks, setAdvRemarks] = useState('Site advance');
  const [advanceRows, setAdvanceRows] = useState<AdvanceRow[]>([
    {
      id: 'adv-1',
      date: '2026-11-01',
      staffName: 'Rahul Verma',
      type: 'ISSUED',
      amount: 15000,
      remarks: 'Initial site mobilization advance',
    },
  ]);

  // Labour Muster Form State
  const [contractor, setContractor] = useState('Apex Civil & Infra Works');
  const [musterSite, setMusterSite] = useState('Sahar Apartment (Patna)');
  const [trade, setTrade] = useState('Mason (Rajmistri)');
  const [workers, setWorkers] = useState('12');
  const [rate, setRate] = useState('600');
  const [musterDate, setMusterDate] = useState('2026-11-29');
  const [musterRows, setMusterRows] = useState<MusterRow[]>([
    {
      id: 'mst-1',
      date: '2026-11-29',
      contractor: 'Apex Civil & Infra Works',
      site: 'Sahar Apartment (Patna)',
      trade: 'Mason (Rajmistri)',
      workers: 12,
      rate: 600,
      total: 7200,
    },
  ]);

  const activeStaff = useMemo(
    () => staffList.find((s) => s.id === selectedStaffId) || staffList[0],
    [staffList, selectedStaffId]
  );

  function onSelectStaff(id: string) {
    setSelectedStaffId(id);
    const found = staffList.find((s) => s.id === id);
    if (found) {
      setDesignation(found.designation);
      setCompanyEmail(found.companyEmail);
      setRole(found.role);
      setNewSite(found.assignedSite);
      setAdvDeduction(String(Math.min(found.advanceBalance, 5000)));
    }
  }

  function handleHrCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const item: StaffMember = {
      id: `st-${Date.now()}`,
      empCode: `UE-EMP-${101 + staffList.length}`,
      fullName: newName.trim(),
      department: newDept,
      designation: 'Pending HOD',
      assignedSite: newSite,
      companyEmail: 'pending@universalengicon.com',
      role: 'SITE_ENGINEER',
      advanceBalance: 0,
    };
    setStaffList((prev) => [...prev, item]);
    setSelectedStaffId(item.id);
    setNewName('');
    setStatusNote(`HR added ${item.fullName} (${item.empCode}) for Dept Head.`);
  }

  function handleHodAndItSave(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id
          ? {
              ...s,
              designation: designation.trim() || s.designation,
              assignedSite: newSite,
              companyEmail: companyEmail.trim() || s.companyEmail,
              role,
            }
          : s
      )
    );
    setStatusNote(
      `Updated profile, email & role (${role}) for ${activeStaff.fullName}.`
    );
  }

  function handleRunPayroll(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    const gross =
      (Number(basic) || 0) + (Number(hra) || 0) + (Number(siteAllow) || 0);
    const ded = Number(pfEsic) || 0;
    const advUsed = Math.min(
      Math.max(Number(advDeduction) || 0, 0),
      activeStaff.advanceBalance
    );
    const net = Math.max(gross - ded - advUsed, 0);
    const remAdv = Math.max(activeStaff.advanceBalance - advUsed, 0);

    setPayrollRows((prev) => [
      {
        id: `pay-${Date.now()}`,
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
      setAdvanceRows((prev) => [
        {
          id: `adv-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          staffName: activeStaff.fullName,
          type: 'RECOVERED',
          amount: advUsed,
          remarks: `Payroll deduction (${payMonth})`,
        },
        ...prev,
      ]);
    }

    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id ? { ...s, advanceBalance: remAdv } : s
      )
    );
    setAdvDeduction(String(Math.min(remAdv, 5000)));
    setStatusNote(
      `Payroll generated for ${activeStaff.fullName}: Net ${formatINR(net)}.`
    );
  }

  function handleAdvanceSubmit(e: React.FormEvent) {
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

    setAdvanceRows((prev) => [
      {
        id: `adv-${Date.now()}`,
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
    setStatusNote(
      `Advance ${advType} (${formatINR(actualAmt)}) updated for ${activeStaff.fullName}.`
    );
  }

  function handleMusterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const w = Math.max(Number(workers) || 1, 1);
    const r = Math.max(Number(rate) || 0, 0);
    const total = w * r;
    setMusterRows((prev) => [
      {
        id: `mst-${Date.now()}`,
        date: musterDate,
        contractor: contractor.trim() || 'Contractor',
        site: musterSite.trim() || 'Site',
        trade: trade.trim() || 'Labour',
        workers: w,
        rate: r,
        total,
      },
      ...prev,
    ]);
    setStatusNote(`Muster logged: ${w} ${trade} (${formatINR(total)}).`);
  }

  const grossPreview =
    (Number(basic) || 0) + (Number(hra) || 0) + (Number(siteAllow) || 0);
  const advPreview = Math.min(
    Math.max(Number(advDeduction) || 0, 0),
    activeStaff ? activeStaff.advanceBalance : 0
  );
  const netPreview = Math.max(grossPreview - (Number(pfEsic) || 0) - advPreview, 0);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-900 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header with Single Clean Staff Dropdown */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
              UNIVERSAL ENGICON PVT LTD • HR MODULE
            </p>
            <h1 className="text-2xl font-bold">
              Staff Onboarding, Payroll, Advance &amp; Labour Muster
            </h1>
          </div>

          <div className="w-full lg:w-96">
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Employee (Dropdown)
            </label>
            <select
              value={selectedStaffId}
              onChange={(e) => onSelectStaff(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-[#FAF8F5] px-3 py-2 text-sm font-semibold"
            >
              {staffList.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.empCode} — {st.fullName} ({st.assignedSite})
                </option>
              ))}
            </select>
          </div>
        </div>

        {statusNote && (
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
            {statusNote}
          </div>
        )}

        {/* 1. STAFF ONBOARDING & ACCESS */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">1. Staff Onboarding &amp; Role Access</h2>
            <span className="text-xs font-semibold text-slate-600">
              Allowed: {(ROLE_MODULES[activeStaff?.role || 'SITE_ENGINEER'] || []).join(' • ')}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={handleHrCreate}
              className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-[#FAF8F5]/50"
            >
              <div className="text-xs font-bold uppercase text-amber-800">
                HR New Staff Entry
              </div>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="New Staff Full Name *"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                  placeholder="Department"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newSite}
                  onChange={(e) => setNewSite(e.target.value)}
                  placeholder="Site"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-slate-900 text-white text-xs font-semibold py-2"
              >
                Add Staff to HR
              </button>
            </form>

            <form
              onSubmit={handleHodAndItSave}
              className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-[#FAF8F5]/50"
            >
              <div className="text-xs font-bold uppercase text-blue-800">
                Dept Head &amp; IT Access ({activeStaff?.fullName})
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Designation"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  value={companyEmail}
                  onChange={(e) => setCompanyEmail(e.target.value)}
                  placeholder="Company Email"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as ErpRole)}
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
                className="w-full rounded-lg bg-blue-700 text-white text-xs font-semibold py-2"
              >
                Save Designation &amp; Role
              </button>
            </form>
          </div>
        </div>

        {/* 2. CORPORATE PAYROLL */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">
              2. Corporate Payroll ({activeStaff?.fullName})
            </h2>
            <div className="text-sm font-bold text-emerald-800">
              Net Payable: {formatINR(netPreview)} | Advance Balance:{' '}
              <span className="text-rose-700">
                {formatINR(activeStaff?.advanceBalance || 0)}
              </span>
            </div>
          </div>

          <form
            onSubmit={handleRunPayroll}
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
              value={basic}
              onChange={(e) => setBasic(e.target.value)}
              placeholder="Basic ₹"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              type="number"
              value={hra}
              onChange={(e) => setHra(e.target.value)}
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
              value={advDeduction}
              onChange={(e) => setAdvDeduction(e.target.value)}
              placeholder="Advance Ded ₹"
              className="rounded-lg border border-rose-300 px-2.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 text-white text-sm font-semibold py-2 px-3"
            >
              Generate Pay
            </button>
          </form>

          {payrollRows.length > 0 && (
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
                  {payrollRows.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-3 text-xs">{p.month}</td>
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
          )}
        </div>

        {/* 3. SALARY ADVANCE LEDGER */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">3. Salary Advance Ledger</h2>
            <span className="text-sm font-bold text-rose-700">
              Pending Advance ({activeStaff?.fullName}):{' '}
              {formatINR(activeStaff?.advanceBalance || 0)}
            </span>
          </div>

          <form
            onSubmit={handleAdvanceSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <select
              value={advType}
              onChange={(e) =>
                setAdvType(e.target.value as 'ISSUED' | 'RECOVERED')
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ISSUED">ISSUED</option>
              <option value="RECOVERED">RECOVERED</option>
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
              Save Advance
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
                {advanceRows.map((a) => (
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
            onSubmit={handleMusterSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
          >
            <input
              type="text"
              value={contractor}
              onChange={(e) => setContractor(e.target.value)}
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
              value={trade}
              onChange={(e) => setTrade(e.target.value)}
              placeholder="Trade"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={workers}
                onChange={(e) => setWorkers(e.target.value)}
                placeholder="Workers"
                className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
              />
              <input
                type="number"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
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
                {musterRows.map((m) => (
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