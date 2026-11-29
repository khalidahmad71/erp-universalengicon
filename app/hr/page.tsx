'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { forwardEmployeeToIT } from '@/lib/it-provisioning';
import {
  Users,
  UserPlus,
  Wallet,
  CreditCard,
  CalendarCheck,
  HardHat,
  FileText,
  ArrowRightLeft,
  Send,
  CheckCircle2,
  AlertCircle,
  Search,
  Plus,
  RefreshCw,
  Building2,
  X,
  ShieldCheck,
} from 'lucide-react';

type HrTab =
  | 'ONBOARDING'
  | 'EMPLOYEES'
  | 'PAYROLL'
  | 'ADVANCES'
  | 'ATTENDANCE'
  | 'MUSTER_ROLL'
  | 'DOCUMENTS';

interface EmployeeRecord {
  id: string;
  employee_code: string;
  full_name: string;
  department: string;
  designation: string;
  site_location: string;
  phone: string;
  personal_email: string;
  corporate_email: string;
  joining_date: string;
  basic_salary: number;
  hra: number;
  allowances: number;
  aadhaar_no: string;
  pan_no: string;
  address: string;
  job_profile: string;
  assigned_role: string;
  status: 'ACTIVE' | 'ONBOARDING' | 'RESIGNED';
  it_forwarded: boolean;
  offer_letter_ref: string;
  appointment_letter_ref: string;
  resignation_letter_ref: string;
  cl_balance: number;
  sl_balance: number;
  el_balance: number;
}

interface AdvanceRecord {
  id: string;
  employee_code: string;
  employee_name: string;
  amount: number;
  recovered_amount: number;
  reason: string;
  date: string;
  status: 'OPEN' | 'SETTLED';
}

interface MusterRecord {
  id: string;
  date: string;
  site_location: string;
  contractor_name: string;
  mason_count: number;
  helper_count: number;
  daily_wage_total: number;
  remarks: string;
}

const DEPARTMENTS = [
  'Civil Execution & Site',
  'Procurement & Purchase',
  'Central Store & Inventory',
  'Finance & Accounts',
  'Human Resources (HR)',
  'Real Estate Sales & CRM',
  'Plant & Machinery',
  'IT & Systems',
  'Management / Corporate',
];

const ERP_ROLES = [
  { value: 'SITE_ENGINEER', label: 'Site Engineer (Restricted Site Access)' },
  { value: 'PURCHASE_OFFICER', label: 'Purchase Officer (PO up to ₹20k)' },
  { value: 'PURCHASE_MANAGER', label: 'Purchase Manager (PO ₹20k – ₹5L)' },
  { value: 'VP_PROCUREMENT', label: 'VP Procurement (PO > ₹5L)' },
  { value: 'STORE_MANAGER', label: 'Central Store & GRN Manager' },
  { value: 'ACCOUNTANT', label: 'Finance & GST Accountant' },
  { value: 'HR_MANAGER', label: 'HR & Payroll Manager' },
  { value: 'SALES_EXECUTIVE', label: 'Real Estate Sales Executive' },
  { value: 'IT_ADMIN', label: 'IT Administrator' },
  { value: 'MD', label: 'Managing Director' },
];

