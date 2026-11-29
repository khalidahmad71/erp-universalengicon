'use client';

import React, { useMemo, useState } from 'react';
import OfficialPrintDocument from '@/components/OfficialPrintDocument';
import { Building2, Calculator, FileText, Layers } from 'lucide-react';

export interface VisualizerUnit {
  id: string;
  unit_number: string;
  floor_no: number;
  unit_type?: string;
  area_sqft: number;
  rate_per_sqft: number;
  plc_amount?: number;
  parking_charges?: number;
  gst_percent?: number;
  status: 'AVAILABLE' | 'HOLD' | 'BOOKED' | 'SOLD' | 'LANDOWNER' | string;
  customer_name?: string;
  project_name?: string;
}

interface TowerFloorVisualizerProps {
  units: VisualizerUnit[];
  projectName?: string;
}

const formatINR = (val: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(val));

export default function TowerFloorVisualizer({
  units,
  projectName = 'Sahar Apartment, Patna',
}: TowerFloorVisualizerProps) {
  const [selectedUnit, setSelectedUnit] = useState<VisualizerUnit | null>(null);
  const [prospectName, setProspectName] = useState<string>('');
  const [showCostSheet, setShowCostSheet] = useState<boolean>(false);

  const floors = useMemo(() => {
    const grouped = new Map<number, VisualizerUnit[]>();
    units.forEach((u) => {
      const fl = Number(u.floor_no) || 0;
      const list = grouped.get(fl) || [];
      list.push(u);
      grouped.set(fl, list);
    });
    return Array.from(grouped.entries()).sort((a, b) => b[0] - a[0]);
  }, [units]);

  const getBadgeStyle = (status: string) => {
    const st = status.toUpperCase();
    if (st === 'BOOKED' || st === 'SOLD') {
      return 'border-sky-600 bg-sky-600 text-white shadow-[0_2px_0_#0369a1]';
    }
    if (st === 'HOLD') {
      return 'border-amber-400 bg-amber-100 text-amber-950';
    }
    if (st === 'LANDOWNER') {
      return 'border-purple-400 bg-purple-100 text-purple-950';
    }
    return 'border-emerald-400 bg-emerald-50 text-emerald-950 hover:bg-emerald-100';
  };

  const costBreakdown = useMemo(() => {
    if (!selectedUnit) return null;
    const area = Number(selectedUnit.area_sqft) || 0;
    const rate = Number(selectedUnit.rate_per_sqft) || 0;
    const basicCost = area * rate;
    const plc = Number(selectedUnit.plc_amount) || 0;
    const parking = Number(selectedUnit.parking_charges) || 250000;
    const taxable = basicCost + plc + parking;
    const gstPct = Number(selectedUnit.gst_percent ?? 5);
    const gstAmt = (taxable * gstPct) / 100;
    const grandTotal = taxable + gstAmt;

    return {
      area,
      rate,
      basicCost,
      plc,
      parking,
      taxable,
      gstPct,
      gstAmt,
      grandTotal,
    };
  }, [selectedUnit]);

  if (units.length === 0) {
    return null;
  }

  return (
    <div className="mb-6 rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-700">
            <Building2 className="h-4 w-4" />
            Interactive Tower Elevation &amp; Unit Matrix
          </div>
          <h3 className="mt-0.5 text-base font-black text-slate-900">
            {projectName} — Floor-Wise Inventory &amp; Instant Cost Sheet
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="rounded border border-emerald-400 bg-emerald-50 px-2 py-0.5 text-emerald-900">
            Available
          </span>
          <span className="rounded border border-amber-400 bg-amber-100 px-2 py-0.5 text-amber-900">
            Hold / Token
          </span>
          <span className="rounded border border-sky-600 bg-sky-600 px-2 py-0.5 text-white">
            Booked / Sold
          </span>
          <span className="rounded border border-purple-400 bg-purple-100 px-2 py-0.5 text-purple-900">
            Landowner
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {floors.map(([floorNum, floorUnits]) => (
          <div
            key={floorNum}
            className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center"
          >
            <div className="flex w-28 shrink-0 items-center gap-1.5 text-xs font-black uppercase text-slate-700">
              <Layers className="h-3.5 w-3.5 text-sky-600" />
              {floorNum === 0 ? 'Ground Flr' : `Floor ${floorNum}`}
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {floorUnits
                .slice()
                .sort((a, b) => a.unit_number.localeCompare(b.unit_number))
                .map((unit) => (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => {
                      setSelectedUnit(unit);
                      setProspectName(unit.customer_name || '');
                      setShowCostSheet(false);
                    }}
                    className={`rounded-xl border p-2.5 text-left transition ${getBadgeStyle(
                      unit.status
                    )} ${
                      selectedUnit?.id === unit.id ? 'ring-2 ring-slate-900' : ''
                    }`}
                  >
                    <div className="text-xs font-black">{unit.unit_number}</div>
                    <div className="mt-0.5 text-[10px] font-semibold opacity-90">
                      {unit.unit_type || '3 BHK'} • {unit.area_sqft} sq.ft
                    </div>
                    <div className="mt-1 truncate text-[10px] font-extrabold uppercase">
                      {unit.customer_name ? unit.customer_name : unit.status}
                    </div>
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>

      {selectedUnit && costBreakdown && (
        <div className="mt-5 rounded-xl border border-sky-300 bg-sky-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-black text-sky-900">
                <Calculator className="h-4 w-4 text-sky-700" />
                Unit {selectedUnit.unit_number} ({selectedUnit.area_sqft} Sq.Ft @{' '}
                {formatINR(costBreakdown.rate)}/Sq.Ft)
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-700">
                All-Inclusive Value (incl. Car Parking &amp; {costBreakdown.gstPct}% GST):{' '}
                <strong className="text-slate-950">
                  {formatINR(costBreakdown.grandTotal)}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={prospectName}
                onChange={(e) => setProspectName(e.target.value)}
                placeholder="Customer / Buyer Name"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-sky-600"
              />
              <button
                type="button"
                onClick={() => setShowCostSheet((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-700 bg-sky-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_2px_0_#0369a1] hover:bg-sky-700"
              >
                <FileText className="h-3.5 w-3.5" />
                {showCostSheet ? 'Hide A4 Cost Sheet' : 'Generate A4 Cost Sheet'}
              </button>
            </div>
          </div>

          {showCostSheet && (
            <div className="mt-4">
              <OfficialPrintDocument
                documentType="CUSTOMER PAYMENT RECEIPT"
                documentNumber={`UE/PAT/CS/${selectedUnit.unit_number}`}
                documentDate={new Date().toLocaleDateString('en-IN')}
                projectTitle={projectName}
                partyTitle="Prospective Buyer / Allottee Details"
                partyName={prospectName.trim() || 'Valued Homebuyer'}
                partySubline={`Unit No: ${selectedUnit.unit_number} • Floor ${selectedUnit.floor_no} (${selectedUnit.area_sqft} Sq.Ft)`}
                approvalStatus="OFFICIAL COST QUOTATION"
                rows={[
                  {
                    slNo: 1,
                    description: `Basic Sale Price (${selectedUnit.area_sqft} Sq.Ft @ ${formatINR(costBreakdown.rate)}/Sq.Ft)`,
                    hsnSac: '9954',
                    qty: selectedUnit.area_sqft,
                    unit: 'Sq.Ft',
                    rate: formatINR(costBreakdown.rate),
                    gstAmount: '-',
                    totalAmount: formatINR(costBreakdown.basicCost),
                  },
                  {
                    slNo: 2,
                    description: 'Preferential Location Charges (PLC) & Amenities',
                    hsnSac: '9954',
                    qty: 1,
                    unit: 'LS',
                    rate: formatINR(costBreakdown.plc),
                    gstAmount: '-',
                    totalAmount: formatINR(costBreakdown.plc),
                  },
                  {
                    slNo: 3,
                    description: 'Covered Car Parking & Club Membership',
                    hsnSac: '9954',
                    qty: 1,
                    unit: 'Slot',
                    rate: formatINR(costBreakdown.parking),
                    gstAmount: '-',
                    totalAmount: formatINR(costBreakdown.parking),
                  },
                ]}
                summaryLines={[
                  { label: 'Total Consideration Value', value: formatINR(costBreakdown.taxable) },
                  {
                    label: `Applicable GST (${costBreakdown.gstPct}%)`,
                    value: formatINR(costBreakdown.gstAmt),
                  },
                  {
                    label: 'All-Inclusive Flat Cost',
                    value: formatINR(costBreakdown.grandTotal),
                    highlight: true,
                  },
                ]}
                termsAndConditions={[
                  'Booking Token: 10% of Total Consideration Value payable at allotment.',
                  'Construction-Linked Plan (CLP) installments payable within 15 days of slab demand notice.',
                  'Stamp Duty, Registration & Municipal Mutation charges payable as per Bihar Govt. norms at possession.',
                ]}
                onClose={() => setShowCostSheet(false)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}