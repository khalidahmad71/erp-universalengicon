'use client';

import React, { useState } from 'react';
import {
  ShieldCheck,
  Scale,
  Play,
  Plus,
  Lock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  FileSpreadsheet,
  Building2,
  Landmark,
  HardHat,
  Layers,
  X,
} from 'lucide-react';

interface AccountingRuleItem {
  ruleCode: string;
  ruleName: string;
  businessModel: 'COMMON' | 'CONTRACTOR' | 'REAL_ESTATE' | 'EPC' | 'TAX';
  moduleCode: string;
  category: 'VALIDATION' | 'ACCOUNTING' | 'TAX' | 'APPROVAL';
  actionType: 'ALLOW' | 'WARNING' | 'BLOCK' | 'APPROVAL';
  isMandatory: boolean;
  effectiveFrom: string;
  version: number;
  description: string;
}

const INITIAL_RULES: AccountingRuleItem[] = [
  {
    ruleCode: 'COM-ACC-003',
    ruleName: 'Closed Financial Period Lock',
    businessModel: 'COMMON',
    moduleCode: 'GENERAL_LEDGER',
    category: 'VALIDATION',
    actionType: 'BLOCK',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Blocks any voucher posting in a CLOSED or SOFT_CLOSED financial period.',
  },
  {
    ruleCode: 'COM-ACC-005',
    ruleName: 'Double Entry Debit = Credit Enforcement',
    businessModel: 'COMMON',
    moduleCode: 'POSTING_ENGINE',
    category: 'VALIDATION',
    actionType: 'BLOCK',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Ensures Total Debit strictly equals Total Credit in NUMERIC(20,4) before GL posting.',
  },
  {
    ruleCode: 'COM-ACC-010',
    ruleName: 'Maker-Checker Self-Approval Restriction',
    businessModel: 'COMMON',
    moduleCode: 'WORKFLOW',
    category: 'APPROVAL',
    actionType: 'BLOCK',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Prevents the voucher creator from approving their own financial transaction.',
  },
  {
    ruleCode: 'CON-007',
    ruleName: 'Approved Measurement Book (MB) Mandatory',
    businessModel: 'CONTRACTOR',
    moduleCode: 'CONTRACTOR_BILLING',
    category: 'VALIDATION',
    actionType: 'BLOCK',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Blocks Contractor RA Bill generation unless linked MB quantities are site-verified and approved.',
  },
  {
    ruleCode: 'CON-010',
    ruleName: 'Contractual Retention & Advance Recovery',
    businessModel: 'CONTRACTOR',
    moduleCode: 'CONTRACTOR_BILLING',
    category: 'ACCOUNTING',
    actionType: 'APPROVAL',
    isMandatory: false,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Auto-deducts 5% Retention Money and pro-rata Mobilization Advance on every RA Bill.',
  },
  {
    ruleCode: 'REA-017',
    ruleName: 'RERA Sec 4(2)(l)(D) 70% Separate Bank Segregation',
    businessModel: 'REAL_ESTATE',
    moduleCode: 'REAL_ESTATE_SALES',
    category: 'ACCOUNTING',
    actionType: 'BLOCK',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Splits customer allottee receipts 70% into RERA Designated Account and 30% into Operating Account.',
  },
  {
    ruleCode: 'REA-018',
    ruleName: 'RERA Withdrawal Engineer/Architect/CA Certificate Gate',
    businessModel: 'REAL_ESTATE',
    moduleCode: 'BANK_TREASURY',
    category: 'APPROVAL',
    actionType: 'APPROVAL',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Blocks withdrawal from 70% RERA Account without Engineer, Architect, and CA certificate references.',
  },
  {
    ruleCode: 'EPC-007',
    ruleName: 'Performance Bank Guarantee (PBG) & EMD Validity Control',
    businessModel: 'EPC',
    moduleCode: 'EPC_CONTRACTS',
    category: 'VALIDATION',
    actionType: 'WARNING',
    isMandatory: false,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Triggers 30-day expiry alert and blocks closure until PBG and Retention are reconciled.',
  },
  {
    ruleCode: 'MAT-007',
    ruleName: 'Three-Way Invoice Matching (PO vs GRN vs Bill)',
    businessModel: 'COMMON',
    moduleCode: 'PROCUREMENT',
    category: 'VALIDATION',
    actionType: 'BLOCK',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Blocks vendor bill posting if billed quantity or rate exceeds approved PO and Store GRN.',
  },
  {
    ruleCode: 'REV-001',
    ruleName: 'Ind AS 115 / AS 7 Revenue Recognition Eligibility',
    businessModel: 'COMMON',
    moduleCode: 'REVENUE_ENGINE',
    category: 'ACCOUNTING',
    actionType: 'APPROVAL',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Separates Client Billing / Customer Advances from Over-Time or Point-in-Time Revenue Recognition.',
  },
  {
    ruleCode: 'TAX-393-CON',
    ruleName: 'Income-tax Act, 2025 Sec 393 Contractor TDS (1% / 2%)',
    businessModel: 'TAX',
    moduleCode: 'STATUTORY_TAX',
    category: 'TAX',
    actionType: 'ALLOW',
    isMandatory: true,
    effectiveFrom: '2026-04-01',
    version: 1,
    description: 'Applies 1% (Individual/HUF) or 2% (Company/Firm) TDS on base amount excluding GST for FY 2026-27+.',
  },
];

