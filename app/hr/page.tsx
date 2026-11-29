'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';

type HrTab = 'ONBOARDING' | 'PAYROLL' | 'ADVANCE' | 'MUSTER';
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

interface PayrollItem {
  id: string;
  month: string;
  staffName: string;
  gross: number;
  pfEsic: number;
  advanceDeducted: number;
  netPayable: number;
}

interface AdvanceItem {
  id: string;
  date: string;
  staffName: string;
  type: 'ISSUED' | 'RECOVERED';
  amount: number;
  remarks: string;
}

interface MusterItem {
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

function parseTab(raw: string | null): HrTab {
  const upper = (raw || '').toUpperCase();
  if (
    upper === 'ONBOARDING' ||
    upper === 'PAYROLL' ||
    upper === 'ADVANCE' ||
    upper === 'MUSTER'
  ) {
    return upper;
  }
  return 'ONBOARDING';
}

function readWindowTab(): HrTab | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('tab');
  return raw ? parseTab(raw) : null;
}

function formatINR(val: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
}

function HrWorkspaceInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<HrTab>(() =>
    readWindowTab() ?? parseTab(searchParams.get('tab'))
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab) {
      setActiveTab(parseTab(paramTab));
      return;
    }
    const winTab = readWindowTab();
    if (winTab) {
      setActiveTab(winTab);
    }
  }, [searchParams]);

  useEffect(() => {
    const onCustomTab = (ev: Event) => {
      const customEv = ev as CustomEvent<string>;
      if (customEv.detail) {
        setActiveTab(parseTab(customEv.detail));
      }
    };
    const onPopState = () => {
      const winTab = readWindowTab();
      if (winTab) setActiveTab(winTab);
    };
    window.addEventListener('hr-tab-change', onCustomTab);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('hr-tab-change', onCustomTab);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  function handleTabChange(next: HrTab) {
    setActiveTab(next);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `/hr?tab=${next}`);
    }
    router.replace(`/hr?tab=${next}`, { scroll: false });
  }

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
  const [message, setMessage] = useState<string>('');

  const [newName, setNewName] = useState('');
  const [newDept, setNewDept] = useState('Engineering');
  const [newSite, setNewSite] = useState('Sahar Apartment (Patna)');
  const [designation, setDesignation] = useState('Site Engineer');
  const [companyEmail, setCompanyEmail] = useState('rahul.verma@universalengicon.com');
  const [role, setRole] = useState<ErpRole>('SITE_ENGINEER');

  const [payMonth, setPayMonth] = useState('2026-11');
  const [basic, setBasic] = useState('25000');
  const [hra, setHra] = useState('10000');
  const [siteAllow, setSiteAllow] = useState('5000');
  const [pfEsic, setPfEsic] = useState('3000');
  const [advDeduction, setAdvDeduction] = useState('5000');
  const [payrollRows, setPayrollRows] = useState<PayrollItem[]>([
    {
      id: 'pay-1',
      month: '2026-10',
      staffName: 'Rahul Verma',
      gross: 40000,
      pfEsic: 3000,
      advanceDeducted: 5000,
      netPayable: 32000,
    },
  ]);

  const [advType, setAdvType] = useState<'ISSUED' | 'RECOVERED'>('ISSUED');
  const [advAmount, setAdvAmount] = useState('10000');
  const [advDate, setAdvDate] = useState('2026-11-29');
  const [advRemarks, setAdvRemarks] = useState('Site mobilization advance');
  const [advanceRows, setAdvanceRows] = useState<AdvanceItem[]>([
    {
      id: 'adv-1',
      date: '2026-11-01',
      staffName: 'Rahul Verma',
      type: 'ISSUED',
      amount: 15000,
      remarks: 'Initial site mobilization advance',
    },
  ]);

  const [contractor, setContractor] = useState('Apex Civil & Infra Works');
  const [musterSite, setMusterSite] = useState('Sahar Apartment (Patna)');
  const [trade, setTrade] = useState('Mason (Rajmistri)');
  const [workers, setWorkers] = useState('12');
  const [rate, setRate] = useState('600');
  const [musterDate, setMusterDate] = useState('2026-11-29');
  const [musterRows, setMusterRows] = useState<MusterItem[]>([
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

  function handleStaffSelect(id: string) {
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

  function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const created: StaffMember = {
      id: `st-${Date.now()}`,
      empCode: `UE-EMP-${101 + staffList.length}`,
      fullName: newName.trim(),
      department: newDept,
      designation: 'Site Engineer',
      assignedSite: newSite,
      companyEmail: 'pending@universalengicon.com',
      role: 'SITE_ENGINEER',
      advanceBalance: 0,
    };
    setStaffList((prev) => [...prev, created]);
    setSelectedStaffId(created.id);
    setNewName('');
    setMessage(`Added ${created.fullName} (${created.empCode}) to HR.`);
  }

  function handleSaveAccess(e: React.FormEvent) {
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
    setMessage(`Saved designation, email & role (${role}) for ${activeStaff.fullName}.`);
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
    setMessage(`Payroll generated for ${activeStaff.fullName}: Net ${formatINR(net)}.`);
  }

  function handleSaveAdvance(e: React.FormEvent) {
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
    setMessage(`Advance ${advType} (${formatINR(actualAmt)}) saved for ${activeStaff.fullName}.`);
  }

  function handleAddMuster(e: React.FormEvent) {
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
    setMessage(`Muster logged: ${w} ${trade} (${formatINR(total)}).`);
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
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
              UNIVERSAL ENGICON PVT LTD • HR &amp; PAYROLL
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
              HR &amp; Payroll Workspace
            </h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto">
            <div>
              <label
                htmlFor="hr-section-dropdown"
                className="block text-[11px] font-bold uppercase text-slate-600 mb-1"
              >
                HR &amp; Payroll Dropdown
              </label>
              <select
                id="hr-section-dropdown"
                value={activeTab}
                onChange={(e) => handleTabChange(e.target.value as HrTab)}
                className="w-full rounded-xl border border-slate-300 bg-[#FAF8F5] px-3.5 py-2 text-sm font-semibold text-slate-900"
              >
                <option value="ONBOARDING">Staff Onboarding &amp; IT Access</option>
                <option value="PAYROLL">Corporate Payroll</option>
                <option value="ADVANCE">Salary Advance Ledger</option>
                <option value="MUSTER">Contractor Labour Muster Roll</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="hr-employee-dropdown"
                className="block text-[11px] font-bold uppercase text-slate-600 mb-1"
              >
                Employee Dropdown
              </label>
              <select
                id="hr-employee-dropdown"
                value={selectedStaffId}
                onChange={(e) => handleStaffSelect(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#FAF8F5] px-3.5 py-2 text-sm font-semibold text-slate-900"
              >
                {staffList.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.empCode} — {st.fullName} ({st.assignedSite})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {message && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            {message}
          </div>
        )}

        {activeTab === 'ONBOARDING' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold">
                  Staff Onboarding &amp; IT Access — {activeStaff?.fullName}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Role: <strong>{activeStaff?.role}</strong> • Allowed:{' '}
                  {(ROLE_SCOPES[activeStaff?.role || 'SITE_ENGINEER'] || []).join(' • ')}
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-600">
                Pending Advance: {formatINR(activeStaff?.advanceBalance || 0)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <form
                onSubmit={handleCreateStaff}
                className="rounded-xl border border-slate-200 bg-[#FAF8F5]/60 p-4 space-y-3"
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
                <div className="grid grid-cols-2 gap-2.5">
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
                  className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5"
                >
                  Add Staff to HR
                </button>
              </form>

              <form
                onSubmit={handleSaveAccess}
                className="rounded-xl border border-slate-200 bg-[#FAF8F5]/60 p-4 space-y-3"
              >
                <div className="text-xs font-bold uppercase text-blue-800">
                  Dept Head &amp; IT Access ({activeStaff?.fullName})
                </div>
                <div className="grid grid-cols-2 gap-2.5">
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
                  <option value="PURCHASE_OFFICER">PURCHASE_OFFICER (Up to ₹20,000)</option>
                  <option value="PURCHASE_MANAGER">PURCHASE_MANAGER (₹20,000 – ₹5,00,000)</option>
                  <option value="VP_PROCUREMENT">VP_PROCUREMENT (Above ₹5,00,000)</option>
                  <option value="FINANCE_ACCOUNTS">FINANCE_ACCOUNTS</option>
                  <option value="HR_ADMIN">HR_ADMIN</option>
                  <option value="MANAGING_DIRECTOR">MANAGING_DIRECTOR</option>
                </select>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold py-2.5"
                >
                  Save Designation, Email &amp; Role
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'PAYROLL' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold">
                Corporate Payroll — {activeStaff?.fullName}
              </h2>
              <div className="text-sm font-bold text-emerald-800">
                Net Payable: {formatINR(netPreview)} • Pending Advance:{' '}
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
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={basic}
                onChange={(e) => setBasic(e.target.value)}
                placeholder="Basic ₹"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={hra}
                onChange={(e) => setHra(e.target.value)}
                placeholder="HRA ₹"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={siteAllow}
                onChange={(e) => setSiteAllow(e.target.value)}
                placeholder="Site Allow ₹"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={pfEsic}
                onChange={(e) => setPfEsic(e.target.value)}
                placeholder="PF/ESIC ₹"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={advDeduction}
                onChange={(e) => setAdvDeduction(e.target.value)}
                placeholder="Advance Ded ₹"
                className="rounded-lg border border-rose-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5 px-3"
              >
                Generate Pay
              </button>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">Month</th>
                    <th className="py-2.5 px-3">Staff</th>
                    <th className="py-2.5 px-3">Gross</th>
                    <th className="py-2.5 px-3">PF/ESIC</th>
                    <th className="py-2.5 px-3">Advance Ded.</th>
                    <th className="py-2.5 px-3">Net Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payrollRows.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 text-xs">{p.month}</td>
                      <td className="py-2.5 px-3 font-semibold">{p.staffName}</td>
                      <td className="py-2.5 px-3">{formatINR(p.gross)}</td>
                      <td className="py-2.5 px-3">{formatINR(p.pfEsic)}</td>
                      <td className="py-2.5 px-3 text-rose-700 font-semibold">
                        -{formatINR(p.advanceDeducted)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-emerald-800">
                        {formatINR(p.netPayable)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'ADVANCE' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold">
                Salary Advance Ledger — {activeStaff?.fullName}
              </h2>
              <span className="text-sm font-bold text-rose-700">
                Pending Advance: {formatINR(activeStaff?.advanceBalance || 0)}
              </span>
            </div>

            <form
              onSubmit={handleSaveAdvance}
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
                className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-sm font-semibold py-2.5 px-3"
              >
                Save Advance
              </button>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Staff</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Remarks</th>
                    <th className="py-2.5 px-3">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {advanceRows.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 px-3 text-xs">{a.date}</td>
                      <td className="py-2.5 px-3 font-semibold">{a.staffName}</td>
                      <td className="py-2.5 px-3 text-xs font-bold">{a.type}</td>
                      <td className="py-2.5 px-3 text-xs">{a.remarks}</td>
                      <td className="py-2.5 px-3 font-bold">{formatINR(a.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'MUSTER' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold">Contractor Labour Muster Roll</h2>
            </div>

            <form
              onSubmit={handleAddMuster}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3"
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
              <input
                type="number"
                value={workers}
                onChange={(e) => setWorkers(e.target.value)}
                placeholder="Workers"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="Daily Rate ₹"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={musterDate}
                onChange={(e) => setMusterDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold py-2.5 px-3"
              >
                Add Muster
              </button>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Contractor &amp; Site</th>
                    <th className="py-2.5 px-3">Trade</th>
                    <th className="py-2.5 px-3">Workers</th>
                    <th className="py-2.5 px-3">Rate</th>
                    <th className="py-2.5 px-3">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {musterRows.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 px-3 text-xs">{m.date}</td>
                      <td className="py-2.5 px-3 font-medium">
                        {m.contractor} ({m.site})
                      </td>
                      <td className="py-2.5 px-3 text-xs">{m.trade}</td>
                      <td className="py-2.5 px-3 font-bold">{m.workers}</td>
                      <td className="py-2.5 px-3 text-xs">{formatINR(m.rate)}</td>
                      <td className="py-2.5 px-3 font-bold">{formatINR(m.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function HrPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-600">Loading HR Workspace...</div>}>
      <HrWorkspaceInner />
    </Suspense>
  );
}