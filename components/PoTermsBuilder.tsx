'use client';

import React, { useEffect, useState } from 'react';
import { CheckSquare, Plus, Square, Trash2, FileText } from 'lucide-react';

export interface TermClause {
  id: string;
  category: string;
  text: string;
}

const STANDARD_CLAUSES: TermClause[] = [
  {
    id: 'mtc',
    category: 'Quality',
    text: 'Manufacturer Test Certificate (MTC) / Batch Test Report must accompany every delivery.',
  },
  {
    id: 'weighbridge',
    category: 'Delivery',
    text: 'Computerized Weighbridge slip at site gate is mandatory; billing will be on net received weight.',
  },
  {
    id: 'unloading_vendor',
    category: 'Delivery',
    text: 'Loading, transportation, and unloading at site store is in Supplier scope.',
  },
  {
    id: 'transit_ins',
    category: 'Delivery',
    text: 'Transit insurance up to safe delivery at project site is in Supplier scope.',
  },
  {
    id: 'gst_eway',
    category: 'Billing',
    text: 'GST Tax Invoice with valid HSN/SAC code and E-Way Bill is mandatory for GRN and payment processing.',
  },
  {
    id: 'payment_30',
    category: 'Payment',
    text: 'Payment within 30 days from date of GRN, QC clearance, and 3-Way Invoice Matching.',
  },
  {
    id: 'price_firm',
    category: 'Commercial',
    text: 'Rates are firm and fixed till completion of PO quantity; no price escalation shall be entertained.',
  },
  {
    id: 'ld_clause',
    category: 'Penalty',
    text: 'Liquidated Damages (LD) @ 0.5% per week of delay, subject to a maximum of 5% of undelivered PO value.',
  },
  {
    id: 'rejection',
    category: 'Quality',
    text: 'Rejected/sub-standard material must be lifted and replaced by Supplier within 7 days at own cost.',
  },
  {
    id: 'retention_dlp',
    category: 'Commercial',
    text: '5% Retention / PBG shall be held and released after successful completion of Defect Liability Period (DLP).',
  },
  {
    id: 'safety_stat',
    category: 'Site / HSE',
    text: 'All site manpower must comply with Safety PPE, PF/ESIC, and Workmen Compensation (WC) policy norms.',
  },
  {
    id: 'jurisdiction',
    category: 'Legal',
    text: 'All disputes are subject to Patna, Bihar jurisdiction only.',
  },
];

const PRESET_TEMPLATES: Record<string, { label: string; clauseIds: string[] }> = {
  MATERIAL_STD: {
    label: 'Standard Material PO (EPC)',
    clauseIds: ['mtc', 'gst_eway', 'payment_30', 'price_firm', 'ld_clause', 'rejection', 'jurisdiction'],
  },
  STEEL_CEMENT: {
    label: 'Bulk Steel / Cement Supply',
    clauseIds: ['mtc', 'weighbridge', 'transit_ins', 'gst_eway', 'payment_30', 'price_firm', 'ld_clause', 'rejection', 'jurisdiction'],
  },
  SERVICE_WO: {
    label: 'Service / Sub-Contract Work Order',
    clauseIds: ['gst_eway', 'payment_30', 'price_firm', 'ld_clause', 'retention_dlp', 'safety_stat', 'jurisdiction'],
  },
  RENTAL: {
    label: 'Machinery / Equipment Rental',
    clauseIds: ['gst_eway', 'payment_30', 'price_firm', 'safety_stat', 'jurisdiction'],
  },
  CUSTOM_EMPTY: {
    label: 'Blank / Custom Selection',
    clauseIds: [],
  },
};

interface PoTermsBuilderProps {
  value: string;
  onChange: (formattedTerms: string) => void;
}

export default function PoTermsBuilder({ value, onChange }: PoTermsBuilderProps) {
  const [preset, setPreset] = useState<string>('MATERIAL_STD');
  const [selectedIds, setSelectedIds] = useState<string[]>(PRESET_TEMPLATES.MATERIAL_STD.clauseIds);
  const [customClauses, setCustomClauses] = useState<string[]>([]);
  const [newClause, setNewClause] = useState('');

  // Auto-generate numbered T&C text whenever checklist changes
  useEffect(() => {
    const standardTexts = STANDARD_CLAUSES.filter((c) => selectedIds.includes(c.id)).map((c) => c.text);
    const allTexts = [...standardTexts, ...customClauses];
    const formatted = allTexts.map((t, idx) => `${idx + 1}. ${t}`).join('\n');
    onChange(formatted);
  }, [selectedIds, customClauses]);

  const handlePresetChange = (key: string) => {
    setPreset(key);
    const tpl = PRESET_TEMPLATES[key];
    if (tpl) {
      setSelectedIds(tpl.clauseIds);
    }
  };

  const toggleClause = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const addCustomClause = () => {
    const trimmed = newClause.trim();
    if (!trimmed) return;
    setCustomClauses((prev) => [...prev, trimmed]);
    setNewClause('');
  };

  const removeCustomClause = (index: number) => {
    setCustomClauses((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
      {/* Header + Preset Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-800">
            Terms &amp; Conditions Checklist
          </h3>
        </div>

        <select
          value={preset}
          onChange={(e) => handlePresetChange(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          {Object.entries(PRESET_TEMPLATES).map(([key, tpl]) => (
            <option key={key} value={key}>
              Preset: {tpl.label}
            </option>
          ))}
        </select>
      </div>

      {/* Checklist Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
        {STANDARD_CLAUSES.map((clause) => {
          const checked = selectedIds.includes(clause.id);
          return (
            <button
              key={clause.id}
              type="button"
              onClick={() => toggleClause(clause.id)}
              className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-left transition ${
                checked
                  ? 'border-indigo-300 bg-indigo-50/60 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {checked ? (
                <CheckSquare className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
              ) : (
                <Square className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
              )}
              <div className="min-w-0">
                <span className="inline-block rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 mb-1">
                  {clause.category}
                </span>
                <p className="text-xs leading-snug">{clause.text}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Add Custom PO-Specific Clause */}
      <div className="space-y-2 pt-1">
        <div className="flex gap-2">
          <input
            type="text"
            value={newClause}
            onChange={(e) => setNewClause(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomClause();
              }
            }}
            placeholder="Is PO ke liye koi extra custom condition add karein..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={addCustomClause}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        {customClauses.length > 0 && (
          <div className="space-y-1">
            {customClauses.map((text, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs text-slate-800"
              >
                <span>• {text}</span>
                <button
                  type="button"
                  onClick={() => removeCustomClause(idx)}
                  className="text-rose-500 hover:text-rose-700"
                  title="Remove"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Final Editable Preview (Saves to DB) */}
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
          Final PO Terms Preview (Editable)
        </label>
        <textarea
          rows={5}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-xs font-mono text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />
      </div>
    </div>
  );
}