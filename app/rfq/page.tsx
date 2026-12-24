'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Trash2,
  X,
  CheckCircle2,
  Users,
} from 'lucide-react';

interface RfqHeader {
  id: string;
  rfq_no: string;
  rfq_date: string;
  mr_ref_no: string | null;
  project_site: string;
  wbs_code: string | null;
  material_name: string;
  uom: string;
  required_qty: number;
  due_date: string;
  status: string;
  awarded_vendor: string | null;
  awarded_rate: number | null;
  remarks: string | null;
}

interface RfqQuote {
  id: string;
  rfq_id: string;
  vendor_name: string;
  vendor_contact: string | null;
  quoted_rate: number;
  gst_percent: number;
  freight_charges: number;
  payment_terms: string | null;
  delivery_days: number | null;
  landed_total: number;
  is_selected: boolean;
  remarks: string | null;
}

interface ProjectOption {
  id: string;
  name: string;
  code?: string;
}

interface MrItemOption {
  material_name: string;
  qty?: number;
  uom?: string;
}

interface MrOption {
  id: string;
  mr_no: string;
  project_name?: string;
  wbs_code?: string;
  items: MrItemOption[];
}

const getNextRfqNo = (existingRfqs: RfqHeader[]): string => {
  const year = new Date().getFullYear();
  const prefix = `RFQ-${year}-`;
  let maxSeq = 0;

  existingRfqs.forEach((r) => {
    if (r.rfq_no && r.rfq_no.toUpperCase().startsWith(prefix)) {
      const numPart = parseInt(r.rfq_no.slice(prefix.length), 10);
      if (!Number.isNaN(numPart) && numPart > maxSeq) {
        maxSeq = numPart;
      }
    }
  });

  const next = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}${next}`;
};

const INITIAL_RFQ = {
  rfq_no: '',
  rfq_date: new Date().toISOString().split('T')[0],
  mr_ref_no: '',
  project_site: '',
  wbs_code: '',
  material_name: '',
  uom: 'BAG',
  required_qty: '',
  due_date: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
  remarks: '',
};

const INITIAL_QUOTE = {
  vendor_name: '',
  vendor_contact: '',
  quoted_rate: '',
  gst_percent: '18',
  freight_charges: '0',
  payment_terms: '30 Days Credit',
  delivery_days: '3',
  remarks: '',
};

const formatINR = (val: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);

export default function RfqPage() {
  const supabase = createClient();

  const [rfqs, setRfqs] = useState<RfqHeader[]>([]);
  const [quotes, setQuotes] = useState<RfqQuote[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [mrs, setMrs] = useState<MrOption[]>([]);
  const [mrMaterials, setMrMaterials] = useState<MrItemOption[]>([]);
  const [selectedRfq, setSelectedRfq] = useState<RfqHeader | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showRfqModal, setShowRfqModal] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [rfqForm, setRfqForm] = useState(INITIAL_RFQ);
  const [quoteForm, setQuoteForm] = useState(INITIAL_QUOTE);
  const [errorMsg, setErrorMsg] = useState('');

  const loadMasterDropdowns = async () => {
    // 1. Load Projects dropdown
    try {
      const { data: projData } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false });

      if (projData && Array.isArray(projData)) {
        const mapped: ProjectOption[] = projData
          .map((p: Record<string, unknown>) => ({
            id: String(p.id ?? ''),
            name: String(p.project_name ?? p.name ?? p.title ?? '').trim(),
            code: p.project_code ? String(p.project_code) : undefined,
          }))
          .filter((p) => p.name.length > 0);
        setProjects(mapped);
      }
    } catch {
      // ignore if table differs
    }

    // 2. Load Material Requests (MR) + their intended items
    try {
      const { data: mrData } = await supabase
        .from('material_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (mrData && Array.isArray(mrData)) {
        let childItems: Record<string, unknown>[] = [];
        try {
          const { data: itemRows } = await supabase
            .from('material_request_items')
            .select('*');
          if (itemRows && Array.isArray(itemRows)) {
            childItems = itemRows as Record<string, unknown>[];
          }
        } catch {
          // ignore if single-table MR schema
        }

        const mappedMr: MrOption[] = mrData
          .map((m: Record<string, unknown>) => {
            const mrId = String(m.id ?? '');
            const mrNo = String(
              m.mr_no ?? m.mr_number ?? m.request_no ?? ''
            ).trim();

            const items: MrItemOption[] = [];

            const linkedRows = childItems.filter(
              (c) =>
                (c.mr_id && String(c.mr_id) === mrId) ||
                (c.material_request_id &&
                  String(c.material_request_id) === mrId) ||
                (c.mr_no && String(c.mr_no) === mrNo)
            );
            linkedRows.forEach((c) => {
              const name = String(
                c.material_name ?? c.item_name ?? c.description ?? ''
              ).trim();
              if (name) {
                items.push({
                  material_name: name,
                  qty:
                    Number(c.required_qty ?? c.quantity ?? c.qty ?? 0) ||
                    undefined,
                  uom: c.uom
                    ? String(c.uom)
                    : c.unit
                    ? String(c.unit)
                    : undefined,
                });
              }
            });

            if (Array.isArray(m.items)) {
              (m.items as Record<string, unknown>[]).forEach((it) => {
                const name = String(
                  it.material_name ?? it.item_name ?? it.name ?? ''
                ).trim();
                if (name) {
                  items.push({
                    material_name: name,
                    qty:
                      Number(it.required_qty ?? it.quantity ?? it.qty ?? 0) ||
                      undefined,
                    uom: it.uom
                      ? String(it.uom)
                      : it.unit
                      ? String(it.unit)
                      : undefined,
                  });
                }
              });
            }

            const directName = String(
              m.material_name ?? m.item_name ?? m.description ?? ''
            ).trim();
            if (directName && items.length === 0) {
              items.push({
                material_name: directName,
                qty:
                  Number(m.required_qty ?? m.quantity ?? m.qty ?? 0) ||
                  undefined,
                uom: m.uom
                  ? String(m.uom)
                  : m.unit
                  ? String(m.unit)
                  : undefined,
              });
            }

            return {
              id: mrId,
              mr_no: mrNo,
              project_name: m.project_site
                ? String(m.project_site)
                : m.project_name
                ? String(m.project_name)
                : undefined,
              wbs_code: m.wbs_code ? String(m.wbs_code) : undefined,
              items,
            };
          })
          .filter((m) => m.mr_no.length > 0);

        setMrs(mappedMr);
      }
    } catch {
      // ignore if table differs
    }
  };

  const loadRfqs = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('rfq_headers')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setErrorMsg(error.message);
    else {
      const list = (data as RfqHeader[]) || [];
      setRfqs(list);
      if (selectedRfq) {
        const updated = list.find((r) => r.id === selectedRfq.id) || null;
        setSelectedRfq(updated);
      }
    }
    setLoading(false);
  };

  const loadQuotes = async (rfqId: string) => {
    const { data, error } = await supabase
      .from('rfq_quotes')
      .select('*')
      .eq('rfq_id', rfqId)
      .order('landed_total', { ascending: true });
    if (error) setErrorMsg(error.message);
    else setQuotes((data as RfqQuote[]) || []);
  };

  useEffect(() => {
    loadRfqs();
    loadMasterDropdowns();
  }, []);

  useEffect(() => {
    if (selectedRfq) loadQuotes(selectedRfq.id);
    else setQuotes([]);
  }, [selectedRfq?.id]);

  const handleOpenCreateModal = () => {
    loadMasterDropdowns();
    setMrMaterials([]);
    setRfqForm({
      ...INITIAL_RFQ,
      rfq_no: getNextRfqNo(rfqs),
      rfq_date: new Date().toISOString().split('T')[0],
      due_date: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    });
    setShowRfqModal(true);
  };

  const handleMrSelect = (mrNo: string) => {
    const found = mrs.find((m) => m.mr_no === mrNo);
    const items = found?.items || [];
    setMrMaterials(items);

    const firstItem = items.length === 1 ? items[0] : null;

    setRfqForm((prev) => ({
      ...prev,
      mr_ref_no: mrNo,
      project_site: found?.project_name || prev.project_site,
      wbs_code: found?.wbs_code || prev.wbs_code,
      material_name: firstItem?.material_name || '',
      required_qty: firstItem?.qty ? String(firstItem.qty) : '',
      uom: firstItem?.uom || prev.uom,
    }));
  };

  const handleMaterialSelect = (matName: string) => {
    const found = mrMaterials.find((m) => m.material_name === matName);
    setRfqForm((prev) => ({
      ...prev,
      material_name: matName,
      required_qty: found?.qty ? String(found.qty) : prev.required_qty,
      uom: found?.uom || prev.uom,
    }));
  };

  const handleCreateRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const autoRfqNo = rfqForm.rfq_no.trim().toUpperCase() || getNextRfqNo(rfqs);

    const { error } = await supabase.from('rfq_headers').insert([
      {
        rfq_no: autoRfqNo,
        rfq_date: rfqForm.rfq_date,
        mr_ref_no: rfqForm.mr_ref_no.trim().toUpperCase() || null,
        project_site: rfqForm.project_site.trim(),
        wbs_code: rfqForm.wbs_code.trim().toUpperCase() || null,
        material_name: rfqForm.material_name.trim(),
        uom: rfqForm.uom.trim().toUpperCase() || 'NOS',
        required_qty: parseFloat(rfqForm.required_qty) || 0,
        due_date: rfqForm.due_date,
        status: 'OPEN',
        remarks: rfqForm.remarks.trim() || null,
      },
    ]);
    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setShowRfqModal(false);
    setRfqForm(INITIAL_RFQ);
    setMrMaterials([]);
    loadRfqs();
  };

  const handleAddQuote = async (e: React.FormEvent) => {
    if (!selectedRfq) return;
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const rate = parseFloat(quoteForm.quoted_rate) || 0;
    const gst = parseFloat(quoteForm.gst_percent) || 0;
    const freight = parseFloat(quoteForm.freight_charges) || 0;
    const qty = Number(selectedRfq.required_qty || 0);
    const basic = rate * qty;
    const landedTotal = basic + (basic * gst) / 100 + freight;

    const { error } = await supabase.from('rfq_quotes').insert([
      {
        rfq_id: selectedRfq.id,
        vendor_name: quoteForm.vendor_name.trim(),
        vendor_contact: quoteForm.vendor_contact.trim() || null,
        quoted_rate: rate,
        gst_percent: gst,
        freight_charges: freight,
        payment_terms: quoteForm.payment_terms.trim() || null,
        delivery_days: parseInt(quoteForm.delivery_days, 10) || null,
        landed_total: Math.round(landedTotal * 100) / 100,
        is_selected: false,
        remarks: quoteForm.remarks.trim() || null,
      },
    ]);
    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    if (selectedRfq.status === 'OPEN') {
      await supabase
        .from('rfq_headers')
        .update({ status: 'EVALUATION' })
        .eq('id', selectedRfq.id);
    }

    setShowQuoteModal(false);
    setQuoteForm(INITIAL_QUOTE);
    await loadRfqs();
    await loadQuotes(selectedRfq.id);
  };

  const handleAwardVendor = async (quote: RfqQuote) => {
    if (!selectedRfq) return;
    if (
      !confirm(
        `Award this RFQ to "${quote.vendor_name}" at ${formatINR(
          quote.quoted_rate
        )} / ${selectedRfq.uom}?`
      )
    ) {
      return;
    }
    await supabase
      .from('rfq_quotes')
      .update({ is_selected: false })
      .eq('rfq_id', selectedRfq.id);
    await supabase
      .from('rfq_quotes')
      .update({ is_selected: true })
      .eq('id', quote.id);
    await supabase
      .from('rfq_headers')
      .update({
        status: 'AWARDED',
        awarded_vendor: quote.vendor_name,
        awarded_rate: quote.quoted_rate,
      })
      .eq('id', selectedRfq.id);

    await loadRfqs();
    await loadQuotes(selectedRfq.id);
  };

  const handleDeleteRfq = async (id: string) => {
    if (!confirm('Delete this RFQ and all its vendor quotes?')) return;
    await supabase.from('rfq_headers').delete().eq('id', id);
    if (selectedRfq?.id === id) setSelectedRfq(null);
    loadRfqs();
  };

  const handleDeleteQuote = async (id: string) => {
    if (!selectedRfq || !confirm('Remove this vendor quote?')) return;
    await supabase.from('rfq_quotes').delete().eq('id', id);
    loadQuotes(selectedRfq.id);
  };

  const l1Total =
    quotes.length > 0
      ? Math.min(...quotes.map((q) => Number(q.landed_total)))
      : null;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              RFQ &amp; Comparative Statement (SAP MM)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Invite vendor quotations against MR, compare landed cost (Rate + GST + Freight), and award L1 before issuing PO.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              loadRfqs();
              loadMasterDropdowns();
            }}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Create RFQ
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* RFQ List Table */}
      <div className="mb-6 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-900 text-left text-xs font-semibold uppercase tracking-wider text-white">
              <tr>
                <th className="px-4 py-3">RFQ No / MR</th>
                <th className="px-4 py-3">Site / WBS</th>
                <th className="px-4 py-3">Material &amp; Qty</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Awarded Vendor</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading RFQs...
                  </td>
                </tr>
              ) : rfqs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No RFQs created yet. Click <strong>&ldquo;Create RFQ&rdquo;</strong> to start inviting vendor quotes.
                  </td>
                </tr>
              ) : (
                rfqs.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedRfq(r)}
                    className={`cursor-pointer hover:bg-indigo-50/40 ${
                      selectedRfq?.id === r.id ? 'bg-indigo-50' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{r.rfq_no}</div>
                      <div className="text-xs text-slate-500">MR: {r.mr_ref_no || '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{r.project_site}</div>
                      <div className="font-mono text-xs text-slate-500">{r.wbs_code || '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.material_name}</div>
                      <div className="text-xs font-semibold text-blue-700">
                        {r.required_qty} {r.uom}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.due_date}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                          r.status === 'AWARDED'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : r.status === 'EVALUATION'
                            ? 'border-blue-300 bg-blue-50 text-blue-700'
                            : 'border-amber-300 bg-amber-50 text-amber-700'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-emerald-700">
                      {r.awarded_vendor
                        ? `${r.awarded_vendor} (${formatINR(r.awarded_rate || 0)})`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleDeleteRfq(r.id)}
                        className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Comparative Statement Panel */}
      {selectedRfq && (
        <div className="overflow-hidden rounded-lg border border-indigo-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-indigo-100 bg-indigo-50/70 px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-800" />
                <h2 className="text-base font-bold text-indigo-950">
                  Comparative Statement — {selectedRfq.rfq_no} ({selectedRfq.material_name})
                </h2>
              </div>
              <p className="text-xs text-indigo-800">
                Required Qty: <strong>{selectedRfq.required_qty} {selectedRfq.uom}</strong> • Site: {selectedRfq.project_site}
              </p>
            </div>
            <button
              onClick={() => setShowQuoteModal(true)}
              className="inline-flex items-center gap-2 rounded-md bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
            >
              <Plus className="h-4 w-4" />
              Add Vendor Quote
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-800 text-left text-xs font-semibold uppercase text-white">
                <tr>
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3 text-right">Rate / {selectedRfq.uom}</th>
                  <th className="px-4 py-3 text-right">GST %</th>
                  <th className="px-4 py-3 text-right">Freight (₹)</th>
                  <th className="px-4 py-3 text-right">Landed Total (₹)</th>
                  <th className="px-4 py-3">Terms / Days</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {quotes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      No vendor quotes added yet for this RFQ.
                    </td>
                  </tr>
                ) : (
                  quotes.map((q) => {
                    const isL1 = l1Total !== null && Number(q.landed_total) === l1Total;
                    return (
                      <tr
                        key={q.id}
                        className={q.is_selected ? 'bg-emerald-50' : isL1 ? 'bg-blue-50/40' : ''}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 font-semibold text-slate-900">
                            <span>{q.vendor_name}</span>
                            {isL1 && (
                              <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                L1
                              </span>
                            )}
                            {q.is_selected && (
                              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                AWARDED
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">{q.vendor_contact || ''}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium">{formatINR(q.quoted_rate)}</td>
                        <td className="px-4 py-3 text-right text-xs">{q.gst_percent}%</td>
                        <td className="px-4 py-3 text-right text-xs">{formatINR(q.freight_charges)}</td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {formatINR(q.landed_total)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {q.payment_terms || '—'} {q.delivery_days ? `• ${q.delivery_days}d` : ''}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {!q.is_selected && (
                              <button
                                onClick={() => handleAwardVendor(q)}
                                className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Award
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteQuote(q.id)}
                              className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
      )}

      {/* Create RFQ Modal */}
      {showRfqModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Create Request for Quotation (RFQ)</h2>
              <button onClick={() => setShowRfqModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRfq} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    RFQ No (Auto-Generated)
                  </label>
                  <input
                    readOnly
                    value={rfqForm.rfq_no}
                    className="w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-bold text-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Select MR No *
                  </label>
                  <select
                    required
                    value={rfqForm.mr_ref_no}
                    onChange={(e) => handleMrSelect(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">-- Select MR No --</option>
                    {mrs.map((m) => (
                      <option key={m.id || m.mr_no} value={m.mr_no}>
                        {m.mr_no} {m.project_name ? `— ${m.project_name}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Project / Site *
                  </label>
                  <select
                    required
                    value={rfqForm.project_site}
                    onChange={(e) => setRfqForm({ ...rfqForm, project_site: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">-- Select Project / Site --</option>
                    {projects.map((p) => (
                      <option key={p.id || p.name} value={p.name}>
                        {p.code ? `${p.code} — ${p.name}` : p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    WBS Code
                  </label>
                  <input
                    placeholder="PRJ-01.01"
                    value={rfqForm.wbs_code}
                    onChange={(e) => setRfqForm({ ...rfqForm, wbs_code: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Material Description (from selected MR) *
                </label>
                <select
                  required
                  disabled={!rfqForm.mr_ref_no}
                  value={rfqForm.material_name}
                  onChange={(e) => handleMaterialSelect(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500 focus:border-slate-900 focus:outline-none"
                >
                  {!rfqForm.mr_ref_no ? (
                    <option value="">-- Pehle MR No select karein --</option>
                  ) : mrMaterials.length === 0 ? (
                    <option value="">-- Is MR mein koi material nahi mila --</option>
                  ) : (
                    <>
                      <option value="">-- Select Material from MR --</option>
                      {mrMaterials.map((m, idx) => (
                        <option key={`${m.material_name}-${idx}`} value={m.material_name}>
                          {m.material_name}
                          {m.qty ? ` (Qty: ${m.qty}${m.uom ? ` ${m.uom}` : ''})` : ''}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Qty *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0.001"
                    placeholder="Qty"
                    value={rfqForm.required_qty}
                    onChange={(e) => setRfqForm({ ...rfqForm, required_qty: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    UOM
                  </label>
                  <input
                    placeholder="MT/BAG/NOS"
                    value={rfqForm.uom}
                    onChange={(e) => setRfqForm({ ...rfqForm, uom: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                    Due Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={rfqForm.due_date}
                    onChange={(e) => setRfqForm({ ...rfqForm, due_date: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShowRfqModal(false)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white"
                >
                  {saving ? 'Saving...' : 'Create RFQ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Vendor Quote Modal */}
      {showQuoteModal && selectedRfq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-indigo-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Add Vendor Quote — {selectedRfq.rfq_no}</h2>
              <button onClick={() => setShowQuoteModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddQuote} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Vendor Name"
                  value={quoteForm.vendor_name}
                  onChange={(e) => setQuoteForm({ ...quoteForm, vendor_name: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Phone / Email"
                  value={quoteForm.vendor_contact}
                  onChange={(e) => setQuoteForm({ ...quoteForm, vendor_contact: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={`Rate / ${selectedRfq.uom}`}
                  value={quoteForm.quoted_rate}
                  onChange={(e) => setQuoteForm({ ...quoteForm, quoted_rate: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="GST %"
                  value={quoteForm.gst_percent}
                  onChange={(e) => setQuoteForm({ ...quoteForm, gst_percent: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Freight (₹)"
                  value={quoteForm.freight_charges}
                  onChange={(e) => setQuoteForm({ ...quoteForm, freight_charges: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Payment Terms"
                  value={quoteForm.payment_terms}
                  onChange={(e) => setQuoteForm({ ...quoteForm, payment_terms: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Delivery Days"
                  value={quoteForm.delivery_days}
                  onChange={(e) => setQuoteForm({ ...quoteForm, delivery_days: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShowQuoteModal(false)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-indigo-700 px-5 py-2 text-sm font-semibold text-white"
                >
                  {saving ? 'Saving...' : 'Save Quote'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}