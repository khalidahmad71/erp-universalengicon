'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { parseErpRole, type ErpRole } from '@/lib/rbac';

const RERA_APPROVER_ROLES: ErpRole[] = ['MD', 'ADMIN', 'CFO'];

export default function AccountingApprovalCenterPage() {
  const [role, setRole] = useState<ErpRole | null>(null);
  const [userId, setUserId] = useState('');
  const [raBills, setRaBills] = useState<any[]>([]);
  const [reraRequests, setReraRequests] = useState<any[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  async function fetchQueues() {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) return;
    setUserId(auth.user.id);

    const { data: prof } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', auth.user.id)
      .single();

    if (prof?.role) {
      setRole(parseErpRole(prof.role) || 'PENDING');
    }

    const [{ data: raData }, { data: reraData }] = await Promise.all([
      supabase
        .from('contractor_ra_bills')
        .select('*, projects(name, project_segment)')
        .neq('approval_stage', 'APPROVED_POSTED')
        .neq('approval_stage', 'REJECTED')
        .order('created_at', { ascending: false }),
      supabase
        .from('rera_escrow_withdrawals')
        .select('*, projects(name, rera_number)')
        .eq('status', 'MD_APPROVAL_PENDING')
        .order('created_at', { ascending: false }),
    ]);

    setRaBills(raData || []);
    setReraRequests(reraData || []);
  }

  useEffect(() => {
    fetchQueues();
  }, []);

  function getNextRaStage(currentStage: string): string {
    switch (currentStage) {
      case 'SITE_ENGINEER_PENDING':
        return 'PURCHASE_MANAGER_PENDING';
      case 'PURCHASE_MANAGER_PENDING':
        return 'ACCOUNTS_GST_PENDING';
      case 'ACCOUNTS_GST_PENDING':
        return 'MD_VP_FINAL_PENDING';
      case 'MD_VP_FINAL_PENDING':
        return 'APPROVED_POSTED';
      default:
        return currentStage;
    }
  }

  function canAdvanceRa(stage: string): boolean {
    if (!role) return false;
    if (role === 'MD' || role === 'ADMIN') return true;
    if (
      stage === 'SITE_ENGINEER_PENDING' &&
      ['SITE_ENGINEER', 'EPC_SITE_ENGINEER', 'BILLING_ENGINEER', 'EPC_PROJECT_MANAGER'].includes(role)
    ) {
      return true;
    }
    if (
      stage === 'PURCHASE_MANAGER_PENDING' &&
      ['PURCHASE_MANAGER', 'EPC_PROJECT_MANAGER'].includes(role)
    ) {
      return true;
    }
    if (
      stage === 'ACCOUNTS_GST_PENDING' &&
      ['ACCOUNTS_MANAGER', 'FINANCE_HEAD', 'CFO'].includes(role)
    ) {
      return true;
    }
    if (
      stage === 'MD_VP_FINAL_PENDING' &&
      ['VP_PROCUREMENT', 'CFO', 'FINANCE_HEAD'].includes(role)
    ) {
      return true;
    }
    return false;
  }

  async function advanceRaBill(bill: any) {
    setStatusMsg('');
    const nextStage = getNextRaStage(bill.approval_stage);
    const updatePayload: Record<string, any> = { approval_stage: nextStage };

    if (bill.approval_stage === 'SITE_ENGINEER_PENDING') updatePayload.site_approved_by = userId;
    if (bill.approval_stage === 'PURCHASE_MANAGER_PENDING') updatePayload.pm_approved_by = userId;
    if (bill.approval_stage === 'ACCOUNTS_GST_PENDING') updatePayload.accounts_approved_by = userId;
    if (nextStage === 'APPROVED_POSTED') updatePayload.final_approved_by = userId;

    const { error } = await supabase
      .from('contractor_ra_bills')
      .update(updatePayload)
      .eq('id', bill.id);

    if (error) {
      setStatusMsg(`Error: ${error.message}`);
      return;
    }

    setStatusMsg(
      nextStage === 'APPROVED_POSTED'
        ? `RA Bill ${bill.ra_bill_no} approved & posted to Finance Ledger.`
        : `RA Bill ${bill.ra_bill_no} moved to ${nextStage}.`
    );
    fetchQueues();
  }

  async function approveReraWithdrawal(id: string) {
    if (!role || !RERA_APPROVER_ROLES.includes(role)) return;
    const { error } = await supabase
      .from('rera_escrow_withdrawals')
      .update({
        status: 'APPROVED',
        approved_by: userId,
        approved_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      setStatusMsg(`Error: ${error.message}`);
      return;
    }
    setStatusMsg('RERA 70% Escrow withdrawal approved.');
    fetchQueues();
  }

  const canApproveRera = role ? RERA_APPROVER_ROLES.includes(role) : false;

  return (
    <div className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border-2 border-slate-900 p-5 flex justify-between items-center shadow-sm">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-tight">
              UNIVERSAL ENGICON PVT LTD — Accounting &amp; Compliance Approval Hub
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Ind AS 115 • RERA 70% Escrow • GST ITC/RCM Lock • TDS &amp; Retention Engine | Role:{' '}
              <span className="font-bold text-slate-900">{role || '...'}</span>
            </p>
          </div>
        </div>

        {statusMsg && (
          <div className="bg-emerald-50 border-2 border-emerald-800 text-emerald-950 p-3 text-sm font-medium">
            {statusMsg}
          </div>
        )}

        <div className="bg-white border-2 border-slate-900 shadow-sm overflow-x-auto">
          <div className="bg-slate-900 text-white px-4 py-3 text-xs font-bold uppercase tracking-wider">
            Contractor RA Bills — MB, Retention, TDS &amp; GST ITC Validation Queue
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-200 border-b-2 border-slate-900 uppercase">
                <th className="p-3">RA Bill / MB</th>
                <th className="p-3">Project &amp; Tax Rule</th>
                <th className="p-3 text-right">Gross (₹)</th>
                <th className="p-3 text-right">Retention</th>
                <th className="p-3 text-right">TDS</th>
                <th className="p-3 text-right">Net Payable (₹)</th>
                <th className="p-3">Current Stage</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {raBills.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-5 text-center text-slate-500 uppercase">
                    No pending RA bills in approval queue.
                  </td>
                </tr>
              )}
              {raBills.map((b) => (
                <tr key={b.id} className="border-b border-slate-300 hover:bg-slate-50">
                  <td className="p-3 font-bold">
                    {b.ra_bill_no}
                    <div className="text-[11px] font-normal text-slate-600">MB: {b.mb_reference_no}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold">{b.projects?.name}</div>
                    <div className="text-[11px] text-slate-600">{b.projects?.project_segment}</div>
                  </td>
                  <td className="p-3 text-right font-mono">{Number(b.gross_work_amount).toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right font-mono text-amber-800">
                    -{Number(b.retention_amount).toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 text-right font-mono text-red-800">
                    -{Number(b.tds_amount).toLocaleString('en-IN')} ({b.tds_rate}%)
                  </td>
                  <td className="p-3 text-right font-mono font-bold">
                    {Number(b.net_payable).toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 font-bold text-blue-900">{b.approval_stage}</td>
                  <td className="p-3">
                    {canAdvanceRa(b.approval_stage) ? (
                      <button
                        onClick={() => advanceRaBill(b)}
                        className="bg-slate-900 text-white px-3 py-1.5 font-bold uppercase hover:bg-slate-800 cursor-pointer"
                      >
                        Verify &amp; Advance
                      </button>
                    ) : (
                      <span className="text-slate-400">Awaiting {b.approval_stage}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white border-2 border-slate-900 shadow-sm overflow-x-auto">
          <div className="bg-slate-900 text-white px-4 py-3 text-xs font-bold uppercase tracking-wider">
            RERA 70% Designated Escrow Withdrawal Requests (Architect + Engineer + CA Certified)
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-200 border-b-2 border-slate-900 uppercase">
                <th className="p-3">Project / RERA No</th>
                <th className="p-3">Purpose</th>
                <th className="p-3">Certificates (Arch / Engg / CA)</th>
                <th className="p-3 text-right">Amount (₹)</th>
                <th className="p-3">MD / CFO Approval</th>
              </tr>
            </thead>
            <tbody>
              {reraRequests.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-5 text-center text-slate-500 uppercase">
                    No pending RERA escrow withdrawals.
                  </td>
                </tr>
              )}
              {reraRequests.map((r) => (
                <tr key={r.id} className="border-b border-slate-300">
                  <td className="p-3 font-bold">
                    {r.projects?.name}
                    <div className="text-[11px] font-normal text-slate-600">{r.projects?.rera_number}</div>
                  </td>
                  <td className="p-3">{r.purpose}</td>
                  <td className="p-3 font-mono text-[11px]">
                    Arch: {r.architect_cert_ref} | Engg: {r.engineer_cert_ref} | CA: {r.ca_cert_ref}
                  </td>
                  <td className="p-3 text-right font-mono font-bold">
                    {Number(r.withdrawal_amount).toLocaleString('en-IN')}
                  </td>
                  <td className="p-3">
                    {canApproveRera ? (
                      <button
                        onClick={() => approveReraWithdrawal(r.id)}
                        className="bg-emerald-700 text-white px-3 py-1.5 font-bold uppercase hover:bg-emerald-800 cursor-pointer"
                      >
                        Authorize Release
                      </button>
                    ) : (
                      <span className="text-slate-400">MD / CFO Only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}