'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calculator,
  Package,
  Layers,
  Building,
  ShieldCheck,
  Printer,
  RotateCcw,
} from 'lucide-react';

export default function MaterialEstimationPage() {
  // Sirf Length x Width daalein (Default: 50 ft x 60 ft = 3,000 sq.ft.)
  const [lengthFt, setLengthFt] = useState<number>(50);
  const [widthFt, setWidthFt] = useState<number>(60);

  // Market Rates (INR) - Aap zaroorat ke hisaab se badal sakte hain
  const [cementRate, setCementRate] = useState<number>(380); // per bag
  const [sandRate, setSandRate] = useState<number>(55);      // per cu.ft.
  const [aggRate, setAggRate] = useState<number>(48);        // per cu.ft.
  const [steelRate, setSteelRate] = useState<number>(68);    // per kg

  // Calculation (Standard 5-inch RCC Slab Thumb-Rule)
  const areaSqFt = Math.max(0, (Number(lengthFt) || 0) * (Number(widthFt) || 0));

  const cementBags = Math.ceil(areaSqFt * 0.40);      // ~0.40 bag / sq.ft.
  const sandCuFt = Math.round(areaSqFt * 1.50);       // ~1.50 cu.ft. / sq.ft.
  const aggCuFt = Math.round(areaSqFt * 3.00);        // ~3.00 cu.ft. / sq.ft.
  const steelKg = Math.round(areaSqFt * 3.80);        // ~3.80 kg / sq.ft.
  const steelTons = (steelKg / 1000).toFixed(2);

  const cementCost = cementBags * cementRate;
  const sandCost = sandCuFt * sandRate;
  const aggCost = aggCuFt * aggRate;
  const steelCost = steelKg * steelRate;
  const totalCost = cementCost + sandCost + aggCost + steelCost;

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);

  const handleReset = () => {
    setLengthFt(50);
    setWidthFt(60);
  };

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
                Universal Engicon • Slab Casting Calculator
              </div>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight sm:text-2xl">
                Quick Material Estimator
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset (50×60)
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

        {/* Main Card */}
        <div className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
          {/* Input Row: Sirf Length aur Width */}
          <div className="grid grid-cols-1 items-end gap-4 border-b border-slate-100 pb-6 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold tracking-wider text-slate-500 uppercase">
                Length (Feet)
              </label>
              <input
                type="number"
                min={0}
                value={lengthFt}
                onChange={(e) => setLengthFt(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-xl font-extrabold text-slate-900 tabular-nums focus:border-indigo-600 focus:bg-white focus:outline-none"
                placeholder="50"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold tracking-wider text-slate-500 uppercase">
                Width (Feet)
              </label>
              <input
                type="number"
                min={0}
                value={widthFt}
                onChange={(e) => setWidthFt(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-xl font-extrabold text-slate-900 tabular-nums focus:border-indigo-600 focus:bg-white focus:outline-none"
                placeholder="60"
              />
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-5 py-3 text-center sm:text-right">
              <span className="block text-[11px] font-bold tracking-wider text-indigo-700 uppercase">
                Total Slab Area
              </span>
              <span className="text-2xl font-black text-indigo-900 tabular-nums">
                {areaSqFt.toLocaleString('en-IN')}{' '}
                <span className="text-sm font-bold text-indigo-600">Sq.Ft.</span>
              </span>
            </div>
          </div>

          {/* Result Cards: Cement, Sand, Aggregate, Steel */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Cement */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                <Package className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Cement
              </span>
              <div className="mt-1 text-3xl font-black text-slate-900 tabular-nums">
                {cementBags.toLocaleString('en-IN')}
                <span className="ml-1.5 text-sm font-semibold text-slate-500">Bags</span>
              </div>
              <div className="mt-2 text-xs font-semibold text-indigo-700 tabular-nums">
                Est. {formatINR(cementCost)}
              </div>
            </div>

            {/* Sand */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                <Layers className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Sand (Balu)
              </span>
              <div className="mt-1 text-3xl font-black text-slate-900 tabular-nums">
                {sandCuFt.toLocaleString('en-IN')}
                <span className="ml-1.5 text-sm font-semibold text-slate-500">Cu.Ft.</span>
              </div>
              <div className="mt-2 text-xs font-semibold text-amber-700 tabular-nums">
                Est. {formatINR(sandCost)}
              </div>
            </div>

            {/* Aggregate */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                <Building className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Aggregate (Gitti)
              </span>
              <div className="mt-1 text-3xl font-black text-slate-900 tabular-nums">
                {aggCuFt.toLocaleString('en-IN')}
                <span className="ml-1.5 text-sm font-semibold text-slate-500">Cu.Ft.</span>
              </div>
              <div className="mt-2 text-xs font-semibold text-sky-700 tabular-nums">
                Est. {formatINR(aggCost)}
              </div>
            </div>

            {/* Steel */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Steel (Sariya)
              </span>
              <div className="mt-1 text-3xl font-black text-slate-900 tabular-nums">
                {steelKg.toLocaleString('en-IN')}
                <span className="ml-1.5 text-sm font-semibold text-slate-500">Kg</span>
              </div>
              <div className="mt-1 text-[11px] font-bold text-teal-700">
                ≈ {steelTons} Metric Tons
              </div>
              <div className="mt-1 text-xs font-semibold text-teal-700 tabular-nums">
                Est. {formatINR(steelCost)}
              </div>
            </div>
          </div>

          {/* Total Cost Bar */}
          <div className="flex flex-col items-center justify-between gap-2 rounded-2xl bg-slate-900 px-6 py-4 text-white sm:flex-row">
            <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Total Estimated Material Cost ({lengthFt} × {widthFt} ft)
            </span>
            <span className="text-2xl font-black text-white tabular-nums">
              {formatINR(totalCost)}
            </span>
          </div>

          {/* Optional Rate Edit */}
          <div className="border-t border-slate-100 pt-4 print:hidden">
            <p className="mb-2.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Market Rates (₹) — Zaroorat ho to yahan edit karein
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="text-[11px] text-slate-500">Cement (per bag)</label>
                <input
                  type="number"
                  value={cementRate}
                  onChange={(e) => setCementRate(Number(e.target.value))}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Sand (per cu.ft.)</label>
                <input
                  type="number"
                  value={sandRate}
                  onChange={(e) => setSandRate(Number(e.target.value))}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Aggregate (per cu.ft.)</label>
                <input
                  type="number"
                  value={aggRate}
                  onChange={(e) => setAggRate(Number(e.target.value))}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Steel (per kg)</label>
                <input
                  type="number"
                  value={steelRate}
                  onChange={(e) => setSteelRate(Number(e.target.value))}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold"
                />
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            Note: Calculation standard 5-inch RCC slab thumb-rule (0.40 bag cement, 1.5 cu.ft. sand, 3.0 cu.ft. aggregate, 3.8 kg steel per sq.ft.) par based hai. Actual consumption structural drawing aur site wastage ke hisaab se ±5% vary kar sakta hai.
          </p>
        </div>
      </div>
    </div>
  );
}