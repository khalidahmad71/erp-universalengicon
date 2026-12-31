'use client';

import React, { useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getClientErpRole } from '@/lib/erp-session';
import { parseErpRole, type ErpRole } from '@/lib/rbac';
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
  CalendarDays,
  Wallet,
  ArrowRightLeft,
  FileX2,
} from 'lucide-react';

const HR_APPROVER_ROLES: ErpRole[] = ['HR_MANAGER', 'MD', 'ADMIN'];
const FINANCE_POST_ROLES: ErpRole[] = [
  'MD',
  'ADMIN',
  'CFO',
  'FINANCE_HEAD',
  'ACCOUNTS_MANAGER',
  'ACCOUNTANT',
];

const FALLBACK_DESIGNATIONS = [
  // Management
  'Managing Director (MD)',
  'Director',
  'Chief Executive Officer (CEO)',
  'Chief Operating Officer (COO)',
  // Accounts & Finance
  'Chief Financial Officer (CFO)',
  'Vice President - Finance (VP Finance)',
  'General Manager - Finance & Accounts',
  'Finance Controller',
  'Finance Manager',
  'Assistant Finance Manager (AFM)',
  'Senior Accounts Manager',
  'Accounts Manager',
  'Account Analyst',
  'Senior Accountant',
  'Accountant',
  'Accounts Executive',
  'Junior Accountant / Accounts Assistant',
  'Tax & GST Manager (GST / TDS / ITR)',
  'GST & Tax Compliance Executive',
  'Internal Auditor / Audit Officer',
  'Billing & Costing Manager (RA Bills / BOQ)',
  'Billing Executive (Contractor & Client Billing)',
  'RERA & Escrow Compliance Officer',
  'Accounts Payable (AP) Executive (Vendor Payments)',
  'Accounts Receivable (AR) Executive (Collections)',
  'Payroll & Statutory Executive (PF / ESIC / Salary)',
  'Cashier / Site Petty Cash Officer',
  // Engineering & Projects
  'VP - Projects & Construction',
  'General Manager - Projects (GM Projects)',
  'Project Director / Head of Engineering',
  'Senior Project Manager (SPM)',
  'Project Manager (PM)',
  'Construction Manager / Site In-Charge',
  'Senior Site Engineer (Civil / Infra)',
  'Site Engineer (Civil / Execution)',
  'Junior Engineer (JE) / Site Supervisor',
  'Planning & Scheduling Manager (MSP / Primavera)',
  'QS & Billing Engineer (BOQ / MB / RA Bills)',
  'QA / QC Manager (Quality Control)',
  'QA / QC Engineer & Lab Technician',
  'MEP Manager (Electrical / Plumbing / Fire / HVAC)',
  'MEP Site Engineer',
  'Safety Manager / EHS Officer',
  'Architect / AutoCAD Draftsman',
  'Land Surveyor',
  'Plant & Machinery (P&M) In-Charge',
  // Procurement & Store
  'VP - Procurement & Contracts',
  'General Manager - Procurement',
  'Contracts & Tendering Manager',
  'Purchase Manager',
  'Assistant Purchase Manager',
  'Purchase Officer / Material Engineer',
  'Purchase Executive',
  'Central Store Manager',
  'Site Storekeeper / Store Assistant',
  // HR & Admin
  'Head of HR & Administration',
  'HR Manager',
  'HR Executive (Onboarding & Attendance)',
  'Admin & Facility Manager',
  'Admin Executive / Site Timekeeper',
  'Legal & Liaison Officer (RERA / Govt Approvals)',
  // Sales & CRM
  'VP - Sales & Marketing',
  'Sales Head / GM Sales',
  'Sales Manager',
  'CRM Manager (Allotment / Demand / Handover)',
  'CRM Executive',
  'Sales Executive / Relationship Manager',
  'Channel Partner / Marketing Manager',
  // IT & Systems
  'IT Head / Systems Manager',
  'ERP Administrator / IT Provisioning',
  'IT Support Executive',
];

const FALLBACK_DEPARTMENTS = [
  'Management',
  'Accounts & Finance',
  'Engineering & Projects',
  'Procurement & Store',
  'HR & Admin',
  'Sales & CRM',
  'IT & Systems',
];

const LABOR_CATEGORIES = [
  'Mason / Rajmistri',
  'Bar Bender / Fitter',
  'Carpenter / Shuttering',
  'Electrician / Plumber',
  'Unskilled Helper / Beldar',
  'Machine Operator',
] as const;

interface DesignationMasterRecord {
  id: number;
  code: string;
  title: string;
  department: string;
  role_code: string;
  level_rank: number;
  approval_limit: number;
  is_active: boolean;
}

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
  aadhaar_no?: string;
  residential_address?: string;
  emergency_contact?: string;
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
  cl_balance?: number;
  sl_balance?: number;
  el_balance?: number;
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

interface LeaveRequestRecord {
  id?: string;
  employee_code: string;
  employee_name: string;
  leave_type: 'CL' | 'SL' | 'EL';
  from_date: string;
  to_date: string;
  total_days: number;
  reason?: string;
  status: 'PENDING_HR_APPROVAL' | 'APPROVED' | 'REJECTED';
  created_at?: string;
}

interface SalaryAdvanceRecord {
  id?: string;
  employee_code: string;
  employee_name: string;
  advance_date: string;
  amount: number;
  recovered_amount: number;
  balance_amount?: number;
  reason?: string;
  status: 'PENDING_HR_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CLOSED';
  created_at?: string;
}

type HrTabType = 'MASTER' | 'ADD_STAFF' | 'MUSTER' | 'LEAVES' | 'ADVANCES' | 'LETTERS' | 'PAYROLL';
type LetterType = 'OFFER' | 'APPOINTMENT' | 'TRANSFER' | 'RESIGNATION';

