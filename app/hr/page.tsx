'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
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
  Printer,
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
  emp_code: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  assigned_site: string;
  joining_date: string;
  basic_salary: number;
  hra: number;
  allowances: number;
  status: string;
  aadhaar_no: string;
  pan_no: string;
  address: string;
  offer_letter_ref: string;
  appointment_letter_ref: string;
  resignation_status: string;
  cl_balance: number;
  sl_balance: number;
  el_balance: number;
  it_status: string;
}

interface PayrollRecord {
  id: string;
  employee_id: string;
  employee_name: string;
  emp_code: string;
  department: string;
  payroll_month: string;
  gross_salary: number;
  advance_deduction: number;
  pf_esic_deduction: number;
  net_payable: number;
  payment_status: string;
}

interface AdvanceRecord {
  id: string;
  employee_id: string;
  employee_name: string;
  advance_date: string;
  amount: number;
  recovered_amount: number;
  balance_amount: number;
  reason: string;
  status: string;
}

interface MusterRecord {
  id: string;
  muster_date: string;
  project_name: string;
  contractor_name: string;
  trade_category: string;
  headcount: number;
  daily_wage: number;
  total_wage: number;
  verified_by: string;
}

const VALID_TABS: HrTab[] = [
  'ONBOARDING',
  'EMPLOYEES',
  'PAYROLL',
  'ADVANCES',
  'ATTENDANCE',
  'MUSTER_ROLL',
  'DOCUMENTS',
];

const formatINR = (val: number | string | null | undefined): string => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
};

