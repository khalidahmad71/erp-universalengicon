'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

type HrTab = 'MASTER' | 'ONBOARDING' | 'PAYROLL' | 'ADVANCE' | 'MUSTER';
type LetterType = 'OFFER' | 'APPOINTMENT' | 'RESIGNATION';

type ErpRole =
  | 'SITE_ENGINEER'
  | 'PURCHASE_OFFICER'
  | 'PURCHASE_MANAGER'
  | 'VP_PROCUREMENT'
  | 'FINANCE_ACCOUNTS'
  | 'HR_ADMIN'
  | 'MANAGING_DIRECTOR'
  | 'IT_SUPPORT_ENGINEER'
  | 'IT_SYSTEM_ADMIN'
  | 'IT_SECURITY_RBAC_LEAD'
  | 'IT_HEAD';

const DEPARTMENTS = [
  'IT',
  'Engineering',
  'Procurement',
  'Finance',
  'Real Estate & Sales',
  'HR',
] as const;

const ROLE_SCOPES: Record<ErpRole, { dept: string; permissions: string[] }> = {
  SITE_ENGINEER: {
    dept: 'Engineering',
    permissions: ['Material Indents', 'Site Execution', 'Finance Payment Check'],
  },
  PURCHASE_OFFICER: {
    dept: 'Procurement',
    permissions: ['Material Indents', 'Vendors', 'PO up to ₹20,000'],
  },
  PURCHASE_MANAGER: {
    dept: 'Procurement',
    permissions: ['Material Indents', 'Vendors', 'PO ₹20,000 – ₹5,00,000'],
  },
  VP_PROCUREMENT: {
    dept: 'Procurement',
    permissions: ['Material Indents', 'Vendors', 'PO Above ₹5,00,000', 'Finance Check'],
  },
  FINANCE_ACCOUNTS: {
    dept: 'Finance',
    permissions: ['Finance Ledger', 'Corporate Payroll', 'RA Billing'],
  },
  HR_ADMIN: {
    dept: 'HR',
    permissions: ['Staff Onboarding', 'Corporate Payroll', 'Attendance'],
  },
  MANAGING_DIRECTOR: {
    dept: 'Executive',
    permissions: ['All ERP Modules & Approvals'],
  },
  IT_SUPPORT_ENGINEER: {
    dept: 'IT',
    permissions: ['Company Email Setup', 'Onboarding Ticket Fulfillment', 'Audit Logs (Read)'],
  },
  IT_SYSTEM_ADMIN: {
    dept: 'IT',
    permissions: ['Email Setup', 'System & Deployment Health', 'Audit Logs (Read)'],
  },
  IT_SECURITY_RBAC_LEAD: {
    dept: 'IT',
    permissions: ['Role & Permission Assignment', 'Access Restriction', 'Audit Logs (Read)'],
  },
  IT_HEAD: {
    dept: 'IT',
    permissions: [
      'Email Setup',
      'System & Deployment Health',
      'Role & Permission Assignment',
      'Audit Logs (Full)',
    ],
  },
};

interface StaffMember {
  id: string;
  empCode: string;
  fullName: string;
  fatherOrSpouseName: string;
  dob: string;
  phone: string;
  department: string;
  designation: string;
  assignedSite: string;
  joiningDate: string;
  baseCtc: number;
  companyEmail: string;
  role: ErpRole;
  allowedModules: string[];
  permanentAddress: string;
  currentAddress: string;
  panNumber: string;
  aadhaarKycRef: string;
  bankAccountNo: string;
  ifscCode: string;
  offerLetterNo: string;
  offerDate: string;
  appointmentLetterNo: string;
  appointmentDate: string;
  exitStatus: 'ACTIVE' | 'NOTICE_PERIOD' | 'RESIGNED';
  resignationDate: string;
  lastWorkingDate: string;
  resignationReason: string;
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

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

function parseTab(raw: string | null): HrTab {
  const upper = (raw || '').toUpperCase();
  if (
    upper === 'MASTER' ||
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
  const supabase = useMemo(() => getSupabase(), []);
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
    if (winTab) setActiveTab(winTab);
  }, [searchParams]);

