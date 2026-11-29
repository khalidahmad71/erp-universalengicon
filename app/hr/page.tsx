'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

type ErpRole =
  | 'SITE_ENGINEER'
  | 'PURCHASE_OFFICER'
  | 'PURCHASE_MANAGER'
  | 'VP_PROCUREMENT'
  | 'FINANCE_ACCOUNTS'
  | 'HR_ADMIN'
  | 'MANAGING_DIRECTOR';

interface StaffRecord {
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

interface PayrollRecord {
  id: string;
  month: string;
  staffName: string;
  gross: number;
  pfEsic: number;
  advanceDeducted: number;
  netPayable: number;
}

interface AdvanceRecord {
  id: string;
  date: string;
  staffName: string;
  type: 'ISSUED' | 'RECOVERED';
  amount: number;
  remarks: string;
}

interface MusterRecord {
  id: string;
  date: string;
  contractor: string;
  site: string;
  trade: string;
  workers: number;
  rate: number;
  total: number;
}

const ROLE_ACCESS_MAP: Record<ErpRole, string[]> = {
  SITE_ENGINEER: ['Material Indents', 'Site Execution', 'Finance Payment Check'],
  PURCHASE_OFFICER: ['Material Indents', 'Vendors', 'PO up to ₹20,000'],
  PURCHASE_MANAGER: ['Material Indents', 'Vendors', 'PO ₹20,000 – ₹5,00,000'],
  VP_PROCUREMENT: ['Material Indents', 'Vendors', 'PO Above ₹5,00,000', 'Finance Check'],
  FINANCE_ACCOUNTS: ['Finance Ledger', 'Corporate Payroll', 'RA Billing'],
  HR_ADMIN: ['Staff Onboarding', 'Corporate Payroll', 'Attendance'],
  MANAGING_DIRECTOR: ['All ERP Modules'],
};

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export default function HrModulePage() {
  const supabase = useMemo(() => getSupabaseClient(), []);

  const [staffList, setStaffList] = useState<StaffRecord[]>([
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
  const [notice, setNotice] = useState<string>('');

  // HR + Dept Head + IT States
  const [hrName, setHrName] = useState('');
  const [hrDept, setHrDept] = useState('Engineering');
  const [hrSite, setHrSite] = useState('Sahar Apartment (Patna)');
  const [hodDesignation, setHodDesignation] = useState('Site Engineer');
  const [itCompanyEmail, setItCompanyEmail] = useState('rahul.verma@universalengicon.com');
  const [itRole, setItRole] = useState<ErpRole>('SITE_ENGINEER');

  // Corporate Payroll States
  const [payMonth, setPayMonth] = useState('2026-11');
  const [basic, setBasic] = useState('25000');
  const [hra, setHra] = useState('10000');
  const [siteAllow, setSiteAllow] = useState('5000');
  const [pfEsic, setPfEsic] = useState('3000');
  const [advDed, setAdvDed] = useState('5000');
  const [payrollRows, setPayrollRows] = useState<PayrollRecord[]>([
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

  // Salary Advance Ledger States
  const [advType, setAdvType] = useState<'ISSUED' | 'RECOVERED'>('ISSUED');
  const [advAmount, setAdvAmount] = useState('10000');
  const [advDate, setAdvDate] = useState('2026-11-29');
  const [advRemarks, setAdvRemarks] = useState('Site mobilization advance');
  const [advanceRows, setAdvanceRows] = useState<AdvanceRecord[]>([
    {
      id: 'adv-1',
      date: '2026-11-01',
      staffName: 'Rahul Verma',
      type: 'ISSUED',
      amount: 15000,
      remarks: 'Initial site advance',
    },
  ]);

  // Contractor Labour Muster Roll States
  const [contractor, setContractor] = useState('Apex Civil & Infra Works');
  const [musterSite, setMusterSite] = useState('Sahar Apartment (Patna)');
  const [trade, setTrade] = useState('Mason (Rajmistri)');
  const [workers, setWorkers] = useState('12');
  const [rate, setRate] = useState('600');
  const [musterDate, setMusterDate] = useState('2026-11-29');
  const [musterRows, setMusterRows] = useState<MusterRecord[]>([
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

  useEffect(() => {
    let active = true;
    async function loadEmployees() {
      if (!supabase) return;
      try {
        const { data } = await supabase
          .from('employees')
          .select('id, emp_code, full_name, department, designation, assigned_site, company_email, erp_role, advance_balance');
        if (data && data.length > 0 && active) {
          const mapped: StaffRecord[] = data.map((r: any) => ({
            id: String(r.id),
            empCode: String(r.emp_code || 'UE-EMP'),
            fullName: String(r.full_name || 'Staff'),
            department: String(r.department || 'Engineering'),
            designation: String(r.designation || 'Site Engineer'),
            assignedSite: String(r.assigned_site || 'Patna HQ'),
            companyEmail: String(r.company_email || 'pending@universalengicon.com'),
            role: (r.erp_role || 'SITE_ENGINEER') as ErpRole,
            advanceBalance: Number(r.advance_balance || 0),
          }));
          setStaffList(mapped);
          setSelectedStaffId((prev) =>
            mapped.some((x) => x.id === prev) ? prev : mapped[0].id
          );
        }
      } catch {
        // Fallback preserved
      }
    }
    loadEmployees();
    return () => {
      active = false;
    };
  }, [supabase]);

  function handleDropdownChange(id: string) {
    setSelectedStaffId(id);
    const found = staffList.find((s) => s.id === id);
    if (found) {
      setHodDesignation(found.designation);
      setItCompanyEmail(found.companyEmail);
      setItRole(found.role);
      setHrSite(found.assignedSite);
      setAdvDed(String(Math.min(found.advanceBalance, 5000)));
    }
  }

  function handleHrCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!hrName.trim()) return;
    const created: StaffRecord = {
      id: `st-${Date.now()}`,
      empCode: `UE-EMP-${101 + staffList.length}`,
      fullName: hrName.trim(),
      department: hrDept,
      designation: 'Site Engineer',
      assignedSite: hrSite,
      companyEmail: 'pending@universalengicon.com',
      role: 'SITE_ENGINEER',
      advanceBalance: 0,
    };
    setStaffList((prev) => [...prev, created]);
    setSelectedStaffId(created.id);
    setHrName('');
    setNotice(`HR added ${created.fullName} (${created.empCode}).`);
  }

  function handleItSave(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id
          ? {
              ...s,
              designation: hodDesignation.trim() || s.designation,
              assignedSite: hrSite,
              companyEmail: itCompanyEmail.trim() || s.companyEmail,
              role: itRole,
            }
          : s
      )
    );
    setNotice(`IT updated email & role (${itRole}) for ${activeStaff.fullName}.`);
  }

  function handlePayrollRun(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    const gross =
      (Number(basic) || 0) + (Number(hra) || 0) + (Number(siteAllow) || 0);
    const ded = Number(pfEsic) || 0;
    const advUsed = Math.min(
      Math.max(Number(advDed) || 0, 0),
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
    setAdvDed(String(Math.min(remAdv, 5000)));
    setNotice(`Payroll generated for ${activeStaff.fullName}: Net ${formatINR(net)}.`);
  }

  function handleAdvanceAdd(e: React.FormEvent) {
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
    setNotice(`Advance ${advType} (${formatINR(actualAmt)}) saved for ${activeStaff.fullName}.`);
  }

  function handleMusterAdd(e: React.FormEvent) {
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
    setNotice(`Muster logged: ${w} ${trade} (${formatINR(total)}).`);
  }

  const grossPreview =
    (Number(basic) || 0) + (Number(hra) || 0) + (Number(siteAllow) || 0);
  const advPreview = Math.min(
    Math.max(Number(advDed) || 0, 0),
    activeStaff ? activeStaff.advanceBalance : 0
  );
  const netPreview = Math.max(grossPreview - (Number(pfEsic) || 0) - advPreview, 0);

  const cardStyle: React.CSSProperties = {
    backgroundColor: '#ffffff',
    border: '1px solid #d6d3d1',
    borderRadius: '14px',
    padding: '20px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '14px',
    backgroundColor: '#ffffff',
    color: '#0f172a',
  };

  const btnStyle: React.CSSProperties = {
    padding: '10px 16px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#0f172a',
    color: '#ffffff',
    fontWeight: 600,
    fontSize: '13px',
    cursor: 'pointer',
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#FAF8F5',
        color: '#0f172a',
        padding: '24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'grid', gap: '20px' }}>
        {/* HEADER WITH STAFF DROPDOWN */}
        <div
          style={{
            ...cardStyle,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#b45309' }}>
              UNIVERSAL ENGICON PVT LTD • HR MODULE
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 800, margin: '4px 0 0 0' }}>
              HR Onboarding, IT Access, Payroll, Advance &amp; Labour Muster
            </h1>
          </div>

          <div style={{ minWidth: '300px' }}>
            <label
              htmlFor="staff-select"
              style={{
                display: 'block',
                fontSize: '11px',
                fontWeight: 700,
                color: '#475569',
                marginBottom: '4px',
              }}
            >
              EMPLOYEE DROPDOWN
            </label>
            <select
              id="staff-select"
              value={selectedStaffId}
              onChange={(e) => handleDropdownChange(e.target.value)}
              style={{ ...inputStyle, backgroundColor: '#FAF8F5', fontWeight: 600 }}
            >
              {staffList.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.empCode} — {st.fullName} ({st.assignedSite})
                </option>
              ))}
            </select>
          </div>
        </div>

        {notice && (
          <div
            style={{
              backgroundColor: '#ecfdf5',
              border: '1px solid #6ee7b7',
              color: '#065f46',
              padding: '12px 16px',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: 600,
            }}
          >
            {notice}
          </div>
        )}

        {/* 1. HR ONBOARDING + DEDICATED IT SECTION */}
        <div style={cardStyle}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 14px 0' }}>
            1. HR Onboarding &amp; IT Access Section ({activeStaff?.fullName})
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '16px',
            }}
          >
            <form
              onSubmit={handleHrCreate}
              style={{
                backgroundColor: '#FAF8F5',
                border: '1px solid #e7e5e4',
                borderRadius: '10px',
                padding: '14px',
                display: 'grid',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#92400e' }}>
                HR NEW STAFF ENTRY
              </div>
              <input
                type="text"
                value={hrName}
                onChange={(e) => setHrName(e.target.value)}
                placeholder="New Staff Full Name *"
                style={inputStyle}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input
                  type="text"
                  value={hrDept}
                  onChange={(e) => setHrDept(e.target.value)}
                  placeholder="Department"
                  style={inputStyle}
                />
                <input
                  type="text"
                  value={hrSite}
                  onChange={(e) => setHrSite(e.target.value)}
                  placeholder="Site"
                  style={inputStyle}
                />
              </div>
              <button type="submit" style={btnStyle}>
                Add Staff to HR
              </button>
            </form>

            <form
              onSubmit={handleItSave}
              style={{
                backgroundColor: '#FAF8F5',
                border: '1px solid #e7e5e4',
                borderRadius: '10px',
                padding: '14px',
                display: 'grid',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8' }}>
                IT PROVISIONING SECTION (EMAIL, DESIGNATION &amp; ROLE)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input
                  type="text"
                  value={hodDesignation}
                  onChange={(e) => setHodDesignation(e.target.value)}
                  placeholder="Designation"
                  style={inputStyle}
                />
                <input
                  type="email"
                  value={itCompanyEmail}
                  onChange={(e) => setItCompanyEmail(e.target.value)}
                  placeholder="Company Email"
                  style={inputStyle}
                />
              </div>
              <select
                value={itRole}
                onChange={(e) => setItRole(e.target.value as ErpRole)}
                style={inputStyle}
              >
                <option value="SITE_ENGINEER">SITE_ENGINEER (Restricted)</option>
                <option value="PURCHASE_OFFICER">PURCHASE_OFFICER (Up to ₹20k)</option>
                <option value="PURCHASE_MANAGER">PURCHASE_MANAGER (₹20k–₹5L)</option>
                <option value="VP_PROCUREMENT">VP_PROCUREMENT (Above ₹5L)</option>
                <option value="FINANCE_ACCOUNTS">FINANCE_ACCOUNTS</option>
                <option value="HR_ADMIN">HR_ADMIN</option>
                <option value="MANAGING_DIRECTOR">MANAGING_DIRECTOR</option>
              </select>
              <div style={{ fontSize: '12px', color: '#334155' }}>
                <strong>Allowed Access:</strong>{' '}
                {(ROLE_ACCESS_MAP[itRole] || []).join(' • ')}
              </div>
              <button type="submit" style={{ ...btnStyle, backgroundColor: '#1d4ed8' }}>
                Save IT Email &amp; Role Access
              </button>
            </form>
          </div>
        </div>

        {/* 2. CORPORATE PAYROLL */}
        <div style={cardStyle}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '14px',
              gap: '8px',
            }}
          >
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
              2. Corporate Payroll ({activeStaff?.fullName})
            </h2>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#065f46' }}>
              Net Payable: {formatINR(netPreview)} | Pending Advance:{' '}
              <span style={{ color: '#be123c' }}>
                {formatINR(activeStaff?.advanceBalance || 0)}
              </span>
            </div>
          </div>

          <form
            onSubmit={handlePayrollRun}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '10px',
              marginBottom: '14px',
            }}
          >
            <input
              type="month"
              value={payMonth}
              onChange={(e) => setPayMonth(e.target.value)}
              style={inputStyle}
            />
            <input
              type="number"
              value={basic}
              onChange={(e) => setBasic(e.target.value)}
              placeholder="Basic ₹"
              style={inputStyle}
            />
            <input
              type="number"
              value={hra}
              onChange={(e) => setHra(e.target.value)}
              placeholder="HRA ₹"
              style={inputStyle}
            />
            <input
              type="number"
              value={siteAllow}
              onChange={(e) => setSiteAllow(e.target.value)}
              placeholder="Site Allow ₹"
              style={inputStyle}
            />
            <input
              type="number"
              value={pfEsic}
              onChange={(e) => setPfEsic(e.target.value)}
              placeholder="PF/ESIC ₹"
              style={inputStyle}
            />
            <input
              type="number"
              value={advDed}
              onChange={(e) => setAdvDed(e.target.value)}
              placeholder="Advance Ded ₹"
              style={{ ...inputStyle, borderColor: '#fda4af' }}
            />
            <button type="submit" style={btnStyle}>
              Generate Pay
            </button>
          </form>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px' }}>Month</th>
                  <th style={{ padding: '10px' }}>Staff</th>
                  <th style={{ padding: '10px' }}>Gross</th>
                  <th style={{ padding: '10px' }}>PF/ESIC</th>
                  <th style={{ padding: '10px' }}>Advance Ded.</th>
                  <th style={{ padding: '10px' }}>Net Payable</th>
                </tr>
              </thead>
              <tbody>
                {payrollRows.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px' }}>{p.month}</td>
                    <td style={{ padding: '10px', fontWeight: 600 }}>{p.staffName}</td>
                    <td style={{ padding: '10px' }}>{formatINR(p.gross)}</td>
                    <td style={{ padding: '10px' }}>{formatINR(p.pfEsic)}</td>
                    <td style={{ padding: '10px', color: '#be123c', fontWeight: 600 }}>
                      -{formatINR(p.advanceDeducted)}
                    </td>
                    <td style={{ padding: '10px', color: '#065f46', fontWeight: 700 }}>
                      {formatINR(p.netPayable)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. SALARY ADVANCE LEDGER */}
        <div style={cardStyle}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '14px',
              gap: '8px',
            }}
          >
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
              3. Salary Advance Ledger ({activeStaff?.fullName})
            </h2>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#be123c' }}>
              Pending Advance: {formatINR(activeStaff?.advanceBalance || 0)}
            </span>
          </div>

          <form
            onSubmit={handleAdvanceAdd}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: '10px',
              marginBottom: '14px',
            }}
          >
            <select
              value={advType}
              onChange={(e) => setAdvType(e.target.value as 'ISSUED' | 'RECOVERED')}
              style={inputStyle}
            >
              <option value="ISSUED">ISSUED (Give Advance)</option>
              <option value="RECOVERED">RECOVERED (Deduct)</option>
            </select>
            <input
              type="number"
              value={advAmount}
              onChange={(e) => setAdvAmount(e.target.value)}
              placeholder="Amount ₹"
              style={inputStyle}
            />
            <input
              type="date"
              value={advDate}
              onChange={(e) => setAdvDate(e.target.value)}
              style={inputStyle}
            />
            <input
              type="text"
              value={advRemarks}
              onChange={(e) => setAdvRemarks(e.target.value)}
              placeholder="Remarks"
              style={inputStyle}
            />
            <button type="submit" style={{ ...btnStyle, backgroundColor: '#b45309' }}>
              Save Advance
            </button>
          </form>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px' }}>Date</th>
                  <th style={{ padding: '10px' }}>Staff</th>
                  <th style={{ padding: '10px' }}>Type</th>
                  <th style={{ padding: '10px' }}>Remarks</th>
                  <th style={{ padding: '10px' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {advanceRows.map((a) => (
                  <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px' }}>{a.date}</td>
                    <td style={{ padding: '10px', fontWeight: 600 }}>{a.staffName}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{a.type}</td>
                    <td style={{ padding: '10px' }}>{a.remarks}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{formatINR(a.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. CONTRACTOR LABOUR MUSTER ROLL */}
        <div style={cardStyle}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 14px 0' }}>
            4. Contractor Labour Muster Roll
          </h2>

          <form
            onSubmit={handleMusterAdd}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '10px',
              marginBottom: '14px',
            }}
          >
            <input
              type="text"
              value={contractor}
              onChange={(e) => setContractor(e.target.value)}
              placeholder="Contractor"
              style={inputStyle}
            />
            <input
              type="text"
              value={musterSite}
              onChange={(e) => setMusterSite(e.target.value)}
              placeholder="Site"
              style={inputStyle}
            />
            <input
              type="text"
              value={trade}
              onChange={(e) => setTrade(e.target.value)}
              placeholder="Trade (Mason/Helper)"
              style={inputStyle}
            />
            <input
              type="number"
              value={workers}
              onChange={(e) => setWorkers(e.target.value)}
              placeholder="Workers"
              style={inputStyle}
            />
            <input
              type="number"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="Daily Rate ₹"
              style={inputStyle}
            />
            <input
              type="date"
              value={musterDate}
              onChange={(e) => setMusterDate(e.target.value)}
              style={inputStyle}
            />
            <button type="submit" style={{ ...btnStyle, backgroundColor: '#1d4ed8' }}>
              Add Muster
            </button>
          </form>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px' }}>Date</th>
                  <th style={{ padding: '10px' }}>Contractor &amp; Site</th>
                  <th style={{ padding: '10px' }}>Trade</th>
                  <th style={{ padding: '10px' }}>Workers</th>
                  <th style={{ padding: '10px' }}>Rate</th>
                  <th style={{ padding: '10px' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {musterRows.map((m) => (
                  <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px' }}>{m.date}</td>
                    <td style={{ padding: '10px', fontWeight: 600 }}>
                      {m.contractor} ({m.site})
                    </td>
                    <td style={{ padding: '10px' }}>{m.trade}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{m.workers}</td>
                    <td style={{ padding: '10px' }}>{formatINR(m.rate)}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{formatINR(m.total)}</td>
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