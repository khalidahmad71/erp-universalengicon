'use client';

import React, { useState } from 'react';
import {
  TrendingUp,
  Landmark,
  ShieldCheck,
  FileCheck2,
  AlertCircle,
  CheckCircle2,
  Calculator,
  Lock,
} from 'lucide-react';

export default function RevenueRecognitionAndReraPage() {
  const [activeTab, setActiveTab] = useState<'IND_AS_115' | 'RERA_GATE'>('IND_AS_115');

  // Ind AS 115 State
  const [revForm, setRevForm] = useState({
    projectName: 'Godrej Zen Estate Phase-2 / Highway EPC',
    framework: 'IND_AS_115',
    method: 'INPUT_COST_TO_COST',
    contractValue: 100000000, // ₹10 Cr
    approvedVariation: 5000000, // ₹50 L
    estimatedTotalCost: 80000000, // ₹8 Cr
    actualCostIncurred: 42000000, // ₹4.2 Cr
    ineligibleAdvanceOrStock: 2000000, // ₹20 L uninstalled/advance
    previouslyRecognized: 35000000, // ₹3.5 Cr
    totalBilledToDate: 45000000, // ₹4.5 Cr
  });
  const [revResult, setRevResult] = useState<any>(null);
  const [revError, setRevError] = useState<string | null>(null);
  const [revLoading, setRevLoading] = useState(false);

  // RERA 70% Withdrawal Gate State
  const [reraForm, setReraForm] = useState({
    projectName: 'Godrej Zen Estate Phase-2',
    reraNo: 'BRERAP00124-1/2026',
    totalRera70Deposited: 70000000, // ₹7 Cr (70% of ₹10 Cr)
    alreadyWithdrawn: 25000000, // ₹2.5 Cr
    certifiedCompletionPct: 50, // 50% certified -> max ₹3.5 Cr cumulative -> ₹1 Cr available
    requestedWithdrawal: 8500000, // ₹85 L
    engineerCertNo: 'ENG-CERT-2026-04',
    architectCertNo: 'ARCH-CERT-2026-04',
    caCertNo: 'CA-FORM3-2026-04',
  });
  const [reraResult, setReraResult] = useState<any>(null);
  const [reraError, setReraError] = useState<string | null>(null);
  const [reraLoading, setReraLoading] = useState(false);

  const handleComputeRevenue = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevLoading(true);
    setRevError(null);
    setRevResult(null);
    try {
      const res = await fetch('/api/v1/revenue-recognition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'COMPUTE_IND_AS_115', ...revForm }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setRevError(data.error || 'Calculation failed');
      } else {
        setRevResult(data.calculation);
      }
    } finally {
      setRevLoading(false);
    }
  };

  const handleValidateRera = async (e: React.FormEvent) => {
    e.preventDefault();
    setReraLoading(true);
    setReraError(null);
    setReraResult(null);
    try {
      const res = await fetch('/api/v1/revenue-recognition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'VALIDATE_RERA_WITHDRAWAL', ...reraForm }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setReraError(data.error || 'RERA Gate Blocked');
      } else {
        setReraResult(data);
      }
    } finally {
      setReraLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-emerald-900 text-white rounded-xl shadow-sm">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
              Ind AS 115 Revenue Recognition &amp; RERA 70% Escrow Gate
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • Statutory Revenue Engine &amp; RERA Sec 4(2)(l)(D) Fund Control
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('IND_AS_115')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs md:text-sm font-bold transition-all ${
              activeTab === 'IND_AS_115'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Calculator className="w-4 h-4" />
            Ind AS 115 / AS 7 Revenue Run
          </button>
          <button
            onClick={() => setActiveTab('RERA_GATE')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs md:text-sm font-bold transition-all ${
              activeTab === 'RERA_GATE'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Landmark className="w-4 h-4" />
            RERA 70% Withdrawal Gate
          </button>
        </div>
      </div>

      {activeTab === 'IND_AS_115' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form
            onSubmit={handleComputeRevenue}
            className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4 text-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-extrabold text-slate-900 uppercase tracking-wide text-xs">
                Contract &amp; Cost-to-Cost Progress Parameters
              </h2>
              <span className="text-xs font-semibold text-indigo-800 bg-indigo-50 px-2.5 py-0.5 rounded">
                REV-001 to REV-012 Enforced
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Project / Contract Name
                </label>
                <input
                  type="text"
                  value={revForm.projectName}
                  onChange={(e) => setRevForm({ ...revForm, projectName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Accounting Standard &amp; Method
                </label>
                <select
                  value={revForm.framework}
                  onChange={(e) => setRevForm({ ...revForm, framework: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="IND_AS_115">Ind AS 115 — Over-Time (Input Cost-to-Cost)</option>
                  <option value="AS_7">AS 7 — Construction Contracts (Percentage Completion)</option>
                  <option value="POINT_IN_TIME">Ind AS 115 — Point-in-Time (Possession / Handover)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Base Contract / Sales Value (₹)
                </label>
                <input
                  type="number"
                  value={revForm.contractValue}
                  onChange={(e) =>
                    setRevForm({ ...revForm, contractValue: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Approved Variation Orders (₹)
                </label>
                <input
                  type="number"
                  value={revForm.approvedVariation}
                  onChange={(e) =>
                    setRevForm({ ...revForm, approvedVariation: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Estimated Total Project Cost (₹)
                </label>
                <input
                  type="number"
                  value={revForm.estimatedTotalCost}
                  onChange={(e) =>
                    setRevForm({ ...revForm, estimatedTotalCost: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Total Actual Cost Booked in WIP (₹)
                </label>
                <input
                  type="number"
                  value={revForm.actualCostIncurred}
                  onChange={(e) =>
                    setRevForm({ ...revForm, actualCostIncurred: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Less: Uninstalled Stock / Vendor Advances (REV-008) (₹)
                </label>
                <input
                  type="number"
                  value={revForm.ineligibleAdvanceOrStock}
                  onChange={(e) =>
                    setRevForm({
                      ...revForm,
                      ineligibleAdvanceOrStock: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Previously Recognized Cumulative Revenue (₹)
                </label>
                <input
                  type="number"
                  value={revForm.previouslyRecognized}
                  onChange={(e) =>
                    setRevForm({ ...revForm, previouslyRecognized: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Total Client / Customer Billed to Date (₹)
                </label>
                <input
                  type="number"
                  value={revForm.totalBilledToDate}
                  onChange={(e) =>
                    setRevForm({ ...revForm, totalBilledToDate: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={revLoading}
              className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm"
            >
              {revLoading ? 'Computing...' : 'Run Ind AS 115 Revenue Calculation'}
            </button>
          </form>

          {/* Output Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="font-extrabold text-slate-900 uppercase tracking-wide text-xs border-b border-slate-200 pb-3">
              Working Paper &amp; Journal Preview
            </h2>

            {revError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{revError}</span>
              </div>
            )}

            {revResult ? (
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <div className="text-emerald-800 font-bold">Performance Progress %</div>
                  <div className="text-2xl font-extrabold text-emerald-950 mt-0.5">
                    {revResult.progressPercent}%
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-1">
                    Eligible Cost: ₹{revResult.eligibleCostToDate.toLocaleString('en-IN')} / ₹
                    {(revResult.eligibleCostToDate + revResult.costToComplete).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-slate-500 font-bold">Cumulative Revenue</div>
                    <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                      ₹{revResult.cumulativeRevenue.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg">
                    <div className="text-indigo-700 font-bold">Current Period Revenue</div>
                    <div className="text-sm font-extrabold text-indigo-950 mt-0.5">
                      ₹{revResult.currentPeriodRevenue.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-slate-500 font-bold">Contract Asset (Unbilled)</div>
                    <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                      ₹{revResult.contractAsset.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-slate-500 font-bold">Contract Liability</div>
                    <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                      ₹{revResult.contractLiability.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {revResult.expectedLoss > 0 && (
                  <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded-lg font-bold">
                    Onerous Contract Loss Provision Required: ₹
                    {revResult.expectedLoss.toLocaleString('en-IN')}
                  </div>
                )}

                <div className="p-3 bg-slate-900 text-emerald-300 rounded-lg font-mono text-[11px]">
                  {revResult.journalEntry}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Contract figures bharkar <strong>Run Ind AS 115 Revenue Calculation</strong> par click karein.
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'RERA_GATE' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form
            onSubmit={handleValidateRera}
            className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4 text-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-extrabold text-slate-900 uppercase tracking-wide text-xs">
                RERA Section 4(2)(l)(D) — 70% Designated Account Withdrawal Control
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded">
                <Lock className="w-3 h-3" /> REA-018 Mandatory Gate
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Real Estate Project Name
                </label>
                <input
                  type="text"
                  value={reraForm.projectName}
                  onChange={(e) => setReraForm({ ...reraForm, projectName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  State RERA Registration Number
                </label>
                <input
                  type="text"
                  value={reraForm.reraNo}
                  onChange={(e) => setReraForm({ ...reraForm, reraNo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  70% RERA Deposited (₹)
                </label>
                <input
                  type="number"
                  value={reraForm.totalRera70Deposited}
                  onChange={(e) =>
                    setReraForm({ ...reraForm, totalRera70Deposited: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Already Withdrawn (₹)
                </label>
                <input
                  type="number"
                  value={reraForm.alreadyWithdrawn}
                  onChange={(e) =>
                    setReraForm({ ...reraForm, alreadyWithdrawn: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Certified Completion %
                </label>
                <input
                  type="number"
                  value={reraForm.certifiedCompletionPct}
                  onChange={(e) =>
                    setReraForm({
                      ...reraForm,
                      certifiedCompletionPct: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Requested Withdrawal (₹)
                </label>
                <input
                  type="number"
                  value={reraForm.requestedWithdrawal}
                  onChange={(e) =>
                    setReraForm({ ...reraForm, requestedWithdrawal: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-sky-950 uppercase">
                <FileCheck2 className="w-4 h-4 text-sky-700" />
                Mandatory Three-Professional Certification References (Blank chhodne par Block hoga)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    1. Engineer Certificate No. *
                  </label>
                  <input
                    type="text"
                    value={reraForm.engineerCertNo}
                    onChange={(e) =>
                      setReraForm({ ...reraForm, engineerCertNo: e.target.value })
                    }
                    placeholder="ENG-CERT-..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    2. Architect Certificate No. *
                  </label>
                  <input
                    type="text"
                    value={reraForm.architectCertNo}
                    onChange={(e) =>
                      setReraForm({ ...reraForm, architectCertNo: e.target.value })
                    }
                    placeholder="ARCH-CERT-..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    3. CA Form-3 Certificate No. *
                  </label>
                  <input
                    type="text"
                    value={reraForm.caCertNo}
                    onChange={(e) => setReraForm({ ...reraForm, caCertNo: e.target.value })}
                    placeholder="CA-FORM3-..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={reraLoading}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg shadow-sm"
            >
              {reraLoading ? 'Validating RERA Gate...' : 'Validate & Authorize RERA 70% Withdrawal'}
            </button>
          </form>

          {/* RERA Result Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="font-extrabold text-slate-900 uppercase tracking-wide text-xs border-b border-slate-200 pb-3">
              RERA Compliance Gate Verdict
            </h2>

            {reraError && (
              <div className="p-3.5 bg-rose-50 border border-rose-300 text-rose-900 rounded-lg text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-extrabold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>WITHDRAWAL BLOCKED</span>
                </div>
                <p>{reraError}</p>
              </div>
            )}

            {reraResult && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-lg space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{reraResult.status}</span>
                  </div>
                  <p>
                    Remaining Permissible RERA Withdrawal Limit: ₹
                    {reraResult.availableBalanceAfter.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="p-3 bg-slate-900 text-emerald-300 rounded-lg font-mono text-[11px]">
                  {reraResult.journalEntry}
                </div>
              </div>
            )}

            {!reraError && !reraResult && (
              <div className="text-xs text-slate-500 space-y-2">
                <p>
                  RERA Act Section 4(2)(l)(D) ke anusar separate account se paisa sirf Land aur Construction cost ke liye proportionate completion ke aadhar par nikal sakta hai.
                </p>
                <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>Engineer + Architect + CA Audit Lock Active</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
