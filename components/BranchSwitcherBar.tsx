'use client';

import React, { useEffect, useState } from 'react';
import { DEFAULT_BRANCHES, BranchConfig } from '@/lib/gst-multi-city';
import { Building2, Globe, ShieldCheck } from 'lucide-react';

export default function BranchSwitcherBar() {
  const [selectedCode, setSelectedCode] = useState<string>('ALL');

  useEffect(() => {
    const saved = localStorage.getItem('erp_active_branch');
    if (saved) setSelectedCode(saved);
  }, []);

  const handleChange = (code: string) => {
    setSelectedCode(code);
    localStorage.setItem('erp_active_branch', code);
    window.dispatchEvent(new CustomEvent('erp-branch-change', { detail: code }));
  };

  const activeBranch: BranchConfig | undefined = DEFAULT_BRANCHES.find(
    (b) => b.branch_code === selectedCode
  );

  return (
    <div className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 bg-white/95 px-5 py-2.5 backdrop-blur-xs print:hidden">
      <div className="flex items-center gap-2.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white shadow-[0_2px_0_#0369a1]">
          {selectedCode === 'ALL' ? (
            <Globe className="h-4 w-4" />
          ) : (
            <Building2 className="h-4 w-4" />
          )}
        </div>
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            Active Corporate Jurisdiction
          </div>
          <div className="text-xs font-black text-slate-900">
            {activeBranch
              ? `${activeBranch.branch_name} • GSTIN: ${activeBranch.gstin}`
              : 'All Cities Consolidated (Patna HQ • Lucknow • Kolkata • New Delhi)'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-extrabold text-emerald-800 sm:inline-flex">
          <ShieldCheck className="h-3 w-3" />
          {activeBranch ? `State Code ${activeBranch.state_code}` : '4 Active GSTINs'}
        </span>

        <select
          value={selectedCode}
          onChange={(e) => handleChange(e.target.value)}
          aria-label="Select Corporate Branch"
          className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-900 shadow-xs outline-none focus:border-sky-600"
        >
          <option value="ALL">All Cities (Consolidated HQ View)</option>
          {DEFAULT_BRANCHES.map((b) => (
            <option key={b.branch_code} value={b.branch_code}>
              {b.city} ({b.branch_code}) — GST {b.state_code}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}