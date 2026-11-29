'use client';

import React, { useState } from 'react';

interface AdvRow {
  id: string;
  empName: string;
  type: 'ISSUED' | 'RECOVERED';
  amount: number;
  date: string;
  note: string;
}

interface MusterItem {
  id: string;
  contractor: string;
  site: string;
  trade: string;
  workers: number;
  rate: number;
  total: number;
  date: string;
}

export default function HrPage() {
  const [selectedEmp, setSelectedEmp] = useState('UE-EMP-101 — Rahul Verma');
  const [advType, setAdvType] = useState<'ISSUED' | 'RECOVERED'>('ISSUED');
  const [advAmount, setAdvAmount] = useState('10000');
  const [advDate, setAdvDate] = useState('2026-11-29');
  const [advNote, setAdvNote] = useState('Site mobilization advance');

  const [advRows, setAdvRows] = useState<AdvRow[]>([
    {
      id: '1',
      empName: 'UE-EMP-101 — Rahul Verma',
      type: 'ISSUED',
      amount: 15000,
      date: '2026-11-01',
      note: 'Initial site advance',
    },
  ]);

  const [contractor, setContractor] = useState('Apex Civil & Infra Works');
  const [siteName, setSiteName] = useState('Sahar Apartment (Patna)');
  const [trade, setTrade] = useState('Mason (Rajmistri)');
  const [workers, setWorkers] = useState('12');
  const [rate, setRate] = useState('600');
  const [musterDate, setMusterDate] = useState('2026-11-29');

  const [musterRows, setMusterRows] = useState<MusterItem[]>([
    {
      id: 'm1',
      contractor: 'Apex Civil & Infra Works',
      site: 'Sahar Apartment (Patna)',
      trade: 'Mason (Rajmistri)',
      workers: 12,
      rate: 600,
      total: 7200,
      date: '2026-11-29',
    },
  ]);

  const [msg, setMsg] = useState('');

  const totalIssued = advRows
    .filter((r) => r.type === 'ISSUED')
    .reduce((s, r) => s + r.amount, 0);
  const totalRecovered = advRows
    .filter((r) => r.type === 'RECOVERED')
    .reduce((s, r) => s + r.amount, 0);
  const pendingAdvance = Math.max(totalIssued - totalRecovered, 0);

  function addAdvance(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(advAmount) || 0;
    if (amt <= 0) return;
    setAdvRows((prev) => [
      {
        id: String(Date.now()),
        empName: selectedEmp,
        type: advType,
        amount: amt,
        date: advDate,
        note: advNote || advType,
      },
      ...prev,
    ]);
    setMsg(`${advType} of ₹${amt.toLocaleString('en-IN')} added for ${selectedEmp}.`);
  }

  function addMuster(e: React.FormEvent) {
    e.preventDefault();
    const w = Math.max(Number(workers) || 1, 1);
    const r = Math.max(Number(rate) || 0, 0);
    const total = w * r;
    setMusterRows((prev) => [
      {
        id: String(Date.now()),
        contractor,
        site: siteName,
        trade: trade || 'Labour',
        workers: w,
        rate: r,
        total,
        date: musterDate,
      },
      ...prev,
    ]);
    setMsg(`Muster added: ${w} ${trade || 'Labour'} = ₹${total.toLocaleString('en-IN')}.`);
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-900 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-block rounded bg-amber-100 text-amber-900 text-xs font-bold px-2.5 py-0.5">
              LIVE /hr VIEW • ADVANCE &amp; LABOUR MUSTER ACTIVE
            </span>
            <h1 className="text-2xl font-bold mt-1">
              UNIVERSAL ENGICON PVT LTD — HR Advance &amp; Labour Muster Roll
            </h1>
          </div>

          <div className="w-full md:w-80">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Employee (Dropdown)
            </label>
            <select
              value={selectedEmp}
              onChange={(e) => setSelectedEmp(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-[#FAF8F5] px-3 py-2 text-sm font-semibold"
            >
              <option value="UE-EMP-101 — Rahul Verma">UE-EMP-101 — Rahul Verma</option>
              <option value="UE-EMP-102 — Ananya Sen">UE-EMP-102 — Ananya Sen</option>
              <option value="UE-EMP-103 — Vikramaditya Singh">
                UE-EMP-103 — Vikramaditya Singh
              </option>
            </select>
          </div>
        </div>

        {msg && (
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            {msg}
          </div>
        )}

        {/* SECTION A: SALARY ADVANCE LEDGER */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">1. Salary Advance &amp; Recovery Ledger</h2>
            <div className="text-sm font-bold text-rose-700">
              Pending Advance: ₹{pendingAdvance.toLocaleString('en-IN')} (Issued: ₹
              {totalIssued.toLocaleString('en-IN')} | Recovered: ₹
              {totalRecovered.toLocaleString('en-IN')})
            </div>
          </div>

          <form
            onSubmit={addAdvance}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <select
              value={advType}
              onChange={(e) => setAdvType(e.target.value as 'ISSUED' | 'RECOVERED')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ISSUED">ISSUED (Give Advance)</option>
              <option value="RECOVERED">RECOVERED (Deduct EMI)</option>
            </select>
            <input
              type="number"
              value={advAmount}
              onChange={(e) => setAdvAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={advDate}
              onChange={(e) => setAdvDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={advNote}
              onChange={(e) => setAdvNote(e.target.value)}
              placeholder="Remarks"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5 px-3"
            >
              Add Advance Row
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Employee</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Remarks</th>
                  <th className="py-2 px-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {advRows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 px-3 text-xs">{row.date}</td>
                    <td className="py-2 px-3 text-xs font-medium">{row.empName}</td>
                    <td className="py-2 px-3 text-xs font-bold">{row.type}</td>
                    <td className="py-2 px-3 text-xs">{row.note}</td>
                    <td className="py-2 px-3 font-bold">₹{row.amount.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION B: CONTRACTOR LABOUR MUSTER ROLL */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-bold">2. Contractor Labour Muster Roll</h2>

          <form
            onSubmit={addMuster}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <input
              type="text"
              value={contractor}
              onChange={(e) => setContractor(e.target.value)}
              placeholder="Contractor Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="Site Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={trade}
              onChange={(e) => setTrade(e.target.value)}
              placeholder="Trade (Mason / Helper)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={workers}
                onChange={(e) => setWorkers(e.target.value)}
                placeholder="Workers"
                className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
              />
              <input
                type="number"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="Rate ₹"
                className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
              />
            </div>
            <input
              type="date"
              value={musterDate}
              onChange={(e) => setMusterDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold py-2.5 px-3"
            >
              Add Muster Row
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Contractor &amp; Site</th>
                  <th className="py-2 px-3">Trade</th>
                  <th className="py-2 px-3">Workers</th>
                  <th className="py-2 px-3">Rate</th>
                  <th className="py-2 px-3">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {musterRows.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 px-3 text-xs">{m.date}</td>
                    <td className="py-2 px-3 text-xs font-medium">
                      {m.contractor} ({m.site})
                    </td>
                    <td className="py-2 px-3 text-xs">{m.trade}</td>
                    <td className="py-2 px-3 font-bold">{m.workers}</td>
                    <td className="py-2 px-3 text-xs">₹{m.rate.toLocaleString('en-IN')}</td>
                    <td className="py-2 px-3 font-bold">₹{m.total.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}