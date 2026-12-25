'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  FileArchive,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Trash2,
  X,
  Save,
  ShieldCheck,
} from 'lucide-react';

interface DmsRecord {
  id: string;
  doc_title: string;
  category: string;
  document_no: string;
  project_or_entity: string;
  issuing_authority: string;
  issue_date: string | null;
  expiry_date: string | null;
  file_url: string;
  status: string;
  remarks: string;
  created_at?: string;
}

const CATEGORIES = [
  'CAR / WC Insurance Policy',
  'Labour License / BOCW',
  'RERA Registration & Renewal',
  'GST / PAN / Corporate KYC',
  'ISO & Quality Certificates',
  'Land Deed & Development Agreement',
  'Bank Guarantee / EMD Copy',
  'Vehicle RC / Fitness / PUC',
];

function getExpiryStatus(expiryDate: string | null): {
  label: string;
  className: string;
  daysLeft: number | null;
} {
  if (!expiryDate) {
    return {
      label: 'Permanent / No Expiry',
      className: 'bg-slate-100 text-slate-700 border-slate-300',
      daysLeft: null,
    };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate);
  exp.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      label: `Expired (${Math.abs(diffDays)}d ago)`,
      className: 'bg-rose-50 text-rose-800 border-rose-300',
      daysLeft: diffDays,
    };
  }
  if (diffDays <= 30) {
    return {
      label: `Expiring in ${diffDays}d`,
      className: 'bg-amber-50 text-amber-800 border-amber-300',
      daysLeft: diffDays,
    };
  }
  return {
    label: `Valid (${diffDays}d left)`,
    className: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    daysLeft: diffDays,
  };
}

export default function DmsVaultPage() {
  const [docs, setDocs] = useState<DmsRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    doc_title: '',
    category: 'CAR / WC Insurance Policy',
    document_no: '',
    project_or_entity: 'Corporate Head Office',
    issuing_authority: '',
    issue_date: new Date().toISOString().split('T')[0],
    expiry_date: '',
    file_url: '',
    remarks: '',
  });

  const loadDocs = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('dms_compliance_vault')
      .select('*')
      .order('expiry_date', { ascending: true, nullsFirst: false });

    if (error) {
      setErrorMsg(error.message);
      setDocs([]);
    } else {
      setDocs((data || []) as DmsRecord[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    const { error } = await supabase.from('dms_compliance_vault').insert([
      {
        doc_title: form.doc_title.trim(),
        category: form.category,
        document_no: form.document_no.trim(),
        project_or_entity: form.project_or_entity.trim() || 'Corporate Head Office',
        issuing_authority: form.issuing_authority.trim(),
        issue_date: form.issue_date || null,
        expiry_date: form.expiry_date || null,
        file_url: form.file_url.trim(),
        remarks: form.remarks.trim(),
        status: 'ACTIVE',
      },
    ]);

    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setIsModalOpen(false);
    setForm({
      doc_title: '',
      category: 'CAR / WC Insurance Policy',
      document_no: '',
      project_or_entity: 'Corporate Head Office',
      issuing_authority: '',
      issue_date: new Date().toISOString().split('T')[0],
      expiry_date: '',
      file_url: '',
      remarks: '',
    });
    await loadDocs();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Kya aap is document record ko delete karna chahte hain?')) return;
    const { error } = await supabase.from('dms_compliance_vault').delete().eq('id', id);
    if (!error) {
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } else {
      setErrorMsg(error.message);
    }
  };

  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      const matchesCat = categoryFilter === 'ALL' || d.category === categoryFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        d.doc_title.toLowerCase().includes(q) ||
        d.document_no.toLowerCase().includes(q) ||
        d.project_or_entity.toLowerCase().includes(q) ||
        d.issuing_authority.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [docs, categoryFilter, searchQuery]);

  const expiringSoonCount = docs.filter((d) => {
    const st = getExpiryStatus(d.expiry_date);
    return st.daysLeft !== null && st.daysLeft >= 0 && st.daysLeft <= 30;
  }).length;

  const expiredCount = docs.filter((d) => {
    const st = getExpiryStatus(d.expiry_date);
    return st.daysLeft !== null && st.daysLeft < 0;
  }).length;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-700 p-3 text-white">
            <FileArchive className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 md:text-2xl">
              DMS &amp; Compliance Vault
            </h1>
            <p className="text-xs text-slate-500 md:text-sm">
              UNIVERSAL ENGICON PVT. LTD. — Insurance, Labour License, RERA, Agreements &amp; Expiry Alerts
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-800"
        >
          <Plus className="h-4 w-4" />
          Add Document / Policy
        </button>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Total Vault Documents</p>
          <p className="mt-1 text-2xl font-black text-slate-900">{docs.length}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-amber-800">
            <Clock className="h-3.5 w-3.5" /> Expiring Soon (≤ 30 Days)
          </p>
          <p className="mt-1 text-2xl font-black text-amber-700">{expiringSoonCount}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-rose-800">
            <AlertTriangle className="h-3.5 w-3.5" /> Expired (Action Needed)
          </p>
          <p className="mt-1 text-2xl font-black text-rose-700">{expiredCount}</p>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search title, policy/license no., site, or authority..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 font-bold uppercase text-slate-600">
                <th className="px-4 py-3">Document &amp; No.</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Project / Entity</th>
                <th className="px-4 py-3">Validity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">Loading documents...</td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-slate-500">
                    Abhi koi compliance document nahi hai. Naya add karne ke liye <strong>Add Document / Policy</strong> par click karein.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => {
                  const st = getExpiryStatus(doc.expiry_date);
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{doc.doc_title}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          No: {doc.document_no || '-'} {doc.issuing_authority ? `• ${doc.issuing_authority}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">{doc.category}</td>
                      <td className="px-4 py-3 text-slate-600">{doc.project_or_entity}</td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        <div>Issue: {doc.issue_date || '-'}</div>
                        <div>Expiry: {doc.expiry_date || 'Permanent'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${st.className}`}>
                          {st.daysLeft === null || st.daysLeft > 30 ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {doc.file_url && (
                            <a
                              href={doc.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                            >
                              View <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          <button
                            onClick={() => handleDelete(doc.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Document Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <ShieldCheck className="h-5 w-5 text-indigo-700" />
                Add Compliance Document
              </h2>
              <button onClick={() => setIsModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold uppercase text-slate-700">Document Title *</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. WC Policy - Patna Site 01"
                  value={form.doc_title}
                  onChange={(e) => setForm({ ...form, doc_title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Policy / License No.</label>
                  <input
                    type="text"
                    value={form.document_no}
                    onChange={(e) => setForm({ ...form, document_no: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Project / Entity</label>
                  <input
                    type="text"
                    value={form.project_or_entity}
                    onChange={(e) => setForm({ ...form, project_or_entity: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Issuing Authority</label>
                  <input
                    type="text"
                    placeholder="e.g. RERA Bihar / New India Assurance"
                    value={form.issuing_authority}
                    onChange={(e) => setForm({ ...form, issuing_authority: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Issue Date</label>
                  <input
                    type="date"
                    value={form.issue_date}
                    onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase text-slate-700">Expiry Date (Optional)</label>
                  <input
                    type="date"
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase text-slate-700">PDF / Google Drive Link</label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/..."
                  value={form.file_url}
                  onChange={(e) => setForm({ ...form, file_url: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold uppercase text-slate-700">Remarks</label>
                <textarea
                  rows={2}
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 font-bold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}