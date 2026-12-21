'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getClientErpRole } from '@/lib/erp-session';
import type { ErpRole } from '@/lib/rbac';
import {
  Users,
  UserPlus,
  FileText,
  Award,
  Calculator,
  Printer,
  Send,
  Plus,
  CheckCircle2,
  AlertCircle,
  Building2,
  X,
  Briefcase,
  HardHat,
  KeyRound,
  ShieldCheck,
  Clock,
} from 'lucide-react';

const HR_APPROVER_ROLES: ErpRole[] = ['HR_MANAGER', 'MD', 'ADMIN'];
const FINANCE_POST_ROLES: ErpRole[] = ['MD', 'ADMIN', 'FINANCE_HEAD', 'ACCOUNTANT'];

const CONSTRUCTION_DESIGNATIONS = [
  'Project Director',
  'Construction Manager',
  'Project Manager (Civil)',
  'Assistant Project Manager (APM)',
  'Senior Civil Site Engineer',
  'Junior Civil Site Engineer',
  'Electrical Engineer',
  'MEP / Plumbing & HVAC Engineer',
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

const DEPARTMENTS = [
  'Civil Execution',
  'Electrical & MEP',
  'QS & Contracts',
  'QA / QC & Safety',
  'Stores & Procurement',
  'Real Estate Sales & Land',
  'Finance & Accounts',
  'HR & Administration',
];

const LABOR_CATEGORIES = [
  'Mason / Rajmistri',
  'Bar Bender / Fitter',
  'Carpenter / Shuttering',
  'Electrician / Plumber',
  'Unskilled Helper / Beldar',
  'Machine Operator',
] as const;

interface EmployeeRecord {
  id?: string;
  employee_code: string;
  full_name: string;
  designation: string;
  department: string;
  project_site: string;
  joining_date: string;
  mobile: string;
  email: string;
  pan_no: string;
  uan_pf_no: string;
  bank_account: string;
  ifsc_code: string;
  monthly_basic: number;
  monthly_hra: number;
  monthly_site_allowance: number;
  cost_allocation: 'PROJECT_WIP' | 'HO_OVERHEAD';
  pf_applicable: boolean;
  esic_applicable: boolean;
  state_code: 'BR' | 'WB' | 'JH' | 'UP' | 'DL';
  status: string;
}

interface MusterRecord {
  id?: string;
  attendance_date: string;
  project_site: string;
  contractor_or_gang: string;
  worker_name: string;
  skill_category: string;
  shift_status: 'Present' | 'Half-Day' | 'Absent';
  overtime_hours: number;
  daily_wage_rate: number;
  net_wage_payable?: number;
  remarks?: string;
}

type HrTabType = 'MASTER' | 'ADD_STAFF' | 'MUSTER' | 'LETTERS' | 'PAYROLL';

function UnifiedHRModulePageContent() {
  const searchParams = useSearchParams();
  const [role, setRole] = useState<ErpRole | null>(null);
  const [activeTab, setActiveTab] = useState<HrTabType>('MASTER');
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canHrApprove = role ? HR_APPROVER_ROLES.includes(role) : false;
  const canPostPayrollGl = role ? FINANCE_POST_ROLES.includes(role) : false;

  useEffect(() => {
    setRole(getClientErpRole());
  }, []);

  // Sync URL ?tab=... with activeTab
  useEffect(() => {
    const tabParam = searchParams.get('tab')?.toLowerCase();
    if (tabParam === 'onboarding' || tabParam === 'add_staff') {
      setActiveTab('ADD_STAFF');
    } else if (tabParam === 'muster') {
      setActiveTab('MUSTER');
    } else if (tabParam === 'letters') {
      setActiveTab('LETTERS');
    } else if (tabParam === 'payroll') {
      setActiveTab('PAYROLL');
    } else if (tabParam === 'master') {
      setActiveTab('MASTER');
    }
  }, [searchParams]);

  // Auto Employee Code Generator
  const generateNextEmpCode = (list: EmployeeRecord[]) => {
    const nextNum = list.length + 1;
    return `UEPL-EMP-${String(nextNum).padStart(3, '0')}`;
  };

  const [newEmp, setNewEmp] = useState<EmployeeRecord>({
    employee_code: 'UEPL-EMP-001',
    full_name: '',
    designation: 'Senior Civil Site Engineer',
    department: 'Civil Execution',
    project_site: 'PAT-SITE-01',
    joining_date: new Date().toISOString().slice(0, 10),
    mobile: '',
    email: '',
    pan_no: '',
    uan_pf_no: '',
    bank_account: '',
    ifsc_code: '',
    monthly_basic: 25000,
    monthly_hra: 10000,
    monthly_site_allowance: 5000,
    cost_allocation: 'PROJECT_WIP',
    pf_applicable: true,
    esic_applicable: false,
    state_code: 'BR',
    status: 'PENDING_HR_APPROVAL',
  });

  // Labor Muster Roll State
  const [musterDate, setMusterDate] = useState(new Date().toISOString().slice(0, 10));
  const [musterList, setMusterList] = useState<MusterRecord[]>([]);
  const [musterLoading, setMusterLoading] = useState(false);
  const [newMuster, setNewMuster] = useState<MusterRecord>({
    attendance_date: new Date().toISOString().slice(0, 10),
    project_site: 'PAT-SITE-01',
    contractor_or_gang: 'Direct Site Labor',
    worker_name: '',
    skill_category: 'Mason / Rajmistri',
    shift_status: 'Present',
    overtime_hours: 0,
    daily_wage_rate: 850,
    remarks: '',
  });

  // Offer / Appointment Letter Modal State
  const [letterModal, setLetterModal] = useState<{
    type: 'OFFER' | 'APPOINTMENT';
    emp: EmployeeRecord;
  } | null>(null);

  // Payroll State + HR Manager Approval Gate
  const [payrollMonth, setPayrollMonth] = useState('2026-12');
  const [daysWorkedMap, setDaysWorkedMap] = useState<Record<string, number>>({});
  const [tdsMap, setTdsMap] = useState<Record<string, number>>({});
  const [advMap, setAdvMap] = useState<Record<string, number>>({});
  const [payrollResult, setPayrollResult] = useState<any>(null);
  const [payrollHrApproved, setPayrollHrApproved] = useState(false);
  const [payrollLoading, setPayrollLoading] = useState(false);

  const loadEmployees = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('corporate_hr_employees')
      .select('*')
      .order('employee_code', { ascending: true });

    if (!error && data) {
      const list = data as EmployeeRecord[];
      setEmployees(list);
      setNewEmp((prev) => ({
        ...prev,
        employee_code: generateNextEmpCode(list),
      }));
    }
    setLoading(false);
  };

  const loadMusterRoll = async (dateStr: string) => {
    setMusterLoading(true);
    const { data, error } = await supabase
      .from('labor_muster_roll')
      .select('*')
      .eq('attendance_date', dateStr)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setMusterList(data as MusterRecord[]);
    }
    setMusterLoading(false);
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    loadMusterRoll(musterDate);
    setNewMuster((prev) => ({ ...prev, attendance_date: musterDate }));
  }, [musterDate]);

  useEffect(() => {
    setPayrollHrApproved(false);
  }, [payrollMonth]);

  const handleSaveNewStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!newEmp.full_name.trim()) {
      setErrorMsg('Employee ka poora naam enter karein.');
      return;
    }

    const { error } = await supabase.from('corporate_hr_employees').insert([
      {
        ...newEmp,
        status: 'PENDING_HR_APPROVAL',
        monthly_basic: Number(newEmp.monthly_basic || 0),
        monthly_hra: Number(newEmp.monthly_hra || 0),
        monthly_site_allowance: Number(newEmp.monthly_site_allowance || 0),
      },
    ]);

    if (error) {
      setErrorMsg(`Staff Save Error: ${error.message}`);
    } else {
      setSuccessMsg(
        `Staff ${newEmp.full_name} (${newEmp.employee_code}) save ho gaya hai aur ab HR Manager approval ke liye PENDING hai.`
      );
      setNewEmp({
        ...newEmp,
        full_name: '',
        mobile: '',
        email: '',
        pan_no: '',
        uan_pf_no: '',
        bank_account: '',
        ifsc_code: '',
        status: 'PENDING_HR_APPROVAL',
      });
      await loadEmployees();
      setActiveTab('MASTER');
    }
  };

  const handleHrEmployeeDecision = async (
    emp: EmployeeRecord,
    nextStatus: 'ACTIVE' | 'REJECTED'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!canHrApprove) {
      setErrorMsg('Sirf HR Manager, MD, ya Admin employee onboarding approve/reject kar sakte hain.');
      return;
    }

    const { error } = await supabase
      .from('corporate_hr_employees')
      .update({ status: nextStatus })
      .eq('employee_code', emp.employee_code);

    if (error) {
      setErrorMsg(`Approval Update Error: ${error.message}`);
    } else {
      setSuccessMsg(
        nextStatus === 'ACTIVE'
          ? `${emp.full_name} (${emp.employee_code}) HR Manager dwara Approve & Activate ho gaya hai!`
          : `${emp.full_name} (${emp.employee_code}) reject kar diya gaya hai.`
      );
      await loadEmployees();
    }
  };

  const handleSaveMusterEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!newMuster.worker_name.trim()) {
      setErrorMsg('Worker / Mistri ka naam enter karein.');
      return;
    }

    const { error } = await supabase.from('labor_muster_roll').insert([
      {
        attendance_date: musterDate,
        project_site: newMuster.project_site,
        contractor_or_gang: newMuster.contractor_or_gang,
        worker_name: newMuster.worker_name.trim(),
        skill_category: newMuster.skill_category,
        shift_status: newMuster.shift_status,
        overtime_hours: Number(newMuster.overtime_hours || 0),
        daily_wage_rate: Number(newMuster.daily_wage_rate || 0),
        remarks: newMuster.remarks || '',
      },
    ]);

    if (error) {
      setErrorMsg(`Muster Roll Save Error: ${error.message}`);
    } else {
      setSuccessMsg(`Attendance recorded for ${newMuster.worker_name} (${musterDate}).`);
      setNewMuster((prev) => ({
        ...prev,
        worker_name: '',
        overtime_hours: 0,
        remarks: '',
      }));
      await loadMusterRoll(musterDate);
    }
  };

  const handleRunPayroll = async (postToLedger: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const activeEmployees = employees.filter((e) => e.status === 'ACTIVE');
    if (activeEmployees.length === 0) {
      setErrorMsg('Payroll run karne ke liye kam se kam 1 HR-Approved (ACTIVE) employee hona zaroori hai.');
      return;
    }

    if (postToLedger) {
      if (!payrollHrApproved) {
        setErrorMsg('Finance Ledger mein post karne se pehle HR Manager ka payroll approval zaroori hai.');
        return;
      }
      if (!canPostPayrollGl) {
        setErrorMsg('Sirf MD, Admin, Finance Head, ya Accountant payroll JV post kar sakte hain.');
        return;
      }
    }

    setPayrollLoading(true);
    try {
      const items = activeEmployees.map((emp) => ({
        employeeCode: emp.employee_code,
        employeeName: emp.full_name,
        designation: emp.designation,
        department: emp.department,
        projectSite: emp.project_site,
        costAllocation: emp.cost_allocation,
        daysWorked: daysWorkedMap[emp.employee_code] ?? 30,
        totalDays: 30,
        monthlyBasic: Number(emp.monthly_basic),
        monthlyHra: Number(emp.monthly_hra),
        monthlySiteAllowance: Number(emp.monthly_site_allowance),
        pfApplicable: emp.pf_applicable,
        esicApplicable: emp.esic_applicable,
        stateCode: emp.state_code,
        monthlyTdsSec392: tdsMap[emp.employee_code] ?? 0,
        advanceRecovery: advMap[emp.employee_code] ?? 0,
      }));

      const res = await fetch('/api/v1/payroll/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payrollMonth, items, postToLedger }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Payroll processing failed');
      } else {
        setPayrollResult(data);
        if (!postToLedger) {
          setPayrollHrApproved(false);
          setSuccessMsg(
            `Payroll calculated for ${activeEmployees.length} active staff. Ab HR Manager se approve karwayein, phir Finance Ledger mein post hoga.`
          );
        } else {
          setSuccessMsg(
            `Payroll Posted! Journal Voucher ${data.voucherNo} finance_ledger mein post ho gaya hai.`
          );
        }
      }
    } finally {
      setPayrollLoading(false);
    }
  };

  const pendingHrCount = employees.filter(
    (e) => e.status === 'PENDING_HR_APPROVAL'
  ).length;

  const totalDailyMusterWage = musterList.reduce(
    (sum, item) => sum + Number(item.net_wage_payable || 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-sky-700 text-white rounded-xl shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
              HR Master, Labor Muster Roll &amp; Statutory Payroll
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • HR Manager Approval Gate • Auto Employee Code • Site Muster Roll • EPF/ESIC/PT/Sec 392 Payroll
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingHrCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 rounded-lg">
              <Clock className="w-3.5 h-3.5" />
              {pendingHrCount} Pending HR Approval
            </span>
          )}
          <Link
            href="/hr-provisioning"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
          >
            <UserPlus className="w-4 h-4" />
            HR → IT Login Provisioning
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => setActiveTab('MASTER')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold border transition-all ${
            activeTab === 'MASTER'
              ? 'bg-sky-700 text-white border-sky-800 shadow-sm'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          Employee Master ({employees.length})
        </button>

        <button
          onClick={() => {
            setNewEmp((prev) => ({
              ...prev,
              employee_code: generateNextEmpCode(employees),
            }));
            setActiveTab('ADD_STAFF');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold border transition-all ${
            activeTab === 'ADD_STAFF'
              ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
              : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
          }`}
        >
          <Plus className="w-4 h-4" />
          + Add New Staff (Auto Emp Code)
        </button>

        <button
          onClick={() => setActiveTab('MUSTER')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold border transition-all ${
            activeTab === 'MUSTER'
              ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
              : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-50'
          }`}
        >
          <HardHat className="w-4 h-4" />
          Labor Muster Roll ({musterList.length})
        </button>

        <button
          onClick={() => setActiveTab('LETTERS')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold border transition-all ${
            activeTab === 'LETTERS'
              ? 'bg-sky-700 text-white border-sky-800 shadow-sm'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
          }`}
        >
          <Award className="w-4 h-4" />
          Offer &amp; Appointment Letters
        </button>

        <button
          onClick={() => setActiveTab('PAYROLL')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold border transition-all ${
            activeTab === 'PAYROLL'
              ? 'bg-sky-700 text-white border-sky-800 shadow-sm'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
          }`}
        >
          <Calculator className="w-4 h-4" />
          Monthly Statutory Payroll &amp; GL
        </button>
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

      {/* TAB 1: EMPLOYEE MASTER DATABASE */}
      {activeTab === 'MASTER' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase text-slate-800">
              Corporate &amp; Site Employee Master Database
            </h2>
            <button
              onClick={() => setActiveTab('ADD_STAFF')}
              className="px-3.5 py-1.5 bg-emerald-700 text-white text-xs font-bold rounded-lg hover:bg-emerald-800"
            >
              + Add New Staff
            </button>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading employee master...</div>
            ) : employees.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700">
                  Employee Master abhi empty hai (Zero Dummy Records).
                </p>
                <button
                  onClick={() => setActiveTab('ADD_STAFF')}
                  className="px-4 py-2 bg-sky-700 text-white text-xs font-bold rounded-lg"
                >
                  + Add First Employee (Auto Code: UEPL-EMP-001)
                </button>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Emp Code</th>
                    <th className="py-3 px-4">Name &amp; Contact</th>
                    <th className="py-3 px-4">Designation &amp; Dept</th>
                    <th className="py-3 px-4">Site &amp; DOJ</th>
                    <th className="py-3 px-4">Monthly Gross</th>
                    <th className="py-3 px-4">HR Status</th>
                    <th className="py-3 px-4 text-right">Approval / Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {employees.map((emp) => {
                    const gross =
                      Number(emp.monthly_basic) +
                      Number(emp.monthly_hra) +
                      Number(emp.monthly_site_allowance);
                    const isPending = emp.status === 'PENDING_HR_APPROVAL';
                    const isRejected = emp.status === 'REJECTED';
                    return (
                      <tr key={emp.employee_code} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-extrabold text-sky-800">
                          {emp.employee_code}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{emp.full_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {emp.mobile} • {emp.email}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800">{emp.designation}</div>
                          <div className="text-[11px] text-slate-500">{emp.department}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono font-semibold">{emp.project_site}</div>
                          <div className="text-[11px] text-slate-500">DOJ: {emp.joining_date}</div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          ₹{gross.toLocaleString('en-IN')} / mo
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isPending
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : isRejected
                                ? 'bg-rose-50 text-rose-800 border-rose-300'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            }`}
                          >
                            {isPending
                              ? 'Pending HR'
                              : isRejected
                              ? 'Rejected'
                              : 'HR Approved'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {isPending && canHrApprove && (
                              <>
                                <button
                                  onClick={() => handleHrEmployeeDecision(emp, 'ACTIVE')}
                                  className="px-2.5 py-1 bg-emerald-700 text-white rounded font-bold hover:bg-emerald-800 cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleHrEmployeeDecision(emp, 'REJECTED')}
                                  className="px-2.5 py-1 bg-rose-600 text-white rounded font-bold hover:bg-rose-700 cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {emp.status === 'ACTIVE' && (
                              <>
                                <button
                                  onClick={() => setLetterModal({ type: 'OFFER', emp })}
                                  className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded font-bold hover:bg-amber-200 cursor-pointer"
                                >
                                  Offer Letter
                                </button>
                                <button
                                  onClick={() => setLetterModal({ type: 'APPOINTMENT', emp })}
                                  className="px-2.5 py-1 bg-sky-700 text-white rounded font-bold hover:bg-sky-800 cursor-pointer"
                                >
                                  Appointment
                                </button>
                                <Link
                                  href={`/hr-provisioning?empCode=${encodeURIComponent(emp.employee_code)}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-700 text-white rounded font-bold hover:bg-indigo-800"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  IT Login
                                </Link>
                              </>
                            )}
                            {isPending && !canHrApprove && (
                              <span className="text-[11px] font-semibold text-slate-400">
                                Awaiting HR Manager
                              </span>
                            )}
                          </div>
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

      {/* TAB 2: ADD NEW STAFF (AUTO EMPLOYEE CODE) */}
      {activeTab === 'ADD_STAFF' && (
        <form
          onSubmit={handleSaveNewStaff}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5 text-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Add New Staff Member (Automatic Employee Code Generation)
              </h2>
              <p className="text-slate-500">
                Save karte hi record HR Manager approval ke liye Pending jayega. Approval ke baad Letters aur IT Login unlock honge.
              </p>
            </div>
            <span className="px-3 py-1.5 bg-sky-50 border border-sky-300 text-sky-900 font-mono font-extrabold rounded-lg text-sm">
              Auto Code: {newEmp.employee_code}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Auto Employee Code
              </label>
              <input
                readOnly
                type="text"
                value={newEmp.employee_code}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-100 font-mono font-bold text-sky-900"
              />
            </div>

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Employee Full Name *
              </label>
              <input
                required
                type="text"
                placeholder="e.g. Er. Amitabh Sinha"
                value={newEmp.full_name}
                onChange={(e) => setNewEmp({ ...newEmp, full_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Designation (Construction / RE / EPC) *
              </label>
              <select
                value={newEmp.designation}
                onChange={(e) => setNewEmp({ ...newEmp, designation: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
              >
                {CONSTRUCTION_DESIGNATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Department *
              </label>
              <select
                value={newEmp.department}
                onChange={(e) => setNewEmp({ ...newEmp, department: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Assigned Project / Site *
              </label>
              <input
                required
                type="text"
                value={newEmp.project_site}
                onChange={(e) => setNewEmp({ ...newEmp, project_site: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Date of Joining *
              </label>
              <input
                required
                type="date"
                value={newEmp.joining_date}
                onChange={(e) => setNewEmp({ ...newEmp, joining_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Mobile Number *
              </label>
              <input
                required
                type="text"
                placeholder="+91 98350..."
                value={newEmp.mobile}
                onChange={(e) => setNewEmp({ ...newEmp, mobile: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                placeholder="name@universalengicon.com"
                value={newEmp.email}
                onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">PAN Number</label>
              <input
                type="text"
                value={newEmp.pan_no}
                onChange={(e) => setNewEmp({ ...newEmp, pan_no: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">UAN / PF No.</label>
              <input
                type="text"
                value={newEmp.uan_pf_no}
                onChange={(e) => setNewEmp({ ...newEmp, uan_pf_no: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Bank Account No.
              </label>
              <input
                type="text"
                value={newEmp.bank_account}
                onChange={(e) => setNewEmp({ ...newEmp, bank_account: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">IFSC Code</label>
              <input
                type="text"
                value={newEmp.ifsc_code}
                onChange={(e) => setNewEmp({ ...newEmp, ifsc_code: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          {/* Salary Structure */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="font-extrabold uppercase text-slate-800">
              Monthly Compensation &amp; Statutory Applicability
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Monthly Basic (₹) *</label>
                <input
                  required
                  type="number"
                  value={newEmp.monthly_basic}
                  onChange={(e) =>
                    setNewEmp({ ...newEmp, monthly_basic: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Monthly HRA (₹)</label>
                <input
                  type="number"
                  value={newEmp.monthly_hra}
                  onChange={(e) =>
                    setNewEmp({ ...newEmp, monthly_hra: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Site / Project Allowance (₹)
                </label>
                <input
                  type="number"
                  value={newEmp.monthly_site_allowance}
                  onChange={(e) =>
                    setNewEmp({ ...newEmp, monthly_site_allowance: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Accounting Cost Allocation
                </label>
                <select
                  value={newEmp.cost_allocation}
                  onChange={(e) =>
                    setNewEmp({ ...newEmp, cost_allocation: e.target.value as any })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="PROJECT_WIP">Direct Project WIP (Site Staff)</option>
                  <option value="HO_OVERHEAD">Head Office Overhead (HO Staff)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="flex items-center gap-2 font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={newEmp.pf_applicable}
                  onChange={(e) => setNewEmp({ ...newEmp, pf_applicable: e.target.checked })}
                />
                EPF Applicable (12% EE + 13% ER)
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={newEmp.esic_applicable}
                  onChange={(e) => setNewEmp({ ...newEmp, esic_applicable: e.target.checked })}
                />
                ESIC Applicable (if Gross ≤ ₹21,000)
              </label>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">PT State:</span>
                <select
                  value={newEmp.state_code}
                  onChange={(e) => setNewEmp({ ...newEmp, state_code: e.target.value as any })}
                  className="px-2.5 py-1 border border-slate-300 rounded bg-white"
                >
                  <option value="BR">Bihar</option>
                  <option value="WB">West Bengal</option>
                  <option value="JH">Jharkhand</option>
                  <option value="UP">Uttar Pradesh</option>
                  <option value="DL">Delhi</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('MASTER')}
              className="px-4 py-2.5 border border-slate-300 rounded-lg font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg shadow-sm"
            >
              Submit for HR Manager Approval
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: LABOR MUSTER ROLL & SITE ATTENDANCE */}
      {activeTab === 'MUSTER' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveMusterEntry}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Daily Site Labor Muster Roll &amp; Wage Register
                </h2>
                <p className="text-slate-500">
                  Site Mistri, Bar Bender, Carpenter aur Helper ki daily hajiri, overtime aur net wage record karein.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="font-bold uppercase text-slate-700">Muster Date:</label>
                <input
                  type="date"
                  value={musterDate}
                  onChange={(e) => setMusterDate(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg font-bold bg-amber-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Project Site *
                </label>
                <input
                  required
                  type="text"
                  value={newMuster.project_site}
                  onChange={(e) => setNewMuster({ ...newMuster, project_site: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Contractor / Labor Gang *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Direct Site Labor / Ramesh Contractor"
                  value={newMuster.contractor_or_gang}
                  onChange={(e) =>
                    setNewMuster({ ...newMuster, contractor_or_gang: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Worker / Mistri Name *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Suresh Yadav"
                  value={newMuster.worker_name}
                  onChange={(e) => setNewMuster({ ...newMuster, worker_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Trade / Skill Category *
                </label>
                <select
                  value={newMuster.skill_category}
                  onChange={(e) => setNewMuster({ ...newMuster, skill_category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {LABOR_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Attendance Shift *
                </label>
                <select
                  value={newMuster.shift_status}
                  onChange={(e) =>
                    setNewMuster({
                      ...newMuster,
                      shift_status: e.target.value as 'Present' | 'Half-Day' | 'Absent',
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold"
                >
                  <option value="Present">Present (Full Day - 1.0)</option>
                  <option value="Half-Day">Half-Day (0.5)</option>
                  <option value="Absent">Absent (0.0)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Daily Wage Rate (₹) *
                </label>
                <input
                  required
                  type="number"
                  value={newMuster.daily_wage_rate}
                  onChange={(e) =>
                    setNewMuster({ ...newMuster, daily_wage_rate: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Overtime (Hours)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={newMuster.overtime_hours}
                  onChange={(e) =>
                    setNewMuster({ ...newMuster, overtime_hours: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg shadow-sm"
                >
                  + Save Muster Attendance
                </button>
              </div>
            </div>
          </form>

          {/* Muster Roll Table */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase text-slate-800">
                Muster Sheet for {musterDate} ({musterList.length} Workers)
              </span>
              <span className="font-mono text-sm font-extrabold text-emerald-800">
                Total Daily Wage: ₹{totalDailyMusterWage.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="overflow-x-auto">
              {musterLoading ? (
                <div className="p-6 text-center text-xs text-slate-500">Loading muster sheet...</div>
              ) : musterList.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Is date ({musterDate}) ke liye abhi koi labor entry nahi hai. Upar form se attendance add karein.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                      <th className="py-3 px-4">Worker Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Site / Gang</th>
                      <th className="py-3 px-4">Shift</th>
                      <th className="py-3 px-4">Rate &amp; OT</th>
                      <th className="py-3 px-4 text-right">Net Wage (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {musterList.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{row.worker_name}</td>
                        <td className="py-2.5 px-4">{row.skill_category}</td>
                        <td className="py-2.5 px-4">
                          <span className="font-mono font-semibold">{row.project_site}</span> •{' '}
                          {row.contractor_or_gang}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              row.shift_status === 'Present'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.shift_status === 'Half-Day'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {row.shift_status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono">
                          ₹{Number(row.daily_wage_rate).toLocaleString('en-IN')} (+{row.overtime_hours}h OT)
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-extrabold text-slate-900">
                          ₹{Number(row.net_wage_payable || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: OFFER & APPOINTMENT LETTER GENERATOR */}
      {activeTab === 'LETTERS' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h2 className="text-sm font-extrabold uppercase text-slate-800">
              Corporate Offer Letter &amp; Appointment Letter Desk
            </h2>
            <p className="text-xs text-slate-500">
              Sirf HR Manager dwara approved (ACTIVE) employees ke liye letters aur IT Login request generate kiye ja sakte hain.
            </p>
          </div>
          <div className="divide-y divide-slate-200">
            {employees.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Pehle Add New Staff tab se employee add karein.
              </div>
            ) : (
              employees.map((emp) => {
                const isApproved = emp.status === 'ACTIVE';
                return (
                  <div
                    key={emp.employee_code}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900">
                        {emp.full_name}{' '}
                        <span className="font-mono text-xs text-sky-800">({emp.employee_code})</span>
                      </div>
                      <div className="text-xs text-slate-600">
                        {emp.designation} • {emp.department} • Posting: {emp.project_site} • DOJ:{' '}
                        {emp.joining_date}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isApproved ? (
                        <>
                          <button
                            onClick={() => setLetterModal({ type: 'OFFER', emp })}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300 rounded-lg hover:bg-amber-200 cursor-pointer"
                          >
                            <FileText className="w-4 h-4" />
                            Generate Offer Letter
                          </button>
                          <button
                            onClick={() => setLetterModal({ type: 'APPOINTMENT', emp })}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-sky-700 text-white rounded-lg hover:bg-sky-800 cursor-pointer"
                          >
                            <Award className="w-4 h-4" />
                            Generate Appointment Letter
                          </button>
                          <Link
                            href={`/hr-provisioning?empCode=${encodeURIComponent(emp.employee_code)}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-indigo-700 text-white rounded-lg hover:bg-indigo-800"
                          >
                            <KeyRound className="w-4 h-4" />
                            IT Login Request
                          </Link>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded-lg">
                          <Clock className="w-3.5 h-3.5" />
                          Pending HR Manager Approval
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 5: MONTHLY STATUTORY PAYROLL & FINANCE LEDGER POSTING */}
      {activeTab === 'PAYROLL' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold uppercase text-slate-700">Payroll Month:</label>
              <input
                type="month"
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm font-bold"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                disabled={payrollLoading}
                onClick={() => handleRunPayroll(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-amber-400 hover:bg-amber-500 text-slate-900 rounded-lg cursor-pointer"
              >
                <Calculator className="w-4 h-4" />
                1. Calculate Statutory Payroll
              </button>

              {payrollResult && !payrollHrApproved && (
                <button
                  disabled={!canHrApprove}
                  onClick={() => {
                    if (!canHrApprove) return;
                    setPayrollHrApproved(true);
                    setSuccessMsg(`Payroll for ${payrollMonth} HR Manager dwara Approve ho gaya hai! Ab Finance Ledger mein post kiya ja sakta hai.`);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-indigo-700 hover:bg-indigo-800 disabled:bg-slate-300 text-white rounded-lg cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  2. Approve Payroll (HR Manager)
                </button>
              )}

              <button
                disabled={payrollLoading || !payrollHrApproved || !canPostPayrollGl}
                onClick={() => handleRunPayroll(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:text-slate-500 text-white rounded-lg cursor-pointer"
              >
                <Send className="w-4 h-4" />
                3. Post JV to Finance Ledger
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Monthly Gross</th>
                  <th className="py-3 px-4">Paid Days (of 30)</th>
                  <th className="py-3 px-4">Sec 392 TDS (₹)</th>
                  <th className="py-3 px-4">Advance Recovery (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {employees
                  .filter((emp) => emp.status === 'ACTIVE')
                  .map((emp) => {
                    const gross =
                      Number(emp.monthly_basic) +
                      Number(emp.monthly_hra) +
                      Number(emp.monthly_site_allowance);
                    return (
                      <tr key={emp.employee_code}>
                        <td className="py-2.5 px-4">
                          <div className="font-bold">{emp.full_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {emp.employee_code} • {emp.designation}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono font-bold">
                          ₹{gross.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="number"
                            max={31}
                            value={daysWorkedMap[emp.employee_code] ?? 30}
                            onChange={(e) =>
                              setDaysWorkedMap({
                                ...daysWorkedMap,
                                [emp.employee_code]: Number(e.target.value),
                              })
                            }
                            className="w-16 px-2 py-1 border border-slate-300 rounded font-mono"
                          />
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="number"
                            value={tdsMap[emp.employee_code] ?? 0}
                            onChange={(e) =>
                              setTdsMap({
                                ...tdsMap,
                                [emp.employee_code]: Number(e.target.value),
                              })
                            }
                            className="w-24 px-2 py-1 border border-slate-300 rounded font-mono"
                          />
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="number"
                            value={advMap[emp.employee_code] ?? 0}
                            onChange={(e) =>
                              setAdvMap({
                                ...advMap,
                                [emp.employee_code]: Number(e.target.value),
                              })
                            }
                            className="w-24 px-2 py-1 border border-slate-300 rounded font-mono"
                          />
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {payrollResult && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold uppercase text-slate-900">
                    Statutory Summary ({payrollResult.voucherNo})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      payrollHrApproved
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}
                  >
                    {payrollHrApproved ? 'HR Manager Approved' : 'Pending HR Approval'}
                  </span>
                </div>
                <span className="font-mono font-extrabold text-emerald-800 text-sm">
                  Net Bank Payout: ₹{payrollResult.summary.totalNetSalaryPayable.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded border">
                  Gross: <strong>₹{payrollResult.summary.totalGross.toLocaleString('en-IN')}</strong>
                </div>
                <div className="p-3 bg-slate-50 rounded border">
                  Total EPF: <strong>₹{payrollResult.summary.totalEpfPayable.toLocaleString('en-IN')}</strong>
                </div>
                <div className="p-3 bg-slate-50 rounded border">
                  ESIC + PT:{' '}
                  <strong>
                    ₹
                    {(
                      payrollResult.summary.totalEsicPayable +
                      payrollResult.summary.totalPtPayable
                    ).toLocaleString('en-IN')}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded border">
                  TDS + Adv:{' '}
                  <strong>
                    ₹
                    {(
                      payrollResult.summary.totalTdsPayable +
                      payrollResult.summary.totalAdvanceRecovered
                    ).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PRINTABLE OFFER / APPOINTMENT LETTER MODAL */}
      {letterModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-300 shadow-2xl w-full max-w-3xl overflow-hidden my-8">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <span className="text-sm font-bold">
                {letterModal.type === 'OFFER'
                  ? 'Corporate Offer Letter Preview'
                  : 'Official Appointment Letter Preview'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-400 text-slate-950 font-bold text-xs rounded-lg"
                >
                  <Printer className="w-4 h-4" />
                  Print / Save PDF
                </button>
                <button onClick={() => setLetterModal(null)}>
                  <X className="w-5 h-5 text-slate-300" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-sm leading-relaxed text-slate-900">
              {/* Corporate Letterhead */}
              <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-black tracking-tight text-slate-950">
                    UNIVERSAL ENGICON PVT. LTD.
                  </h2>
                  <p className="text-xs font-semibold text-slate-600">
                    Civil Construction • Infrastructure / EPC • Real Estate Development
                  </p>
                  <p className="text-xs text-slate-500">
                    Corporate Head Office: Patna, Bihar • Email: hr@universalengicon.com
                  </p>
                </div>
                <Building2 className="w-10 h-10 text-sky-800" />
              </div>

              <div className="flex justify-between text-xs font-semibold">
                <div>
                  Ref No:{' '}
                  <span className="font-mono">
                    UEPL/HR/{letterModal.type}/2026/{letterModal.emp.employee_code}
                  </span>
                </div>
                <div>Date: {new Date().toLocaleDateString('en-IN')}</div>
              </div>

              <div className="text-center font-extrabold uppercase underline text-base tracking-wide pt-2">
                {letterModal.type === 'OFFER'
                  ? 'LETTER OF OFFER OF EMPLOYMENT'
                  : 'LETTER OF APPOINTMENT'}
              </div>

              <div>
                <p className="font-bold">To,</p>
                <p className="font-bold text-base">{letterModal.emp.full_name}</p>
                <p className="text-xs text-slate-600">
                  Employee ID: {letterModal.emp.employee_code} | Mobile: {letterModal.emp.mobile}
                </p>
              </div>

              <p>
                Dear <strong>{letterModal.emp.full_name}</strong>,
              </p>

              <p>
                {letterModal.type === 'OFFER'
                  ? `With reference to your application and subsequent interview, the management of UNIVERSAL ENGICON PVT. LTD. is pleased to offer you the position of `
                  : `Consequent to your acceptance of our offer, the management of UNIVERSAL ENGICON PVT. LTD. is pleased to formally appoint you to the post of `}
                <strong>{letterModal.emp.designation}</strong> in the{' '}
                <strong>{letterModal.emp.department}</strong> department, initially posted at{' '}
                <strong>{letterModal.emp.project_site}</strong> with effect from{' '}
                <strong>{letterModal.emp.joining_date}</strong>.
              </p>

              <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
                <div className="bg-slate-100 px-4 py-2 font-extrabold uppercase">
                  Monthly Compensation Structure
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="flex justify-between">
                    <span>Basic Salary</span>
                    <span className="font-mono font-bold">
                      ₹{Number(letterModal.emp.monthly_basic).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>House Rent Allowance (HRA)</span>
                    <span className="font-mono font-bold">
                      ₹{Number(letterModal.emp.monthly_hra).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Site / Project Execution Allowance</span>
                    <span className="font-mono font-bold">
                      ₹{Number(letterModal.emp.monthly_site_allowance).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-300 pt-2 font-extrabold text-sm">
                    <span>Total Monthly Gross Emoluments</span>
                    <span className="font-mono">
                      ₹
                      {(
                        Number(letterModal.emp.monthly_basic) +
                        Number(letterModal.emp.monthly_hra) +
                        Number(letterModal.emp.monthly_site_allowance)
                      ).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-700">
                1. Your services are transferable to any project site, branch, or subsidiary of
                UNIVERSAL ENGICON PVT. LTD. across India as per operational requirements.
                <br />
                2. Statutory deductions including EPF, ESIC, Professional Tax, and Income Tax (TDS)
                shall be governed by prevailing Indian labour and tax laws.
              </p>

              <div className="pt-8 flex justify-between items-end text-xs font-bold">
                <div>
                  <p>Accepted &amp; Signed By:</p>
                  <p className="mt-8 border-t border-slate-400 pt-1">
                    {letterModal.emp.full_name}
                  </p>
                </div>
                <div className="text-right">
                  <p>For UNIVERSAL ENGICON PVT. LTD.</p>
                  <p className="mt-8 border-t border-slate-400 pt-1">
                    Authorized Signatory / HR &amp; Managing Director
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function UnifiedHRModulePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-600">Loading HR Module...</div>}>
      <UnifiedHRModulePageContent />
    </Suspense>
  );
}