export default function AccountingRulesEnginePage() {
  const [rules, setRules] = useState<AccountingRuleItem[]>(INITIAL_RULES);
  const [selectedModel, setSelectedModel] = useState<string>('ALL');
  const [showNewModal, setShowNewModal] = useState(false);

  // New Draft Rule Form
  const [newRule, setNewRule] = useState({
    ruleCode: 'CON-021',
    ruleName: 'Subcontractor Material Wastage Threshold (>3%)',
    businessModel: 'CONTRACTOR' as AccountingRuleItem['businessModel'],
    moduleCode: 'INVENTORY',
    category: 'VALIDATION' as AccountingRuleItem['category'],
    actionType: 'APPROVAL' as AccountingRuleItem['actionType'],
    effectiveFrom: '2026-12-05',
    description: 'Requires Project Manager approval if cement/steel wastage exceeds 3% of theoretical BOQ consumption.',
  });

  // Live Rule Simulator State
  const [simPayload, setSimPayload] = useState({
    businessModel: 'CONTRACTOR' as 'COMMON' | 'CONTRACTOR' | 'REAL_ESTATE' | 'EPC',
    transactionType: 'RA_BILL' as
      | 'RA_BILL'
      | 'CUSTOMER_RECEIPT'
      | 'VENDOR_INVOICE'
      | 'EPC_BILLING',
    transactionDate: '2026-12-05',
    projectId: 'PRJ-PATNA-001',
    debitAmount: 1000000,
    creditAmount: 1000000,
    hasApprovedMB: true,
    poQty: 100,
    grnQty: 100,
    invoiceQty: 100,
    isReraProject: true,
    reraEscrowPercent: 70,
    periodStatus: 'OPEN' as 'OPEN' | 'SOFT_CLOSED' | 'CLOSED',
    entityType: 'COMPANY' as 'INDIVIDUAL' | 'HUF' | 'COMPANY' | 'FIRM' | 'LLP',
  });
  const [simResult, setSimResult] = useState<any>(null);
  const [simLoading, setSimLoading] = useState(false);

  const filteredRules =
    selectedModel === 'ALL'
      ? rules
      : rules.filter((r) => r.businessModel === selectedModel);

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimLoading(true);
    try {
      const res = await fetch('/api/v1/accounting-rules/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...simPayload,
          grossAmount: simPayload.debitAmount,
        }),
      });
      const data = await res.json();
      setSimResult(data);
    } finally {
      setSimLoading(false);
    }
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    setRules([
      {
        ...newRule,
        isMandatory: false,
        version: 1,
      },
      ...rules,
    ]);
    setShowNewModal(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-indigo-900 text-white rounded-xl shadow-sm">
            <Scale className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                Central Rule &amp; Compliance Engine
              </span>
              <span className="text-xs text-slate-500">Ind AS 115 • RERA • Income-tax Act 2025</span>
            </div>
            <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 mt-1">
              Industry Accounting &amp; Statutory Rules Master
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              One Central Immutable Ledger • Construction Contractor • Real Estate Developer • Infrastructure / EPC
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Create Versioned Rule Draft
        </button>
      </div>

      {/* Business Model Filter Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { key: 'ALL', label: `All Rules (${rules.length})`, icon: Layers },
          { key: 'COMMON', label: 'Common Ledger Rules', icon: ShieldCheck },
          { key: 'CONTRACTOR', label: 'Construction Contractor', icon: HardHat },
          { key: 'REAL_ESTATE', label: 'Real Estate & RERA', icon: Building2 },
          { key: 'EPC', label: 'Infrastructure / EPC', icon: Landmark },
          { key: 'TAX', label: 'Tax & TDS (2026)', icon: FileSpreadsheet },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setSelectedModel(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs md:text-sm font-bold transition-all ${
                selectedModel === tab.key
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 Columns: Accounting Rules Catalogue */}
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-800">
              Active Versioned Rule Catalogue
            </h2>
            <span className="text-xs text-slate-500">
              Mandatory statutory rules are locked against deletion
            </span>
          </div>

          <div className="divide-y divide-slate-200">
            {filteredRules.map((rule) => (
              <div key={rule.ruleCode} className="p-4 hover:bg-slate-50 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded bg-indigo-50 text-indigo-900 border border-indigo-200">
                      {rule.ruleCode}
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {rule.businessModel}
                    </span>
                    <span className="text-xs text-slate-500">v{rule.version}.0</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {rule.isMandatory && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                        <Lock className="w-3 h-3" /> Statutory Locked
                      </span>
                    )}
                    <span
                      className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                        rule.actionType === 'BLOCK'
                          ? 'bg-rose-100 text-rose-800'
                          : rule.actionType === 'APPROVAL'
                          ? 'bg-amber-100 text-amber-800'
                          : rule.actionType === 'WARNING'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {rule.actionType}
                    </span>
                  </div>
                </div>

                <h3 className="text-sm font-bold text-slate-900 mt-2">{rule.ruleName}</h3>
                <p className="text-xs text-slate-600 mt-1">{rule.description}</p>
                <div className="mt-2 text-[11px] text-slate-400">
                  Module: {rule.moduleCode} • Category: {rule.category} • Effective From:{' '}
                  {rule.effectiveFrom}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Live Rule Simulation Sandbox */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 h-fit">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Play className="w-4 h-4 text-emerald-700" />
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
              Live Rule &amp; Posting Simulator
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1.5 mb-4">
            Test karein ki koi transaction Rules Engine se pass hoga, approval mein jayega, ya block hoga.
          </p>

          <form onSubmit={handleRunSimulation} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Transaction Type</label>
              <select
                value={simPayload.transactionType}
                onChange={(e) =>
                  setSimPayload({
                    ...simPayload,
                    transactionType: e.target.value as any,
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
              >
                <option value="RA_BILL">Contractor RA Bill (Retention + Sec 393 TDS)</option>
                <option value="CUSTOMER_RECEIPT">Real Estate Customer Receipt (RERA 70/30)</option>
                <option value="VENDOR_INVOICE">Vendor Purchase Invoice (3-Way Matching)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Debit Amount (₹)</label>
                <input
                  type="number"
                  value={simPayload.debitAmount}
                  onChange={(e) =>
                    setSimPayload({ ...simPayload, debitAmount: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Credit Amount (₹)</label>
                <input
                  type="number"
                  value={simPayload.creditAmount}
                  onChange={(e) =>
                    setSimPayload({ ...simPayload, creditAmount: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Financial Period</label>
                <select
                  value={simPayload.periodStatus}
                  onChange={(e) =>
                    setSimPayload({ ...simPayload, periodStatus: e.target.value as any })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="CLOSED">CLOSED (Test Lock)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Project ID</label>
                <input
                  type="text"
                  value={simPayload.projectId}
                  onChange={(e) =>
                    setSimPayload({ ...simPayload, projectId: e.target.value })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {simPayload.transactionType === 'RA_BILL' && (
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <label className="flex items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={simPayload.hasApprovedMB}
                    onChange={(e) =>
                      setSimPayload({ ...simPayload, hasApprovedMB: e.target.checked })
                    }
                  />
                  Measurement Book (MB) Approved?
                </label>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Contractor Entity (Sec 393 TDS)
                  </label>
                  <select
                    value={simPayload.entityType}
                    onChange={(e) =>
                      setSimPayload({ ...simPayload, entityType: e.target.value as any })
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="COMPANY">Company / Firm / LLP (2% TDS)</option>
                    <option value="INDIVIDUAL">Individual / HUF (1% TDS)</option>
                  </select>
                </div>
              </div>
            )}

            {simPayload.transactionType === 'CUSTOMER_RECEIPT' && (
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <label className="flex items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={simPayload.isReraProject}
                    onChange={(e) =>
                      setSimPayload({ ...simPayload, isReraProject: e.target.checked })
                    }
                  />
                  RERA Registered Project
                </label>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    RERA Separate Account Allocation (%)
                  </label>
                  <input
                    type="number"
                    value={simPayload.reraEscrowPercent}
                    onChange={(e) =>
                      setSimPayload({
                        ...simPayload,
                        reraEscrowPercent: Number(e.target.value),
                      })
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
              </div>
            )}

            {simPayload.transactionType === 'VENDOR_INVOICE' && (
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PO Qty</label>
                  <input
                    type="number"
                    value={simPayload.poQty}
                    onChange={(e) =>
                      setSimPayload({ ...simPayload, poQty: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">GRN Qty</label>
                  <input
                    type="number"
                    value={simPayload.grnQty}
                    onChange={(e) =>
                      setSimPayload({ ...simPayload, grnQty: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bill Qty</label>
                  <input
                    type="number"
                    value={simPayload.invoiceQty}
                    onChange={(e) =>
                      setSimPayload({ ...simPayload, invoiceQty: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 border border-slate-300 rounded font-mono"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={simLoading}
              className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg shadow-sm"
            >
              {simLoading ? 'Evaluating Rules...' : 'Simulate Rules Engine'}
            </button>
          </form>

          {simResult && (
            <div className="mt-4 pt-4 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">Engine Decision:</span>
                <span
                  className={`px-2.5 py-1 text-xs font-extrabold rounded-full ${
                    simResult.overallDecision === 'BLOCK'
                      ? 'bg-rose-100 text-rose-800'
                      : simResult.overallDecision === 'APPROVAL'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {simResult.overallDecision}
                </span>
              </div>

              {simResult.results?.map((r: any, idx: number) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="font-mono text-indigo-900">{r.ruleCode}</span>
                    <span
                      className={
                        r.status === 'BLOCK'
                          ? 'text-rose-700'
                          : r.status === 'APPROVAL'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="text-slate-700">{r.message}</p>
                  {r.accountingImpact && (
                    <p className="font-mono text-[11px] text-slate-600 bg-white p-1.5 rounded border border-slate-200">
                      {r.accountingImpact}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create New Rule Draft Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Create New Versioned Accounting Rule
              </h2>
              <button onClick={() => setShowNewModal(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleCreateRule} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-700 mb-1">
                    Rule Code *
                  </label>
                  <input
                    required
                    type="text"
                    value={newRule.ruleCode}
                    onChange={(e) => setNewRule({ ...newRule, ruleCode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-700 mb-1">
                    Business Model *
                  </label>
                  <select
                    value={newRule.businessModel}
                    onChange={(e) =>
                      setNewRule({ ...newRule, businessModel: e.target.value as any })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="COMMON">COMMON</option>
                    <option value="CONTRACTOR">CONTRACTOR</option>
                    <option value="REAL_ESTATE">REAL_ESTATE</option>
                    <option value="EPC">EPC</option>
                    <option value="TAX">TAX</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Rule Name *
                </label>
                <input
                  required
                  type="text"
                  value={newRule.ruleName}
                  onChange={(e) => setNewRule({ ...newRule, ruleName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-700 mb-1">
                    ERP Action *
                  </label>
                  <select
                    value={newRule.actionType}
                    onChange={(e) =>
                      setNewRule({ ...newRule, actionType: e.target.value as any })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALLOW">ALLOW</option>
                    <option value="WARNING">WARNING</option>
                    <option value="APPROVAL">APPROVAL</option>
                    <option value="BLOCK">BLOCK</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-700 mb-1">
                    Effective From *
                  </label>
                  <input
                    required
                    type="date"
                    value={newRule.effectiveFrom}
                    onChange={(e) =>
                      setNewRule({ ...newRule, effectiveFrom: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Rule Condition &amp; Accounting Impact Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={newRule.description}
                  onChange={(e) =>
                    setNewRule({ ...newRule, description: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 font-semibold text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg"
                >
                  Save Rule Version
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
