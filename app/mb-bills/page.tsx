'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function ContractorRaBillEntryPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [recentBills, setRecentBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Form States (Zero dummy values)
  const [raBillNo, setRaBillNo] = useState('');
  const [projectId, setProjectId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [contractorType, setContractorType] = useState<'COMPANY' | 'INDIVIDUAL'>('COMPANY');
  const [mbReferenceNo, setMbReferenceNo] = useState('');
  const [grossWorkAmount, setGrossWorkAmount] = useState('');
  const [retentionPercent, setRetentionPercent] = useState('5');
  const [mobilizationRecovery, setMobilizationRecovery] = useState('0');
  const [materialIssueRecovery, setMaterialIssueRecovery] = useState('0');
  const [gstRate, setGstRate] = useState('18');

  // Live Preview Calculation
  const gross = parseFloat(grossWorkAmount) || 0;
  const retPct = parseFloat(retentionPercent) || 0;
  const mobRec = parseFloat(mobilizationRecovery) || 0;
  const matRec = parseFloat(materialIssueRecovery) || 0;
  const gstPct = parseFloat(gstRate) || 0;
  const tdsPct = contractorType === 'INDIVIDUAL' ? 1 : 2;

  const retentionAmt = Math.round((gross * retPct) / 100);
  const gstAmt = Math.round((gross * gstPct) / 100);
  const tdsAmt = Math.round((gross * tdsPct) / 100);
  const netPayable = gross + gstAmt - retentionAmt - mobRec - matRec - tdsAmt;

  async function loadMasters() {
    const [{ data: projData }, { data: vendData }, { data: billData }] = await Promise.all([
      supabase.from('projects').select('id, name, project_segment').order('name'),
      supabase.from('vendors').select('id, name').order('name'),
      supabase
        .from('contractor_ra_bills')
        .select('*, projects(name)')
        .order('created_at', { ascending: false })
        .limit(15),
    ]);
    setProjects(projData || []);
    setVendors(vendData || []);
    setRecentBills(billData || []);
  }

  useEffect(() => {
    loadMasters();
  }, []);

  async function handleSubmitRaBill(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');
    if (!projectId || !vendorId || gross <= 0) {
      setMessage('Error: Project, Contractor, aur Gross Work Amount bharna zaroori hai.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.from('contractor_ra_bills').insert({
      ra_bill_no: raBillNo.trim().toUpperCase(),
      project_id: Number(projectId),
      vendor_id: Number(vendorId),
      contractor_type: contractorType,
      mb_reference_no: mbReferenceNo.trim().toUpperCase(),
      gross_work_amount: gross,
      retention_percent: retPct,
      mobilization_recovery: mobRec,
      material_issue_recovery: matRec,
      gst_rate: gstPct,
      approval_stage: 'SITE_ENGINEER_PENDING',
    });

    setLoading(false);

    if (error) {
      setMessage(`Error: ${error.message}`);
      return;
    }

    setMessage(`RA Bill ${raBillNo.toUpperCase()} submitted to Site Engineer & Finance Approval Queue.`);
    setRaBillNo('');
    setMbReferenceNo('');
    setGrossWorkAmount('');
    setMobilizationRecovery('0');
    setMaterialIssueRecovery('0');
    loadMasters();
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border-2 border-slate-900 p-5 shadow-sm">
          <h1 className="text-xl font-bold uppercase tracking-tight">
            UNIVERSAL ENGICON PVT LTD — Contractor MB & RA Bill Submission
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Auto-Deduction Engine: Retention Money • Mobilization Recovery • Material Issue • TDS (Sec 194C)
          </p>
        </div>

        {message && (
          <div className="bg-blue-50 border-2 border-blue-900 text-blue-950 p-3 text-sm font-medium">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmitRaBill} className="bg-white border-2 border-slate-900 p-6 space-y-5 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase mb-1">RA Bill Number</label>
              <input
                required
                value={raBillNo}
                onChange={(e) => setRaBillNo(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">MB (Measurement Book) Ref No</label>
              <input
                required
                value={mbReferenceNo}
                onChange={(e) => setMbReferenceNo(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Project Site</label>
              <select
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white"
              >
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.project_segment})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Sub-Contractor / Vendor</label>
              <select
                required
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white"
              >
                <option value="">Select Contractor</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Contractor Entity (TDS Rule)</label>
              <select
                value={contractorType}
                onChange={(e) => setContractorType(e.target.value as 'COMPANY' | 'INDIVIDUAL')}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white"
              >
                <option value="COMPANY">Company / Partnership Firm (2% TDS)</option>
                <option value="INDIVIDUAL">Individual / Proprietor / HUF (1% TDS)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Gross Certified Work Amount (₹)</label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                value={grossWorkAmount}
                onChange={(e) => setGrossWorkAmount(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Retention % (DLP Security)</label>
              <input
                type="number"
                step="0.5"
                value={retentionPercent}
                onChange={(e) => setRetentionPercent(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Mobilization Advance Recovery (₹)</label>
              <input
                type="number"
                step="0.01"
                value={mobilizationRecovery}
                onChange={(e) => setMobilizationRecovery(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">Free-Issue Material Recovery (₹)</label>
              <input
                type="number"
                step="0.01"
                value={materialIssueRecovery}
                onChange={(e) => setMaterialIssueRecovery(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase mb-1">GST Rate %</label>
              <select
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
                className="w-full border-2 border-slate-800 px-3 py-2 text-sm bg-white"
              >
                <option value="18">18% GST (Standard Works Contract)</option>
                <option value="12">12% GST (Notified Govt/Infra)</option>
                <option value="0">0% (Unregistered / Exempt)</option>
              </select>
            </div>
          </div>

          {/* Live Calculation Strip */}
          <div className="bg-slate-900 text-white p-4 grid grid-cols-2 md:grid-cols-5 gap-4 text-xs">
            <div>
              <div className="text-slate-400 uppercase">Gross + GST</div>
              <div className="text-sm font-mono font-bold mt-1">₹{(gross + gstAmt).toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div className="text-slate-400 uppercase">Retention ({retPct}%)</div>
              <div className="text-sm font-mono text-amber-400 mt-1">-₹{retentionAmt.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div className="text-slate-400 uppercase">TDS ({tdsPct}%)</div>
              <div className="text-sm font-mono text-red-400 mt-1">-₹{tdsAmt.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div className="text-slate-400 uppercase">Mob + Mat Recovery</div>
              <div className="text-sm font-mono text-amber-400 mt-1">-₹{(mobRec + matRec).toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div className="text-slate-400 uppercase">Net Contractor Payable</div>
              <div className="text-base font-mono font-bold text-emerald-400 mt-1">
                ₹{netPayable.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="bg-slate-900 text-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider border-2 border-slate-900 hover:bg-slate-800"
          >
            {loading ? 'Submitting...' : 'Submit RA Bill to Approval Queue'}
          </button>
        </form>

        {/* Submitted RA Bills Status Register */}
        <div className="bg-white border-2 border-slate-900 shadow-sm overflow-x-auto">
          <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-bold uppercase">
            Submitted RA Bills Tracker
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-200 border-b-2 border-slate-900 uppercase">
                <th className="p-3">RA Bill</th>
                <th className="p-3">MB Ref</th>
                <th className="p-3">Project</th>
                <th className="p-3 text-right">Net Payable (₹)</th>
                <th className="p-3">Approval Stage</th>
              </tr>
            </thead>
            <tbody>
              {recentBills.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-slate-500 uppercase">
                    No RA bills submitted yet.
                  </td>
                </tr>
              )}
              {recentBills.map((b) => (
                <tr key={b.id} className="border-b border-slate-300">
                  <td className="p-3 font-bold">{b.ra_bill_no}</td>
                  <td className="p-3">{b.mb_reference_no}</td>
                  <td className="p-3">{b.projects?.name}</td>
                  <td className="p-3 text-right font-mono font-bold">
                    {Number(b.net_payable).toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 font-bold text-blue-900">{b.approval_stage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}