  useEffect(() => {
    const onCustomTab = (ev: Event) => {
      const customEv = ev as CustomEvent<string>;
      if (customEv.detail) setActiveTab(parseTab(customEv.detail));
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
      fatherOrSpouseName: 'Suresh Prasad Verma',
      dob: '1994-08-14',
      phone: '9835011101',
      department: 'Engineering',
      designation: 'Site Engineer',
      assignedSite: 'Sahar Apartment (Patna)',
      joiningDate: '2026-04-01',
      baseCtc: 600000,
      companyEmail: 'rahul.verma@universalengicon.com',
      role: 'SITE_ENGINEER',
      allowedModules: ROLE_SCOPES.SITE_ENGINEER.permissions,
      permanentAddress: 'House No. 42, Boring Road, Patna, Bihar - 800001',
      currentAddress: 'Flat 203, Rajendra Nagar, Patna, Bihar - 800016',
      panNumber: 'ABCDE1234F',
      aadhaarKycRef: 'UID-KYC-VERIFIED',
      bankAccountNo: '3491002100045812',
      ifscCode: 'PUNB0349100',
      offerLetterNo: 'UE/HR/OFR/2026/101',
      offerDate: '2026-03-18',
      appointmentLetterNo: 'UE/HR/APT/2026/101',
      appointmentDate: '2026-04-01',
      exitStatus: 'ACTIVE',
      resignationDate: '',
      lastWorkingDate: '',
      resignationReason: '',
      advanceBalance: 15000,
    },
    {
      id: 'st-201',
      empCode: 'UE-IT-201',
      fullName: 'Deepak Kumar',
      fatherOrSpouseName: 'Rajesh Kumar',
      dob: '1993-11-05',
      phone: '9835044401',
      department: 'IT',
      designation: 'IT Head',
      assignedSite: 'Patna HQ',
      joiningDate: '2026-02-01',
      baseCtc: 960000,
      companyEmail: 'deepak.it@universalengicon.com',
      role: 'IT_HEAD',
      allowedModules: ROLE_SCOPES.IT_HEAD.permissions,
      permanentAddress: 'Kankarbagh Main Road, Patna, Bihar - 800020',
      currentAddress: 'Kankarbagh Main Road, Patna, Bihar - 800020',
      panNumber: 'KLMNO4321P',
      aadhaarKycRef: 'UID-KYC-VERIFIED',
      bankAccountNo: '11220033004455',
      ifscCode: 'SBIN0001234',
      offerLetterNo: 'UE/HR/OFR/2026/201',
      offerDate: '2026-01-20',
      appointmentLetterNo: 'UE/HR/APT/2026/201',
      appointmentDate: '2026-02-01',
      exitStatus: 'ACTIVE',
      resignationDate: '',
      lastWorkingDate: '',
      resignationReason: '',
      advanceBalance: 0,
    },
  ]);

  const [selectedStaffId, setSelectedStaffId] = useState<string>('st-201');
  const [message, setMessage] = useState<string>('');
  const [selectedLetter, setSelectedLetter] = useState<LetterType>('OFFER');

  const activeStaff = useMemo(
    () => staffList.find((s) => s.id === selectedStaffId) || staffList[0],
    [staffList, selectedStaffId]
  );

  // Onboarding + Dept Head + IT Provisioning States
  const [newName, setNewName] = useState('');
  const [newDept, setNewDept] = useState<string>('IT');
  const [newSite, setNewSite] = useState('Patna HQ');
  const [hodDesignation, setHodDesignation] = useState('IT System Administrator');
  const [itCompanyEmail, setItCompanyEmail] = useState('deepak.it@universalengicon.com');
  const [itRole, setItRole] = useState<ErpRole>('IT_HEAD');

