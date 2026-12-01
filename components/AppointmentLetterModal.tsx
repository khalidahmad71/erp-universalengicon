'use client';

import React from 'react';
import { Printer, X, ShieldCheck, Building2 } from 'lucide-react';

export interface AppointmentEmployeeData {
  employee_code?: string;
  employee_name: string;
  father_name?: string;
  address?: string;
  phone?: string;
  email?: string;
  department: string;
  designation: string;
  site_location?: string;
  joining_date?: string;
  monthly_ctc?: number;
  basic_salary?: number;
  hra?: number;
  special_allowance?: number;
  probation_months?: number;
  notice_days?: number;
}

interface AppointmentLetterModalProps {
  employee: AppointmentEmployeeData | null;
  onClose: () => void;
}

export default function AppointmentLetterModal({
  employee,
  onClose,
}: AppointmentLetterModalProps) {
  if (!employee) return null;

  const empCode = employee.employee_code || 'UE-EMP-NEW';
  const monthlyGross = Number(employee.monthly_ctc || 0);
  const basic =
    Number(employee.basic_salary || 0) || Math.round(monthlyGross * 0.5);
  const hra =
    Number(employee.hra || 0) || Math.round(monthlyGross * 0.25);
  const special =
    Number(employee.special_allowance || 0) ||
    Math.max(0, monthlyGross - basic - hra);
  const annualCtc = monthlyGross * 12;

  const formattedJoining = employee.joining_date
    ? new Date(employee.joining_date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });

  const issueDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const refNo = `UEPL/HR/APPT/${new Date().getFullYear()}/${empCode}`;
  const probationMonths = employee.probation_months ?? 6;
  const noticeDays = employee.notice_days ?? 30;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div className="bg-white w-full max-w-4xl rounded-xl shadow-2xl border border-slate-300 overflow-hidden my-auto">
        {/* Top Action Bar (Hidden during print) */}
        <div className="print:hidden flex items-center justify-between px-5 py-3.5 bg-slate-100 border-b border-slate-300">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <ShieldCheck className="w-4 h-4 text-sky-700" />
            Official Appointment Letter Preview — {employee.employee_name} ({empCode})
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-sky-700 rounded-lg shadow-[0_2px_0_#0369a1] hover:bg-sky-800"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet */}
        <div
          id="appointment-letter-print-area"
          className="p-8 md:p-12 text-slate-900 bg-white text-[13px] leading-relaxed"
        >
          {/* Corporate Letterhead */}
          <div className="border-b-2 border-sky-800 pb-4 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sky-800 font-black text-xl tracking-tight">
                <Building2 className="w-6 h-6 shrink-0" />
                UNIVERSAL ENGICON PVT. LTD.
              </div>
              <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                Civil Construction, Infrastructure &amp; Real Estate Development
              </p>
              <p className="text-[11px] text-slate-500">
                Corporate Office: Patna, Bihar • Regional Sites: Kolkata, Ranchi, Lucknow &amp; New Delhi
              </p>
            </div>
            <div className="text-left sm:text-right text-[11px] text-slate-600 font-mono">
              <div>
                <strong>Ref No:</strong> {refNo}
              </div>
              <div>
                <strong>Date:</strong> {issueDate}
              </div>
              <div>
                <strong>Emp ID:</strong> {empCode}
              </div>
            </div>
          </div>

          {/* Document Title */}
          <div className="text-center mb-6">
            <span className="inline-block px-4 py-1 border-b-2 border-slate-900 text-base font-extrabold tracking-widest uppercase">
              LETTER OF APPOINTMENT
            </span>
          </div>

          {/* Addressee Block */}
          <div className="mb-5 space-y-0.5">
            <p className="font-bold text-slate-900">To,</p>
            <p className="font-bold text-sm text-slate-900">{employee.employee_name}</p>
            {employee.father_name && (
              <p className="text-slate-700">S/o / D/o: {employee.father_name}</p>
            )}
            {employee.address && <p className="text-slate-700">{employee.address}</p>}
            {employee.phone && <p className="text-slate-700">Contact: {employee.phone}</p>}
            {employee.email && <p className="text-slate-700">Email: {employee.email}</p>}
          </div>

          {/* Subject */}
          <p className="font-bold text-slate-900 mb-4">
            Subject: Appointment for the post of{' '}
            <span className="underline">{employee.designation}</span> ({employee.department})
          </p>

          {/* Body */}
          <p className="mb-3">Dear {employee.employee_name},</p>
          <p className="mb-4 text-justify">
            With reference to your application and subsequent interview, the management of{' '}
            <strong>UNIVERSAL ENGICON PVT. LTD.</strong> is pleased to appoint you as{' '}
            <strong>{employee.designation}</strong> in the{' '}
            <strong>{employee.department}</strong> department with effect from{' '}
            <strong>{formattedJoining}</strong>, under the following terms and conditions:
          </p>

          {/* Key Terms */}
          <ol className="list-decimal pl-5 space-y-2 mb-5 text-justify">
            <li>
              <strong>Employee Code &amp; Posting Location:</strong> Your official Employee ID is{' '}
              <strong>{empCode}</strong>. Your initial place of posting will be{' '}
              <strong>{employee.site_location || 'Head Office - Patna'}</strong>; however, your
              services are transferable to any project site or regional office of the Company across
              India as per operational requirements.
            </li>
            <li>
              <strong>Compensation &amp; Remuneration:</strong> Your consolidated Monthly Gross
              Emoluments will be{' '}
              <strong>₹{monthlyGross.toLocaleString('en-IN')}/-</strong> (Annual CTC:{' '}
              <strong>₹{annualCtc.toLocaleString('en-IN')}/-</strong>), subject to statutory
              deductions (PF, ESIC, Professional Tax, and TDS) as applicable under Indian law.
            </li>
            <li>
              <strong>Probation &amp; Confirmation:</strong> You will initially be on probation for
              a period of <strong>{probationMonths} months</strong> from your date of joining. Upon
              satisfactory performance review, your services will be confirmed in writing.
            </li>
            <li>
              <strong>ERP Compliance &amp; Confidentiality:</strong> You shall maintain strict
              confidentiality regarding company drawings, BOQ rates, vendor agreements, client
              records, and ERP credentials assigned to your role. All site indents, DPRs, and
              approvals must be logged exclusively through the official Universal Engicon ERP portal.
            </li>
            <li>
              <strong>Notice Period:</strong> During probation, services may be terminated by
              either party with 15 days&apos; notice. Post confirmation, a written notice of{' '}
              <strong>{noticeDays} days</strong> or salary in lieu thereof shall be required from
              either side.
            </li>
          </ol>

          {/* Salary Annexures Table (Shown if CTC > 0) */}
          {monthlyGross > 0 && (
            <div className="mb-6">
              <p className="font-bold text-xs uppercase tracking-wider text-slate-700 mb-2">
                Annexure — I : Monthly &amp; Annual Compensation Structure
              </p>
              <table className="w-full border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 px-3 py-1.5 text-left">
                      Salary Component
                    </th>
                    <th className="border border-slate-400 px-3 py-1.5 text-right">
                      Monthly (₹)
                    </th>
                    <th className="border border-slate-400 px-3 py-1.5 text-right">
                      Annual (₹)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 px-3 py-1.5">Basic Salary</td>
                    <td className="border border-slate-400 px-3 py-1.5 text-right">
                      {basic.toLocaleString('en-IN')}
                    </td>
                    <td className="border border-slate-400 px-3 py-1.5 text-right">
                      {(basic * 12).toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 px-3 py-1.5">
                      House Rent Allowance (HRA)
                    </td>
                    <td className="border border-slate-400 px-3 py-1.5 text-right">
                      {hra.toLocaleString('en-IN')}
                    </td>
                    <td className="border border-slate-400 px-3 py-1.5 text-right">
                      {(hra * 12).toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 px-3 py-1.5">
                      Site / Special Conveyance Allowance
                    </td>
                    <td className="border border-slate-400 px-3 py-1.5 text-right">
                      {special.toLocaleString('en-IN')}
                    </td>
                    <td className="border border-slate-400 px-3 py-1.5 text-right">
                      {(special * 12).toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-slate-100 font-bold">
                    <td className="border border-slate-400 px-3 py-1.5">
                      Total Gross CTC
                    </td>
                    <td className="border border-slate-400 px-3 py-1.5 text-right">
                      ₹{monthlyGross.toLocaleString('en-IN')}
                    </td>
                    <td className="border border-slate-400 px-3 py-1.5 text-right">
                      ₹{annualCtc.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <p className="mb-8">
            Please sign and return the duplicate copy of this Appointment Letter as a token of your
            acceptance of the above terms and conditions. We welcome you to{' '}
            <strong>UNIVERSAL ENGICON PVT. LTD.</strong> and wish you a rewarding career with us.
          </p>

          {/* Signature Block */}
          <div className="grid grid-cols-2 gap-8 pt-6 border-t border-slate-300 mt-6">
            <div>
              <p className="font-bold text-slate-900">
                For UNIVERSAL ENGICON PVT. LTD.
              </p>
              <div className="h-14" />
              <p className="font-bold text-slate-900">Mohammad Khalid Ahmad</p>
              <p className="text-xs text-slate-600">Managing Director / Authorized Signatory</p>
            </div>

            <div className="text-right">
              <p className="font-bold text-slate-900">Accepted &amp; Agreed By Employee</p>
              <div className="h-14" />
              <p className="font-bold text-slate-900">{employee.employee_name}</p>
              <p className="text-xs text-slate-600">
                Signature &amp; Date ({empCode})
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}