function UnifiedHRModulePageContent() {
  const searchParams = useSearchParams();
  const [role, setRole] = useState<ErpRole | null>(null);
  const [activeTab, setActiveTab] = useState<HrTabType>('MASTER');
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [designationsMaster, setDesignationsMaster] = useState<DesignationMasterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canHrApprove = role ? HR_APPROVER_ROLES.includes(role) : false;
  const canPostPayrollGl = role ? FINANCE_POST_ROLES.includes(role) : false;

  useEffect(() => {
    setRole(getClientErpRole());
  }, []);

  useEffect(() => {
    const tabParam = searchParams.get('tab')?.toLowerCase();
    if (tabParam === 'onboarding' || tabParam === 'add_staff') {
      setActiveTab('ADD_STAFF');
    } else if (tabParam === 'muster') {
      setActiveTab('MUSTER');
    } else if (tabParam === 'leaves') {
      setActiveTab('LEAVES');
    } else if (tabParam === 'advances') {
      setActiveTab('ADVANCES');
    } else if (tabParam === 'letters') {
      setActiveTab('LETTERS');
    } else if (tabParam === 'payroll') {
      setActiveTab('PAYROLL');
    } else if (tabParam === 'master') {
      setActiveTab('MASTER');
    }
  }, [searchParams]);

  const generateNextEmpCode = (list: EmployeeRecord[]) => {
    const nextNum = list.length + 1;
    return `UEPL-EMP-${String(nextNum).padStart(3, '0')}`;
  };

  const [newEmp, setNewEmp] = useState<EmployeeRecord>({
    employee_code: 'UEPL-EMP-001',
    full_name: '',
    designation: 'Senior Site Engineer (Civil / Infra)',
    department: 'Engineering & Projects',
    project_site: 'PAT-SITE-01',
    joining_date: new Date().toISOString().slice(0, 10),
    mobile: '',
    email: '',
    pan_no: '',
    aadhaar_no: '',
    residential_address: '',
    emergency_contact: '',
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
    cl_balance: 12,
    sl_balance: 12,
    el_balance: 15,
    status: 'PENDING_HR_APPROVAL',
  });

  // Resolve ERP Role automatically from Designation (using lib/rbac.ts + designations master fallback)
  const resolveEmployeeRole = (designationTitle: string): ErpRole => {
    const parsedFromTitle = parseErpRole(designationTitle);
    if (parsedFromTitle) return parsedFromTitle;

    const matchedMaster = designationsMaster.find(
      (d) => d.title.toLowerCase() === designationTitle.trim().toLowerCase()
    );
    if (matchedMaster?.role_code) {
      return parseErpRole(matchedMaster.role_code) || 'PENDING';
    }
    return 'PENDING';
  };

  const mappedNewEmpRole = useMemo(
    () => resolveEmployeeRole(newEmp.designation),
    [newEmp.designation, designationsMaster]
  );

  // Dynamic Department & Designation Lists from public.designations
  const availableDepartments = useMemo(() => {
    if (designationsMaster.length === 0) return FALLBACK_DEPARTMENTS;
    const uniqueDepts = Array.from(new Set(designationsMaster.map((d) => d.department)));
    return uniqueDepts.length > 0 ? uniqueDepts : FALLBACK_DEPARTMENTS;
  }, [designationsMaster]);

  const filteredDesignations = useMemo(() => {
    if (designationsMaster.length === 0) return FALLBACK_DESIGNATIONS;
    const byDept = designationsMaster
      .filter((d) => d.department === newEmp.department)
      .map((d) => d.title);
    if (byDept.length > 0) return byDept;
    return designationsMaster.map((d) => d.title);
  }, [designationsMaster, newEmp.department]);

  const handleDepartmentChange = (selectedDept: string) => {
    if (designationsMaster.length > 0) {
      const firstMatch = designationsMaster.find((d) => d.department === selectedDept);
      setNewEmp((prev) => ({
        ...prev,
        department: selectedDept,
        designation: firstMatch ? firstMatch.title : prev.designation,
      }));
    } else {
      setNewEmp((prev) => ({ ...prev, department: selectedDept }));
    }
  };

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

  // Leave Requests State
  const [leaveList, setLeaveList] = useState<LeaveRequestRecord[]>([]);
  const [newLeave, setNewLeave] = useState({
    employee_code: '',
    leave_type: 'CL' as 'CL' | 'SL' | 'EL',
    from_date: new Date().toISOString().slice(0, 10),
    to_date: new Date().toISOString().slice(0, 10),
    total_days: 1,
    reason: '',
  });

  // Salary Advance State
  const [advanceList, setAdvanceList] = useState<SalaryAdvanceRecord[]>([]);
  const [newAdvance, setNewAdvance] = useState({
    employee_code: '',
    advance_date: new Date().toISOString().slice(0, 10),
    amount: 5000,
    reason: '',
  });

  // Printable Letter Modal State
  const [letterModal, setLetterModal] = useState<{
    type: LetterType;
    emp: EmployeeRecord;
  } | null>(null);
  const [transferToSite, setTransferToSite] = useState('KOL-SITE-01');
  const [lastWorkingDate, setLastWorkingDate] = useState(new Date().toISOString().slice(0, 10));

  // Payroll State
  const [payrollMonth, setPayrollMonth] = useState('2026-12');
  const [daysWorkedMap, setDaysWorkedMap] = useState<Record<string, number>>({});
  const [tdsMap, setTdsMap] = useState<Record<string, number>>({});
  const [advMap, setAdvMap] = useState<Record<string, number>>({});
  const [payrollResult, setPayrollResult] = useState<any>(null);
  const [payrollHrApproved, setPayrollHrApproved] = useState(false);
  const [payrollLoading, setPayrollLoading] = useState(false);

  const loadDesignations = async () => {
    const { data, error } = await supabase
      .from('designations')
      .select('*')
      .eq('is_active', true)
      .order('department', { ascending: true })
      .order('level_rank', { ascending: true })
      .order('title', { ascending: true });

    if (!error && data && data.length > 0) {
      const list = data as DesignationMasterRecord[];
      setDesignationsMaster(list);
      setNewEmp((prev) => {
        const hasCurrentDept = list.some((d) => d.department === prev.department);
        const targetDept = hasCurrentDept ? prev.department : list[0].department;
        const deptRows = list.filter((d) => d.department === targetDept);
        const hasCurrentDesig = deptRows.some((d) => d.title === prev.designation);
        return {
          ...prev,
          department: targetDept,
          designation: hasCurrentDesig ? prev.designation : deptRows[0].title,
        };
      });
    }
  };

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
      if (list.length > 0 && !newLeave.employee_code) {
        setNewLeave((p) => ({ ...p, employee_code: list[0].employee_code }));
      }
      if (list.length > 0 && !newAdvance.employee_code) {
        setNewAdvance((p) => ({ ...p, employee_code: list[0].employee_code }));
      }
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

    if (!error && data) setMusterList(data as MusterRecord[]);
    setMusterLoading(false);
  };

  const loadLeaves = async () => {
    const { data } = await supabase
      .from('hr_leave_requests')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setLeaveList(data as LeaveRequestRecord[]);
  };

  const loadAdvances = async () => {
    const { data } = await supabase
      .from('hr_salary_advances')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setAdvanceList(data as SalaryAdvanceRecord[]);
  };

  useEffect(() => {
    loadDesignations();
    loadEmployees();
    loadLeaves();
    loadAdvances();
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
        cl_balance: Number(newEmp.cl_balance ?? 12),
        sl_balance: Number(newEmp.sl_balance ?? 12),
        el_balance: Number(newEmp.el_balance ?? 15),
      },
    ]);

    if (error) {
      setErrorMsg(`Staff Save Error: ${error.message}`);
    } else {
      setSuccessMsg(
        `Staff ${newEmp.full_name} (${newEmp.employee_code} • Auto Role: ${mappedNewEmpRole}) save ho gaya hai aur ab HR Manager approval ke liye PENDING hai.`
      );
      setNewEmp({
        ...newEmp,
        full_name: '',
        mobile: '',
        email: '',
        pan_no: '',
        aadhaar_no: '',
        residential_address: '',
        emergency_contact: '',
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

  const handleSaveLeaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const emp = employees.find((x) => x.employee_code === newLeave.employee_code);
    if (!emp) {
      setErrorMsg('Kripya employee select karein.');
      return;
    }

    const { error } = await supabase.from('hr_leave_requests').insert([
      {
        employee_code: emp.employee_code,
        employee_name: emp.full_name,
        leave_type: newLeave.leave_type,
        from_date: newLeave.from_date,
        to_date: newLeave.to_date,
        total_days: Number(newLeave.total_days || 1),
        reason: newLeave.reason,
        status: 'PENDING_HR_APPROVAL',
      },
    ]);

    if (error) {
      setErrorMsg(`Leave Save Error: ${error.message}`);
    } else {
      setSuccessMsg(`Leave request submitted for ${emp.full_name} (Pending HR Approval).`);
      setNewLeave((p) => ({ ...p, total_days: 1, reason: '' }));
      await loadLeaves();
    }
  };

  const handleLeaveDecision = async (
    req: LeaveRequestRecord,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!canHrApprove) {
      setErrorMsg('Sirf HR Manager, MD, ya Admin leave approve/reject kar sakte hain.');
      return;
    }

    const { error } = await supabase
      .from('hr_leave_requests')
      .update({ status: decision, approved_by: role || 'HR_MANAGER' })
      .eq('id', req.id);

    if (error) {
      setErrorMsg(`Leave Update Error: ${error.message}`);
      return;
    }

    if (decision === 'APPROVED') {
      const emp = employees.find((x) => x.employee_code === req.employee_code);
      if (emp) {
        const field =
          req.leave_type === 'CL'
            ? 'cl_balance'
            : req.leave_type === 'SL'
            ? 'sl_balance'
            : 'el_balance';
        const currentBal = Number(emp[field] ?? 12);
        const nextBal = Math.max(0, currentBal - Number(req.total_days));
        await supabase
          .from('corporate_hr_employees')
          .update({ [field]: nextBal })
          .eq('employee_code', emp.employee_code);
      }
    }

    setSuccessMsg(`Leave request ${decision} for ${req.employee_name}.`);
    await Promise.all([loadLeaves(), loadEmployees()]);
  };

  const handleSaveAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const emp = employees.find((x) => x.employee_code === newAdvance.employee_code);
    if (!emp) {
      setErrorMsg('Kripya employee select karein.');
      return;
    }

    const { error } = await supabase.from('hr_salary_advances').insert([
      {
        employee_code: emp.employee_code,
        employee_name: emp.full_name,
        advance_date: newAdvance.advance_date,
        amount: Number(newAdvance.amount || 0),
        recovered_amount: 0,
        reason: newAdvance.reason,
        status: 'PENDING_HR_APPROVAL',
      },
    ]);

    if (error) {
      setErrorMsg(`Advance Save Error: ${error.message}`);
    } else {
      setSuccessMsg(`Salary advance request recorded for ${emp.full_name}.`);
      setNewAdvance((p) => ({ ...p, amount: 5000, reason: '' }));
      await loadAdvances();
    }
  };

  const handleAdvanceDecision = async (
    adv: SalaryAdvanceRecord,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    if (!canHrApprove) {
      setErrorMsg('Sirf HR Manager, MD, ya Admin salary advance approve/reject kar sakte hain.');
      return;
    }
    const { error } = await supabase
      .from('hr_salary_advances')
      .update({ status: decision })
      .eq('id', adv.id);
    if (!error) {
      setSuccessMsg(`Salary advance ${decision} for ${adv.employee_name}.`);
      await loadAdvances();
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
        setErrorMsg('Sirf MD, Admin, CFO, Finance Head, Accounts Manager, ya Accountant payroll JV post kar sakte hain.');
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
              HR Master, Leaves, Advances, Muster Roll &amp; Payroll
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • HR Manager Approval • CL/SL/EL • Salary Advance • Transfer &amp; Resignation Letters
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
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTab === 'MASTER'
              ? 'bg-sky-700 text-white border-sky-800 shadow-sm'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          Master ({employees.length})
        </button>

        <button
          onClick={() => {
            setNewEmp((prev) => ({
              ...prev,
              employee_code: generateNextEmpCode(employees),
            }));
            setActiveTab('ADD_STAFF');
          }}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTab === 'ADD_STAFF'
              ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
              : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
          }`}
        >
          <Plus className="w-4 h-4" />
          + Add Staff
        </button>

        <button
          onClick={() => setActiveTab('MUSTER')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTab === 'MUSTER'
              ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
              : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-50'
          }`}
        >
          <HardHat className="w-4 h-4" />
          Muster Roll ({musterList.length})
        </button>

        <button
          onClick={() => setActiveTab('LEAVES')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTab === 'LEAVES'
              ? 'bg-indigo-700 text-white border-indigo-800 shadow-sm'
              : 'bg-white text-indigo-900 border-indigo-300 hover:bg-indigo-50'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          Leaves ({leaveList.length})
        </button>

        <button
          onClick={() => setActiveTab('ADVANCES')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTab === 'ADVANCES'
              ? 'bg-teal-700 text-white border-teal-800 shadow-sm'
              : 'bg-white text-teal-900 border-teal-300 hover:bg-teal-50'
          }`}
        >
          <Wallet className="w-4 h-4" />
          Advances ({advanceList.length})
        </button>

        <button
          onClick={() => setActiveTab('LETTERS')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTab === 'LETTERS'
              ? 'bg-sky-700 text-white border-sky-800 shadow-sm'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
          }`}
        >
          <Award className="w-4 h-4" />
          Letters
        </button>

        <button
          onClick={() => setActiveTab('PAYROLL')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            activeTab === 'PAYROLL'
              ? 'bg-sky-700 text-white border-sky-800 shadow-sm'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
          }`}
        >
          <Calculator className="w-4 h-4" />
          Payroll &amp; GL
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

      {/* TAB 1: EMPLOYEE MASTER */}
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
                    <th className="py-3 px-4">Name, Docs &amp; Address</th>
                    <th className="py-3 px-4">Designation, Role &amp; Site</th>
                    <th className="py-3 px-4">Leave Bal (CL/SL/EL)</th>
                    <th className="py-3 px-4">Monthly Gross</th>
                    <th className="py-3 px-4">HR Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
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
                    const empMappedRole = resolveEmployeeRole(emp.designation);
                    return (
                      <tr key={emp.employee_code} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-extrabold text-sky-800">
                          {emp.employee_code}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{emp.full_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {emp.mobile} • {emp.email || '-'}
                          </div>
                          {(emp.aadhaar_no || emp.pan_no) && (
                            <div className="text-[10px] font-mono text-slate-500">
                              Aadhaar: {emp.aadhaar_no || '-'} | PAN: {emp.pan_no || '-'}
                            </div>
                          )}
                          {emp.residential_address && (
                            <div className="text-[10px] text-slate-400 truncate max-w-[200px]">
                              {emp.residential_address}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800">{emp.designation}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-mono text-[10px] font-bold">
                              {empMappedRole}
                            </span>
                            <span>
                              {emp.project_site} • DOJ: {emp.joining_date}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-indigo-800">
                          {emp.cl_balance ?? 12} / {emp.sl_balance ?? 12} / {emp.el_balance ?? 15}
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
                                  className="px-2 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded font-bold hover:bg-amber-200 cursor-pointer"
                                >
                                  Offer
                                </button>
                                <button
                                  onClick={() => setLetterModal({ type: 'APPOINTMENT', emp })}
                                  className="px-2 py-1 bg-sky-700 text-white rounded font-bold hover:bg-sky-800 cursor-pointer"
                                >
                                  Appt.
                                </button>
                                <Link
                                  href={`/hr-provisioning?empCode=${encodeURIComponent(
                                    emp.employee_code
                                  )}&role=${encodeURIComponent(empMappedRole)}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-700 text-white rounded font-bold hover:bg-indigo-800"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  IT
                                </Link>
                              </>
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

      {/* TAB 2: ADD NEW STAFF (WITH DOCS: AADHAAR, ADDRESS, EMERGENCY CONTACT) */}
      {activeTab === 'ADD_STAFF' && (
        <form
          onSubmit={handleSaveNewStaff}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Add New Staff Member (With Docs &amp; Auto Employee Code)
              </h2>
              <p className="text-slate-500">
                Save karte hi record HR Manager approval ke liye Pending jayega.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1.5 bg-indigo-50 border border-indigo-300 text-indigo-900 font-mono font-extrabold rounded-lg text-xs">
                Auto ERP Role: {mappedNewEmpRole}
              </span>
              <span className="px-3 py-1.5 bg-sky-50 border border-sky-300 text-sky-900 font-mono font-extrabold rounded-lg text-sm">
                Auto Code: {newEmp.employee_code}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Auto Employee Code</label>
              <input readOnly type="text" value={newEmp.employee_code} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-100 font-mono font-bold text-sky-900" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Employee Full Name *</label>
              <input required type="text" placeholder="e.g. Er. Amitabh Sinha" value={newEmp.full_name} onChange={(e) => setNewEmp({ ...newEmp, full_name: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Department *</label>
              <select
                value={newEmp.department}
                onChange={(e) => handleDepartmentChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
              >
                {availableDepartments.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Designation * {designationsMaster.length > 0 && `(${filteredDesignations.length})`}
              </label>
              <select
                value={newEmp.designation}
                onChange={(e) => setNewEmp({ ...newEmp, designation: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
              >
                {filteredDesignations.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Mapped ERP Role: <span className="font-mono font-bold">{mappedNewEmpRole}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Assigned Site *</label>
              <input required type="text" value={newEmp.project_site} onChange={(e) => setNewEmp({ ...newEmp, project_site: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Date of Joining *</label>
              <input required type="date" value={newEmp.joining_date} onChange={(e) => setNewEmp({ ...newEmp, joining_date: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Mobile Number *</label>
              <input required type="text" placeholder="+91 98350..." value={newEmp.mobile} onChange={(e) => setNewEmp({ ...newEmp, mobile: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Email Address</label>
              <input type="email" placeholder="name@universalengicon.com" value={newEmp.email} onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
          </div>

          {/* Employee Docs: PAN, Aadhaar, Address, Emergency Contact */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">PAN Number</label>
              <input type="text" value={newEmp.pan_no} onChange={(e) => setNewEmp({ ...newEmp, pan_no: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Aadhaar Number</label>
              <input type="text" maxLength={12} placeholder="12-digit Aadhaar" value={newEmp.aadhaar_no || ''} onChange={(e) => setNewEmp({ ...newEmp, aadhaar_no: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Emergency Contact</label>
              <input type="text" placeholder="Family Name / Mobile" value={newEmp.emergency_contact || ''} onChange={(e) => setNewEmp({ ...newEmp, emergency_contact: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Residential Address</label>
              <input type="text" placeholder="Full Address & City" value={newEmp.residential_address || ''} onChange={(e) => setNewEmp({ ...newEmp, residential_address: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">UAN / PF No.</label>
              <input type="text" value={newEmp.uan_pf_no} onChange={(e) => setNewEmp({ ...newEmp, uan_pf_no: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Bank Account No.</label>
              <input type="text" value={newEmp.bank_account} onChange={(e) => setNewEmp({ ...newEmp, bank_account: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">IFSC Code</label>
              <input type="text" value={newEmp.ifsc_code} onChange={(e) => setNewEmp({ ...newEmp, ifsc_code: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="font-extrabold uppercase text-slate-800">Monthly Compensation &amp; Statutory Applicability</div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Monthly Basic (₹) *</label>
                <input required type="number" value={newEmp.monthly_basic} onChange={(e) => setNewEmp({ ...newEmp, monthly_basic: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Monthly HRA (₹)</label>
                <input type="number" value={newEmp.monthly_hra} onChange={(e) => setNewEmp({ ...newEmp, monthly_hra: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Site Allowance (₹)</label>
                <input type="number" value={newEmp.monthly_site_allowance} onChange={(e) => setNewEmp({ ...newEmp, monthly_site_allowance: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cost Allocation</label>
                <select value={newEmp.cost_allocation} onChange={(e) => setNewEmp({ ...newEmp, cost_allocation: e.target.value as any })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="PROJECT_WIP">Direct Project WIP (Site Staff)</option>
                  <option value="HO_OVERHEAD">Head Office Overhead (HO Staff)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setActiveTab('MASTER')} className="px-4 py-2.5 border border-slate-300 rounded-lg font-bold text-slate-700">Cancel</button>
            <button type="submit" className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg shadow-sm">Submit for HR Manager Approval</button>
          </div>
        </form>
      )}

      {/* TAB 3: LABOR MUSTER ROLL */}
      {activeTab === 'MUSTER' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveMusterEntry} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Daily Site Labor Muster Roll &amp; Wage Register</h2>
                <p className="text-slate-500">Site Mistri, Bar Bender, Carpenter aur Helper ki daily hajiri aur OT record karein.</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="font-bold uppercase text-slate-700">Muster Date:</label>
                <input type="date" value={musterDate} onChange={(e) => setMusterDate(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-lg font-bold bg-amber-50" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <input required type="text" placeholder="Project Site" value={newMuster.project_site} onChange={(e) => setNewMuster({ ...newMuster, project_site: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              <input required type="text" placeholder="Contractor / Gang" value={newMuster.contractor_or_gang} onChange={(e) => setNewMuster({ ...newMuster, contractor_or_gang: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input required type="text" placeholder="Worker / Mistri Name" value={newMuster.worker_name} onChange={(e) => setNewMuster({ ...newMuster, worker_name: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg font-semibold" />
              <select value={newMuster.skill_category} onChange={(e) => setNewMuster({ ...newMuster, skill_category: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg bg-white">
                {LABOR_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <select value={newMuster.shift_status} onChange={(e) => setNewMuster({ ...newMuster, shift_status: e.target.value as any })} className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold">
                <option value="Present">Present (Full Day - 1.0)</option>
                <option value="Half-Day">Half-Day (0.5)</option>
                <option value="Absent">Absent (0.0)</option>
              </select>
              <input required type="number" placeholder="Daily Wage Rate (₹)" value={newMuster.daily_wage_rate} onChange={(e) => setNewMuster({ ...newMuster, daily_wage_rate: Number(e.target.value) })} className="px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              <input type="number" step="0.5" min="0" placeholder="OT Hours" value={newMuster.overtime_hours} onChange={(e) => setNewMuster({ ...newMuster, overtime_hours: Number(e.target.value) })} className="px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              <button type="submit" className="py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg">+ Save Attendance</button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <span className="font-extrabold uppercase text-slate-800">Muster Sheet for {musterDate} ({musterList.length})</span>
              <span className="font-mono text-sm font-extrabold text-emerald-800">Total Wage: ₹{totalDailyMusterWage.toLocaleString('en-IN')}</span>
            </div>
            <div className="overflow-x-auto">
              {musterLoading ? (
                <div className="p-6 text-center text-xs text-slate-500">Loading...</div>
              ) : musterList.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No entries for {musterDate}.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Worker</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Site / Gang</th>
                      <th className="py-3 px-4">Shift</th>
                      <th className="py-3 px-4 text-right">Net Wage (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {musterList.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 px-4 font-bold">{row.worker_name}</td>
                        <td className="py-2.5 px-4">{row.skill_category}</td>
                        <td className="py-2.5 px-4">{row.project_site} • {row.contractor_or_gang}</td>
                        <td className="py-2.5 px-4 font-bold">{row.shift_status}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold">₹{Number(row.net_wage_payable || 0).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LEAVES (CL / SL / EL) */}
      {activeTab === 'LEAVES' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveLeaveRequest} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 text-xs">
            <h2 className="text-base font-extrabold text-slate-900 border-b pb-2">Apply Leave Request (CL / SL / EL)</h2>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <select required value={newLeave.employee_code} onChange={(e) => setNewLeave({ ...newLeave, employee_code: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold">
                <option value="">Select Employee</option>
                {employees.map((emp) => (
                  <option key={emp.employee_code} value={emp.employee_code}>
                    {emp.full_name} ({emp.employee_code})
                  </option>
                ))}
              </select>
              <select value={newLeave.leave_type} onChange={(e) => setNewLeave({ ...newLeave, leave_type: e.target.value as any })} className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold">
                <option value="CL">Casual Leave (CL)</option>
                <option value="SL">Sick Leave (SL)</option>
                <option value="EL">Earned Leave (EL)</option>
              </select>
              <input type="date" required value={newLeave.from_date} onChange={(e) => setNewLeave({ ...newLeave, from_date: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input type="date" required value={newLeave.to_date} onChange={(e) => setNewLeave({ ...newLeave, to_date: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input type="number" step="0.5" min="0.5" required value={newLeave.total_days} onChange={(e) => setNewLeave({ ...newLeave, total_days: Number(e.target.value) })} placeholder="Days" className="px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input type="text" placeholder="Reason for leave..." value={newLeave.reason} onChange={(e) => setNewLeave({ ...newLeave, reason: e.target.value })} className="flex-1 px-3 py-2 border border-slate-300 rounded-lg" />
              <button type="submit" className="px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-lg">Submit Leave Request</button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                <tr>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4">Days</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">HR Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {leaveList.length === 0 ? (
                  <tr><td colSpan={6} className="p-8 text-center text-slate-500">No leave requests yet.</td></tr>
                ) : leaveList.map((lr) => (
                  <tr key={lr.id}>
                    <td className="py-3 px-4 font-bold">{lr.employee_name} <span className="font-mono text-slate-500">({lr.employee_code})</span></td>
                    <td className="py-3 px-4 font-bold text-indigo-800">{lr.leave_type}</td>
                    <td className="py-3 px-4">{lr.from_date} to {lr.to_date}</td>
                    <td className="py-3 px-4 font-mono font-bold">{lr.total_days}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${lr.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : lr.status === 'REJECTED' ? 'bg-rose-50 text-rose-800 border-rose-300' : 'bg-amber-50 text-amber-800 border-amber-300'}`}>
                        {lr.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {lr.status === 'PENDING_HR_APPROVAL' && canHrApprove ? (
                        <div className="inline-flex gap-1.5">
                          <button onClick={() => handleLeaveDecision(lr, 'APPROVED')} className="px-2.5 py-1 bg-emerald-700 text-white rounded font-bold">Approve</button>
                          <button onClick={() => handleLeaveDecision(lr, 'REJECTED')} className="px-2.5 py-1 bg-rose-600 text-white rounded font-bold">Reject</button>
                        </div>
                      ) : <span className="text-slate-400">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: SALARY ADVANCE LEDGER */}
      {activeTab === 'ADVANCES' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveAdvance} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 text-xs">
            <h2 className="text-base font-extrabold text-slate-900 border-b pb-2">Issue Employee Salary Advance</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <select required value={newAdvance.employee_code} onChange={(e) => setNewAdvance({ ...newAdvance, employee_code: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold">
                <option value="">Select Employee</option>
                {employees.map((emp) => (
                  <option key={emp.employee_code} value={emp.employee_code}>
                    {emp.full_name} ({emp.employee_code})
                  </option>
                ))}
              </select>
              <input type="date" required value={newAdvance.advance_date} onChange={(e) => setNewAdvance({ ...newAdvance, advance_date: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input type="number" min="100" required value={newAdvance.amount} onChange={(e) => setNewAdvance({ ...newAdvance, amount: Number(e.target.value) })} placeholder="Amount (₹)" className="px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold" />
              <input type="text" placeholder="Reason / Remark" value={newAdvance.reason} onChange={(e) => setNewAdvance({ ...newAdvance, reason: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-lg">Submit Advance Request</button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                <tr>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-right">Recovered (₹)</th>
                  <th className="py-3 px-4 text-right">Balance (₹)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">HR Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {advanceList.length === 0 ? (
                  <tr><td colSpan={7} className="p-8 text-center text-slate-500">No salary advances recorded yet.</td></tr>
                ) : advanceList.map((adv) => (
                  <tr key={adv.id}>
                    <td className="py-3 px-4 font-bold">{adv.employee_name} <span className="font-mono text-slate-500">({adv.employee_code})</span></td>
                    <td className="py-3 px-4">{adv.advance_date}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold">₹{Number(adv.amount).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700">₹{Number(adv.recovered_amount).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-mono font-extrabold text-amber-800">₹{Number(adv.balance_amount ?? (adv.amount - adv.recovered_amount)).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${adv.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : adv.status === 'REJECTED' ? 'bg-rose-50 text-rose-800 border-rose-300' : 'bg-amber-50 text-amber-800 border-amber-300'}`}>
                        {adv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {adv.status === 'PENDING_HR_APPROVAL' && canHrApprove ? (
                        <div className="inline-flex gap-1.5">
                          <button onClick={() => handleAdvanceDecision(adv, 'APPROVED')} className="px-2.5 py-1 bg-emerald-700 text-white rounded font-bold">Approve</button>
                          <button onClick={() => handleAdvanceDecision(adv, 'REJECTED')} className="px-2.5 py-1 bg-rose-600 text-white rounded font-bold">Reject</button>
                        </div>
                      ) : <span className="text-slate-400">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: OFFER, APPOINTMENT, TRANSFER & RESIGNATION LETTERS */}
      {activeTab === 'LETTERS' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold uppercase text-slate-800">
                Corporate HR Letters Desk (Offer, Appointment, Site Transfer &amp; Resignation)
              </h2>
              <p className="text-xs text-slate-500">Sirf HR Manager dwara approved (ACTIVE) employees ke liye printable A4 letters generate honge.</p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <label className="flex items-center gap-1.5 font-bold">
                Transfer To:
                <input type="text" value={transferToSite} onChange={(e) => setTransferToSite(e.target.value)} className="w-28 px-2 py-1 border rounded font-mono" />
              </label>
              <label className="flex items-center gap-1.5 font-bold">
                Last Working Day:
                <input type="date" value={lastWorkingDate} onChange={(e) => setLastWorkingDate(e.target.value)} className="px-2 py-1 border rounded" />
              </label>
            </div>
          </div>
          <div className="divide-y divide-slate-200">
            {employees.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">Pehle Add Staff tab se employee add karein.</div>
            ) : employees.map((emp) => {
              const isApproved = emp.status === 'ACTIVE';
              return (
                <div key={emp.employee_code} className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 hover:bg-slate-50">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {emp.full_name} <span className="font-mono text-xs text-sky-800">({emp.employee_code})</span>
                    </div>
                    <div className="text-xs text-slate-600">
                      {emp.designation} • {emp.department} • Site: {emp.project_site} • DOJ: {emp.joining_date}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isApproved ? (
                      <>
                        <button onClick={() => setLetterModal({ type: 'OFFER', emp })} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300 rounded-lg hover:bg-amber-200 cursor-pointer">
                          <FileText className="w-3.5 h-3.5" /> Offer
                        </button>
                        <button onClick={() => setLetterModal({ type: 'APPOINTMENT', emp })} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-sky-700 text-white rounded-lg hover:bg-sky-800 cursor-pointer">
                          <Award className="w-3.5 h-3.5" /> Appointment
                        </button>
                        <button onClick={() => setLetterModal({ type: 'TRANSFER', emp })} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-indigo-700 text-white rounded-lg hover:bg-indigo-800 cursor-pointer">
                          <ArrowRightLeft className="w-3.5 h-3.5" /> Site Transfer
                        </button>
                        <button onClick={() => setLetterModal({ type: 'RESIGNATION', emp })} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-rose-700 text-white rounded-lg hover:bg-rose-800 cursor-pointer">
                          <FileX2 className="w-3.5 h-3.5" /> Resignation
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded-lg">
                        <Clock className="w-3.5 h-3.5" /> Pending HR Approval
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 7: PAYROLL & GL */}
      {activeTab === 'PAYROLL' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold uppercase text-slate-700">Payroll Month:</label>
              <input type="month" value={payrollMonth} onChange={(e) => setPayrollMonth(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm font-bold" />
            </div>
            <div className="flex flex-wrap gap-2">
              <button disabled={payrollLoading} onClick={() => handleRunPayroll(false)} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-amber-400 hover:bg-amber-500 text-slate-900 rounded-lg cursor-pointer">
                <Calculator className="w-4 h-4" /> 1. Calculate Payroll
              </button>
              {payrollResult && !payrollHrApproved && (
                <button disabled={!canHrApprove} onClick={() => { if (!canHrApprove) return; setPayrollHrApproved(true); setSuccessMsg(`Payroll for ${payrollMonth} HR Manager dwara Approve ho gaya hai!`); }} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-indigo-700 hover:bg-indigo-800 disabled:bg-slate-300 text-white rounded-lg cursor-pointer">
                  <ShieldCheck className="w-4 h-4" /> 2. Approve Payroll (HR)
                </button>
              )}
              <button disabled={payrollLoading || !payrollHrApproved || !canPostPayrollGl} onClick={() => handleRunPayroll(true)} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:text-slate-500 text-white rounded-lg cursor-pointer">
                <Send className="w-4 h-4" /> 3. Post JV to Finance Ledger
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Monthly Gross</th>
                  <th className="py-3 px-4">Paid Days</th>
                  <th className="py-3 px-4">Sec 392 TDS (₹)</th>
                  <th className="py-3 px-4">Advance Recovery (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {employees.filter((emp) => emp.status === 'ACTIVE').map((emp) => {
                  const gross = Number(emp.monthly_basic) + Number(emp.monthly_hra) + Number(emp.monthly_site_allowance);
                  return (
                    <tr key={emp.employee_code}>
                      <td className="py-2.5 px-4"><div className="font-bold">{emp.full_name}</div><div className="text-[11px] text-slate-500">{emp.employee_code}</div></td>
                      <td className="py-2.5 px-4 font-mono font-bold">₹{gross.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-4"><input type="number" max={31} value={daysWorkedMap[emp.employee_code] ?? 30} onChange={(e) => setDaysWorkedMap({ ...daysWorkedMap, [emp.employee_code]: Number(e.target.value) })} className="w-16 px-2 py-1 border border-slate-300 rounded font-mono" /></td>
                      <td className="py-2.5 px-4"><input type="number" value={tdsMap[emp.employee_code] ?? 0} onChange={(e) => setTdsMap({ ...tdsMap, [emp.employee_code]: Number(e.target.value) })} className="w-24 px-2 py-1 border border-slate-300 rounded font-mono" /></td>
                      <td className="py-2.5 px-4"><input type="number" value={advMap[emp.employee_code] ?? 0} onChange={(e) => setAdvMap({ ...advMap, [emp.employee_code]: Number(e.target.value) })} className="w-24 px-2 py-1 border border-slate-300 rounded font-mono" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRINTABLE LETTER MODAL (OFFER / APPOINTMENT / SITE TRANSFER / RESIGNATION) */}
      {letterModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-300 shadow-2xl w-full max-w-3xl overflow-hidden my-8">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <span className="text-sm font-bold">{letterModal.type} Letter Preview</span>
              <div className="flex items-center gap-2">
                <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-400 text-slate-950 font-bold text-xs rounded-lg">
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </button>
                <button onClick={() => setLetterModal(null)}><X className="w-5 h-5 text-slate-300" /></button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-sm leading-relaxed text-slate-900">
              <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-black tracking-tight text-slate-950">UNIVERSAL ENGICON PVT. LTD.</h2>
                  <p className="text-xs font-semibold text-slate-600">Civil Construction • Infrastructure / EPC • Real Estate Development</p>
                  <p className="text-xs text-slate-500">Corporate Head Office: Patna, Bihar • Email: hr@universalengicon.com</p>
                </div>
                <Building2 className="w-10 h-10 text-sky-800" />
              </div>

              <div className="flex justify-between text-xs font-semibold">
                <div>Ref: <span className="font-mono">UEPL/HR/{letterModal.type}/2026/{letterModal.emp.employee_code}</span></div>
                <div>Date: {new Date().toLocaleDateString('en-IN')}</div>
              </div>

              <div className="text-center font-extrabold uppercase underline text-base tracking-wide pt-2">
                {letterModal.type === 'OFFER' && 'LETTER OF OFFER OF EMPLOYMENT'}
                {letterModal.type === 'APPOINTMENT' && 'LETTER OF APPOINTMENT'}
                {letterModal.type === 'TRANSFER' && 'SITE TRANSFER ORDER'}
                {letterModal.type === 'RESIGNATION' && 'RESIGNATION ACCEPTANCE & RELIEVING LETTER'}
              </div>

              <div>
                <p className="font-bold">To,</p>
                <p className="font-bold text-base">{letterModal.emp.full_name}</p>
                <p className="text-xs text-slate-600">Employee ID: {letterModal.emp.employee_code} | Mobile: {letterModal.emp.mobile}</p>
              </div>

              <p>Dear <strong>{letterModal.emp.full_name}</strong>,</p>

              {letterModal.type === 'TRANSFER' ? (
                <p>
                  In the interest of project execution and operational requirements, the management of <strong>UNIVERSAL ENGICON PVT. LTD.</strong> hereby transfers you from your current posting at <strong>{letterModal.emp.project_site}</strong> to <strong>{transferToSite}</strong> with immediate effect. You are requested to hand over site charges to the Project Manager and report to the new site office.
                </p>
              ) : letterModal.type === 'RESIGNATION' ? (
                <p>
                  With reference to your resignation letter, we hereby confirm that your resignation from the post of <strong>{letterModal.emp.designation}</strong> ({letterModal.emp.department}) has been accepted. You shall stand relieved from your duties at <strong>{letterModal.emp.project_site}</strong> effective close of business hours on <strong>{lastWorkingDate}</strong>, subject to full and final settlement clearance.
                </p>
              ) : (
                <p>
                  {letterModal.type === 'OFFER'
                    ? 'The management of UNIVERSAL ENGICON PVT. LTD. is pleased to offer you the position of '
                    : 'Consequent to your acceptance of our offer, the management of UNIVERSAL ENGICON PVT. LTD. is pleased to appoint you as '}
                  <strong>{letterModal.emp.designation}</strong> in the <strong>{letterModal.emp.department}</strong> department, posted at <strong>{letterModal.emp.project_site}</strong> w.e.f. <strong>{letterModal.emp.joining_date}</strong>.
                </p>
              )}

              <div className="pt-8 flex justify-between items-end text-xs font-bold">
                <div>
                  <p>Accepted &amp; Signed By:</p>
                  <p className="mt-8 border-t border-slate-400 pt-1">{letterModal.emp.full_name}</p>
                </div>
                <div className="text-right">
                  <p>For UNIVERSAL ENGICON PVT. LTD.</p>
                  <p className="mt-8 border-t border-slate-400 pt-1">Authorized Signatory / HR &amp; Managing Director</p>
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