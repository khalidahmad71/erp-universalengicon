'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Landmark,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Plus,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileSpreadsheet,
} from 'lucide-react';

interface EpcBgRecord {
  id: string;
  instrument_code: string;
  instrument_type: string;
  project_name: string;
  client_authority: string;
  bank_name: string;
  bg_number: string;
  amount: number;
  issue_date: string;
  expiry_date: string;
  status: string;
}

interface LandParcelRecord {
  id: string;
  parcel_code: string;
  project_name: string;
  khata_khesra_details: string;
  village_location: string;
  area_decimals: number;
  landowner_name: string;
  deal_structure: string;
  land_base_cost: number;
  stamp_duty_registry: number;
  land_development_cost: number;
  title_verified: boolean;
  rera_linked: boolean;
  status: string;
}

export default function EpcGuaranteesAndLandRegisterPage() {
  const [activeTab, setActiveTab] = useState<'EPC_BG' | 'LAND_BANK'>('EPC_BG');
  const [bgList, setBgList] = useState<EpcBgRecord[]>([]);
  const [landList, setLandList] = useState<LandParcelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [bgForm, setBgForm] = useState({
    instrument_code: `BG-UEPL-${Math.floor(100 + Math.random() * 899)}`,
    instrument_type: 'PBG',
    project_name: '',
    client_authority: '',
    bank_name: 'State Bank of India - Patna',
    bg_number: '',
    amount: '',
    issue_date: '2026-12-05',
    expiry_date: '2027-12-05',
  });

  const [landForm, setLandForm] = useState({
    parcel_code: `LND-UEPL-${Math.floor(100 + Math.random() * 899)}`,
    project_name: '',
    khata_khesra_details: '',
    village_location: 'Patna, Bihar',
    area_decimals: '',
    landowner_name: '',
    deal_structure: 'OUTRIGHT_PURCHASE',
    land_base_cost: '',
    stamp_duty_registry: '',
    land_development_cost: '0',
    title_verified: true,
    rera_linked: true,
  });

  const loadAll = async () => {
    setLoading(true);
    const [bgRes, landRes] = await Promise.all([
      supabase.from('epc_bank_guarantees').select('*').order('expiry_date', { ascending: true }),
      supabase.from('re_land_parcels').select('*').order('created_at', { ascending: false }),
    ]);
    if (!bgRes.error && bgRes.data) setBgList(bgRes.data as EpcBgRecord[]);
    if (!landRes.error && landRes.data) setLandList(landRes.data as LandParcelRecord[]);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddBg = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const { error } = await supabase.from('epc_bank_guarantees').insert([
      {
        ...bgForm,
        amount: Number(bgForm.amount || 0),
        status: 'ACTIVE',
      },
    ]);

    if (error) {
      setErrorMsg(`EPC BG Save Error: ${error.message}`);
    } else {
      setSuccessMsg(`${bgForm.instrument_code} (${bgForm.instrument_type}) registered with expiry tracking.`);
      setBgForm({
        ...bgForm,
        instrument_code: `BG-UEPL-${Math.floor(100 + Math.random() * 899)}`,
        project_name: '',
        client_authority: '',
        bg_number: '',
        amount: '',
      });
      loadAll();
    }
  };

  const handleAddLand = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!landForm.title_verified) {
      setErrorMsg('REA-001 BLOCKED: Land Title Verification complete kiye bina project capitalization block hai.');
      return;
    }

    const { error } = await supabase.from('re_land_parcels').insert([
      {
        ...landForm,
        area_decimals: Number(landForm.area_decimals || 0),
        land_base_cost: Number(landForm.land_base_cost || 0),
        stamp_duty_registry: Number(landForm.stamp_duty_registry || 0),
        land_development_cost: Number(landForm.land_development_cost || 0),
        status: 'CAPITALIZED_WIP',
      },
    ]);

    if (error) {
      setErrorMsg(`Land Parcel Save Error: ${error.message}`);
    } else {
      setSuccessMsg(`${landForm.parcel_code} registered & capitalized under Land Inventory / Development WIP.`);
      setLandForm({
        ...landForm,
        parcel_code: `LND-UEPL-${Math.floor(100 + Math.random() * 899)}`,
        project_name: '',
        khata_khesra_details: '',
        area_decimals: '',
        landowner_name: '',
        land_base_cost: '',
        stamp_duty_registry: '',
        land_development_cost: '0',
      });
      loadAll();
    }
  };

  const daysUntil = (dateStr: string) => {
    const diff = new Date(dateStr).getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-slate-900 text-white rounded-xl shadow-sm">
            <Landmark className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
              EPC Guarantees (PBG/EMD) &amp; Real Estate Land Bank Register
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • EPC-006 to EPC-010 BG/EMD Controls &amp; REA-001 to REA-003 Land Capitalization
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('EPC_BG')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs md:text-sm font-bold transition-all ${
              activeTab === 'EPC_BG'
                ? 'bg-sky-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            EPC Bank Guarantees &amp; EMD ({bgList.length})
          </button>
          <button
            onClick={() => setActiveTab('LAND_BANK')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs md:text-sm font-bold transition-all ${
              activeTab === 'LAND_BANK'
                ? 'bg-sky-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <MapPin className="w-4 h-4" />
            Real Estate Land Bank ({landList.length})
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {activeTab === 'EPC_BG' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddBg}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3 text-xs h-fit"
          >
            <h2 className="text-sm font-extrabold uppercase text-slate-900 border-b pb-2">
              Register New PBG / EMD / Retention BG
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tracking Code *</label>
                <input
                  required
                  type="text"
                  value={bgForm.instrument_code}
                  onChange={(e) => setBgForm({ ...bgForm, instrument_code: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Instrument Type *</label>
                <select
                  value={bgForm.instrument_type}
                  onChange={(e) => setBgForm({ ...bgForm, instrument_type: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="PBG">Performance BG (PBG)</option>
                  <option value="EMD">Earnest Money Deposit (EMD)</option>
                  <option value="MOBILIZATION_BG">Mobilization Advance BG</option>
                  <option value="RETENTION_BG">Retention Release BG</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">EPC Project / Package Name *</label>
              <input
                required
                type="text"
                placeholder="e.g. NH-31 Four Lane Bridge & Drainage EPC"
                value={bgForm.project_name}
                onChange={(e) => setBgForm({ ...bgForm, project_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Client / Govt Department *</label>
              <input
                required
                type="text"
                placeholder="e.g. RCD Bihar / NHAI / BUIDCo"
                value={bgForm.client_authority}
                onChange={(e) => setBgForm({ ...bgForm, client_authority: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Issuing Bank *</label>
                <input
                  required
                  type="text"
                  value={bgForm.bank_name}
                  onChange={(e) => setBgForm({ ...bgForm, bank_name: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">BG / DD Reference No. *</label>
                <input
                  required
                  type="text"
                  value={bgForm.bg_number}
                  onChange={(e) => setBgForm({ ...bgForm, bg_number: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  required
                  type="number"
                  value={bgForm.amount}
                  onChange={(e) => setBgForm({ ...bgForm, amount: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Issue Date *</label>
                <input
                  required
                  type="date"
                  value={bgForm.issue_date}
                  onChange={(e) => setBgForm({ ...bgForm, issue_date: e.target.value })}
                  className="w-full px-2 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Expiry Date *</label>
                <input
                  required
                  type="date"
                  value={bgForm.expiry_date}
                  onChange={(e) => setBgForm({ ...bgForm, expiry_date: e.target.value })}
                  className="w-full px-2 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-sky-700 hover:bg-sky-800 text-white font-bold rounded-lg flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Save Guarantee / EMD Record
            </button>
          </form>

          <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h2 className="text-sm font-extrabold uppercase text-slate-800">
                Active EPC Guarantees &amp; Expiry Alert Register
              </h2>
            </div>
            <div className="overflow-x-auto">
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading register...</div>
              ) : bgList.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Abhi koi active PBG / EMD record nahi hai. Left form se add karein.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                      <th className="py-3 px-4">Type &amp; Ref</th>
                      <th className="py-3 px-4">Project &amp; Authority</th>
                      <th className="py-3 px-4">Amount (₹)</th>
                      <th className="py-3 px-4">Expiry &amp; Alert</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {bgList.map((bg) => {
                      const remDays = daysUntil(bg.expiry_date);
                      return (
                        <tr key={bg.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <span className="font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800">
                              {bg.instrument_type}
                            </span>
                            <div className="font-mono font-bold mt-1">{bg.bg_number}</div>
                            <div className="text-[11px] text-slate-500">{bg.bank_name}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{bg.project_name}</div>
                            <div className="text-slate-600">{bg.client_authority}</div>
                          </td>
                          <td className="py-3 px-4 font-mono font-extrabold text-slate-900">
                            ₹{Number(bg.amount).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold">{bg.expiry_date}</div>
                            {remDays <= 30 ? (
                              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[11px]">
                                <AlertTriangle className="w-3 h-3" /> {remDays} days left
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                                <Clock className="w-3 h-3" /> {remDays} days valid
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'LAND_BANK' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddLand}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3 text-xs h-fit"
          >
            <h2 className="text-sm font-extrabold uppercase text-slate-900 border-b pb-2">
              Register Land Parcel &amp; Cost Capitalization
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Parcel Code *</label>
                <input
                  required
                  type="text"
                  value={landForm.parcel_code}
                  onChange={(e) => setLandForm({ ...landForm, parcel_code: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Deal Type *</label>
                <select
                  value={landForm.deal_structure}
                  onChange={(e) => setLandForm({ ...landForm, deal_structure: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="OUTRIGHT_PURCHASE">Outright Purchase</option>
                  <option value="JOINT_VENTURE_SHARE">Joint Venture (JV)</option>
                  <option value="DEVELOPMENT_AGREEMENT">Development Agreement</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Real Estate Project *</label>
              <input
                required
                type="text"
                placeholder="e.g. Sahar Apartment / Bailey Road Commercial"
                value={landForm.project_name}
                onChange={(e) => setLandForm({ ...landForm, project_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Khata / Khesra / Plot *</label>
                <input
                  required
                  type="text"
                  placeholder="Khata 112, Khesra 408"
                  value={landForm.khata_khesra_details}
                  onChange={(e) =>
                    setLandForm({ ...landForm, khata_khesra_details: e.target.value })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Area (Decimals / Katha) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={landForm.area_decimals}
                  onChange={(e) => setLandForm({ ...landForm, area_decimals: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Landowner / Seller Name *</label>
              <input
                required
                type="text"
                value={landForm.landowner_name}
                onChange={(e) => setLandForm({ ...landForm, landowner_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Land Cost (₹) *</label>
                <input
                  required
                  type="number"
                  value={landForm.land_base_cost}
                  onChange={(e) => setLandForm({ ...landForm, land_base_cost: e.target.value })}
                  className="w-full px-2 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Stamp &amp; Reg (₹)</label>
                <input
                  type="number"
                  value={landForm.stamp_duty_registry}
                  onChange={(e) =>
                    setLandForm({ ...landForm, stamp_duty_registry: e.target.value })
                  }
                  className="w-full px-2 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Dev Cost (₹)</label>
                <input
                  type="number"
                  value={landForm.land_development_cost}
                  onChange={(e) =>
                    setLandForm({ ...landForm, land_development_cost: e.target.value })
                  }
                  className="w-full px-2 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-lg space-y-1.5">
              <label className="flex items-center gap-2 font-semibold text-sky-950">
                <input
                  type="checkbox"
                  checked={landForm.title_verified}
                  onChange={(e) =>
                    setLandForm({ ...landForm, title_verified: e.target.checked })
                  }
                />
                Legal Title &amp; Mutation Verified (REA-001 Mandatory)
              </label>
              <label className="flex items-center gap-2 font-semibold text-sky-950">
                <input
                  type="checkbox"
                  checked={landForm.rera_linked}
                  onChange={(e) =>
                    setLandForm({ ...landForm, rera_linked: e.target.checked })
                  }
                />
                Linked to RERA Project Cost Sheet
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg flex items-center justify-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Capitalize Land Parcel to Project WIP
            </button>
          </form>

          <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h2 className="text-sm font-extrabold uppercase text-slate-800">
                Capitalized Land Parcels &amp; Landowner Ledger
              </h2>
            </div>
            <div className="overflow-x-auto">
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading land bank...</div>
              ) : landList.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Abhi koi land parcel registered nahi hai. Left form se add karein.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                      <th className="py-3 px-4">Parcel &amp; Project</th>
                      <th className="py-3 px-4">Landowner &amp; Khata</th>
                      <th className="py-3 px-4">Base + Stamp + Dev</th>
                      <th className="py-3 px-4">Total Capitalized</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {landList.map((l) => {
                      const totalCap =
                        Number(l.land_base_cost) +
                        Number(l.stamp_duty_registry) +
                        Number(l.land_development_cost);
                      return (
                        <tr key={l.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <div className="font-mono font-bold text-sky-800">{l.parcel_code}</div>
                            <div className="font-bold text-slate-900">{l.project_name}</div>
                            <div className="text-[11px] text-slate-500">{l.deal_structure}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{l.landowner_name}</div>
                            <div className="text-slate-500">
                              {l.khata_khesra_details} ({l.area_decimals} dec)
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px]">
                            ₹{Number(l.land_base_cost).toLocaleString('en-IN')} + ₹
                            {Number(l.stamp_duty_registry).toLocaleString('en-IN')} + ₹
                            {Number(l.land_development_cost).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-mono font-extrabold text-emerald-800">
                            ₹{totalCap.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
