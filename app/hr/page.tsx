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

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

function formatINR(val: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
}

export default function HrCompletePage() {
  const supabase = useMemo(() => getSupabase(), []);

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
      companyEmail: 'ananya.sen@universalengicon.com',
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
      companyEmail: 'vikram.singh@universalengicon.com',
      role: 'PURCHASE_OFFICER',
      stage: 'HR_DRAFT',
      advanceBalance: 5000,
    },
  ]);

  const [selectedStaffId, setSelectedStaffId] = useState<string>('st-101');
  const [statusBanner, setStatusBanner] = useState<string>('');

  // 1. Staff Onboarding State
  const [newName, setNewName] = useState('');
  const [newDept, setNewDept] = useState('Engineering');
  const [newSite, setNewSite] = useState('Sahar Apartment (Patna)');
  const [designation, setDesignation] = useState('Site Engineer');
  const [companyEmail, setCompanyEmail] = useState('rahul.verma@universalengicon.com');
  const [role, setRole] = useState<ErpRole>('SITE_ENGINEER');

  // 2. Corporate Payroll State
  const [payMonth, setPayMonth] = useState('2026-11');
  const [basic, setBasic] = useState('25000');
  const [hra, setHra] = useState('10000');
  const [siteAllow, setSiteAllow] = useState('5000');
  const [pfEsic, setPfEsic] = useState('3000');
  const [advDeduction, setAdvDeduction] = useState('5000');
  const [payrollRows, setPayrollRows] = useState<PayrollRow[]>([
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

  // 3. Salary Advance Ledger State
  const [advType, setAdvType] = useState<'ISSUED' | 'RECOVERED'>('ISSUED');
  const [advAmount, setAdvAmount] = useState('10000');
  const [advDate, setAdvDate] = useState('2026-11-29');
  const [advRemarks, setAdvRemarks] = useState('Site mobilization advance');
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

  // 4. Contractor Labour Muster Roll State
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

  // Sync from Supabase if tables exist
  useEffect(() => {
    let mounted = true;
    async function syncFromDb() {
      if (!supabase) return;
      try {
        const { data: empData } = await supabase
          .from('employees')
          .select('id, emp_code, full_name, department, designation, assigned_site, company_email, erp_role, onboarding_stage, advance_balance');
        if (empData && empData.length > 0 && mounted) {
          const mapped: StaffMember[] = empData.map((r: any) => ({
            id: String(r.id),
            empCode: String(r.emp_code || 'UE-EMP'),
            fullName: String(r.full_name || 'Staff'),
            department: String(r.department || 'Engineering'),
            designation: String(r.designation || 'Site Engineer'),
            assignedSite: String(r.assigned_site || 'Patna HQ'),
            companyEmail: String(r.company_email || 'pending@universalengicon.com'),
            role: (r.erp_role || 'SITE_ENGINEER') as ErpRole,
            stage: (r.onboarding_stage || 'IT_PROVISIONED') as OnboardingStage,
            advanceBalance: Number(r.advance_balance || 0),
          }));
          setStaffList(mapped);
          setSelectedStaffId((prev) =>
            mapped.some((x) => x.id === prev) ? prev : mapped[0].id
          );
        }
      } catch {
        // Fallback state stays active
      }
    }
    syncFromDb();
    return () => {
      mounted = false;
    };
  }, [supabase]);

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

  async function handleHrCreate(e: React.FormEvent) {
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
      stage: 'DEPT_HEAD_REVIEW',
      advanceBalance: 0,
    };

    if (supabase) {
      const { data } = await supabase
        .from('employees')
        .insert({
          emp_code: item.empCode,
          full_name: item.fullName,
          department: item.department,
          assigned_site: item.assignedSite,
          onboarding_stage: 'DEPT_HEAD_REVIEW',
          erp_role: 'SITE_ENGINEER',
        })
        .select('id')
        .single();
      if (data?.id) item.id = String(data.id);
    }

    setStaffList((prev) => [...prev, item]);
    setSelectedStaffId(item.id);
    setNewName('');
    setStatusBanner(`HR added ${item.fullName} (${item.empCode}) for Dept Head review.`);
  }

  async function handleHodAndItSave(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;

    if (supabase && !activeStaff.id.startsWith('st-')) {
      await supabase
        .from('employees')
        .update({
          designation: designation.trim() || activeStaff.designation,
          assigned_site: newSite,
          company_email: companyEmail.trim() || activeStaff.companyEmail,
          erp_role: role,
          onboarding_stage: 'IT_PROVISIONED',
        })
        .eq('id', activeStaff.id);
    }

    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id
          ? {
              ...s,
              designation: designation.trim() || s.designation,
              assignedSite: newSite,
              companyEmail: companyEmail.trim() || s.companyEmail,
              role,
              stage: 'IT_PROVISIONED',
            }
          : s
      )
    );
    setStatusBanner(
      `Updated Designation, Company Email & Role (${role}) for ${activeStaff.fullName}.`
    );
  }

  async function handleRunPayroll(e: React.FormEvent) {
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

    if (supabase && !activeStaff.id.startsWith('st-')) {
      await supabase.rpc('process_employee_payroll', {
        p_employee_id: activeStaff.id,
        p_pay_month: payMonth,
        p_basic_salary: Number(basic) || 0,
        p_hra: Number(hra) || 0,
        p_site_allowance: Number(siteAllow) || 0,
        p_pf_deduction: ded,
        p_esic_deduction: 0,
        p_requested_advance_deduction: advUsed,
      });
    }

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
    setStatusBanner(
      `Payroll generated for ${activeStaff.fullName}: Net Payable ${formatINR(
        net
      )}, Remaining Advance ${formatINR(remAdv)}.`
    );
  }

  async function handleAdvanceSubmit(e: React.FormEvent) {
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

    if (supabase && !activeStaff.id.startsWith('st-')) {
      await supabase.from('employee_salary_advances').insert({
        employee_id: activeStaff.id,
        entry_type: advType === 'ISSUED' ? 'ADVANCE_ISSUED' : 'RECOVERY_DEDUCTION',
        entry_date: advDate,
        amount: actualAmt,
        remarks: advRemarks.trim() || advType,
      });
      await supabase
        .from('employees')
        .update({ advance_balance: nextBal })
        .eq('id', activeStaff.id);
    }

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
    setStatusBanner(
      `Advance ${advType} (${formatINR(actualAmt)}) saved for ${
        activeStaff.fullName
      }. Pending Balance: ${formatINR(nextBal)}.`
    );
  }

  async function handleMusterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const w = Math.max(Number(workers) || 1, 1);
    const r = Math.max(Number(rate) || 0, 0);
    const total = w * r;

    if (supabase) {
      await supabase.from('site_labour_muster').insert({
        muster_date: musterDate,
        site_name: musterSite.trim() || 'Patna Site',
        contractor_name: contractor.trim() || 'Site Contractor',
        skill_category: 'SKILLED',
        trade_role: trade.trim() || 'Labour',
        headcount: w,
        daily_wage_rate: r,
        total_wage_payable: total,
      });
    }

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
    setStatusBanner(`Muster added: ${w} ${trade} (${formatINR(total)}).`);
  }

  const grossPreview =
    (Number(basic) || 0) + (Number(hra) || 0) + (Number(siteAllow) || 0);
  const advPreview = Math.min(
    Math.max(Number(advDeduction) || 0, 0),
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

  const btnPrimary: React.CSSProperties = {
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
        {/* HEADER & EMPLOYEE DROPDOWN */}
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
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#b45309', letterSpacing: '0.06em' }}>
              UNIVERSAL ENGICON PVT LTD • HR &amp; PAYROLL MODULE
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 800, margin: '4px 0 0 0' }}>
              Staff Onboarding, Corporate Payroll, Salary Advance &amp; Labour Muster
            </h1>
          </div>

          <div style={{ minWidth: '300px' }}>
            <label
              style={{
                display: 'block',
                fontSize: '11px',
                fontWeight: 700,
                color: '#475569',
                marginBottom: '4px',
                textTransform: 'uppercase',
              }}
            >
              Select Employee (Dropdown)
            </label>
            <select
              value={selectedStaffId}
              onChange={(e) => onSelectStaff(e.target.value)}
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

        {statusBanner && (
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
            {statusBanner}
          </div>
        )}

        {/* 1. STAFF ONBOARDING & ROLE ACCESS */}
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
              1. Staff Onboarding &amp; Role Access ({activeStaff?.fullName})
            </h2>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
              Allowed: {(ROLE_MODULES[activeStaff?.role || 'SITE_ENGINEER'] || []).join(' • ')}
            </span>
          </div>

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
                STEP A: HR NEW STAFF ENTRY
              </div>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="New Staff Full Name *"
                style={inputStyle}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input
                  type="text"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                  placeholder="Department"
                  style={inputStyle}
                />
                <input
                  type="text"
                  value={newSite}
                  onChange={(e) => setNewSite(e.target.value)}
                  placeholder="Site"
                  style={inputStyle}
                />
              </div>
              <button type="submit" style={btnPrimary}>
                Add Staff to HR
              </button>
            </form>

            <form
              onSubmit={handleHodAndItSave}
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
                STEP B &amp; C: DEPT HEAD &amp; IT ACCESS ({activeStaff?.fullName})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Designation"
                  style={inputStyle}
                />
                <input
                  type="email"
                  value={companyEmail}
                  onChange={(e) => setCompanyEmail(e.target.value)}
                  placeholder="Company Email"
                  style={inputStyle}
                />
              </div>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as ErpRole)}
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
              <button type="submit" style={{ ...btnPrimary, backgroundColor: '#1d4ed8' }}>
                Save Designation, Email &amp; Role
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
            onSubmit={handleRunPayroll}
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
              value={advDeduction}
              onChange={(e) => setAdvDeduction(e.target.value)}
              placeholder="Advance Ded ₹"
              style={{ ...inputStyle, borderColor: '#fda4af' }}
            />
            <button type="submit" style={btnPrimary}>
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
            onSubmit={handleAdvanceSubmit}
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
            <button type="submit" style={{ ...btnPrimary, backgroundColor: '#b45309' }}>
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
            onSubmit={handleMusterSubmit}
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
            <button type="submit" style={{ ...btnPrimary, backgroundColor: '#1d4ed8' }}>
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