export default function HRManagementPage() {
  const [activeTab, setActiveTab] = useState<HrTab>('ONBOARDING');
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [musterRolls, setMusterRolls] = useState<MusterRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // 3-Step Onboarding Form State
  const [onboardStep, setOnboardStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [onboardForm, setOnboardForm] = useState({
    employee_code: '',
    full_name: '',
    phone: '',
    personal_email: '',
    joining_date: new Date().toISOString().split('T')[0],
    aadhaar_no: '',
    pan_no: '',
    address: '',
    basic_salary: '',
    hra: '',
    allowances: '',
    department: 'Civil Execution & Site',
    designation: '',
    site_location: 'Head Office - Patna',
    assigned_role: 'SITE_ENGINEER',
    job_profile: '',
    corporate_email: '',
    offer_letter_ref: '',
    appointment_letter_ref: '',
  });

  // Site Transfer Modal State
  const [transferEmp, setTransferEmp] = useState<EmployeeRecord | null>(null);
  const [newSiteLocation, setNewSiteLocation] = useState<string>('');

  // Salary Advance Form State
  const [advanceForm, setAdvanceForm] = useState({
    employee_code: '',
    amount: '',
    reason: '',
    date: new Date().toISOString().split('T')[0],
  });

  // Contractor Muster Roll Form State
  const [musterForm, setMusterForm] = useState({
    date: new Date().toISOString().split('T')[0],
    site_location: 'Patna Site',
    contractor_name: '',
    mason_count: '0',
    helper_count: '0',
    daily_wage_total: '',
    remarks: '',
  });

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4500);
  };

  const fetchEmployees = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('hr_employees')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      // Table agar abhi empty/absent hai toh crash na ho
      console.warn('hr_employees fetch note:', error.message);
    } else if (data) {
      setEmployees(data as EmployeeRecord[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  // Step 3 Final Submit: Save Employee + Forward to IT Provisioning Queue
  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardForm.employee_code.trim() || !onboardForm.full_name.trim() || !onboardForm.designation.trim()) {
      setErrorMsg('Employee Code, Full Name aur Designation zaroori hain.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const empCode = onboardForm.employee_code.trim().toUpperCase();
    const newRecord: EmployeeRecord = {
      id: crypto.randomUUID(),
      employee_code: empCode,
      full_name: onboardForm.full_name.trim(),
      department: onboardForm.department,
      designation: onboardForm.designation.trim(),
      site_location: onboardForm.site_location.trim() || 'Head Office - Patna',
      phone: onboardForm.phone.trim(),
      personal_email: onboardForm.personal_email.trim(),
      corporate_email: onboardForm.corporate_email.trim().toLowerCase(),
      joining_date: onboardForm.joining_date,
      basic_salary: Number(onboardForm.basic_salary) || 0,
      hra: Number(onboardForm.hra) || 0,
      allowances: Number(onboardForm.allowances) || 0,
      aadhaar_no: onboardForm.aadhaar_no.trim(),
      pan_no: onboardForm.pan_no.trim().toUpperCase(),
      address: onboardForm.address.trim(),
      job_profile: onboardForm.job_profile.trim(),
      assigned_role: onboardForm.assigned_role,
      status: 'ONBOARDING',
      it_forwarded: true,
      offer_letter_ref: onboardForm.offer_letter_ref.trim(),
      appointment_letter_ref: onboardForm.appointment_letter_ref.trim(),
      resignation_letter_ref: '',
      cl_balance: 12,
      sl_balance: 10,
      el_balance: 15,
    };

    // 1. Save to hr_employees (if table exists in Supabase)
    const { error: dbErr } = await supabase.from('hr_employees').insert([
      {
        employee_code: newRecord.employee_code,
        full_name: newRecord.full_name,
        department: newRecord.department,
        designation: newRecord.designation,
        site_location: newRecord.site_location,
        phone: newRecord.phone,
        personal_email: newRecord.personal_email,
        corporate_email: newRecord.corporate_email,
        joining_date: newRecord.joining_date,
        basic_salary: newRecord.basic_salary,
        hra: newRecord.hra,
        allowances: newRecord.allowances,
        aadhaar_no: newRecord.aadhaar_no,
        pan_no: newRecord.pan_no,
        address: newRecord.address,
        job_profile: newRecord.job_profile,
        assigned_role: newRecord.assigned_role,
        status: newRecord.status,
        it_forwarded: true,
        offer_letter_ref: newRecord.offer_letter_ref,
        appointment_letter_ref: newRecord.appointment_letter_ref,
        cl_balance: 12,
        sl_balance: 10,
        el_balance: 15,
      },
    ]);

    if (dbErr) {
      // Local state update even if hr_employees table schema differs
      setEmployees((prev) => [newRecord, ...prev]);
    } else {
      await fetchEmployees();
    }

    // 2. Forward directly to IT Provisioning Queue (Supabase it_provisioning_requests)
    const itRes = await forwardEmployeeToIT({
      employee_code: newRecord.employee_code,
      employee_name: newRecord.full_name,
      department: newRecord.department,
      designation: newRecord.designation,
      site_location: newRecord.site_location,
      job_profile: newRecord.job_profile,
      requested_by: 'HR / Dept Head',
      corporate_email: newRecord.corporate_email,
      assigned_role: newRecord.assigned_role,
    });

    setSubmitting(false);

    if (!itRes.ok && !itRes.alreadyExists) {
      setErrorMsg(itRes.message);
    } else {
      showToast(itRes.message);
      setOnboardStep(1);
      setOnboardForm({
        employee_code: '',
        full_name: '',
        phone: '',
        personal_email: '',
        joining_date: new Date().toISOString().split('T')[0],
        aadhaar_no: '',
        pan_no: '',
        address: '',
        basic_salary: '',
        hra: '',
        allowances: '',
        department: 'Civil Execution & Site',
        designation: '',
        site_location: 'Head Office - Patna',
        assigned_role: 'SITE_ENGINEER',
        job_profile: '',
        corporate_email: '',
        offer_letter_ref: '',
        appointment_letter_ref: '',
      });
    }
  };

  // Manual Forward to IT from Employee Master
  const handleManualForwardToIT = async (emp: EmployeeRecord) => {
    setErrorMsg(null);
    const itRes = await forwardEmployeeToIT({
      employee_code: emp.employee_code,
      employee_name: emp.full_name,
      department: emp.department,
      designation: emp.designation,
      site_location: emp.site_location,
      job_profile: emp.job_profile,
      requested_by: 'HR / Dept Head',
      corporate_email: emp.corporate_email,
      assigned_role: emp.assigned_role,
    });

    if (!itRes.ok) {
      setErrorMsg(itRes.message);
    } else {
      setEmployees((prev) =>
        prev.map((item) => (item.id === emp.id ? { ...item, it_forwarded: true } : item))
      );
      showToast(itRes.message);
    }
  };

  // Site Transfer Handler
  const handleSiteTransfer = async () => {
    if (!transferEmp || !newSiteLocation.trim()) return;
    await supabase
      .from('hr_employees')
      .update({ site_location: newSiteLocation.trim() })
      .eq('employee_code', transferEmp.employee_code);

    setEmployees((prev) =>
      prev.map((e) =>
        e.id === transferEmp.id ? { ...e, site_location: newSiteLocation.trim() } : e
      )
    );
    showToast(`${transferEmp.full_name} ko ${newSiteLocation.trim()} transfer kar diya gaya.`);
    setTransferEmp(null);
    setNewSiteLocation('');
  };

  // Salary Advance Handler
  const handleAddAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.employee_code === advanceForm.employee_code);
    if (!emp || !advanceForm.amount) {
      setErrorMsg('Valid employee aur advance amount select karein.');
      return;
    }
    const rec: AdvanceRecord = {
      id: crypto.randomUUID(),
      employee_code: emp.employee_code,
      employee_name: emp.full_name,
      amount: Number(advanceForm.amount),
      recovered_amount: 0,
      reason: advanceForm.reason.trim() || 'Salary Advance',
      date: advanceForm.date,
      status: 'OPEN',
    };
    setAdvances((prev) => [rec, ...prev]);
    setAdvanceForm({
      employee_code: '',
      amount: '',
      reason: '',
      date: new Date().toISOString().split('T')[0],
    });
    showToast(`₹${rec.amount.toLocaleString('en-IN')} advance ledger mein record ho gaya.`);
  };

  // Contractor Muster Roll Handler
  const handleAddMuster = (e: React.FormEvent) => {
    e.preventDefault();
    if (!musterForm.contractor_name.trim()) {
      setErrorMsg('Contractor ka naam enter karein.');
      return;
    }
    const rec: MusterRecord = {
      id: crypto.randomUUID(),
      date: musterForm.date,
      site_location: musterForm.site_location.trim(),
      contractor_name: musterForm.contractor_name.trim(),
      mason_count: Number(musterForm.mason_count) || 0,
      helper_count: Number(musterForm.helper_count) || 0,
      daily_wage_total: Number(musterForm.daily_wage_total) || 0,
      remarks: musterForm.remarks.trim(),
    };
    setMusterRolls((prev) => [rec, ...prev]);
    setMusterForm({
      date: new Date().toISOString().split('T')[0],
      site_location: 'Patna Site',
      contractor_name: '',
      mason_count: '0',
      helper_count: '0',
      daily_wage_total: '',
      remarks: '',
    });
    showToast('Contractor labour muster roll entry save ho gayi.');
  };

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.full_name.toLowerCase().includes(q) ||
        e.employee_code.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.site_location.toLowerCase().includes(q)
    );
  }, [employees, searchQuery]);

  const getPendingAdvanceForEmployee = (empCode: string) => {
    return advances
      .filter((a) => a.employee_code === empCode && a.status === 'OPEN')
      .reduce((sum, a) => sum + (a.amount - a.recovered_amount), 0);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600 text-white rounded-lg shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900">
              HR, Staff Onboarding &amp; Corporate Payroll
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • 3-Step Onboarding → IT Provisioning Queue, Payroll &amp; Site Muster Roll
            </p>
          </div>
        </div>

        <button
          onClick={fetchEmployees}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 transition-all"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Sync HR Data
        </button>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="mb-4 flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Module Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { key: 'ONBOARDING', label: '3-Step Onboarding', icon: UserPlus },
          { key: 'EMPLOYEES', label: 'Employee Master & Transfer', icon: Users },
          { key: 'PAYROLL', label: 'Corporate Payroll', icon: Wallet },
          { key: 'ADVANCES', label: 'Salary Advance Ledger', icon: CreditCard },
          { key: 'ATTENDANCE', label: 'Attendance & CL/SL/EL', icon: CalendarCheck },
          { key: 'MUSTER_ROLL', label: 'Contractor Muster Roll', icon: HardHat },
          { key: 'DOCUMENTS', label: 'KYC & Letters Database', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as HrTab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-blue-600 text-white shadow-[0_3px_0_0_#1e40af]'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: 3-STEP STAFF ONBOARDING -> IT PROVISIONING */}
      {activeTab === 'ONBOARDING' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                3-Step Staff Onboarding &amp; IT Access Handover
              </h2>
              <p className="text-xs text-slate-500">
                Step 1: HR Basic &amp; KYC → Step 2: Dept Head Role &amp; Job Profile → Step 3: Forward to IT Provisioning Queue
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span
                className={`px-3 py-1.5 rounded-full ${
                  onboardStep === 1 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                1. HR &amp; KYC
              </span>
              <span
                className={`px-3 py-1.5 rounded-full ${
                  onboardStep === 2 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                2. Dept Head Scope
              </span>
              <span
                className={`px-3 py-1.5 rounded-full ${
                  onboardStep === 3 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                3. Forward to IT
              </span>
            </div>
          </div>

          <form onSubmit={handleCompleteOnboarding} className="space-y-6">
            {onboardStep === 1 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Employee Code *
                  </label>
                  <input
                    required
                    type="text"
                    value={onboardForm.employee_code}
                    onChange={(e) => setOnboardForm({ ...onboardForm, employee_code: e.target.value })}
                    placeholder="UEPL-EMP-001"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Full Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={onboardForm.full_name}
                    onChange={(e) => setOnboardForm({ ...onboardForm, full_name: e.target.value })}
                    placeholder="Employee Full Name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={onboardForm.joining_date}
                    onChange={(e) => setOnboardForm({ ...onboardForm, joining_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    value={onboardForm.phone}
                    onChange={(e) => setOnboardForm({ ...onboardForm, phone: e.target.value })}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Aadhaar Number
                  </label>
                  <input
                    type="text"
                    value={onboardForm.aadhaar_no}
                    onChange={(e) => setOnboardForm({ ...onboardForm, aadhaar_no: e.target.value })}
                    placeholder="XXXX-XXXX-XXXX"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    PAN Number
                  </label>
                  <input
                    type="text"
                    value={onboardForm.pan_no}
                    onChange={(e) => setOnboardForm({ ...onboardForm, pan_no: e.target.value })}
                    placeholder="ABCDE1234F"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Basic Salary (₹/Month)
                  </label>
                  <input
                    type="number"
                    value={onboardForm.basic_salary}
                    onChange={(e) => setOnboardForm({ ...onboardForm, basic_salary: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    HRA (₹/Month)
                  </label>
                  <input
                    type="number"
                    value={onboardForm.hra}
                    onChange={(e) => setOnboardForm({ ...onboardForm, hra: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Site / Other Allowances (₹)
                  </label>
                  <input
                    type="number"
                    value={onboardForm.allowances}
                    onChange={(e) => setOnboardForm({ ...onboardForm, allowances: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Permanent / Present Address
                  </label>
                  <input
                    type="text"
                    value={onboardForm.address}
                    onChange={(e) => setOnboardForm({ ...onboardForm, address: e.target.value })}
                    placeholder="Full residential address"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            )}

            {onboardStep === 2 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Department *
                  </label>
                  <select
                    value={onboardForm.department}
                    onChange={(e) => setOnboardForm({ ...onboardForm, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Designation *
                  </label>
                  <input
                    required
                    type="text"
                    value={onboardForm.designation}
                    onChange={(e) => setOnboardForm({ ...onboardForm, designation: e.target.value })}
                    placeholder="e.g. Site Engineer, Purchase Officer"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Assigned Site / Project Location
                  </label>
                  <input
                    type="text"
                    value={onboardForm.site_location}
                    onChange={(e) => setOnboardForm({ ...onboardForm, site_location: e.target.value })}
                    placeholder="Head Office - Patna"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    ERP Access Role (Dept Head Recommendation)
                  </label>
                  <select
                    value={onboardForm.assigned_role}
                    onChange={(e) => setOnboardForm({ ...onboardForm, assigned_role: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {ERP_ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Offer Letter Ref No.
                  </label>
                  <input
                    type="text"
                    value={onboardForm.offer_letter_ref}
                    onChange={(e) => setOnboardForm({ ...onboardForm, offer_letter_ref: e.target.value })}
                    placeholder="UEPL/HR/OFFER/2026-01"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Appointment Letter Ref No.
                  </label>
                  <input
                    type="text"
                    value={onboardForm.appointment_letter_ref}
                    onChange={(e) =>
                      setOnboardForm({ ...onboardForm, appointment_letter_ref: e.target.value })
                    }
                    placeholder="UEPL/HR/APPT/2026-01"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Job Profile &amp; Restricted Scope Notes (For IT Team)
                  </label>
                  <textarea
                    rows={3}
                    value={onboardForm.job_profile}
                    onChange={(e) => setOnboardForm({ ...onboardForm, job_profile: e.target.value })}
                    placeholder="e.g. Site execution, DPR entry, material indents aur site daily payment verification only..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            )}

            {onboardStep === 3 && (
              <div className="space-y-4">
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-indigo-600 mt-0.5 shrink-0" />
                  <div className="text-sm text-indigo-950">
                    <p className="font-bold">Direct IT Department Provisioning Handover</p>
                    <p className="text-xs text-indigo-800 mt-1">
                      Submit karne par employee HR Master mein save hoga aur seedha{' '}
                      <strong>IT Provisioning Queue (/it-provisioning)</strong> mein chala jayega jahan IT Admin corporate email aur RBAC modules activate karega.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200 text-sm">
                  <div>
                    <span className="text-xs text-slate-500 block">Employee</span>
                    <strong>
                      {onboardForm.full_name || '-'} ({onboardForm.employee_code || '-'})
                    </strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Department &amp; Designation</span>
                    <strong>
                      {onboardForm.department} — {onboardForm.designation || '-'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Assigned Site</span>
                    <strong>{onboardForm.site_location}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Recommended ERP Role</span>
                    <strong>{onboardForm.assigned_role}</strong>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Suggested Corporate Email ID (Optional — IT can edit)
                  </label>
                  <input
                    type="email"
                    value={onboardForm.corporate_email}
                    onChange={(e) => setOnboardForm({ ...onboardForm, corporate_email: e.target.value })}
                    placeholder="name@universalengicon.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            )}

            {/* Step Navigation Buttons */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                disabled={onboardStep === 1}
                onClick={() => setOnboardStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-40"
              >
                Previous Step
              </button>

              {onboardStep < 3 ? (
                <button
                  type="button"
                  onClick={() => setOnboardStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s))}
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg shadow-[0_3px_0_0_#1e40af] hover:bg-blue-700"
                >
                  Next Step →
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 rounded-lg shadow-[0_3px_0_0_#065f46] hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Forwarding to IT...' : 'Complete Onboarding & Forward to IT'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: EMPLOYEE MASTER & SITE TRANSFER */}
      {activeTab === 'EMPLOYEES' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">
              Employee Master Directory ({employees.length})
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee, code, site..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {filteredEmployees.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Abhi koi employee record nahi hai. <strong>3-Step Onboarding</strong> se staff add karein.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Current Site</th>
                    <th className="py-3 px-4">ERP Role</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{emp.full_name}</div>
                        <div className="text-xs text-slate-500">
                          {emp.employee_code} • {emp.designation}
                        </div>
                      </td>
                      <td className="py-3 px-4">{emp.department}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                          <Building2 className="w-3.5 h-3.5 text-blue-600" />
                          {emp.site_location}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-1 text-xs font-bold bg-slate-100 border border-slate-300 rounded">
                          {emp.assigned_role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => {
                            setTransferEmp(emp);
                            setNewSiteLocation(emp.site_location);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          Transfer Site
                        </button>
                        <button
                          onClick={() => handleManualForwardToIT(emp)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Forward to IT
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CORPORATE PAYROLL */}
      {activeTab === 'PAYROLL' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              Monthly Corporate Payroll &amp; Advance Deduction Sheet
            </h2>
          </div>
          <div className="overflow-x-auto">
            {employees.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Payroll calculate karne ke liye pehle employees onboard karein.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4 text-right">Basic (₹)</th>
                    <th className="py-3 px-4 text-right">HRA + Allow. (₹)</th>
                    <th className="py-3 px-4 text-right">Gross (₹)</th>
                    <th className="py-3 px-4 text-right">Advance Ded. (₹)</th>
                    <th className="py-3 px-4 text-right">Net Payable (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {employees.map((emp) => {
                    const gross = emp.basic_salary + emp.hra + emp.allowances;
                    const advDed = getPendingAdvanceForEmployee(emp.employee_code);
                    const net = Math.max(0, gross - advDed);
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold">
                          {emp.full_name}{' '}
                          <span className="text-xs text-slate-500 block font-normal">
                            {emp.employee_code}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {emp.basic_salary.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {(emp.hra + emp.allowances).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold">
                          {gross.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right text-rose-600 font-semibold">
                          -{advDed.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-700">
                          ₹{net.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SALARY ADVANCE LEDGER */}
      {activeTab === 'ADVANCES' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddAdvance}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-slate-900">Issue Salary Advance</h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Select Employee
              </label>
              <select
                required
                value={advanceForm.employee_code}
                onChange={(e) => setAdvanceForm({ ...advanceForm, employee_code: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Select Employee --</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.employee_code}>
                    {e.employee_code} — {e.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Amount (₹)
              </label>
              <input
                required
                type="number"
                value={advanceForm.amount}
                onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Reason / Remarks
              </label>
              <input
                type="text"
                value={advanceForm.reason}
                onChange={(e) => setAdvanceForm({ ...advanceForm, reason: e.target.value })}
                placeholder="Medical / Site emergency"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg shadow-[0_3px_0_0_#1e40af] hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Record Advance
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 font-bold text-slate-900">
              Advance Ledger Entries ({advances.length})
            </div>
            {advances.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Koi salary advance record nahi hai.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4 text-right">Amount (₹)</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {advances.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4">{a.date}</td>
                      <td className="py-3 px-4 font-semibold">{a.employee_name}</td>
                      <td className="py-3 px-4">{a.reason}</td>
                      <td className="py-3 px-4 text-right font-bold">
                        ₹{a.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-800 rounded-full">
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: ATTENDANCE & LEAVE (CL / SL / EL) */}
      {activeTab === 'ATTENDANCE' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 font-bold text-slate-900">
            Staff Leave Balances (CL / SL / EL)
          </div>
          {employees.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Abhi koi employee record nahi hai.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Site</th>
                  <th className="py-3 px-4 text-center">Casual Leave (CL)</th>
                  <th className="py-3 px-4 text-center">Sick Leave (SL)</th>
                  <th className="py-3 px-4 text-center">Earned Leave (EL)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="py-3 px-4 font-semibold">
                      {emp.full_name} ({emp.employee_code})
                    </td>
                    <td className="py-3 px-4">{emp.site_location}</td>
                    <td className="py-3 px-4 text-center font-bold text-blue-700">
                      {emp.cl_balance}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-amber-700">
                      {emp.sl_balance}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-700">
                      {emp.el_balance}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 6: CONTRACTOR LABOUR MUSTER ROLL */}
      {activeTab === 'MUSTER_ROLL' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddMuster}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-slate-900">Daily Labour Muster Entry</h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Date</label>
              <input
                type="date"
                value={musterForm.date}
                onChange={(e) => setMusterForm({ ...musterForm, date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Contractor Name *
              </label>
              <input
                required
                type="text"
                value={musterForm.contractor_name}
                onChange={(e) => setMusterForm({ ...musterForm, contractor_name: e.target.value })}
                placeholder="Contractor / Agency Name"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Masons
                </label>
                <input
                  type="number"
                  value={musterForm.mason_count}
                  onChange={(e) => setMusterForm({ ...musterForm, mason_count: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Helpers
                </label>
                <input
                  type="number"
                  value={musterForm.helper_count}
                  onChange={(e) => setMusterForm({ ...musterForm, helper_count: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Total Daily Wage (₹)
              </label>
              <input
                type="number"
                value={musterForm.daily_wage_total}
                onChange={(e) => setMusterForm({ ...musterForm, daily_wage_total: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg shadow-[0_3px_0_0_#1e40af] hover:bg-blue-700"
            >
              Save Muster Entry
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 font-bold text-slate-900">
              Contractor Labour Muster Register ({musterRolls.length})
            </div>
            {musterRolls.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Koi muster roll entry nahi hai.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Contractor</th>
                    <th className="py-3 px-4 text-center">Masons</th>
                    <th className="py-3 px-4 text-center">Helpers</th>
                    <th className="py-3 px-4 text-right">Wage (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {musterRolls.map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 px-4">{m.date}</td>
                      <td className="py-3 px-4 font-semibold">{m.contractor_name}</td>
                      <td className="py-3 px-4 text-center">{m.mason_count}</td>
                      <td className="py-3 px-4 text-center">{m.helper_count}</td>
                      <td className="py-3 px-4 text-right font-bold">
                        ₹{m.daily_wage_total.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: KYC & LETTERS DATABASE */}
      {activeTab === 'DOCUMENTS' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 font-bold text-slate-900">
            Employee KYC, Address &amp; Official Letters Database
          </div>
          {employees.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Abhi koi employee document record nahi hai.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Aadhaar / PAN</th>
                    <th className="py-3 px-4">Address</th>
                    <th className="py-3 px-4">Offer / Appointment Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {employees.map((emp) => (
                    <tr key={emp.id}>
                      <td className="py-3 px-4 font-semibold">
                        {emp.full_name}
                        <span className="block text-xs text-slate-500 font-normal">
                          {emp.employee_code}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div>Aadhaar: {emp.aadhaar_no || '-'}</div>
                        <div>PAN: {emp.pan_no || '-'}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{emp.address || '-'}</td>
                      <td className="py-3 px-4 text-xs">
                        <div>Offer: {emp.offer_letter_ref || '-'}</div>
                        <div>Appt: {emp.appointment_letter_ref || '-'}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Site Transfer Modal */}
      {transferEmp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Transfer Site — {transferEmp.full_name}
              </h3>
              <button onClick={() => setTransferEmp(null)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                New Site / Project Location
              </label>
              <input
                type="text"
                value={newSiteLocation}
                onChange={(e) => setNewSiteLocation(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setTransferEmp(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleSiteTransfer}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              >
                Confirm Transfer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}