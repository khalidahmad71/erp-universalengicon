'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calculator,
  Package,
  Layers,
  Building,
  ShieldCheck,
  BrickWall,
  PaintRoller,
  Grid2x2,
  RotateCcw,
  Printer,
  Info,
} from 'lucide-react';

type Mode = 'THUMB_RULE' | 'MEASUREMENT';
type WorkType = 'CONCRETE' | 'BRICKWORK' | 'PLASTER' | 'TILING';
type UnitType = 'FT' | 'M';

interface EstimateItem {
  name: string;
  quantity: string;
  unit: string;
  rate: number;
  amount: number;
}

const CONCRETE_MIX: Record<string, { c: number; s: number; a: number; steelKgPerCum: number }> = {
  M15: { c: 1, s: 2, a: 4, steelKgPerCum: 70 },
  M20: { c: 1, s: 1.5, a: 3, steelKgPerCum: 90 },
  M25: { c: 1, s: 1, a: 2, steelKgPerCum: 110 },
};

export default function MaterialEstimationPage() {
  const [mode, setMode] = useState<Mode>('THUMB_RULE');

  // === Mode 1: Original Thumb-Rule State ===
  const [areaSqFt, setAreaSqFt] = useState<number>(1000);

  // Standard Rules of Thumb multipliers per 1 sq.ft. of RCC Slab Casting
  const cementBagsPerSqFt = 0.4;
  const sandCuFtPerSqFt = 1.5;
  const aggregateCuFtPerSqFt = 3.0;
  const steelKgPerSqFt = 3.8;

  const totalCementBags = Math.ceil((Number(areaSqFt) || 0) * cementBagsPerSqFt);
  const totalSandCuFt = Math.round((Number(areaSqFt) || 0) * sandCuFtPerSqFt);
  const totalAggregateCuFt = Math.round((Number(areaSqFt) || 0) * aggregateCuFtPerSqFt);
  const totalSteelKg = Math.round((Number(areaSqFt) || 0) * steelKgPerSqFt);
  const totalSteelTons = (totalSteelKg / 1000).toFixed(2);

  // === Mode 2: Detailed Measurement State ===
  const [workType, setWorkType] = useState<WorkType>('CONCRETE');
  const [unit, setUnit] = useState<UnitType>('FT');
  const [length, setLength] = useState<number>(20);
  const [width, setWidth] = useState<number>(15);
  const [height, setHeight] = useState<number>(0.5);
  const [nos, setNos] = useState<number>(1);
  const [wastagePct, setWastagePct] = useState<number>(5);

  const [concreteGrade, setConcreteGrade] = useState<string>('M20');
  const [mortarRatio, setMortarRatio] = useState<string>('1:6');
  const [plasterThicknessMm, setPlasterThicknessMm] = useState<number>(12);
  const [includeSteel, setIncludeSteel] = useState<boolean>(true);

  // Editable Unit Rates (INR)
  const [cementRate, setCementRate] = useState<number>(380);
  const [sandRate, setSandRate] = useState<number>(55);
  const [aggRate, setAggRate] = useState<number>(48);
  const [brickRate, setBrickRate] = useState<number>(10);
  const [steelRate, setSteelRate] = useState<number>(68);
  const [tileRate, setTileRate] = useState<number>(65);

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);

  const thumbRuleCost =
    totalCementBags * cementRate +
    totalSandCuFt * sandRate +
    totalAggregateCuFt * aggRate +
    totalSteelKg * steelRate;

  const detailed = useMemo(() => {
    const l = Math.max(0, Number(length) || 0);
    const w = Math.max(0, Number(width) || 0);
    const h = Math.max(0, Number(height) || 0);
    const n = Math.max(1, Number(nos) || 1);
    const wasteMult = 1 + Math.max(0, Number(wastagePct) || 0) / 100;

    const toM = unit === 'FT' ? 0.3048 : 1;
    const lM = l * toM;
    const wM = w * toM;
    const hM = h * toM;

    const areaSqm = lM * wM * n;
    const areaSqft = areaSqm * 10.7639;
    const wetVolCum = lM * wM * hM * n;
    const wetVolCft = wetVolCum * 35.3147;

    const items: EstimateItem[] = [];

    if (workType === 'CONCRETE') {
      const dryVolCum = wetVolCum * 1.54;
      const mix = CONCRETE_MIX[concreteGrade] || CONCRETE_MIX.M20;
      const sumParts = mix.c + mix.s + mix.a;

      const cementCum = (dryVolCum * mix.c) / sumParts;
      const cementBags = Math.ceil((cementCum / 0.0347) * wasteMult);
      const sandCft = Math.round(((dryVolCum * mix.s) / sumParts) * 35.3147 * wasteMult * 10) / 10;
      const aggCft = Math.round(((dryVolCum * mix.a) / sumParts) * 35.3147 * wasteMult * 10) / 10;
      const waterLtr = Math.round(cementBags * 25);

      items.push(
        {
          name: `Cement (50 kg bag — ${concreteGrade})`,
          quantity: cementBags.toLocaleString('en-IN'),
          unit: 'Bags',
          rate: cementRate,
          amount: cementBags * cementRate,
        },
        {
          name: 'River Sand / Coarse Sand',
          quantity: sandCft.toLocaleString('en-IN'),
          unit: 'CFT',
          rate: sandRate,
          amount: Math.round(sandCft * sandRate),
        },
        {
          name: 'Aggregate (20mm / 10mm)',
          quantity: aggCft.toLocaleString('en-IN'),
          unit: 'CFT',
          rate: aggRate,
          amount: Math.round(aggCft * aggRate),
        },
        {
          name: 'Water (approx. W/C 0.50)',
          quantity: waterLtr.toLocaleString('en-IN'),
          unit: 'Liters',
          rate: 0,
          amount: 0,
        }
      );

      if (includeSteel) {
        const steelKg = Math.round(wetVolCum * mix.steelKgPerCum * wasteMult);
        items.push({
          name: 'TMT Steel (thumb-rule estimate)',
          quantity: steelKg.toLocaleString('en-IN'),
          unit: 'kg',
          rate: steelRate,
          amount: steelKg * steelRate,
        });
      }
    } else if (workType === 'BRICKWORK') {
      const bricksNos = Math.ceil(wetVolCum * 500 * wasteMult);
      const mortarDryCum = wetVolCum * 0.25 * 1.33;
      const [cPart, sPart] = mortarRatio.split(':').map(Number);
      const sumParts = cPart + sPart;

      const cementBags = Math.ceil(((mortarDryCum * cPart) / sumParts / 0.0347) * wasteMult);
      const sandCft = Math.round(((mortarDryCum * sPart) / sumParts) * 35.3147 * wasteMult * 10) / 10;

      items.push(
        {
          name: 'Red / Fly-Ash Bricks',
          quantity: bricksNos.toLocaleString('en-IN'),
          unit: 'Nos',
          rate: brickRate,
          amount: bricksNos * brickRate,
        },
        {
          name: `Cement (Mortar ${mortarRatio})`,
          quantity: cementBags.toLocaleString('en-IN'),
          unit: 'Bags',
          rate: cementRate,
          amount: cementBags * cementRate,
        },
        {
          name: 'Fine Sand (for Mortar)',
          quantity: sandCft.toLocaleString('en-IN'),
          unit: 'CFT',
          rate: sandRate,
          amount: Math.round(sandCft * sandRate),
        }
      );
    } else if (workType === 'PLASTER') {
      const dryPlasterCum = areaSqm * (plasterThicknessMm / 1000) * 1.33;
      const [cPart, sPart] = mortarRatio.split(':').map(Number);
      const sumParts = cPart + sPart;

      const cementBags = Math.ceil(((dryPlasterCum * cPart) / sumParts / 0.0347) * wasteMult);
      const sandCft = Math.round(((dryPlasterCum * sPart) / sumParts) * 35.3147 * wasteMult * 10) / 10;

      items.push(
        {
          name: `Cement (Plaster ${plasterThicknessMm}mm, ${mortarRatio})`,
          quantity: cementBags.toLocaleString('en-IN'),
          unit: 'Bags',
          rate: cementRate,
          amount: cementBags * cementRate,
        },
        {
          name: 'Plaster Sand (Fine)',
          quantity: sandCft.toLocaleString('en-IN'),
          unit: 'CFT',
          rate: sandRate,
          amount: Math.round(sandCft * sandRate),
        }
      );
    } else if (workType === 'TILING') {
      const totalTileSqft = Math.ceil(areaSqft * wasteMult);
      const mortarCum = areaSqm * 0.025 * 1.33;
      const cementBags = Math.ceil(((mortarCum * 1) / 5 / 0.0347) * wasteMult);
      const sandCft = Math.round(((mortarCum * 4) / 5) * 35.3147 * wasteMult * 10) / 10;

      items.push(
        {
          name: 'Floor / Wall Tiles',
          quantity: totalTileSqft.toLocaleString('en-IN'),
          unit: 'Sq. Ft.',
          rate: tileRate,
          amount: totalTileSqft * tileRate,
        },
        {
          name: 'Cement (Bedding Mortar 1:4)',
          quantity: cementBags.toLocaleString('en-IN'),
          unit: 'Bags',
          rate: cementRate,
          amount: cementBags * cementRate,
        },
        {
          name: 'Coarse Sand (Bedding)',
          quantity: sandCft.toLocaleString('en-IN'),
          unit: 'CFT',
          rate: sandRate,
          amount: Math.round(sandCft * sandRate),
        }
      );
    }

    const totalCost = items.reduce((s, i) => s + i.amount, 0);

    return {
      areaSqft: areaSqft.toFixed(2),
      areaSqm: areaSqm.toFixed(2),
      wetVolCum: wetVolCum.toFixed(2),
      wetVolCft: wetVolCft.toFixed(2),
      items,
      totalCost,
    };
  }, [
    workType,
    unit,
    length,
    width,
    height,
    nos,
    wastagePct,
    concreteGrade,
    mortarRatio,
    plasterThicknessMm,
    includeSteel,
    cementRate,
    sandRate,
    aggRate,
    brickRate,
    steelRate,
    tileRate,
  ]);

  const handleReset = () => {
    setAreaSqFt(1000);
    setLength(20);
    setWidth(15);
    setHeight(0.5);
    setNos(1);
    setWastagePct(5);
  };

  const workTabs: { key: WorkType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'CONCRETE', label: 'RCC / Concrete', icon: Layers },
    { key: 'BRICKWORK', label: 'Brickwork', icon: BrickWall },
    { key: 'PLASTER', label: 'Plastering', icon: PaintRoller },
    { key: 'TILING', label: 'Flooring / Tiles', icon: Grid2x2 },
  ];

  return (
    <div className="min-h-screen bg-slate-50/80 p-4 text-slate-900 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Executive Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-5 text-white shadow-md sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div className="flex items-start gap-3">
            <Link
              href="/"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-indigo-300 uppercase">
                <Calculator className="h-3.5 w-3.5" />
                Universal Engicon • Estimation Studio
              </div>
              <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
                Material Estimation Calculator
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                RCC slab thumb-rule ya L × W × H measurements se material aur approximate cost turant calculate karein.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-400"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Estimate
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs print:hidden">
          <button
            type="button"
            onClick={() => setMode('THUMB_RULE')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-bold transition ${
              mode === 'THUMB_RULE'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            1. Quick RCC Slab (Sq.Ft.)
          </button>
          <button
            type="button"
            onClick={() => setMode('MEASUREMENT')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-bold transition ${
              mode === 'MEASUREMENT'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            2. Detailed Measurement (L × W × H)
          </button>
        </div>

        {/* === MODE 1: ORIGINAL THUMB RULE === */}
        {mode === 'THUMB_RULE' && (
          <div className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="w-full max-w-sm">
                <label className="mb-2 block text-xs font-bold tracking-wider text-slate-600 uppercase">
                  Enter Slab Area (Square Feet) *
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={areaSqFt}
                    onChange={(e) => setAreaSqFt(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-lg font-extrabold text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
                    placeholder="e.g. 1000"
                  />
                  <span className="flex items-center rounded-xl border border-slate-200 bg-slate-100 px-4 text-xs font-bold text-slate-600">
                    Sq.Ft.
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-5 py-3 text-right">
                <span className="block text-[10px] font-bold tracking-wider text-indigo-700 uppercase">
                  Est. Total Material Cost
                </span>
                <span className="text-2xl font-extrabold text-indigo-900 tabular-nums">
                  {formatINR(thumbRuleCost)}
                </span>
              </div>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 transition hover:border-indigo-200 hover:shadow-sm">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                  <Package className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Cement Required
                </span>
                <h3 className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {totalCementBags.toLocaleString('en-IN')}{' '}
                  <span className="text-sm font-semibold text-slate-500">Bags</span>
                </h3>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  @ 0.40 bags / sq.ft. (50 kg bags)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 transition hover:border-amber-200 hover:shadow-sm">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                  <Layers className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Coarse / Fine Sand
                </span>
                <h3 className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {totalSandCuFt.toLocaleString('en-IN')}{' '}
                  <span className="text-sm font-semibold text-slate-500">Cu.Ft.</span>
                </h3>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  @ 1.50 cu.ft. / sq.ft. (River / M-Sand)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 transition hover:border-sky-200 hover:shadow-sm">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                  <Building className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Aggregate (20mm)
                </span>
                <h3 className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {totalAggregateCuFt.toLocaleString('en-IN')}{' '}
                  <span className="text-sm font-semibold text-slate-500">Cu.Ft.</span>
                </h3>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  @ 3.00 cu.ft. / sq.ft. (Stone metal)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 transition hover:border-teal-200 hover:shadow-sm">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-600">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  TMT Steel Bars
                </span>
                <h3 className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {totalSteelKg.toLocaleString('en-IN')}{' '}
                  <span className="text-sm font-semibold text-slate-500">Kg</span>
                </h3>
                <p className="mt-1.5 text-[11px] font-bold text-teal-700">
                  ≈ {totalSteelTons} Metric Tons (3.8 kg / sq.ft.)
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-1">
                <p>Calculations standard RCC slab casting (~5-inch slab thickness with normal beam distribution) par based hain.</p>
                <p>Actual consumption structural drawing aur site wastage ke hisaab se ±5% vary kar sakta hai.</p>
              </div>
            </div>
          </div>
        )}

        {/* === MODE 2: DETAILED MEASUREMENT CALCULATOR === */}
        {mode === 'MEASUREMENT' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 print:hidden">
              {workTabs.map((tab) => {
                const Icon = tab.icon;
                const active = workType === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setWorkType(tab.key)}
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold transition-all ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Inputs */}
              <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-5 print:hidden">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-bold text-slate-900">Measurements</h2>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setUnit('FT')}
                      className={`cursor-pointer rounded-md px-2.5 py-1 ${
                        unit === 'FT' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Feet (ft)
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnit('M')}
                      className={`cursor-pointer rounded-md px-2.5 py-1 ${
                        unit === 'M' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Meter (m)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Length ({unit === 'FT' ? 'ft' : 'm'})
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={length}
                      onChange={(e) => setLength(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      {workType === 'PLASTER' ? 'Height' : 'Width'} ({unit === 'FT' ? 'ft' : 'm'})
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={width}
                      onChange={(e) => setWidth(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  {(workType === 'CONCRETE' || workType === 'BRICKWORK') && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Thickness / Depth ({unit === 'FT' ? 'ft' : 'm'})
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.05"
                        value={height}
                        onChange={(e) => setHeight(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Quantity (Nos.)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={nos}
                      onChange={(e) => setNos(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {workType === 'CONCRETE' && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Concrete Grade
                      </label>
                      <select
                        value={concreteGrade}
                        onChange={(e) => setConcreteGrade(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                      >
                        <option value="M15">M15 (1:2:4)</option>
                        <option value="M20">M20 (1:1.5:3)</option>
                        <option value="M25">M25 (1:1:2)</option>
                      </select>
                    </div>
                  )}
                  {(workType === 'BRICKWORK' || workType === 'PLASTER') && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Mortar Ratio
                      </label>
                      <select
                        value={mortarRatio}
                        onChange={(e) => setMortarRatio(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                      >
                        <option value="1:4">1 : 4</option>
                        <option value="1:6">1 : 6</option>
                      </select>
                    </div>
                  )}
                  {workType === 'PLASTER' && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Thickness (mm)
                      </label>
                      <select
                        value={plasterThicknessMm}
                        onChange={(e) => setPlasterThicknessMm(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                      >
                        <option value={12}>12 mm</option>
                        <option value={15}>15 mm</option>
                        <option value={20}>20 mm</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Wastage (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={25}
                      value={wastagePct}
                      onChange={(e) => setWastagePct(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {workType === 'CONCRETE' && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={includeSteel}
                      onChange={(e) => setIncludeSteel(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Include approximate TMT Steel estimate
                  </label>
                )}

                <div className="border-t border-slate-100 pt-4">
                  <h3 className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Market Rates (₹ per unit)
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-[11px] text-slate-500">Cement (Bag)</label>
                      <input type="number" value={cementRate} onChange={(e) => setCementRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold" />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500">Sand (CFT)</label>
                      <input type="number" value={sandRate} onChange={(e) => setSandRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold" />
                    </div>
                    {workType === 'CONCRETE' && (
                      <div>
                        <label className="text-[11px] text-slate-500">Aggregate (CFT)</label>
                        <input type="number" value={aggRate} onChange={(e) => setAggRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold" />
                      </div>
                    )}
                    {workType === 'CONCRETE' && includeSteel && (
                      <div>
                        <label className="text-[11px] text-slate-500">Steel (kg)</label>
                        <input type="number" value={steelRate} onChange={(e) => setSteelRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold" />
                      </div>
                    )}
                    {workType === 'BRICKWORK' && (
                      <div>
                        <label className="text-[11px] text-slate-500">Brick (Piece)</label>
                        <input type="number" value={brickRate} onChange={(e) => setBrickRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold" />
                      </div>
                    )}
                    {workType === 'TILING' && (
                      <div>
                        <label className="text-[11px] text-slate-500">Tile (Sq.Ft.)</label>
                        <input type="number" value={tileRate} onChange={(e) => setTileRate(Number(e.target.value))} className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Result Table */}
              <div className="space-y-5 lg:col-span-7">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                    <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Total Area</span>
                    <div className="mt-1 text-xl font-extrabold tabular-nums">
                      {detailed.areaSqft} <span className="text-xs font-semibold text-slate-400">sq.ft</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{detailed.areaSqm} sq.m</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                    <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Wet Volume</span>
                    <div className="mt-1 text-xl font-extrabold tabular-nums">
                      {detailed.wetVolCft} <span className="text-xs font-semibold text-slate-400">CFT</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{detailed.wetVolCum} cum</div>
                  </div>
                  <div className="col-span-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 shadow-sm sm:col-span-1">
                    <span className="text-[11px] font-bold tracking-wider text-indigo-700 uppercase">Est. Cost</span>
                    <div className="mt-1 text-xl font-extrabold text-indigo-900 tabular-nums">
                      {formatINR(detailed.totalCost)}
                    </div>
                    <div className="text-[11px] text-indigo-600">Incl. {wastagePct}% wastage</div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <h2 className="text-sm font-bold text-slate-900">Required Material Breakdown</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                        <tr>
                          <th className="px-5 py-3">Material</th>
                          <th className="px-4 py-3 text-right">Qty</th>
                          <th className="px-4 py-3">Unit</th>
                          <th className="px-4 py-3 text-right">Rate</th>
                          <th className="px-5 py-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailed.items.map((item) => (
                          <tr key={item.name} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3.5 font-semibold text-slate-800">{item.name}</td>
                            <td className="px-4 py-3.5 text-right font-extrabold text-indigo-700 tabular-nums">{item.quantity}</td>
                            <td className="px-4 py-3.5 text-xs text-slate-500">{item.unit}</td>
                            <td className="px-4 py-3.5 text-right text-xs text-slate-600 tabular-nums">
                              {item.rate > 0 ? formatINR(item.rate) : '—'}
                            </td>
                            <td className="px-5 py-3.5 text-right font-bold text-slate-900 tabular-nums">
                              {item.amount > 0 ? formatINR(item.amount) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-slate-900 text-white">
                        <tr>
                          <td colSpan={4} className="px-5 py-3 text-xs font-bold tracking-wider uppercase">
                            Total Approximate Material Cost
                          </td>
                          <td className="px-5 py-3 text-right text-base font-extrabold tabular-nums">
                            {formatINR(detailed.totalCost)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}