  // Employee Master & KYC States
  const [mFullName, setMFullName] = useState('');
  const [mFatherName, setMFatherName] = useState('');
  const [mDob, setMDob] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mDept, setMDept] = useState<string>('IT');
  const [mDesignation, setMDesignation] = useState('');
  const [mSite, setMSite] = useState('');
  const [mCtc, setMCtc] = useState('600000');
  const [mPermAddress, setMPermAddress] = useState('');
  const [mCurrAddress, setMCurrAddress] = useState('');
  const [mPan, setMPan] = useState('');
  const [mAadhaarRef, setMAadhaarRef] = useState('');
  const [mBankAcc, setMBankAcc] = useState('');
  const [mIfsc, setMIfsc] = useState('');
  const [mOfferNo, setMOfferNo] = useState('');
  const [mOfferDate, setMOfferDate] = useState('');
  const [mApptNo, setMApptNo] = useState('');
  const [mApptDate, setMApptDate] = useState('');
  const [mExitStatus, setMExitStatus] = useState<'ACTIVE' | 'NOTICE_PERIOD' | 'RESIGNED'>('ACTIVE');
  const [mResignDate, setMResignDate] = useState('');
  const [mLastWorkingDate, setMLastWorkingDate] = useState('');
  const [mResignReason, setMResignReason] = useState('');

  // Payroll states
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

  // Advance states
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

  // Muster states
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

  useEffect(() => {
    if (!activeStaff) return;
    setMFullName(activeStaff.fullName);
    setMFatherName(activeStaff.fatherOrSpouseName);
    setMDob(activeStaff.dob);
    setMPhone(activeStaff.phone);
    setMDept(activeStaff.department);
    setMDesignation(activeStaff.designation);
    setHodDesignation(activeStaff.designation);
    setMSite(activeStaff.assignedSite);
    setNewSite(activeStaff.assignedSite);
    setMCtc(String(activeStaff.baseCtc || 0));
    setMPermAddress(activeStaff.permanentAddress);
    setMCurrAddress(activeStaff.currentAddress);
    setMPan(activeStaff.panNumber);
    setMAadhaarRef(activeStaff.aadhaarKycRef);
    setMBankAcc(activeStaff.bankAccountNo);
    setMIfsc(activeStaff.ifscCode);
    setMOfferNo(activeStaff.offerLetterNo);
    setMOfferDate(activeStaff.offerDate);
    setMApptNo(activeStaff.appointmentLetterNo);
    setMApptDate(activeStaff.appointmentDate);
    setMExitStatus(activeStaff.exitStatus);
    setMResignDate(activeStaff.resignationDate);
    setMLastWorkingDate(activeStaff.lastWorkingDate);
    setMResignReason(activeStaff.resignationReason);
    setItCompanyEmail(activeStaff.companyEmail);
    setItRole(activeStaff.role);
    setAdvDeduction(String(Math.min(activeStaff.advanceBalance, 5000)));
  }, [activeStaff]);

  function handleRoleSelectInIt(nextRole: ErpRole) {
    setItRole(nextRole);
    const defaultDept = ROLE_SCOPES[nextRole]?.dept;
    if (defaultDept === 'IT') {
      setNewDept('IT');
    }
  }

  function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const seq = 101 + staffList.length;
    const initialRole: ErpRole = newDept === 'IT' ? 'IT_SUPPORT_ENGINEER' : 'SITE_ENGINEER';
    const created: StaffMember = {
      id: `st-${Date.now()}`,
      empCode: newDept === 'IT' ? `UE-IT-${seq}` : `UE-EMP-${seq}`,
      fullName: newName.trim(),
      fatherOrSpouseName: '',
      dob: '',
      phone: '',
      department: newDept,
      designation: newDept === 'IT' ? 'IT Support Engineer' : 'Site Engineer',
      assignedSite: newSite,
      joiningDate: '2026-11-29',
      baseCtc: 600000,
      companyEmail: 'pending@universalengicon.com',
      role: initialRole,
      allowedModules: ROLE_SCOPES[initialRole].permissions,
      permanentAddress: '',
      currentAddress: '',
      panNumber: '',
      aadhaarKycRef: '',
      bankAccountNo: '',
      ifscCode: '',
      offerLetterNo: `UE/HR/OFR/2026/${seq}`,
      offerDate: '2026-11-29',
      appointmentLetterNo: `UE/HR/APT/2026/${seq}`,
      appointmentDate: '2026-11-29',
      exitStatus: 'ACTIVE',
      resignationDate: '',
      lastWorkingDate: '',
      resignationReason: '',
      advanceBalance: 0,
    };
    setStaffList((prev) => [...prev, created]);
    setSelectedStaffId(created.id);
    setNewName('');
    setMessage(
      `Added ${created.fullName} (${created.empCode}) under ${created.department} department.`
    );
  }

  async function handleSaveItProvisioning(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;
    const nextDept = ROLE_SCOPES[itRole]?.dept === 'IT' ? 'IT' : newDept;
    const nextModules = ROLE_SCOPES[itRole]?.permissions || [];

    if (supabase && !activeStaff.id.startsWith('st-')) {
      await supabase
        .from('employees')
        .update({
          department: nextDept,
          designation: hodDesignation.trim() || activeStaff.designation,
          assigned_site: newSite,
          company_email: itCompanyEmail.trim() || activeStaff.companyEmail,
          erp_role: itRole,
          allowed_modules: nextModules,
          it_provisioned_by: 'IT Department',
          it_provisioned_at: new Date().toISOString(),
        })
        .eq('id', activeStaff.id);
    }

    setStaffList((prev) =>
      prev.map((s) =>
        s.id === activeStaff.id
          ? {
              ...s,
              department: nextDept,
              designation: hodDesignation.trim() || s.designation,
              assignedSite: newSite,
              companyEmail: itCompanyEmail.trim() || s.companyEmail,
              role: itRole,
              allowedModules: nextModules,
            }
          : s
      )
    );
    setMessage(
      `IT provisioned ${itCompanyEmail} in ${nextDept} Dept with role ${itRole} for ${activeStaff.fullName}.`
    );
  }

  async function handleSaveMasterProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStaff) return;

    const updated: StaffMember = {
      ...activeStaff,
      fullName: mFullName.trim() || activeStaff.fullName,
      fatherOrSpouseName: mFatherName.trim(),
      dob: mDob,
      phone: mPhone.trim(),
      department: mDept,
      designation: mDesignation.trim() || activeStaff.designation,
      assignedSite: mSite.trim() || activeStaff.assignedSite,
      baseCtc: Number(mCtc) || 0,
      permanentAddress: mPermAddress.trim(),
      currentAddress: mCurrAddress.trim(),
      panNumber: mPan.trim().toUpperCase(),
      aadhaarKycRef: mAadhaarRef.trim(),
      bankAccountNo: mBankAcc.trim(),
      ifscCode: mIfsc.trim().toUpperCase(),
      offerLetterNo: mOfferNo.trim(),
      offerDate: mOfferDate,
      appointmentLetterNo: mApptNo.trim(),
      appointmentDate: mApptDate,
      exitStatus: mExitStatus,
      resignationDate: mResignDate,
      lastWorkingDate: mLastWorkingDate,
      resignationReason: mResignReason.trim(),
    };

    if (supabase && !activeStaff.id.startsWith('st-')) {
      await supabase
        .from('employees')
        .update({
          full_name: updated.fullName,
          father_or_spouse_name: updated.fatherOrSpouseName,
          dob: updated.dob || null,
          phone: updated.phone,
          department: updated.department,
          designation: updated.designation,
          assigned_site: updated.assignedSite,
          base_ctc: updated.baseCtc,
          permanent_address: updated.permanentAddress,
          current_address: updated.currentAddress,
          pan_number: updated.panNumber,
          aadhaar_kyc_ref: updated.aadhaarKycRef,
          bank_account_no: updated.bankAccountNo,
          ifsc_code: updated.ifscCode,
          offer_letter_no: updated.offerLetterNo,
          offer_date: updated.offerDate || null,
          appointment_letter_no: updated.appointmentLetterNo,
          appointment_date: updated.appointmentDate || null,
          exit_status: updated.exitStatus,
          resignation_date: updated.resignationDate || null,
          last_working_date: updated.lastWorkingDate || null,
          resignation_reason: updated.resignationReason,
        })
        .eq('id', activeStaff.id);
    }

    setStaffList((prev) =>
      prev.map((s) => (s.id === activeStaff.id ? updated : s))
    );
    setMessage(
      `Saved Employee Master & Letters for ${updated.fullName} (${updated.department}).`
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
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header + Dropdowns */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
              UNIVERSAL ENGICON PVT LTD • HR &amp; IT DEPARTMENT SETUP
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
                <option value="ONBOARDING">Staff Onboarding &amp; IT Department</option>
                <option value="MASTER">Employee Master, KYC &amp; Letters</option>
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
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#FAF8F5] px-3.5 py-2 text-sm font-semibold text-slate-900"
              >
                {staffList.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.empCode} — {st.fullName} ({st.department} • {st.role})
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

        {/* TAB 1: ONBOARDING + DEDICATED IT DEPARTMENT & IT ROLES */}
        {activeTab === 'ONBOARDING' && activeStaff && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-bold">
                    Staff Onboarding &amp; IT Department Provisioning — {activeStaff.fullName}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Department: <strong>{activeStaff.department}</strong> • Role:{' '}
                    <strong>{activeStaff.role}</strong> • Access:{' '}
                    {(ROLE_SCOPES[activeStaff.role]?.permissions || []).join(' • ')}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  {activeStaff.companyEmail}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <form
                  onSubmit={handleCreateStaff}
                  className="rounded-xl border border-slate-200 bg-[#FAF8F5]/60 p-4 space-y-3"
                >
                  <div className="text-xs font-bold uppercase text-amber-800">
                    HR New Staff Entry (Select Department)
                  </div>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="New Staff Full Name *"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={newDept}
                      onChange={(e) => setNewDept(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d} Department
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newSite}
                      onChange={(e) => setNewSite(e.target.value)}
                      placeholder="Site / Office"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5"
                  >
                    Create Staff in {newDept} Dept
                  </button>
                </form>

                <form
                  onSubmit={handleSaveItProvisioning}
                  className="rounded-xl border border-slate-200 bg-[#FAF8F5]/60 p-4 space-y-3"
                >
                  <div className="text-xs font-bold uppercase text-blue-800">
                    IT Department Role &amp; Access Assignment ({activeStaff.fullName})
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={hodDesignation}
                      onChange={(e) => setHodDesignation(e.target.value)}
                      placeholder="Designation"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="email"
                      value={itCompanyEmail}
                      onChange={(e) => setItCompanyEmail(e.target.value)}
                      placeholder="name@universalengicon.com"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <select
                    value={itRole}
                    onChange={(e) => handleRoleSelectInIt(e.target.value as ErpRole)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                  >
                    <optgroup label="IT Department Roles">
                      <option value="IT_HEAD">IT_HEAD (IT Department Lead &amp; Full IT)</option>
                      <option value="IT_SECURITY_RBAC_LEAD">
                        IT_SECURITY_RBAC_LEAD (RBAC &amp; Access Permissions)
                      </option>
                      <option value="IT_SYSTEM_ADMIN">
                        IT_SYSTEM_ADMIN (System &amp; Deployment Health)
                      </option>
                      <option value="IT_SUPPORT_ENGINEER">
                        IT_SUPPORT_ENGINEER (Email &amp; Ticket Support)
                      </option>
                    </optgroup>
                    <optgroup label="Other Enterprise Roles">
                      <option value="SITE_ENGINEER">SITE_ENGINEER (Restricted Site)</option>
                      <option value="PURCHASE_OFFICER">PURCHASE_OFFICER (Up to ₹20,000)</option>
                      <option value="PURCHASE_MANAGER">PURCHASE_MANAGER (₹20,000 – ₹5,00,000)</option>
                      <option value="VP_PROCUREMENT">VP_PROCUREMENT (Above ₹5,00,000)</option>
                      <option value="FINANCE_ACCOUNTS">FINANCE_ACCOUNTS</option>
                      <option value="HR_ADMIN">HR_ADMIN</option>
                      <option value="MANAGING_DIRECTOR">MANAGING_DIRECTOR</option>
                    </optgroup>
                  </select>
                  <div className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-700">
                    <strong>Assigned Scope ({itRole}):</strong>{' '}
                    {(ROLE_SCOPES[itRole]?.permissions || []).join(' • ')}
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold py-2.5"
                  >
                    Save IT Department Role &amp; Access
                  </button>
                </form>
              </div>
            </div>

            {/* IT Department Role Matrix Table */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-x-auto">
              <h3 className="text-base font-bold mb-3">
                IT Department Role Matrix &amp; Assigned Staff
              </h3>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b uppercase text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">IT Role</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Access &amp; Responsibilities</th>
                    <th className="py-2.5 px-3">Assigned Staff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(
                    [
                      'IT_HEAD',
                      'IT_SECURITY_RBAC_LEAD',
                      'IT_SYSTEM_ADMIN',
                      'IT_SUPPORT_ENGINEER',
                    ] as ErpRole[]
                  ).map((rKey) => {
                    const matched = staffList.filter((s) => s.role === rKey);
                    return (
                      <tr key={rKey}>
                        <td className="py-2.5 px-3 font-bold text-blue-900">{rKey}</td>
                        <td className="py-2.5 px-3 font-semibold">IT</td>
                        <td className="py-2.5 px-3">
                          {ROLE_SCOPES[rKey].permissions.join(' • ')}
                        </td>
                        <td className="py-2.5 px-3">
                          {matched.length > 0
                            ? matched
                                .map((m) => `${m.fullName} (${m.companyEmail})`)
                                .join(', ')
                            : 'Unassigned — Select employee & save role'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: EMPLOYEE MASTER, ADDRESS, PAN, AADHAAR KYC & LETTERS */}
        {activeTab === 'MASTER' && activeStaff && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveMasterProfile}
                className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-lg font-bold">
                      Employee Database ({activeStaff.empCode} • {mDept} Dept)
                    </h2>
                    <p className="text-xs text-slate-600">
                      Address, PAN, Aadhaar KYC Ref, Offer/Appointment &amp; Resignation Details
                    </p>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100">
                    {mExitStatus}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={mFullName}
                      onChange={(e) => setMFullName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Father / Spouse Name
                    </label>
                    <input
                      type="text"
                      value={mFatherName}
                      onChange={(e) => setMFatherName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Department
                    </label>
                    <select
                      value={mDept}
                      onChange={(e) => setMDept(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      DOB
                    </label>
                    <input
                      type="date"
                      value={mDob}
                      onChange={(e) => setMDob(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Mobile No.
                    </label>
                    <input
                      type="text"
                      value={mPhone}
                      onChange={(e) => setMPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Designation
                    </label>
                    <input
                      type="text"
                      value={mDesignation}
                      onChange={(e) => setMDesignation(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Annual CTC (₹)
                    </label>
                    <input
                      type="number"
                      value={mCtc}
                      onChange={(e) => setMCtc(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Permanent Address
                    </label>
                    <textarea
                      rows={2}
                      value={mPermAddress}
                      onChange={(e) => setMPermAddress(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Current Address
                    </label>
                    <textarea
                      rows={2}
                      value={mCurrAddress}
                      onChange={(e) => setMCurrAddress(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      PAN Number
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={mPan}
                      onChange={(e) => setMPan(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Aadhaar KYC Ref
                    </label>
                    <input
                      type="text"
                      value={mAadhaarRef}
                      onChange={(e) => setMAadhaarRef(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Bank A/c No.
                    </label>
                    <input
                      type="text"
                      value={mBankAcc}
                      onChange={(e) => setMBankAcc(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      value={mIfsc}
                      onChange={(e) => setMIfsc(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-[#FAF8F5] p-3 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Offer Letter No.
                    </label>
                    <input
                      type="text"
                      value={mOfferNo}
                      onChange={(e) => setMOfferNo(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Offer Date
                    </label>
                    <input
                      type="date"
                      value={mOfferDate}
                      onChange={(e) => setMOfferDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Appointment No.
                    </label>
                    <input
                      type="text"
                      value={mApptNo}
                      onChange={(e) => setMApptNo(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Appointment Date
                    </label>
                    <input
                      type="date"
                      value={mApptDate}
                      onChange={(e) => setMApptDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-rose-50/70 p-3 rounded-xl border border-rose-200">
                  <div>
                    <label className="block text-xs font-semibold text-rose-900 mb-1">
                      Status
                    </label>
                    <select
                      value={mExitStatus}
                      onChange={(e) =>
                        setMExitStatus(
                          e.target.value as 'ACTIVE' | 'NOTICE_PERIOD' | 'RESIGNED'
                        )
                      }
                      className="w-full rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="NOTICE_PERIOD">NOTICE_PERIOD</option>
                      <option value="RESIGNED">RESIGNED</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-rose-900 mb-1">
                      Resign Date
                    </label>
                    <input
                      type="date"
                      value={mResignDate}
                      onChange={(e) => setMResignDate(e.target.value)}
                      className="w-full rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-rose-900 mb-1">
                      Last Working Date
                    </label>
                    <input
                      type="date"
                      value={mLastWorkingDate}
                      onChange={(e) => setMLastWorkingDate(e.target.value)}
                      className="w-full rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-rose-900 mb-1">
                      Reason
                    </label>
                    <input
                      type="text"
                      value={mResignReason}
                      onChange={(e) => setMResignReason(e.target.value)}
                      className="w-full rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5"
                >
                  Save Employee Record &amp; Letters
                </button>
              </form>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold">Official HR Letters</h2>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedLetter('OFFER')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                          selectedLetter === 'OFFER'
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Offer
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedLetter('APPOINTMENT')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                          selectedLetter === 'APPOINTMENT'
                            ? 'bg-blue-700 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Appointment
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedLetter('RESIGNATION')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                          selectedLetter === 'RESIGNATION'
                            ? 'bg-rose-700 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Resignation
                      </button>
                    </div>
                  </div>

                  <div className="border border-slate-300 rounded-xl p-5 bg-[#FAF8F5] text-xs leading-relaxed space-y-3">
                    <div className="border-b border-slate-300 pb-2 text-center">
                      <div className="text-sm font-extrabold text-slate-900">
                        UNIVERSAL ENGICON PVT LTD
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Civil Construction, Infrastructure &amp; Real Estate • Patna, Bihar
                      </div>
                    </div>

                    {selectedLetter === 'OFFER' && (
                      <div className="space-y-2">
                        <div className="flex justify-between font-semibold">
                          <span>Ref: {mOfferNo || 'UE/HR/OFR/2026'}</span>
                          <span>Date: {mOfferDate || '2026-11-29'}</span>
                        </div>
                        <p>
                          To, <strong>{mFullName}</strong> ({mDept} Dept)
                          <br />
                          Address: {mPermAddress || 'Patna, Bihar'}
                          <br />
                          PAN: <strong>{mPan || 'N/A'}</strong> | KYC:{' '}
                          <strong>{mAadhaarRef || 'Verified'}</strong>
                        </p>
                        <p>
                          Offer for <strong>{mDesignation}</strong> at{' '}
                          <strong>UNIVERSAL ENGICON PVT LTD</strong> ({mSite}), Annual CTC:{' '}
                          <strong>{formatINR(Number(mCtc) || 0)}</strong>.
                        </p>
                      </div>
                    )}

                    {selectedLetter === 'APPOINTMENT' && (
                      <div className="space-y-2">
                        <div className="flex justify-between font-semibold">
                          <span>Ref: {mApptNo || 'UE/HR/APT/2026'}</span>
                          <span>Date: {mApptDate || '2026-11-29'}</span>
                        </div>
                        <p>
                          Code: <strong>{activeStaff.empCode}</strong> • Name:{' '}
                          <strong>{mFullName}</strong>
                          <br />
                          Dept: <strong>{mDept}</strong> • Role: <strong>{itRole}</strong>
                          <br />
                          Address: {mCurrAddress || mPermAddress || 'Patna, Bihar'}
                        </p>
                        <p>
                          Appointed as <strong>{mDesignation}</strong> effective{' '}
                          <strong>{mApptDate}</strong> at <strong>{mSite}</strong> on CTC{' '}
                          <strong>{formatINR(Number(mCtc) || 0)}</strong>.
                        </p>
                      </div>
                    )}

                    {selectedLetter === 'RESIGNATION' && (
                      <div className="space-y-2">
                        <div className="flex justify-between font-semibold">
                          <span>Code: {activeStaff.empCode}</span>
                          <span>Date: {mLastWorkingDate || mResignDate || '2026-11-29'}</span>
                        </div>
                        <p>
                          To, <strong>{mFullName}</strong> ({mDesignation}, {mDept} Dept)
                          <br />
                          Address: {mPermAddress || 'Patna, Bihar'}
                        </p>
                        <p>
                          Resignation dated <strong>{mResignDate || '—'}</strong> (Reason:{' '}
                          {mResignReason || 'Personal'}) accepted. Relieved effective{' '}
                          <strong>{mLastWorkingDate || '—'}</strong>.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-sm font-semibold py-2.5"
                >
                  Print / Save Letter as PDF
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CORPORATE PAYROLL */}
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

        {/* TAB 4: SALARY ADVANCE LEDGER */}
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

        {/* TAB 5: CONTRACTOR LABOUR MUSTER ROLL */}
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