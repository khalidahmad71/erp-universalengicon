'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calculator,
  Printer,
  RotateCcw,
  Plus,
  Trash2,
} from 'lucide-react';

type PartType = 'SLAB' | 'COLUMN' | 'BEAM' | 'FOOTING' | 'BRICKWORK' | 'PLASTER';

interface PartEntry {
  id: number;
  type: PartType;
  label: string;
  lengthFt: number;
  widthFt: number;
  depthFt: number; // height / thickness
  nos: number;
}

const PART_DEFAULTS: Record<
  PartType,
  { name: string; lengthFt: number; widthFt: number; depthFt: number; steelKgPerCum: number }
> = {
  SLAB: { name: 'RCC Slab', lengthFt: 20, widthFt: 15, depthFt: 0.42, steelKgPerCum: 80 },      // ~5 inch
  COLUMN: { name: 'RCC Column', lengthFt: 1, widthFt: 1.5, depthFt: 10, steelKgPerCum: 160 }, // 12"x18"x10'
  BEAM: { name: 'RCC Beam', lengthFt: 15, widthFt: 0.75, depthFt: 1.25, steelKgPerCum: 120 }, // 9"x15"x15'
  FOOTING: { name: 'RCC Footing', lengthFt: 5, widthFt: 5, depthFt: 1.5, steelKgPerCum: 70 },
  BRICKWORK: { name: 'Brickwork (Wall)', lengthFt: 12, widthFt: 0.75, depthFt: 10, steelKgPerCum: 0 }, // 9" wall
  PLASTER: { name: 'Plaster (12mm)', lengthFt: 12, widthFt: 10, depthFt: 0.04, steelKgPerCum: 0 },
};

