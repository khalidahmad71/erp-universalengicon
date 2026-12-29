'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Calculator, Printer, Download, RotateCcw, Plus, Trash2 } from 'lucide-react';

interface PvcComponent {
  id: string;
  name: string;
  weightPct: number; // Percentage weightage (P)
  baseIndex: number; // Base WPI / CPI (I0)
  currentIndex: number; // Current WPI / CPI (I)
}

interface ProjectOption {
  id: string;
  name: string;
}

const DEFAULT_COMPONENTS: PvcComponent[] = [
  { id: 'labor', name: 'Labor (CPI-IW)', weightPct: 25, baseIndex: 135.0, currentIndex: 142.5 },
  { id: 'cement', name: 'Cement (WPI)', weightPct: 18, baseIndex: 140.2, currentIndex: 148.0 },
  { id: 'steel', name: 'Steel / TMT (WPI)', weightPct: 22, baseIndex: 145.5, currentIndex: 156.2 },
  { id: 'bitumen', name: 'Bitumen / POL (WPI)', weightPct: 15, baseIndex: 152.0, currentIndex: 161.4 },
  { id: 'other', name: 'Other Materials (All Commodities WPI)', weightPct: 20, baseIndex: 151.8, currentIndex: 157.0 },
];

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export default function PvcCalculatorPage() {
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectName, setProjectName] = useState('');
  const [raBillNo, setRaBillNo] = useState('RA-01');
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0]);
  const [workDoneValue, setWorkDoneValue] = useState<number>(10000000); // ₹1 Cr default
  const [fixedComponentFactor, setFixedComponentFactor] = useState<number>(0.85); // Standard CPWD 0.85 (15% fixed)
  const [components, setComponents] = useState<PvcComponent[]>(DEFAULT_COMPONENTS);

  useEffect(() => {
    const loadProjects = async () => {
      const { data } = await supabase
        .from('projects')
        .select('id, name')
        .order('name', { ascending: true });
      if (data && data.length > 0) {
        const list = data.map((p: any) => ({
          id: String(p.id),
          name: String(p.name || 'Unnamed Project'),
        }));
        setProjects(list);
        setProjectName(list[0].name);
      }
    };
    loadProjects();
  }, []);

  const updateComponent = (id: string, field: keyof PvcComponent, value: string | number) => {
    setComponents((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const addComponent = () => {
    setComponents((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: 'Custom Component',
        weightPct: 0,
        baseIndex: 100,
        currentIndex: 100,
      },
    ]);
  };

  const removeComponent = (id: string) => {
    if (components.length <= 1) return;
    setComponents((prev) => prev.filter((c) => c.id !== id));
  };

  const resetDefaults = () => {
    setWorkDoneValue(10000000);
    setFixedComponentFactor(0.85);
    setComponents(DEFAULT_COMPONENTS);
  };

  const calculation = useMemo(() => {
    const totalWeight = components.reduce((sum, c) => sum + (Number(c.weightPct) || 0), 0);
    const rows = components.map((c) => {
      const p = Number(c.weightPct) || 0;
      const i0 = Number(c.baseIndex) || 0;
      const i = Number(c.currentIndex) || 0;
      const indexDiffPct = i0 > 0 ? ((i - i0) / i0) * 100 : 0;
      const pvcAmount =
        i0 > 0 ? fixedComponentFactor * (Number(workDoneValue) || 0) * (p / 100) * ((i - i0) / i0) : 0;
      return {
        ...c,
        indexDiffPct: Number(indexDiffPct.toFixed(2)),
        pvcAmount: Number(pvcAmount.toFixed(2)),
      };
    });

    const totalPvc = Number(rows.reduce((sum, r) => sum + r.pvcAmount, 0).toFixed(2));
    const netPayableWithPvc = Number(((Number(workDoneValue) || 0) + totalPvc).toFixed(2));

    return {
      totalWeight: Number(totalWeight.toFixed(2)),
      rows,
      totalPvc,
      netPayableWithPvc,
    };
  }, [components, workDoneValue, fixedComponentFactor]);

  const exportCSV = () => {
    const headers = [
      'Component',
      'Weightage (%)',
      'Base Index (I0)',
      'Current Index (I)',
      'Index Change (%)',
      'PVC Claim Amount (INR)',
    ];
    const csvRows = [
      headers.join(','),
      ...calculation.rows.map((r) =>
        [
          `"${r.name.replace(/"/g, '""')}"`,
          r.weightPct,
          r.baseIndex,
          r.currentIndex,
          r.indexDiffPct,
          r.pvcAmount,
        ].join(',')
      ),
      ['"TOTAL"', calculation.totalWeight, '', '', '', calculation.totalPvc].join(','),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pvc-claim-${raBillNo.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-sm">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900">
              Price Variation (PVC) Calculator
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              Standard CPWD / NHAI EPC Escalation Formula: V = Factor × R × (P / 100) × ((I - I₀) / I₀)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
          <button
            type="button"
            onClick={exportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm"
          >
            <Printer className="w-4 h-4" /> Print Claim Sheet
          </button>
        </div>
      </div>

      {/* Inputs */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
        <div className="lg:col-span-2">
          <label className="block font-bold uppercase text-slate-600 mb-1">Project / Package</label>
          {projects.length > 0 ? (
            <select
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm font-medium"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Enter Project Name"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          )}
        </div>

        <div>
          <label className="block font-bold uppercase text-slate-600 mb-1">RA Bill / Claim Ref</label>
          <input
            type="text"
            value={raBillNo}
            onChange={(e) => setRaBillNo(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
          />
        </div>

        <div>
          <label className="block font-bold uppercase text-slate-600 mb-1">
            Work Done Value R (₹)
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={workDoneValue}
            onChange={(e) => setWorkDoneValue(Number(e.target.value))}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono font-bold text-indigo-700"
          />
        </div>

        <div>
          <label className="block font-bold uppercase text-slate-600 mb-1">
            Variable Factor (CPWD 0.85)
          </label>
          <input
            type="number"
            min={0.1}
            max={1}
            step="0.05"
            value={fixedComponentFactor}
            onChange={(e) => setFixedComponentFactor(Number(e.target.value))}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono font-bold"
          />
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Eligible Work Value (R)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{formatINR(workDoneValue)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700">Net Price Variation (PVC)</p>
          <p
            className={`text-2xl font-bold mt-1 ${
              calculation.totalPvc >= 0 ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {formatINR(calculation.totalPvc)}
          </p>
        </div>
        <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-300">Total Bill Value (R + PVC)</p>
          <p className="text-2xl font-bold text-indigo-300 mt-1">
            {formatINR(calculation.netPayableWithPvc)}
          </p>
        </div>
      </div>

      {/* Component Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              WPI / CPI Escalation Components ({billDate})
            </h2>
            {calculation.totalWeight !== 100 && (
              <p className="text-xs font-semibold text-amber-700 mt-0.5">
                Note: Total weightage abhi {calculation.totalWeight}% hai (standard contracts mein 100% hota hai).
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={addComponent}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 print:hidden"
          >
            <Plus className="w-3.5 h-3.5" /> Add Component
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-100 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Component</th>
                <th className="py-3 px-4 text-right">Weight P (%)</th>
                <th className="py-3 px-4 text-right">Base Index (I₀)</th>
                <th className="py-3 px-4 text-right">Current Index (I)</th>
                <th className="py-3 px-4 text-right">Change (%)</th>
                <th className="py-3 px-4 text-right">PVC Amount (₹)</th>
                <th className="py-3 px-4 text-center print:hidden">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {calculation.rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateComponent(row.id, 'name', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg"
                    />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <input
                      type="number"
                      step="any"
                      value={row.weightPct}
                      onChange={(e) => updateComponent(row.id, 'weightPct', Number(e.target.value))}
                      className="w-20 px-2 py-1.5 text-xs font-mono text-right border border-slate-300 rounded-lg"
                    />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <input
                      type="number"
                      step="any"
                      value={row.baseIndex}
                      onChange={(e) => updateComponent(row.id, 'baseIndex', Number(e.target.value))}
                      className="w-24 px-2 py-1.5 text-xs font-mono text-right border border-slate-300 rounded-lg"
                    />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <input
                      type="number"
                      step="any"
                      value={row.currentIndex}
                      onChange={(e) => updateComponent(row.id, 'currentIndex', Number(e.target.value))}
                      className="w-24 px-2 py-1.5 text-xs font-mono text-right border border-slate-300 rounded-lg"
                    />
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono text-xs font-bold ${
                      row.indexDiffPct >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {row.indexDiffPct >= 0 ? '+' : ''}
                    {row.indexDiffPct}%
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono text-xs font-bold ${
                      row.pvcAmount >= 0 ? 'text-slate-900' : 'text-rose-600'
                    }`}
                  >
                    {formatINR(row.pvcAmount)}
                  </td>
                  <td className="py-2.5 px-4 text-center print:hidden">
                    <button
                      type="button"
                      onClick={() => removeComponent(row.id)}
                      disabled={components.length <= 1}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-xs">
              <tr>
                <td className="py-3 px-4 uppercase">Total</td>
                <td className="py-3 px-4 text-right font-mono">{calculation.totalWeight}%</td>
                <td colSpan={3}></td>
                <td className="py-3 px-4 text-right font-mono text-sm text-indigo-800">
                  {formatINR(calculation.totalPvc)}
                </td>
                <td className="print:hidden"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}