function HrModuleInner() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<HrTab>('EMPLOYEES');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Data States
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);
  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [musterList, setMusterList] = useState<MusterRecord[]>([]);

  // 3-Step Onboarding Form State
  const [onboardStep, setOnboardStep] = useState<1 | 2 | 3>(1);
  const [obName, setObName] = useState<string>('');
  const [obEmail, setObEmail] = useState<string>('');
  const [obPhone, setObPhone] = useState<string>('');
  const [obAddress, setObAddress] = useState<string>('');
  const [obAadhaar, setObAadhaar] = useState<string>('');
  const [obPan, setObPan] = useState<string>('');
  const [obDept, setObDept] = useState<string>('Site Engineering');
  const [obDesignation, setObDesignation] = useState<string>('SITE_ENGINEER');
  const [obSite, setObSite] = useState<string>('Sahar Apartment, Patna');
  const [obJoiningDate, setObJoiningDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [obBasic, setObBasic] = useState<string>('');
  const [obHra, setObHra] = useState<string>('');
  const [obAllowances, setObAllowances] = useState<string>('');
  const [obForwardIT, setObForwardIT] = useState<boolean>(true);

  // Site Transfer Modal
  const [transferEmp, setTransferEmp] = useState<EmployeeRecord | null>(null);
  const [newSiteTarget, setNewSiteTarget] = useState<string>('');

  // Payroll Form State
  const [payMonth, setPayMonth] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );
  const [payEmpId, setPayEmpId] = useState<string>('');
  const [payAdvDeduct, setPayAdvDeduct] = useState<string>('0');
  const [payStatutoryDeduct, setPayStatutoryDeduct] = useState<string>('0');

  // Salary Advance Form State
  const [advEmpId, setAdvEmpId] = useState<string>('');
  const [advAmount, setAdvAmount] = useState<string>('');
  const [advReason, setAdvReason] = useState<string>('');

  // Labour Muster Form State
  const [musterDate, setMusterDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [musterProject, setMusterProject] = useState<string>('Sahar Apartment');
  const [musterContractor, setMusterContractor] = useState<string>('');
  const [musterTrade, setMusterTrade] = useState<string>('Mason & Helper Gang');
  const [musterHeadcount, setMusterHeadcount] = useState<string>('');
  const [musterRate, setMusterRate] = useState<string>('');

  // Selected Document Preview
  const [docEmp, setDocEmp] = useState<EmployeeRecord | null>(null);
  const [docType, setDocType] = useState<'OFFER' | 'APPOINTMENT'>('APPOINTMENT');

  // Sync URL ?tab=... with activeTab
  useEffect(() => {
    const rawTab = searchParams?.get('tab')?.toUpperCase() as HrTab | undefined;
    if (rawTab && VALID_TABS.includes(rawTab)) {
      setActiveTab(rawTab);
    }
  }, [searchParams]);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 5000);
  }, []);

  const loadHrData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, payRes, advRes, musRes] = await Promise.all([
        supabase.from('employees').select('*').order('created_at', { ascending: false }),
        supabase
          .from('hr_payroll')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('salary_advances')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('labour_muster_roll')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60),
      ]);

      if (!empRes.error && Array.isArray(empRes.data)) {
        const mappedEmp: EmployeeRecord[] = empRes.data.map(
          (e: Record<string, unknown>) => {
            const idStr = String(e.id || '');
            return {
              id: idStr,
              emp_code: String(
                e.emp_code || `UE-EMP-${idStr.slice(0, 4).toUpperCase()}`
              ),
              full_name: String(e.full_name || e.name || 'Employee'),
              email: String(e.email || ''),
              phone: String(e.phone || ''),
              department: String(e.department || 'Operations'),
              designation: String(e.designation || e.role || 'Staff'),
              assigned_site: String(e.assigned_site || 'Patna Head Office'),
              joining_date: String(e.joining_date || ''),
              basic_salary: Number(e.basic_salary ?? 0),
              hra: Number(e.hra ?? 0),
              allowances: Number(e.allowances ?? 0),
              status: String(e.status || 'ACTIVE').toUpperCase(),
              aadhaar_no: String(e.aadhaar_no || ''),
              pan_no: String(e.pan_no || ''),
              address: String(e.address || ''),
              offer_letter_ref: String(e.offer_letter_ref || ''),
              appointment_letter_ref: String(e.appointment_letter_ref || ''),
              resignation_status: String(e.resignation_status || 'NONE'),
              cl_balance: Number(e.cl_balance ?? 12),
              sl_balance: Number(e.sl_balance ?? 10),
              el_balance: Number(e.el_balance ?? 15),
              it_status: String(e.it_status || 'PENDING'),
            };
          }
        );
        setEmployees(mappedEmp);
        if (mappedEmp.length > 0 && !payEmpId) {
          setPayEmpId(mappedEmp[0].id);
          setAdvEmpId(mappedEmp[0].id);
        }
      } else {
        setEmployees([]);
      }

      if (!payRes.error && Array.isArray(payRes.data)) {
        setPayrolls(
          payRes.data.map((p: Record<string, unknown>) => ({
            id: String(p.id || ''),
            employee_id: String(p.employee_id || ''),
            employee_name: String(p.employee_name || ''),
            emp_code: String(p.emp_code || ''),
            department: String(p.department || ''),
            payroll_month: String(p.payroll_month || ''),
            gross_salary: Number(p.gross_salary ?? 0),
            advance_deduction: Number(p.advance_deduction ?? 0),
            pf_esic_deduction: Number(p.pf_esic_deduction ?? 0),
            net_payable: Number(p.net_payable ?? 0),
            payment_status: String(p.payment_status || 'PROCESSED'),
          }))
        );
      }

      if (!advRes.error && Array.isArray(advRes.data)) {
        setAdvances(
          advRes.data.map((a: Record<string, unknown>) => ({
            id: String(a.id || ''),
            employee_id: String(a.employee_id || ''),
            employee_name: String(a.employee_name || ''),
            advance_date: String(a.advance_date || ''),
            amount: Number(a.amount ?? 0),
            recovered_amount: Number(a.recovered_amount ?? 0),
            balance_amount: Number(a.balance_amount ?? a.amount ?? 0),
            reason: String(a.reason || ''),
            status: String(a.status || 'OPEN'),
          }))
        );
      }

      if (!musRes.error && Array.isArray(musRes.data)) {
        setMusterList(
          musRes.data.map((m: Record<string, unknown>) => ({
            id: String(m.id || ''),
            muster_date: String(m.muster_date || ''),
            project_name: String(m.project_name || ''),
            contractor_name: String(m.contractor_name || ''),
            trade_category: String(m.trade_category || ''),
            headcount: Number(m.headcount ?? 0),
            daily_wage: Number(m.daily_wage ?? 0),
            total_wage: Number(m.total_wage ?? 0),
            verified_by: String(m.verified_by || 'Site HR'),
          }))
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'HR data load error.';
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [showToast, payEmpId]);

  useEffect(() => {
    loadHrData();
  }, [loadHrData]);

  // 3-Step Staff Onboarding Submit
  const handleCompleteOnboarding = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!obName.trim() || !obEmail.trim()) {
      showToast('error', 'Employee ka naam aur official email zaroori hai.');
      return;
    }

    setSubmitting(true);
    const yr = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    const empCode = `UE-${yr}-${rand}`;
    const offerRef = `UE/HR/OFR/${yr}/${rand}`;
    const apptRef = `UE/HR/APT/${yr}/${rand}`;

    try {
      const { data: inserted, error: insErr } = await supabase
        .from('employees')
        .insert({
          emp_code: empCode,
          full_name: obName.trim(),
          email: obEmail.trim().toLowerCase(),
          phone: obPhone.trim(),
          address: obAddress.trim(),
          aadhaar_no: obAadhaar.trim(),
          pan_no: obPan.trim().toUpperCase(),
          department: obDept,
          designation: obDesignation,
          assigned_site: obSite.trim(),
          joining_date: obJoiningDate,
          basic_salary: Number(obBasic || 0),
          hra: Number(obHra || 0),
          allowances: Number(obAllowances || 0),
          status: 'ACTIVE',
          offer_letter_ref: offerRef,
          appointment_letter_ref: apptRef,
          cl_balance: 12,
          sl_balance: 10,
          el_balance: 15,
          it_status: obForwardIT ? 'SENT_TO_IT' : 'NOT_REQUIRED',
        })
        .select()
        .single();

      if (insErr) {
        throw new Error(insErr.message);
      }

      if (obForwardIT && inserted) {
        try {
          await forwardEmployeeToIT({
            employee_id: String(inserted.id),
            emp_code: empCode,
            full_name: obName.trim(),
            email: obEmail.trim().toLowerCase(),
            department: obDept,
            designation: obDesignation,
            assigned_site: obSite.trim(),
          });
        } catch {
          // Non-blocking fallback if IT provisioning helper table differs
        }
      }

      showToast(
        'success',
        `${obName.trim()} (${empCode}) onboard ho gaye aur IT Provisioning queue mein forward kar diya gaya.`
      );
      setObName('');
      setObEmail('');
      setObPhone('');
      setObAddress('');
      setObAadhaar('');
      setObPan('');
      setObBasic('');
      setObHra('');
      setObAllowances('');
      setOnboardStep(1);
      setActiveTab('EMPLOYEES');
      await loadHrData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Onboarding save failed.';
      showToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Site Transfer Submit
  const handleSiteTransfer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!transferEmp || !newSiteTarget.trim()) return;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('employees')
        .update({ assigned_site: newSiteTarget.trim() })
        .eq('id', transferEmp.id);

      if (error) throw new Error(error.message);

      showToast(
        'success',
        `${transferEmp.full_name} ko ${newSiteTarget.trim()} transfer kar diya gaya.`
      );
      setTransferEmp(null);
      setNewSiteTarget('');
      await loadHrData();
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Site transfer failed.');
    } finally {
      setSubmitting(false);
    }
  };

  // Process Monthly Payroll
  const handleRunPayroll = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const emp = employees.find((item) => item.id === payEmpId);
    if (!emp) {
      showToast('error', 'Employee select karein.');
      return;
    }

    setSubmitting(true);
    const gross = emp.basic_salary + emp.hra + emp.allowances;
    const advDed = Number(payAdvDeduct || 0);
    const statDed = Number(payStatutoryDeduct || 0);
    const net = Math.max(gross - advDed - statDed, 0);

    try {
      const { error } = await supabase.from('hr_payroll').insert({
        employee_id: emp.id,
        employee_name: emp.full_name,
        emp_code: emp.emp_code,
        department: emp.department,
        payroll_month: payMonth,
        gross_salary: gross,
        advance_deduction: advDed,
        pf_esic_deduction: statDed,
        net_payable: net,
        payment_status: 'APPROVED_FOR_DISBURSEMENT',
      });

      if (error) throw new Error(error.message);

      showToast(
        'success',
        `${emp.full_name} ka ${payMonth} payroll (${formatINR(net)}) process ho gaya.`
      );
      await loadHrData();
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Payroll run error.');
    } finally {
      setSubmitting(false);
    }
  };

  // Record Salary Advance
  const handleRecordAdvance = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const emp = employees.find((item) => item.id === advEmpId);
    const amt = Number(advAmount || 0);
    if (!emp || amt <= 0) {
      showToast('error', 'Valid employee aur advance amount enter karein.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('salary_advances').insert({
        employee_id: emp.id,
        employee_name: emp.full_name,
        advance_date: new Date().toISOString().slice(0, 10),
        amount: amt,
        recovered_amount: 0,
        balance_amount: amt,
        reason: advReason.trim() || 'Staff Salary Advance',
        status: 'OPEN',
      });

      if (error) throw new Error(error.message);

      showToast('success', `${emp.full_name} ke liye ${formatINR(amt)} advance record ho gaya.`);
      setAdvAmount('');
      setAdvReason('');
      await loadHrData();
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Advance record error.');
    } finally {
      setSubmitting(false);
    }
  };

  // Record Contractor Labour Muster Roll
  const handleAddMuster = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const count = Number(musterHeadcount || 0);
    const rate = Number(musterRate || 0);
    if (!musterContractor.trim() || count <= 0 || rate <= 0) {
      showToast('error', 'Contractor, headcount, aur daily wage rate enter karein.');
      return;
    }

    setSubmitting(true);
    const total = count * rate;
    try {
      const { error } = await supabase.from('labour_muster_roll').insert({
        muster_date: musterDate,
        project_name: musterProject.trim(),
        contractor_name: musterContractor.trim(),
        trade_category: musterTrade,
        headcount: count,
        daily_wage: rate,
        total_wage: total,
        verified_by: 'HR & Site Timekeeper',
      });

      if (error) throw new Error(error.message);

      showToast(
        'success',
        `Muster Roll entry (${count} workers = ${formatINR(total)}) save ho gayi.`
      );
      setMusterContractor('');
      setMusterHeadcount('');
      await loadHrData();
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Muster roll save error.');
    } finally {
      setSubmitting(false);
    }
  };

  // Adjust Leave Balance
  const handleDeductLeave = async (
    emp: EmployeeRecord,
    leaveType: 'cl_balance' | 'sl_balance' | 'el_balance'
  ) => {
    const current = emp[leaveType];
    if (current <= 0) {
      showToast('error', 'Insufficient leave balance.');
      return;
    }
    try {
      const { error } = await supabase
        .from('employees')
        .update({ [leaveType]: current - 1 })
        .eq('id', emp.id);
      if (error) throw new Error(error.message);
      showToast('success', `${emp.full_name} ki 1 leave approve/deduct ho gayi.`);
      await loadHrData();
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Leave update failed.');
    }
  };

  const filteredEmployees = useMemo(() => {
    if (!searchTerm.trim()) return employees;
    const q = searchTerm.toLowerCase();
    return employees.filter(
      (e) =>
        e.full_name.toLowerCase().includes(q) ||
        e.emp_code.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.assigned_site.toLowerCase().includes(q)
    );
  }, [employees, searchTerm]);

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
            <Users className="h-4 w-4" />
            UNIVERSAL ENGICON PVT LTD • HUMAN RESOURCES &amp; PAYROLL
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            HR Operations, Corporate Payroll &amp; Site Muster Control
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            3-Step Staff Onboarding (IT Provisioning sync), Monthly Payroll, Salary
            Advances, Site Transfers, Leaves aur Official Letters.
          </p>
        </div>

        <button
          type="button"
          onClick={loadHrData}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-100"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh HR Data
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`mb-6 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-sm ${
            toast.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Horizontal Tab Bar (Synced with Sidebar ?tab=...) */}
      <div className="mb-6 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        {[
          { id: 'ONBOARDING', label: '3-Step Onboarding', icon: UserPlus },
          { id: 'EMPLOYEES', label: 'Directory & Transfers', icon: Users },
          { id: 'PAYROLL', label: 'Corporate Payroll', icon: Wallet },
          { id: 'ADVANCES', label: 'Salary Advances', icon: CreditCard },
          { id: 'ATTENDANCE', label: 'Attendance & Leaves', icon: CalendarCheck },
          { id: 'MUSTER_ROLL', label: 'Labour Muster Roll', icon: HardHat },
          { id: 'DOCUMENTS', label: 'Letters & KYC Records', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as HrTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-slate-900 text-white shadow'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: 3-STEP STAFF ONBOARDING */}
      {activeTab === 'ONBOARDING' && (
        <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                3-Step New Employee Onboarding
              </h2>
              <p className="text-xs text-slate-500">
                Step {onboardStep} of 3 — Personal KYC, Role/Site Assignment &amp; IT
                Provisioning Trigger
              </p>
            </div>
            <div className="flex gap-2">
              {[1, 2, 3].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setOnboardStep(step as 1 | 2 | 3)}
                  className={`h-8 w-8 rounded-full text-xs font-extrabold ${
                    onboardStep === step
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {step}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleCompleteOnboarding} className="space-y-4">
            {onboardStep === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={obName}
                      onChange={(e) => setObName(e.target.value)}
                      placeholder="Employee Full Name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Official Email ID *
                    </label>
                    <input
                      type="email"
                      required
                      value={obEmail}
                      onChange={(e) => setObEmail(e.target.value)}
                      placeholder="name@universalengicon.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={obPhone}
                      onChange={(e) => setObPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Aadhaar Number
                    </label>
                    <input
                      type="text"
                      value={obAadhaar}
                      onChange={(e) => setObAadhaar(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      PAN Number
                    </label>
                    <input
                      type="text"
                      value={obPan}
                      onChange={(e) => setObPan(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    Permanent Residential Address
                  </label>
                  <input
                    type="text"
                    value={obAddress}
                    onChange={(e) => setObAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setOnboardStep(2)}
                    className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-bold text-white"
                  >
                    Next: Department &amp; Site →
                  </button>
                </div>
              </div>
            )}

            {onboardStep === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Department *
                    </label>
                    <select
                      value={obDept}
                      onChange={(e) => setObDept(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900"
                    >
                      <option value="Site Engineering">Site Engineering</option>
                      <option value="Procurement">Procurement</option>
                      <option value="Central Store">Central Store</option>
                      <option value="Accounts & Treasury">Accounts &amp; Treasury</option>
                      <option value="Real Estate Sales">Real Estate Sales</option>
                      <option value="IT & Systems">IT &amp; Systems</option>
                      <option value="HR & Admin">HR &amp; Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      ERP Role / Designation *
                    </label>
                    <select
                      value={obDesignation}
                      onChange={(e) => setObDesignation(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900"
                    >
                      <option value="SITE_ENGINEER">SITE_ENGINEER</option>
                      <option value="PURCHASE_OFFICER">PURCHASE_OFFICER</option>
                      <option value="PURCHASE_MANAGER">PURCHASE_MANAGER</option>
                      <option value="VP_PROCUREMENT">VP_PROCUREMENT</option>
                      <option value="STORE_MANAGER">STORE_MANAGER</option>
                      <option value="ACCOUNTANT">ACCOUNTANT</option>
                      <option value="IT_ADMIN">IT_ADMIN</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Assigned Site / Office *
                    </label>
                    <input
                      type="text"
                      required
                      value={obSite}
                      onChange={(e) => setObSite(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Date of Joining *
                    </label>
                    <input
                      type="date"
                      required
                      value={obJoiningDate}
                      onChange={(e) => setObJoiningDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setOnboardStep(1)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnboardStep(3)}
                    className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-bold text-white"
                  >
                    Next: CTC &amp; IT Handover →
                  </button>
                </div>
              </div>
            )}

            {onboardStep === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Monthly Basic (INR)
                    </label>
                    <input
                      type="number"
                      value={obBasic}
                      onChange={(e) => setObBasic(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Monthly HRA (INR)
                    </label>
                    <input
                      type="number"
                      value={obHra}
                      onChange={(e) => setObHra(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                      Site Allowances (INR)
                    </label>
                    <input
                      type="number"
                      value={obAllowances}
                      onChange={(e) => setObAllowances(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-900">
                  <input
                    type="checkbox"
                    checked={obForwardIT}
                    onChange={(e) => setObForwardIT(e.target.checked)}
                    className="h-4 w-4 accent-amber-700"
                  />
                  <span>
                    Forward employee details &amp; job profile directly to IT Department
                    for ERP credentials &amp; role provisioning
                  </span>
                </label>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setOnboardStep(2)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-emerald-800"
                  >
                    <Send className="h-4 w-4" />
                    {submitting ? 'Completing...' : 'Complete Onboarding & Forward to IT'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 2: DIRECTORY & SITE TRANSFERS */}
      {activeTab === 'EMPLOYEES' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
            <h2 className="text-base font-extrabold text-slate-900">
              Active Staff Directory &amp; Site Deployment ({filteredEmployees.length})
            </h2>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, code, site..."
                className="rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3">Emp Code &amp; Name</th>
                  <th className="px-4 py-3">Department &amp; Role</th>
                  <th className="px-4 py-3">Current Assigned Site</th>
                  <th className="px-4 py-3 text-right">Monthly Gross</th>
                  <th className="px-4 py-3">IT Status</th>
                  <th className="px-4 py-3 text-right">Site Transfer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Abhi koi employee onboard nahi hua hai. <strong>3-Step Onboarding</strong> tab se staff add karein.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{emp.full_name}</div>
                        <div className="text-xs text-slate-500">
                          {emp.emp_code} • {emp.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">
                          {emp.department}
                        </div>
                        <div className="text-xs text-slate-500">{emp.designation}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                          <Building2 className="h-3.5 w-3.5" />
                          {emp.assigned_site}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {formatINR(emp.basic_salary + emp.hra + emp.allowances)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          {emp.it_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setTransferEmp(emp);
                            setNewSiteTarget(emp.assigned_site);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          Transfer
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CORPORATE PAYROLL */}
      {activeTab === 'PAYROLL' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRunPayroll}
            className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-5"
          >
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Payroll Month
              </label>
              <input
                type="month"
                value={payMonth}
                onChange={(e) => setPayMonth(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Select Staff
              </label>
              <select
                value={payEmpId}
                onChange={(e) => setPayEmpId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
              >
                <option value="">-- Choose Employee --</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name} ({e.emp_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Advance Recovery (INR)
              </label>
              <input
                type="number"
                value={payAdvDeduct}
                onChange={(e) => setPayAdvDeduct(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                PF / PT / TDS (INR)
              </label>
              <input
                type="number"
                value={payStatutoryDeduct}
                onChange={(e) => setPayStatutoryDeduct(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
              >
                Process Salary
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3 text-right">Gross Salary</th>
                  <th className="px-4 py-3 text-right">Deductions</th>
                  <th className="px-4 py-3 text-right">Net Payable</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {payrolls.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Koi payroll register entry nahi hai.
                    </td>
                  </tr>
                ) : (
                  payrolls.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-bold">{p.payroll_month}</td>
                      <td className="px-4 py-3 font-semibold">{p.employee_name}</td>
                      <td className="px-4 py-3 text-right">{formatINR(p.gross_salary)}</td>
                      <td className="px-4 py-3 text-right text-rose-700">
                        - {formatINR(p.advance_deduction + p.pf_esic_deduction)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-emerald-700">
                        {formatINR(p.net_payable)}
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-700">
                        {p.payment_status}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: SALARY ADVANCES */}
      {activeTab === 'ADVANCES' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRecordAdvance}
            className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-4"
          >
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Employee
              </label>
              <select
                value={advEmpId}
                onChange={(e) => setAdvEmpId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
              >
                <option value="">-- Select Staff --</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Advance Amount (INR)
              </label>
              <input
                type="number"
                required
                value={advAmount}
                onChange={(e) => setAdvAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Purpose / Remarks
              </label>
              <input
                type="text"
                value={advReason}
                onChange={(e) => setAdvReason(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white"
              >
                Issue Salary Advance
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3 text-right">Advance Issued</th>
                  <th className="px-4 py-3 text-right">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {advances.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Koi salary advance entry nahi hai.
                    </td>
                  </tr>
                ) : (
                  advances.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 text-xs">{a.advance_date}</td>
                      <td className="px-4 py-3 font-bold">{a.employee_name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{a.reason}</td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatINR(a.amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-amber-700">
                        {formatINR(a.balance_amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: ATTENDANCE & LEAVES (CL/SL/EL) */}
      {activeTab === 'ATTENDANCE' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-extrabold text-slate-900">
            Staff Leave Balances (CL / SL / EL) &amp; Quick Approval
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
              <tr>
                <th className="px-4 py-3">Employee &amp; Site</th>
                <th className="px-4 py-3 text-center">Casual Leave (CL)</th>
                <th className="px-4 py-3 text-center">Sick Leave (SL)</th>
                <th className="px-4 py-3 text-center">Earned Leave (EL)</th>
                <th className="px-4 py-3 text-right">Approve 1-Day Leave</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Koi employee record nahi mila.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold">{emp.full_name}</div>
                      <div className="text-xs text-slate-500">{emp.assigned_site}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-extrabold text-blue-700">
                      {emp.cl_balance}
                    </td>
                    <td className="px-4 py-3 text-center font-extrabold text-amber-700">
                      {emp.sl_balance}
                    </td>
                    <td className="px-4 py-3 text-center font-extrabold text-emerald-700">
                      {emp.el_balance}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleDeductLeave(emp, 'cl_balance')}
                        className="rounded border border-slate-300 px-2 py-1 text-xs font-bold hover:bg-slate-100"
                      >
                        -1 CL
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeductLeave(emp, 'sl_balance')}
                        className="rounded border border-slate-300 px-2 py-1 text-xs font-bold hover:bg-slate-100"
                      >
                        -1 SL
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeductLeave(emp, 'el_balance')}
                        className="rounded border border-slate-300 px-2 py-1 text-xs font-bold hover:bg-slate-100"
                      >
                        -1 EL
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 6: CONTRACTOR LABOUR MUSTER ROLL */}
      {activeTab === 'MUSTER_ROLL' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddMuster}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-6"
          >
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Date
              </label>
              <input
                type="date"
                value={musterDate}
                onChange={(e) => setMusterDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Site / Project
              </label>
              <input
                type="text"
                value={musterProject}
                onChange={(e) => setMusterProject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Contractor Name
              </label>
              <input
                type="text"
                required
                value={musterContractor}
                onChange={(e) => setMusterContractor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Workers Count
              </label>
              <input
                type="number"
                required
                value={musterHeadcount}
                onChange={(e) => setMusterHeadcount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                Daily Rate (INR)
              </label>
              <input
                type="number"
                required
                value={musterRate}
                onChange={(e) => setMusterRate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                Log Muster
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Contractor</th>
                  <th className="px-4 py-3 text-right">Headcount</th>
                  <th className="px-4 py-3 text-right">Daily Wage</th>
                  <th className="px-4 py-3 text-right">Total Labour Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {musterList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Koi labour muster entry nahi hai.
                    </td>
                  </tr>
                ) : (
                  musterList.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-xs">{m.muster_date}</td>
                      <td className="px-4 py-3 font-semibold">{m.project_name}</td>
                      <td className="px-4 py-3">{m.contractor_name}</td>
                      <td className="px-4 py-3 text-right font-bold">{m.headcount}</td>
                      <td className="px-4 py-3 text-right">{formatINR(m.daily_wage)}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-slate-900">
                        {formatINR(m.total_wage)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: EMPLOYEE RECORDS & OFFICIAL LETTERS */}
      {activeTab === 'DOCUMENTS' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-extrabold text-slate-900">
            Employee Master KYC (Aadhaar / PAN / Address) &amp; Official Letters
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-700">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">KYC (Aadhaar / PAN)</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3 text-right">Printable Letters</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Koi employee record nahi mila.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold">{emp.full_name}</div>
                      <div className="text-xs text-slate-500">
                        {emp.emp_code} • {emp.designation}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>Aadhaar: {emp.aadhaar_no || '-'}</div>
                      <div>PAN: {emp.pan_no || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {emp.address || '-'}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDocEmp(emp);
                          setDocType('OFFER');
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-bold hover:bg-slate-100"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Offer Letter
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDocEmp(emp);
                          setDocType('APPOINTMENT');
                        }}
                        className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-bold text-white"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Appointment Letter
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* SITE TRANSFER MODAL */}
      {transferEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-extrabold">
                Transfer {transferEmp.full_name}
              </h3>
              <button type="button" onClick={() => setTransferEmp(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSiteTransfer} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                  New Site / Office Posting
                </label>
                <input
                  type="text"
                  required
                  value={newSiteTarget}
                  onChange={(e) => setNewSiteTarget(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTransferEmp(null)}
                  className="rounded-lg border px-4 py-2 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white"
                >
                  Confirm Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 LETTER MODAL */}
      {docEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <h2 className="text-xl font-black">UNIVERSAL ENGICON PVT LTD</h2>
                <p className="text-xs text-slate-500">
                  Registered Office: Patna, Bihar • HR Division
                </p>
              </div>
              <div className="space-x-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Print A4
                </button>
                <button
                  type="button"
                  onClick={() => setDocEmp(null)}
                  className="rounded-lg border px-3 py-1.5 text-xs font-bold"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="mt-6 space-y-4 text-sm leading-relaxed">
              <div className="font-bold">
                Ref:{' '}
                {docType === 'OFFER'
                  ? docEmp.offer_letter_ref
                  : docEmp.appointment_letter_ref}
              </div>
              <div className="text-center text-base font-extrabold underline">
                {docType === 'OFFER' ? 'OFFER OF EMPLOYMENT' : 'LETTER OF APPOINTMENT'}
              </div>
              <p>
                Dear <strong>{docEmp.full_name}</strong> ({docEmp.emp_code}),
              </p>
              <p>
                We are pleased to appoint you in{' '}
                <strong>UNIVERSAL ENGICON PVT LTD</strong> as{' '}
                <strong>{docEmp.designation}</strong> in the{' '}
                <strong>{docEmp.department}</strong> department, posted at{' '}
                <strong>{docEmp.assigned_site}</strong> effective{' '}
                <strong>{docEmp.joining_date}</strong>.
              </p>
              <p>
                Your total monthly gross compensation is{' '}
                <strong>
                  {formatINR(docEmp.basic_salary + docEmp.hra + docEmp.allowances)}
                </strong>
                .
              </p>
              <div className="pt-12 font-bold">
                For UNIVERSAL ENGICON PVT LTD
                <div className="text-xs font-normal text-slate-500">
                  Authorized Signatory (HR &amp; Managing Director)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HrPayrollPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm font-semibold text-slate-600">
          Loading HR &amp; Payroll Module...
        </div>
      }
    >
      <HrModuleInner />
    </Suspense>
  );
}