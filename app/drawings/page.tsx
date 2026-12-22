'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Home, Receipt, Wrench, Users, Plus, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function RealEstateHandoverPage() {
  const [activeTab, setActiveTab] = useState<'DEMAND' | 'SNAGS' | 'BROKERS'>('DEMAND');
  const [demands, setDemands] = useState<any[]>([]);
  const [snags, setSnags] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [demandForm, setDemandForm] = useState({
    demand_no: `DMND-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    project_site: '',
    unit_number: '',
    customer_name: '',
    milestone_stage: '',
    demand_amount: '',
    due_date: '',
    late_interest_rate: '12',
  });

  const [snagForm, setSnagForm] = useState({
    project_site: '',
    unit_number: '',
    customer_name: '',
    snag_area: 'Electrical',
    issue_description: '',
    maintenance_deposit: '0',
    key_handover_date: '',
  });

  const [brokerForm, setBrokerForm] = useState({
    broker_name: '',
    rera_agent_no: '',
    project_site: '',
    unit_number: '',
    customer_name: '',
    booking_value: '',
    commission_pct: '2',
  });

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg(null);
    const [dRes, sRes, bRes] = await Promise.all([
      supabase.from('re_demand_notes').select('*').order('created_at', { ascending: false }),
      supabase.from('re_handover_snags').select('*').order('created_at', { ascending: false }),
      supabase.from('re_broker_commissions').select('*').order('created_at', { ascending: false }),
    ]);
    if (dRes.error) setErrorMsg(dRes.error.message);
    else setDemands(dRes.data || []);
    if (sRes.error) setErrorMsg(sRes.error.message);
    else setSnags(sRes.data || []);
    if (bRes.error) setErrorMsg(bRes.error.message);
    else setCommissions(bRes.data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    const { error } = await supabase.from('re_demand_notes').insert([
      {
        demand_no: demandForm.demand_no.trim().toUpperCase(),
        project_site: demandForm.project_site.trim(),
        unit_number: demandForm.unit_number.trim().toUpperCase(),
        customer_name: demandForm.customer_name.trim(),
        milestone_stage: demandForm.milestone_stage.trim(),
        demand_amount: parseFloat(demandForm.demand_amount) || 0,
        due_date: demandForm.due_date,
        late_interest_rate: parseFloat(demandForm.late_interest_rate) || 12,
        status: 'SENT',
      },
    ]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setSuccessMsg(`Demand Note ${demandForm.demand_no} created.`);
    setDemandForm({
      ...demandForm,
      demand_no: `DMND-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
      unit_number: '',
      customer_name: '',
      milestone_stage: '',
      demand_amount: '',
    });
    await loadAll();
  };

  const handleSaveSnag = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    const { error } = await supabase.from('re_handover_snags').insert([
      {
        project_site: snagForm.project_site.trim(),
        unit_number: snagForm.unit_number.trim().toUpperCase(),
        customer_name: snagForm.customer_name.trim(),
        snag_area: snagForm.snag_area,
        issue_description: snagForm.issue_description.trim(),
        maintenance_deposit: parseFloat(snagForm.maintenance_deposit) || 0,
        key_handover_date: snagForm.key_handover_date || null,
        status: 'OPEN',
      },
    ]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setSuccessMsg(`Snag entry added for ${snagForm.unit_number}.`);
    setSnagForm({ ...snagForm, issue_description: '' });
    await loadAll();
  };

  const handleSaveBroker = async (e: React.FormEvent) => {
    e.preventDefault();
    const bookingVal = parseFloat(brokerForm.booking_value) || 0;
    const pct = parseFloat(brokerForm.commission_pct) || 0;
    const commAmt = Math.round(bookingVal * pct) / 100;

    setSaving(true);
    setErrorMsg(null);
    const { error } = await supabase.from('re_broker_commissions').insert([
      {
        broker_name: brokerForm.broker_name.trim(),
        rera_agent_no: brokerForm.rera_agent_no.trim() || null,
        project_site: brokerForm.project_site.trim(),
        unit_number: brokerForm.unit_number.trim().toUpperCase(),
        customer_name: brokerForm.customer_name.trim(),
        booking_value: bookingVal,
        commission_pct: pct,
        commission_amount: commAmt,
        status: 'PENDING',
      },
    ]);
    setSaving(false);
    if (error) { setErrorMsg(error.message); return; }
    setSuccessMsg(`Commission ₹${commAmt.toLocaleString('en-IN')} recorded for ${brokerForm.broker_name}.`);
    setBrokerForm({
      broker_name: '',
      rera_agent_no: '',
      project_site: brokerForm.project_site,
      unit_number: '',
      customer_name: '',
      booking_value: '',
      commission_pct: '2',
    });
    await loadAll();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-teal-700 text-white rounded-xl shadow-sm">
              <Home className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
                Real Estate Demand Notes, Snag List &amp; Broker Commissions
              </h1>
              <p className="text-xs md:text-sm text-slate-500">
                UNIVERSAL ENGICON PVT LTD • Post-Booking Collections, Possession Handover &amp; Channel Partner Payouts
              </p>
            </div>
          </div>
          <button onClick={loadAll} className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setActiveTab('DEMAND')} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border ${activeTab === 'DEMAND' ? 'bg-teal-700 text-white border-teal-800' : 'bg-white text-slate-700 border-slate-300'}`}>
            <Receipt className="w-4 h-4" /> 1. Demand Notes ({demands.length})
          </button>
          <button onClick={() => setActiveTab('SNAGS')} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border ${activeTab === 'SNAGS' ? 'bg-teal-700 text-white border-teal-800' : 'bg-white text-slate-700 border-slate-300'}`}>
            <Wrench className="w-4 h-4" /> 2. Handover &amp; Snag List ({snags.length})
          </button>
          <button onClick={() => setActiveTab('BROKERS')} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border ${activeTab === 'BROKERS' ? 'bg-teal-700 text-white border-teal-800' : 'bg-white text-slate-700 border-slate-300'}`}>
            <Users className="w-4 h-4" /> 3. Broker Commissions ({commissions.length})
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
          </div>
        )}

        {activeTab === 'DEMAND' && (
          <div className="space-y-6">
            <form onSubmit={handleSaveDemand} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <input required placeholder="Demand No" value={demandForm.demand_no} onChange={(e) => setDemandForm({ ...demandForm, demand_no: e.target.value })} className="px-3 py-2 border rounded-lg font-mono font-bold" />
              <input required placeholder="Project Site" value={demandForm.project_site} onChange={(e) => setDemandForm({ ...demandForm, project_site: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <input required placeholder="Unit No (e.g. A-501)" value={demandForm.unit_number} onChange={(e) => setDemandForm({ ...demandForm, unit_number: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
              <input required placeholder="Customer Name" value={demandForm.customer_name} onChange={(e) => setDemandForm({ ...demandForm, customer_name: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <input required placeholder="CLP Milestone Stage" value={demandForm.milestone_stage} onChange={(e) => setDemandForm({ ...demandForm, milestone_stage: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <input required type="number" placeholder="Amount (₹)" value={demandForm.demand_amount} onChange={(e) => setDemandForm({ ...demandForm, demand_amount: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
              <input required type="date" value={demandForm.due_date} onChange={(e) => setDemandForm({ ...demandForm, due_date: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-lg px-4 py-2">
                <Plus className="w-4 h-4" /> Issue Demand
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 border-b font-bold uppercase text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Demand No</th>
                    <th className="py-3 px-4">Project / Unit</th>
                    <th className="py-3 px-4">Customer / Milestone</th>
                    <th className="py-3 px-4 text-right">Amount (₹)</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {demands.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-500">No demand notes issued yet.</td></tr>
                  ) : demands.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-bold text-teal-800">{d.demand_no}</td>
                      <td className="py-3 px-4">{d.project_site} • <strong>{d.unit_number}</strong></td>
                      <td className="py-3 px-4">{d.customer_name} — <span className="text-slate-500">{d.milestone_stage}</span></td>
                      <td className="py-3 px-4 text-right font-mono font-bold">₹{Number(d.demand_amount).toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 font-mono">{d.due_date}</td>
                      <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">{d.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'SNAGS' && (
          <div className="space-y-6">
            <form onSubmit={handleSaveSnag} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <input required placeholder="Project Site" value={snagForm.project_site} onChange={(e) => setSnagForm({ ...snagForm, project_site: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <input required placeholder="Unit No" value={snagForm.unit_number} onChange={(e) => setSnagForm({ ...snagForm, unit_number: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
              <input required placeholder="Customer Name" value={snagForm.customer_name} onChange={(e) => setSnagForm({ ...snagForm, customer_name: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <select value={snagForm.snag_area} onChange={(e) => setSnagForm({ ...snagForm, snag_area: e.target.value })} className="px-3 py-2 border rounded-lg bg-white font-semibold">
                <option value="Electrical">Electrical</option>
                <option value="Plumbing">Plumbing</option>
                <option value="Painting">Painting</option>
                <option value="Civil / Tiles">Civil / Tiles</option>
                <option value="Doors / Windows">Doors / Windows</option>
              </select>
              <input required placeholder="Snag / Defect Description" value={snagForm.issue_description} onChange={(e) => setSnagForm({ ...snagForm, issue_description: e.target.value })} className="md:col-span-2 px-3 py-2 border rounded-lg" />
              <input type="number" placeholder="Maint. Deposit (₹)" value={snagForm.maintenance_deposit} onChange={(e) => setSnagForm({ ...snagForm, maintenance_deposit: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-lg px-4 py-2">
                <Plus className="w-4 h-4" /> Add Snag
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 border-b font-bold uppercase text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Project / Unit</th>
                    <th className="py-3 px-4">Area</th>
                    <th className="py-3 px-4">Issue</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {snags.length === 0 ? (
                    <tr><td colSpan={4} className="p-8 text-center text-slate-500">No snag entries recorded yet.</td></tr>
                  ) : snags.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">{s.project_site} • <strong>{s.unit_number}</strong></td>
                      <td className="py-3 px-4 font-bold">{s.snag_area}</td>
                      <td className="py-3 px-4">{s.issue_description}</td>
                      <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">{s.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'BROKERS' && (
          <div className="space-y-6">
            <form onSubmit={handleSaveBroker} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <input required placeholder="Broker / Channel Partner Name" value={brokerForm.broker_name} onChange={(e) => setBrokerForm({ ...brokerForm, broker_name: e.target.value })} className="px-3 py-2 border rounded-lg font-semibold" />
              <input placeholder="RERA Agent Reg No" value={brokerForm.rera_agent_no} onChange={(e) => setBrokerForm({ ...brokerForm, rera_agent_no: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
              <input required placeholder="Project Site" value={brokerForm.project_site} onChange={(e) => setBrokerForm({ ...brokerForm, project_site: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <input required placeholder="Unit No" value={brokerForm.unit_number} onChange={(e) => setBrokerForm({ ...brokerForm, unit_number: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
              <input required placeholder="Customer Name" value={brokerForm.customer_name} onChange={(e) => setBrokerForm({ ...brokerForm, customer_name: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <input required type="number" placeholder="Booking Value (₹)" value={brokerForm.booking_value} onChange={(e) => setBrokerForm({ ...brokerForm, booking_value: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
              <input required type="number" step="0.1" placeholder="Commission %" value={brokerForm.commission_pct} onChange={(e) => setBrokerForm({ ...brokerForm, commission_pct: e.target.value })} className="px-3 py-2 border rounded-lg font-mono" />
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-lg px-4 py-2">
                <Plus className="w-4 h-4" /> Save Commission
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 border-b font-bold uppercase text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Broker &amp; RERA No</th>
                    <th className="py-3 px-4">Unit / Customer</th>
                    <th className="py-3 px-4 text-right">Booking Value</th>
                    <th className="py-3 px-4 text-right">Commission</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {commissions.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-slate-500">No broker commissions recorded yet.</td></tr>
                  ) : commissions.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4"><strong>{c.broker_name}</strong><div className="text-[11px] font-mono text-slate-500">{c.rera_agent_no || '-'}</div></td>
                      <td className="py-3 px-4">{c.unit_number} — {c.customer_name}</td>
                      <td className="py-3 px-4 text-right font-mono">₹{Number(c.booking_value).toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-teal-800">₹{Number(c.commission_amount).toLocaleString('en-IN')} ({c.commission_pct}%)</td>
                      <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">{c.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}