export default function MaterialEstimationPage() {
  const [selectedType, setSelectedType] = useState<PartType>('COLUMN');
  const [label, setLabel] = useState<string>('Column C1');
  const [lengthFt, setLengthFt] = useState<number>(1);
  const [widthFt, setWidthFt] = useState<number>(1.5);
  const [depthFt, setDepthFt] = useState<number>(10);
  const [nos, setNos] = useState<number>(1);

  // List of added parts (optional to sum multiple parts together)
  const [parts, setParts] = useState<PartEntry[]>([]);

  // Editable market rates (INR)
  const [cementRate, setCementRate] = useState<number>(380);
  const [sandRate, setSandRate] = useState<number>(55);
  const [aggRate, setAggRate] = useState<number>(48);
  const [steelRate, setSteelRate] = useState<number>(68);
  const [brickRate, setBrickRate] = useState<number>(10);

  const handleTypeChange = (type: PartType) => {
    setSelectedType(type);
    const d = PART_DEFAULTS[type];
    setLabel(d.name);
    setLengthFt(d.lengthFt);
    setWidthFt(d.widthFt);
    setDepthFt(d.depthFt);
    setNos(1);
  };

  const calculatePart = (
    type: PartType,
    l: number,
    w: number,
    d: number,
    n: number
  ) => {
    const wetVolCft = Math.max(0, l * w * d * n);
    const wetVolCum = wetVolCft / 35.3147;

    if (type === 'BRICKWORK') {
      const bricks = Math.ceil(wetVolCum * 500);
      const mortarDryCum = wetVolCum * 0.25 * 1.33; // 1:6 mortar
      const cementBags = Math.ceil((mortarDryCum * (1 / 7)) / 0.0347);
      const sandCft = Math.round(mortarDryCum * (6 / 7) * 35.3147);
      const cost = bricks * brickRate + cementBags * cementRate + sandCft * sandRate;
      return { wetVolCft, wetVolCum, cementBags, sandCft, aggCft: 0, steelKg: 0, bricks, cost };
    }

    if (type === 'PLASTER') {
      const areaSqft = Math.max(0, l * w * n);
      const areaSqm = areaSqft / 10.7639;
      const mortarDryCum = areaSqm * 0.012 * 1.33; // 12mm thick, 1:4 mortar
      const cementBags = Math.ceil((mortarDryCum * (1 / 5)) / 0.0347);
      const sandCft = Math.round(mortarDryCum * (4 / 5) * 35.3147);
      const cost = cementBags * cementRate + sandCft * sandRate;
      return { wetVolCft: areaSqft, wetVolCum: areaSqm, cementBags, sandCft, aggCft: 0, steelKg: 0, bricks: 0, cost };
    }

    // Concrete parts (M20 -> 1 : 1.5 : 3, dry factor 1.54)
    const dryVolCum = wetVolCum * 1.54;
    const sumParts = 5.5;
    const cementBags = Math.ceil(((dryVolCum * 1) / sumParts) / 0.0347);
    const sandCft = Math.round(((dryVolCum * 1.5) / sumParts) * 35.3147);
    const aggCft = Math.round(((dryVolCum * 3) / sumParts) * 35.3147);
    const steelKg = Math.round(wetVolCum * PART_DEFAULTS[type].steelKgPerCum);
    const cost =
      cementBags * cementRate + sandCft * sandRate + aggCft * aggRate + steelKg * steelRate;

    return { wetVolCft, wetVolCum, cementBags, sandCft, aggCft, steelKg, bricks: 0, cost };
  };

  const liveCalc = useMemo(
    () => calculatePart(selectedType, Number(lengthFt) || 0, Number(widthFt) || 0, Number(depthFt) || 0, Math.max(1, Number(nos) || 1)),
    [selectedType, lengthFt, widthFt, depthFt, nos, cementRate, sandRate, aggRate, steelRate, brickRate]
  );

  const totals = useMemo(() => {
    return parts.reduce(
      (acc, p) => {
        const res = calculatePart(p.type, p.lengthFt, p.widthFt, p.depthFt, p.nos);
        acc.cementBags += res.cementBags;
        acc.sandCft += res.sandCft;
        acc.aggCft += res.aggCft;
        acc.steelKg += res.steelKg;
        acc.bricks += res.bricks;
        acc.cost += res.cost;
        return acc;
      },
      { cementBags: 0, sandCft: 0, aggCft: 0, steelKg: 0, bricks: 0, cost: 0 }
    );
  }, [parts, cementRate, sandRate, aggRate, steelRate, brickRate]);

  const addPart = () => {
    setParts((prev) => [
      ...prev,
      {
        id: Date.now(),
        type: selectedType,
        label: label.trim() || PART_DEFAULTS[selectedType].name,
        lengthFt: Number(lengthFt) || 0,
        widthFt: Number(widthFt) || 0,
        depthFt: Number(depthFt) || 0,
        nos: Math.max(1, Number(nos) || 1),
      },
    ]);
  };

  const removePart = (id: number) => setParts((prev) => prev.filter((p) => p.id !== id));

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);

  const partButtons: { key: PartType; label: string }[] = [
    { key: 'FOOTING', label: 'Footing' },
    { key: 'COLUMN', label: 'Column' },
    { key: 'BEAM', label: 'Beam' },
    { key: 'SLAB', label: 'Slab' },
    { key: 'BRICKWORK', label: 'Brickwork' },
    { key: 'PLASTER', label: 'Plaster' },
  ];

  return (
    <div className="min-h-screen bg-slate-50/80 p-4 text-slate-900 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Executive Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-5 text-white shadow-md sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-indigo-300 uppercase">
                <Calculator className="h-3.5 w-3.5" />
                Universal Engicon • Part-Wise Estimator
              </div>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight sm:text-2xl">
                Element-Wise Material Calculator
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setParts([])}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear List
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-400"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Part Selector + Inputs */}
        <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm print:hidden">
          <div className="flex flex-wrap gap-2">
            {partButtons.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => handleTypeChange(b.key)}
                className={`cursor-pointer rounded-xl border px-4 py-2 text-xs font-bold transition ${
                  selectedType === b.key
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-500">Part Name</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                placeholder="e.g. Column C1"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Length (ft)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={lengthFt}
                onChange={(e) => setLengthFt(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                {selectedType === 'PLASTER' ? 'Height (ft)' : 'Width (ft)'}
              </label>
              <input
                type="number"
                min={0}
                step="0.05"
                value={widthFt}
                onChange={(e) => setWidthFt(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            {selectedType !== 'PLASTER' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  {selectedType === 'SLAB' ? 'Thick (ft)' : 'Height/Depth (ft)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.05"
                  value={depthFt}
                  onChange={(e) => setDepthFt(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Nos.</label>
              <input
                type="number"
                min={1}
                value={nos}
                onChange={(e) => setNos(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Live single-part output */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 sm:grid-cols-6">
            <div>
              <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Cement</span>
              <div className="text-lg font-extrabold text-indigo-900 tabular-nums">{liveCalc.cementBags} Bags</div>
            </div>
            <div>
              <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Sand</span>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">{liveCalc.sandCft} CFT</div>
            </div>
            {selectedType !== 'BRICKWORK' && selectedType !== 'PLASTER' && (
              <>
                <div>
                  <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Aggregate</span>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums">{liveCalc.aggCft} CFT</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Steel</span>
                  <div className="text-lg font-extrabold text-teal-700 tabular-nums">{liveCalc.steelKg} Kg</div>
                </div>
              </>
            )}
            {selectedType === 'BRICKWORK' && (
              <div>
                <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Bricks</span>
                <div className="text-lg font-extrabold text-amber-700 tabular-nums">{liveCalc.bricks} Nos</div>
              </div>
            )}
            <div>
              <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Est. Cost</span>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">{formatINR(liveCalc.cost)}</div>
            </div>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={addPart}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-600"
              >
                <Plus className="h-3.5 w-3.5" />
                Add to List
              </button>
            </div>
          </div>
        </div>

        {/* Added Parts Table + Total */}
        {parts.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">
                Part-Wise Estimate Summary ({parts.length} items)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Part</th>
                    <th className="px-3 py-3">Size (ft)</th>
                    <th className="px-3 py-3 text-right">Cement</th>
                    <th className="px-3 py-3 text-right">Sand</th>
                    <th className="px-3 py-3 text-right">Agg.</th>
                    <th className="px-3 py-3 text-right">Steel</th>
                    <th className="px-3 py-3 text-right">Bricks</th>
                    <th className="px-4 py-3 text-right">Cost</th>
                    <th className="px-3 py-3 print:hidden"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parts.map((p) => {
                    const r = calculatePart(p.type, p.lengthFt, p.widthFt, p.depthFt, p.nos);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-800">{p.label}</td>
                        <td className="px-3 py-3 text-slate-500 tabular-nums">
                          {p.lengthFt}×{p.widthFt}{p.type !== 'PLASTER' ? `×${p.depthFt}` : ''} ({p.nos})
                        </td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums">{r.cementBags}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{r.sandCft}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{r.aggCft || '—'}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{r.steelKg ? `${r.steelKg} kg` : '—'}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{r.bricks || '—'}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums">{formatINR(r.cost)}</td>
                        <td className="px-3 py-3 text-right print:hidden">
                          <button
                            type="button"
                            onClick={() => removePart(p.id)}
                            className="cursor-pointer text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-900 font-bold text-white">
                  <tr>
                    <td colSpan={2} className="px-4 py-3 text-[11px] tracking-wider uppercase">Total</td>
                    <td className="px-3 py-3 text-right tabular-nums">{totals.cementBags} Bags</td>
                    <td className="px-3 py-3 text-right tabular-nums">{totals.sandCft} CFT</td>
                    <td className="px-3 py-3 text-right tabular-nums">{totals.aggCft} CFT</td>
                    <td className="px-3 py-3 text-right tabular-nums">{totals.steelKg} kg</td>
                    <td className="px-3 py-3 text-right tabular-nums">{totals.bricks}</td>
                    <td className="px-4 py-3 text-right text-sm tabular-nums">{formatINR(totals.cost)}</td>
                    <td className="print:hidden"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* Rates */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm print:hidden">
          <p className="mb-2.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Market Rates (₹) — Zaroorat ho to yahan edit karein
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="text-[11px] text-slate-500">Cement (Bag)</label>
              <input type="number" value={cementRate} onChange={(e) => setCementRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Sand (CFT)</label>
              <input type="number" value={sandRate} onChange={(e) => setSandRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Aggregate (CFT)</label>
              <input type="number" value={aggRate} onChange={(e) => setAggRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Steel (kg)</label>
              <input type="number" value={steelRate} onChange={(e) => setSteelRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold" />
            </div>
            <div>
              <label className="text-[11px] text-slate-500">Brick (Piece)</label>
              <input type="number" value={brickRate} onChange={(e) => setBrickRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}