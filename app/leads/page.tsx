'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  AlertCircle,
  CalendarClock,
  Download,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';

/* ---------------- types & constants ---------------- */

type Stage = 'NEW' | 'CONTACTED' | 'SITE_VISIT' | 'NEGOTIATION' | 'BOOKED' | 'LOST';

interface Lead {
  id: string;
  lead_no: string;
  name: string;
  phone: string;
  email: string | null;
  source: string;
  project_name: string | null;
  requirement: string | null;
  budget: string | null;
  stage: Stage;
  owner_email: string | null;
  owner_name: string | null;
  next_follow_up: string | null;
  lost_reason: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string | null;
}

interface Activity {
  id: string;
  lead_id: string;
  activity_type: string;
  note: string;
  done_by: string | null;
  created_at: string;
}

const STAGES: { key: Stage; label: string; cls: string }[] = [
  { key: 'NEW', label: 'New', cls: 'bg-slate-100 text-slate-700' },
  { key: 'CONTACTED', label: 'Contacted', cls: 'bg-sky-100 text-sky-800' },
  { key: 'SITE_VISIT', label: 'Site Visit', cls: 'bg-orange-100 text-orange-800' },
  { key: 'NEGOTIATION', label: 'Negotiation', cls: 'bg-amber-100 text-amber-800' },
  { key: 'BOOKED', label: 'Booked', cls: 'bg-emerald-100 text-emerald-800' },
  { key: 'LOST', label: 'Lost', cls: 'bg-red-100 text-red-800' },
];

const SOURCES = [
  'Walk-in',
  'Website',
  'Phone Call',
  'Channel Partner',
  '99acres',
  'MagicBricks',
  'Housing.com',
  'Facebook / Instagram',
  'Referral',
  'Hoarding / Newspaper',
  'Other',
];

const ACTIVITY_TYPES = ['Call', 'WhatsApp', 'Site Visit', 'Office Meeting', 'Email', 'Note'];

const stageInfo = (k: string) => STAGES.find((s) => s.key === k) || STAGES[0];

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const fmtDate = (s?: string | null) => {
  if (!s) return '—';
  const d = new Date(s.length <= 10 ? `${s}T00:00:00` : s);
  return isNaN(d.getTime())
    ? s
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const isOpen = (l: Lead) => l.stage !== 'BOOKED' && l.stage !== 'LOST';

function followState(l: Lead): 'overdue' | 'today' | '' {
  if (!l.next_follow_up || !isOpen(l)) return '';
  const t = todayStr();
  if (l.next_follow_up < t) return 'overdue';
  if (l.next_follow_up === t) return 'today';
  return '';
}

const emptyForm = {
  name: '',
  phone: '',
  email: '',
  source: 'Walk-in',
  project_name: '',
  requirement: '',
  budget: '',
  stage: 'NEW' as Stage,
  next_follow_up: todayStr(),
  notes: '',
  lost_reason: '',
};

/* ---------------- page ---------------- */

export default function LeadsCrmPage() {
  const [me, setMe] = useState<{ email: string; name: string; role: string } | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [stageFilter, setStageFilter] = useState<'OPEN' | 'ALL' | 'DUE' | Stage>('OPEN');
  const [mineOnly, setMineOnly] = useState(false);

  const [editing, setEditing] = useState<Lead | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  const [activities, setActivities] = useState<Activity[]>([]);
  const [actType, setActType] = useState('Call');
  const [actNote, setActNote] = useState('');
  const [actNext, setActNext] = useState('');

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [{ data, error }, { data: proj }] = await Promise.all([
      supabase.from('crm_leads').select('*').order('created_at', { ascending: false }).limit(2000),
      supabase.from('projects').select('name').order('name'),
    ]);
    if (error) {
      setErrorMsg(
        error.message.includes('crm_leads')
          ? 'Leads table abhi database mein nahi bani hai. Supabase SQL Editor mein "supabase-setup.sql" chalayein.'
          : error.message
      );
    } else {
      setLeads((data || []) as Lead[]);
    }
    setProjects(
      Array.from(new Set(((proj || []) as { name: string }[]).map((p) => p.name).filter(Boolean)))
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    fetch('/api/auth/session')
      .then((r) => r.json())
      .then((d) => d?.success && setMe({ email: d.email, name: d.name, role: d.role }))
      .catch(() => {});
    load();
  }, [load]);

  /* ---------- derived ---------- */
  const visible = useMemo(() => {
    let L = leads.slice();
    if (stageFilter === 'OPEN') L = L.filter(isOpen);
    else if (stageFilter === 'DUE') L = L.filter((l) => followState(l));
    else if (stageFilter !== 'ALL') L = L.filter((l) => l.stage === stageFilter);
    if (mineOnly && me) L = L.filter((l) => l.owner_email === me.email);
    if (q.trim()) {
      const s = q.toLowerCase();
      L = L.filter((l) =>
        [l.lead_no, l.name, l.phone, l.email, l.project_name, l.requirement, l.source]
          .join(' ')
          .toLowerCase()
          .includes(s)
      );
    }
    const rank = (l: Lead) => (followState(l) === 'overdue' ? 0 : followState(l) === 'today' ? 1 : 2);
    return L.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.next_follow_up || '9').localeCompare(b.next_follow_up || '9') ||
        b.created_at.localeCompare(a.created_at)
    );
  }, [leads, stageFilter, mineOnly, me, q]);

  const kpi = useMemo(() => {
    const open = leads.filter(isOpen);
    const month = todayStr().slice(0, 7);
    return {
      open: open.length,
      overdue: open.filter((l) => followState(l) === 'overdue').length,
      today: open.filter((l) => followState(l) === 'today').length,
      visits: leads.filter((l) => l.stage === 'SITE_VISIT').length,
      bookedMonth: leads.filter((l) => l.stage === 'BOOKED' && (l.updated_at || '').slice(0, 7) === month).length,
    };
  }, [leads]);

  const bySource = useMemo(() => {
    const m: Record<string, number> = {};
    leads.forEach((l) => (m[l.source || 'Other'] = (m[l.source || 'Other'] || 0) + 1));
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [leads]);

  /* ---------- actions ---------- */
  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, next_follow_up: todayStr() });
    setActivities([]);
    setShowForm(true);
  };

  const openLead = async (l: Lead) => {
    setEditing(l);
    setForm({
      name: l.name,
      phone: l.phone,
      email: l.email || '',
      source: l.source || 'Walk-in',
      project_name: l.project_name || '',
      requirement: l.requirement || '',
      budget: l.budget || '',
      stage: l.stage,
      next_follow_up: l.next_follow_up || '',
      notes: l.notes || '',
      lost_reason: l.lost_reason || '',
    });
    setActNote('');
    setActNext('');
    setShowForm(true);
    const { data } = await supabase
      .from('crm_lead_activities')
      .select('*')
      .eq('lead_id', l.id)
      .order('created_at', { ascending: false });
    setActivities((data || []) as Activity[]);
  };

  const saveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = form.phone.replace(/[^0-9+]/g, '');
    if (!form.name.trim() || phone.length < 10) {
      setErrorMsg('Naam aur sahi mobile number (10 digit) zaroori hai.');
      return;
    }
    if (form.stage === 'LOST' && !form.lost_reason.trim()) {
      setErrorMsg('Lead "Lost" karne ke liye reason likhein.');
      return;
    }
    if (!editing) {
      const dup = leads.find((l) => l.phone.replace(/[^0-9]/g, '').slice(-10) === phone.slice(-10));
      if (dup && !window.confirm(`Ye number pehle se lead ${dup.lead_no} (${dup.name}) mein hai. Phir bhi nayi lead banayein?`)) {
        return;
      }
    }
    setSaving(true);
    setErrorMsg(null);
    const payload = {
      name: form.name.trim(),
      phone,
      email: form.email.trim() || null,
      source: form.source,
      project_name: form.project_name || null,
      requirement: form.requirement.trim() || null,
      budget: form.budget.trim() || null,
      stage: form.stage,
      next_follow_up: isOpenStage(form.stage) ? form.next_follow_up || null : null,
      notes: form.notes.trim() || null,
      lost_reason: form.stage === 'LOST' ? form.lost_reason.trim() : null,
      updated_at: new Date().toISOString(),
    };
    const res = editing
      ? await supabase.from('crm_leads').update(payload).eq('id', editing.id)
      : await supabase.from('crm_leads').insert({
          ...payload,
          lead_no: `LD-${todayStr().slice(2).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
          owner_email: me?.email || null,
          owner_name: me?.name || null,
          created_by: me?.email || null,
        });
    setSaving(false);
    if (res.error) {
      setErrorMsg(res.error.message);
      return;
    }
    if (editing && editing.stage !== form.stage) {
      await supabase.from('crm_lead_activities').insert({
        lead_id: editing.id,
        activity_type: 'Stage change',
        note: `${stageInfo(editing.stage).label} → ${stageInfo(form.stage).label}`,
        done_by: me?.name || me?.email || null,
      });
    }
    setShowForm(false);
    flash(editing ? 'Lead update ho gayi' : 'Nayi lead add ho gayi');
    load();
  };

  const logActivity = async () => {
    if (!editing || !actNote.trim()) return;
    const { error } = await supabase.from('crm_lead_activities').insert({
      lead_id: editing.id,
      activity_type: actType,
      note: actNote.trim(),
      done_by: me?.name || me?.email || null,
    });
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    const upd: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (actNext) upd.next_follow_up = actNext;
    if (editing.stage === 'NEW') upd.stage = actType === 'Site Visit' ? 'SITE_VISIT' : 'CONTACTED';
    else if (actType === 'Site Visit' && editing.stage === 'CONTACTED') upd.stage = 'SITE_VISIT';
    await supabase.from('crm_leads').update(upd).eq('id', editing.id);
    setActNote('');
    setActNext('');
    flash('Follow-up save ho gaya');
    await load();
    const fresh = (await supabase.from('crm_leads').select('*').eq('id', editing.id).maybeSingle()).data as Lead | null;
    if (fresh) openLead(fresh);
  };

  const exportCsv = () => {
    const cols: (keyof Lead)[] = [
      'lead_no', 'name', 'phone', 'email', 'source', 'project_name', 'requirement',
      'budget', 'stage', 'owner_name', 'next_follow_up', 'lost_reason', 'created_at',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...visible.map((l) => cols.map((c) => esc(l[c])).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `UEPL-Leads-${todayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ---------- render ---------- */
  return (
    <div className="p-4 md:p-6 space-y-5 max-w-[1400px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-600">Real Estate · Sales</p>
          <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">Leads &amp; CRM</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={load} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold border border-slate-300 rounded-lg bg-white hover:bg-slate-50">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold border border-slate-300 rounded-lg bg-white hover:bg-slate-50">
            <Download className="w-4 h-4" /> Export (Excel)
          </button>
          <button onClick={openNew} className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg">
            <Plus className="w-4 h-4" /> Add Lead
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-800 px-3 py-2.5 rounded-lg text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="flex-1">{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { l: 'Open leads', v: kpi.open, s: 'Booked / Lost chhod kar' },
          { l: 'Follow-up overdue', v: kpi.overdue, s: 'Date nikal gayi', red: kpi.overdue > 0 },
          { l: 'Follow-up today', v: kpi.today, s: 'Aaj call karni hai' },
          { l: 'At site-visit stage', v: kpi.visits, s: 'Visit ho chuka / tay' },
          { l: 'Booked this month', v: kpi.bookedMonth, s: 'Lead → booking' },
        ].map((k) => (
          <div key={k.l} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">{k.l}</p>
            <p className={`text-2xl font-bold font-mono ${k.red ? 'text-red-700' : 'text-slate-900'}`}>{k.v}</p>
            <p className="text-[11px] text-slate-500">{k.s}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Naam, phone, project, requirement se search…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          />
        </div>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as typeof stageFilter)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
        >
          <option value="OPEN">All open</option>
          <option value="DUE">Follow-up due (today + overdue)</option>
          <option value="ALL">All incl. closed</option>
          {STAGES.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 px-2">
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
          Sirf meri leads
        </label>
      </div>

      <div className="grid lg:grid-cols-[1fr_260px] gap-4 items-start">
        {/* Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200">
                <th className="px-3 py-2.5">Lead</th>
                <th className="px-3 py-2.5">Phone</th>
                <th className="px-3 py-2.5">Project / Requirement</th>
                <th className="px-3 py-2.5">Source</th>
                <th className="px-3 py-2.5">Stage</th>
                <th className="px-3 py-2.5">Owner</th>
                <th className="px-3 py-2.5">Next follow-up</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-3 py-10 text-center text-slate-500">Loading…</td></tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center text-slate-500">
                    {leads.length ? 'In filters mein koi lead nahi.' : 'Abhi koi lead nahi hai. "Add Lead" se pehli enquiry daalein.'}
                  </td>
                </tr>
              ) : (
                visible.map((l) => {
                  const fs = followState(l);
                  const st = stageInfo(l.stage);
                  return (
                    <tr key={l.id} onClick={() => openLead(l)} className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer">
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{l.name}</p>
                        <p className="text-[11px] font-mono text-slate-500">{l.lead_no}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        <a href={`tel:${l.phone}`} onClick={(e) => e.stopPropagation()} className="text-sky-700 hover:underline">{l.phone}</a>
                      </td>
                      <td className="px-3 py-2.5">
                        {l.project_name || '—'}
                        {l.requirement && <span className="text-slate-500"> · {l.requirement}</span>}
                        {l.budget && <span className="text-slate-500"> · {l.budget}</span>}
                      </td>
                      <td className="px-3 py-2.5">{l.source}</td>
                      <td className="px-3 py-2.5"><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${st.cls}`}>{st.label}</span></td>
                      <td className="px-3 py-2.5">{l.owner_name || '—'}</td>
                      <td className={`px-3 py-2.5 whitespace-nowrap ${fs === 'overdue' ? 'text-red-700 font-bold' : fs === 'today' ? 'text-emerald-700 font-bold' : ''}`}>
                        {isOpen(l) ? fmtDate(l.next_follow_up) : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          <p className="px-3 py-2 text-xs text-slate-500">{visible.length} lead(s) dikh rahi hain</p>
        </div>

        {/* Side: pipeline + sources */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h2 className="text-sm font-bold mb-3 flex items-center gap-2"><Users className="w-4 h-4" /> Pipeline</h2>
            {STAGES.map((s) => {
              const n = leads.filter((l) => l.stage === s.key).length;
              const max = Math.max(1, ...STAGES.map((x) => leads.filter((l) => l.stage === x.key).length));
              return (
                <button key={s.key} onClick={() => setStageFilter(s.key)} className="w-full flex items-center gap-2 text-xs mb-2 text-left">
                  <span className="w-24 text-slate-600">{s.label}</span>
                  <span className="flex-1 h-2 bg-slate-100 rounded"><span className="block h-2 bg-indigo-700 rounded" style={{ width: `${(n / max) * 100}%` }} /></span>
                  <span className="w-8 text-right font-mono">{n}</span>
                </button>
              );
            })}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h2 className="text-sm font-bold mb-3">Leads kahan se aa rahi hain</h2>
            {bySource.length === 0 ? (
              <p className="text-xs text-slate-500">Abhi data nahi</p>
            ) : (
              bySource.map(([k, n]) => (
                <div key={k} className="flex justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                  <span>{k}</span><span className="font-mono">{n}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg z-50">{toast}</div>
      )}

      {/* Add / edit modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl my-6">
            <div className="flex items-start justify-between p-5 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-extrabold">{editing ? editing.name : 'Nayi Lead'}</h2>
                {editing && (
                  <p className="text-xs text-slate-500 font-mono">
                    {editing.lead_no} · added {fmtDate(editing.created_at)} by {editing.owner_name || '—'}
                  </p>
                )}
              </div>
              <button onClick={() => setShowForm(false)} className="p-2 border border-slate-200 rounded-lg" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={saveLead} className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <Field label="Customer name *"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inp} /></Field>
              <Field label="Mobile *"><input required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inp} /></Field>
              <Field label="Email"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inp} /></Field>
              <Field label="Source">
                <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className={inp}>
                  {SOURCES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Project">
                <select value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} className={inp}>
                  <option value="">— Not decided —</option>
                  {projects.map((p) => <option key={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="Requirement (e.g. 3BHK, 1400 sqft)"><input value={form.requirement} onChange={(e) => setForm({ ...form, requirement: e.target.value })} className={inp} /></Field>
              <Field label="Budget"><input value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} placeholder="e.g. 60–70 L" className={inp} /></Field>
              <Field label="Stage">
                <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as Stage })} className={inp}>
                  {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </Field>
              {isOpenStage(form.stage) && (
                <Field label="Next follow-up date"><input type="date" value={form.next_follow_up} onChange={(e) => setForm({ ...form, next_follow_up: e.target.value })} className={inp} /></Field>
              )}
              {form.stage === 'LOST' && (
                <Field label="Lost reason *"><input value={form.lost_reason} onChange={(e) => setForm({ ...form, lost_reason: e.target.value })} placeholder="Budget, location, bought elsewhere…" className={inp} /></Field>
              )}
              <div className="md:col-span-2">
                <Field label="Notes"><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inp} /></Field>
              </div>
              {form.stage === 'BOOKED' && (
                <div className="md:col-span-2 text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg p-3">
                  Booking ke liye unit allot karein aur receipt banayein:{' '}
                  <Link href="/sales" className="font-bold underline">Unit Matrix &amp; CLP Sales</Link>
                </div>
              )}
              <div className="md:col-span-2 flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-300 rounded-lg font-semibold">Cancel</button>
                <button disabled={saving} className="px-5 py-2 bg-indigo-900 text-white font-bold rounded-lg disabled:opacity-50">{saving ? 'Saving…' : editing ? 'Save changes' : 'Add lead'}</button>
              </div>
            </form>

            {editing && (
              <div className="p-5 border-t border-slate-200 space-y-3">
                <h3 className="text-sm font-bold flex items-center gap-2"><CalendarClock className="w-4 h-4" /> Follow-up log</h3>
                <div className="grid grid-cols-1 md:grid-cols-[140px_1fr_160px_auto] gap-2">
                  <select value={actType} onChange={(e) => setActType(e.target.value)} className={inp}>
                    {ACTIVITY_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <input value={actNote} onChange={(e) => setActNote(e.target.value)} placeholder="Kya baat hui?" className={inp} />
                  <input type="date" value={actNext} onChange={(e) => setActNext(e.target.value)} title="Agla follow-up" className={inp} />
                  <button type="button" onClick={logActivity} disabled={!actNote.trim()} className="px-4 py-2 bg-amber-500 text-slate-950 font-bold rounded-lg disabled:opacity-40">Save</button>
                </div>
                <div className="flex gap-2">
                  <a href={`tel:${editing.phone}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg"><Phone className="w-3.5 h-3.5" /> Call</a>
                  <a href={`https://wa.me/${editing.phone.replace(/[^0-9]/g, '').replace(/^(\d{10})$/, '91$1')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg"><MessageSquare className="w-3.5 h-3.5" /> WhatsApp</a>
                </div>
                {activities.length === 0 ? (
                  <p className="text-xs text-slate-500">Abhi koi follow-up record nahi.</p>
                ) : (
                  <ul className="space-y-2 max-h-64 overflow-y-auto">
                    {activities.map((a) => (
                      <li key={a.id} className="text-sm border-l-2 border-indigo-700 pl-3">
                        <p><b>{a.activity_type}</b> — {a.note}</p>
                        <p className="text-[11px] text-slate-500">{fmtDate(a.created_at)} · {a.done_by || '—'}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function isOpenStage(s: Stage) {
  return s !== 'BOOKED' && s !== 'LOST';
}

const inp = 'w-full px-3 py-2 border border-slate-300 rounded-lg bg-white';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-bold uppercase text-slate-600">{label}</span>
      {children}
    </label>
  );
}
