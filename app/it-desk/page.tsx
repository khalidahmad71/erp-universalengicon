New-Item -ItemType Directory -Force -Path "app\it-desk" | Out-Null

@'
'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getClientErpRole } from '@/lib/erp-session';
import type { ErpRole } from '@/lib/rbac';
import { logAuditEvent } from '@/lib/auditLogger';
import {
  Laptop,
  LifeBuoy,
  Plus,
  CheckCircle2,
  AlertCircle,
  Wrench,
  RefreshCw,
} from 'lucide-react';

interface ItAsset {
  id: string;
  asset_tag: string;
  asset_type: string;
  brand_model: string;
  serial_or_imei: string | null;
  assigned_emp_code: string | null;
  assigned_emp_name: string | null;
  project_site: string;
  purchase_date: string | null;
  warranty_expiry: string | null;
  status: 'AVAILABLE' | 'ISSUED' | 'UNDER_REPAIR' | 'RETURNED' | 'SCRAPPED';
  remarks: string | null;
}

interface ItTicket {
  id: string;
  ticket_no: string;
  raised_by_name: string;
  raised_by_email: string;
  department: string | null;
  project_site: string;
  category: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  subject: string;
  description: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  resolution_note: string | null;
  created_at: string;
}

const IT_MANAGER_ROLES: ErpRole[] = ['IT_ADMIN', 'ADMIN', 'MD'];

export default function ItDeskPage() {
  const [role, setRole] = useState<ErpRole | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [activeTab, setActiveTab] = useState<'ASSETS' | 'TICKETS'>('ASSETS');
  const [assets, setAssets] = useState<ItAsset[]>([]);
  const [tickets, setTickets] = useState<ItTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canManageIt = role ? IT_MANAGER_ROLES.includes(role) : false;

  const [assetForm, setAssetForm] = useState({
    asset_tag: `UEPL-IT-${Math.floor(100 + Math.random() * 900)}`,
    asset_type: 'Laptop',
    brand_model: '',
    serial_or_imei: '',
    assigned_emp_code: '',
    assigned_emp_name: '',
    project_site: 'PAT-HQ',
    purchase_date: '',
    warranty_expiry: '',
    status: 'ISSUED' as ItAsset['status'],
    remarks: '',
  });

  const [ticketForm, setTicketForm] = useState({
    project_site: 'PAT-HQ',
    department: '',
    category: 'ERP_ISSUE',
    priority: 'MEDIUM' as ItTicket['priority'],
    subject: '',
    description: '',
  });

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    const [assetRes, ticketRes] = await Promise.all([
      supabase.from('it_assets').select('*').order('created_at', { ascending: false }),
      supabase.from('it_support_tickets').select('*').order('created_at', { ascending: false }),
    ]);

    if (assetRes.error) setErrorMsg(assetRes.error.message);
    else setAssets((assetRes.data as ItAsset[]) || []);

    if (ticketRes.error) setErrorMsg(ticketRes.error.message);
    else setTickets((ticketRes.data as ItTicket[]) || []);

    setLoading(false);
  };

  useEffect(() => {
    setRole(getClientErpRole());
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) {
        setUserEmail(data.user.email || '');
        setUserName(data.user.user_metadata?.full_name || data.user.email || 'ERP User');
      }
    });
    loadData();
  }, []);

  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageIt) {
      setErrorMsg('Sirf IT Admin, Admin, ya MD assets add kar sakte hain.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    const { error } = await supabase.from('it_assets').insert([
      {
        asset_tag: assetForm.asset_tag.trim().toUpperCase(),
        asset_type: assetForm.asset_type,
        brand_model: assetForm.brand_model.trim(),
        serial_or_imei: assetForm.serial_or_imei.trim() || null,
        assigned_emp_code: assetForm.assigned_emp_code.trim().toUpperCase() || null,
        assigned_emp_name: assetForm.assigned_emp_name.trim() || null,
        project_site: assetForm.project_site.trim().toUpperCase(),
        purchase_date: assetForm.purchase_date || null,
        warranty_expiry: assetForm.warranty_expiry || null,
        status: assetForm.status,
        remarks: assetForm.remarks.trim() || null,
      },
    ]);
    setSaving(false);

    if (error) {
      setErrorMsg(`Asset Save Error: ${error.message}`);
      return;
    }

    await logAuditEvent({
      action: 'IT_REGISTER_ASSET',
      module: 'IT_DESK',
      recordId: assetForm.asset_tag.trim().toUpperCase(),
      details: { asset_type: assetForm.asset_type, brand_model: assetForm.brand_model },
    });

    setSuccessMsg(`Asset ${assetForm.asset_tag.toUpperCase()} successfully registered.`);
    setAssetForm({
      ...assetForm,
      asset_tag: `UEPL-IT-${Math.floor(100 + Math.random() * 900)}`,
      brand_model: '',
      serial_or_imei: '',
      assigned_emp_code: '',
      assigned_emp_name: '',
      remarks: '',
    });
    await loadData();
  };

  const handleUpdateAssetStatus = async (asset: ItAsset, nextStatus: ItAsset['status']) => {
    if (!canManageIt) return;
    const { error } = await supabase
      .from('it_assets')
      .update({ status: nextStatus })
      .eq('id', asset.id);
    if (!error) {
      setSuccessMsg(`${asset.asset_tag} marked as ${nextStatus}.`);
      await loadData();
    }
  };

  const handleRaiseTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketForm.subject.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    const ticketNo = `IT-TKT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const { error } = await supabase.from('it_support_tickets').insert([
      {
        ticket_no: ticketNo,
        raised_by_name: userName,
        raised_by_email: userEmail || 'staff@universalengicon.com',
        department: ticketForm.department.trim() || null,
        project_site: ticketForm.project_site.trim().toUpperCase(),
        category: ticketForm.category,
        priority: ticketForm.priority,
        subject: ticketForm.subject.trim(),
        description: ticketForm.description.trim() || null,
        status: 'OPEN',
      },
    ]);
    setSaving(false);

    if (error) {
      setErrorMsg(`Ticket Error: ${error.message}`);
      return;
    }

    setSuccessMsg(`Support Ticket ${ticketNo} successfully raised.`);
    setTicketForm({
      project_site: 'PAT-HQ',
      department: '',
      category: 'ERP_ISSUE',
      priority: 'MEDIUM',
      subject: '',
      description: '',
    });
    await loadData();
  };

  const handleTicketStatus = async (ticket: ItTicket, nextStatus: ItTicket['status']) => {
    if (!canManageIt) return;
    let resolutionNote = ticket.resolution_note;
    if (nextStatus === 'RESOLVED') {
      const note = window.prompt('Resolution note enter karein:', 'Issue resolved by IT team.');
      if (note === null) return;
      resolutionNote = note.trim();
    }

    const { error } = await supabase
      .from('it_support_tickets')
      .update({
        status: nextStatus,
        resolution_note: resolutionNote,
        resolved_at: nextStatus === 'RESOLVED' ? new Date().toISOString() : null,
      })
      .eq('id', ticket.id);

    if (!error) {
      await logAuditEvent({
        action: `IT_TICKET_${nextStatus}`,
        module: 'IT_DESK',
        recordId: ticket.ticket_no,
        details: { status: nextStatus, resolution_note: resolutionNote },
      });
      setSuccessMsg(`Ticket ${ticket.ticket_no} updated to ${nextStatus}.`);
      await loadData();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-indigo-700 text-white rounded-xl shadow-sm">
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
                IT Asset Register &amp; Support Helpdesk
              </h1>
              <p className="text-xs md:text-sm text-slate-500">
                UNIVERSAL ENGICON PVT LTD • Hardware / SIM Allocation &amp; Internal ERP Support Tickets
              </p>
            </div>
          </div>

          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('ASSETS')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold border ${
              activeTab === 'ASSETS'
                ? 'bg-indigo-700 text-white border-indigo-800 shadow-sm'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-indigo-50'
            }`}
          >
            <Laptop className="w-4 h-4" />
            1. IT Asset &amp; Device Register ({assets.length})
          </button>

          <button
            onClick={() => setActiveTab('TICKETS')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold border ${
              activeTab === 'TICKETS'
                ? 'bg-indigo-700 text-white border-indigo-800 shadow-sm'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-indigo-50'
            }`}
          >
            <LifeBuoy className="w-4 h-4" />
            2. IT Support Tickets ({tickets.length})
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

        {/* TAB 1: IT ASSETS */}
        {activeTab === 'ASSETS' && (
          <div className="space-y-6">
            {canManageIt && (
              <form onSubmit={handleAddAsset} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 text-xs">
                <h2 className="text-sm font-extrabold uppercase text-slate-900 border-b pb-2">
                  Register New IT Hardware / SIM / Device
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Asset Tag *</label>
                    <input required value={assetForm.asset_tag} onChange={(e) => setAssetForm({ ...assetForm, asset_tag: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Device Type *</label>
                    <select value={assetForm.asset_type} onChange={(e) => setAssetForm({ ...assetForm, asset_type: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white font-semibold">
                      <option value="Laptop">Laptop</option>
                      <option value="Desktop">Desktop</option>
                      <option value="Site Tablet">Site Tablet</option>
                      <option value="Mobile SIM">Mobile SIM</option>
                      <option value="Wi-Fi Router">Wi-Fi Router</option>
                      <option value="Biometric Machine">Biometric Machine</option>
                      <option value="Printer">Printer</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-bold mb-1">Brand &amp; Model *</label>
                    <input required placeholder="e.g. HP ProBook 450 G10 / Airtel Postpaid SIM" value={assetForm.brand_model} onChange={(e) => setAssetForm({ ...assetForm, brand_model: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Serial No / IMEI</label>
                    <input placeholder="SN / IMEI" value={assetForm.serial_or_imei} onChange={(e) => setAssetForm({ ...assetForm, serial_or_imei: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Assigned Emp Code</label>
                    <input placeholder="UEPL-EMP-001" value={assetForm.assigned_emp_code} onChange={(e) => setAssetForm({ ...assetForm, assigned_emp_code: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Assigned Employee Name</label>
                    <input placeholder="Full Name" value={assetForm.assigned_emp_name} onChange={(e) => setAssetForm({ ...assetForm, assigned_emp_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Site / Branch *</label>
                    <input required value={assetForm.project_site} onChange={(e) => setAssetForm({ ...assetForm, project_site: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-lg">
                    <Plus className="w-4 h-4" /> Save Asset
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Asset Tag &amp; Type</th>
                    <th className="py-3 px-4">Brand / Serial</th>
                    <th className="py-3 px-4">Assigned To</th>
                    <th className="py-3 px-4">Site</th>
                    <th className="py-3 px-4">Status</th>
                    {canManageIt && <th className="py-3 px-4 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {assets.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-500">No IT assets registered yet.</td></tr>
                  ) : assets.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-indigo-800">{a.asset_tag}</div>
                        <div className="text-slate-500">{a.asset_type}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold">{a.brand_model}</div>
                        <div className="font-mono text-[11px] text-slate-500">{a.serial_or_imei || '-'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold">{a.assigned_emp_name || 'Unassigned'}</div>
                        <div className="font-mono text-[11px] text-slate-500">{a.assigned_emp_code || '-'}</div>
                      </td>
                      <td className="py-3 px-4 font-mono">{a.project_site}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          a.status === 'ISSUED' ? 'bg-sky-50 text-sky-800 border-sky-200'
                          : a.status === 'RETURNED' ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : a.status === 'UNDER_REPAIR' ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-700 border-slate-300'
                        }`}>
                          {a.status}
                        </span>
                      </td>
                      {canManageIt && (
                        <td className="py-3 px-4 text-right space-x-1.5">
                          <button onClick={() => handleUpdateAssetStatus(a, 'RETURNED')} className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded font-bold hover:bg-emerald-200">Returned</button>
                          <button onClick={() => handleUpdateAssetStatus(a, 'UNDER_REPAIR')} className="px-2 py-1 bg-amber-100 text-amber-800 rounded font-bold hover:bg-amber-200">Repair</button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: IT SUPPORT TICKETS */}
        {activeTab === 'TICKETS' && (
          <div className="space-y-6">
            <form onSubmit={handleRaiseTicket} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 text-xs">
              <h2 className="text-sm font-extrabold uppercase text-slate-900 border-b pb-2">
                Raise Internal IT Support Ticket
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold mb-1">Site / Branch *</label>
                  <input required value={ticketForm.project_site} onChange={(e) => setTicketForm({ ...ticketForm, project_site: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Category</label>
                  <select value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                    <option value="ERP_ISSUE">ERP Bug / Error</option>
                    <option value="PERMISSION">Access / Role Permission</option>
                    <option value="HARDWARE">Laptop / Printer Issue</option>
                    <option value="NETWORK">Internet / Wi-Fi</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Priority</label>
                  <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value as any })} className="w-full px-3 py-2 border rounded-lg bg-white font-bold">
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Department</label>
                  <input placeholder="e.g. Site Execution / Accounts" value={ticketForm.department} onChange={(e) => setTicketForm({ ...ticketForm, department: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold mb-1">Subject *</label>
                  <input required placeholder="Brief issue summary" value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-semibold" />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold mb-1">Description</label>
                  <input placeholder="Error message or details..." value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-lg">
                  <Plus className="w-4 h-4" /> Submit Support Ticket
                </button>
              </div>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 font-bold uppercase text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Ticket &amp; Raised By</th>
                    <th className="py-3 px-4">Issue Subject</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    {canManageIt && <th className="py-3 px-4 text-right">IT Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tickets.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-slate-500">No support tickets raised yet.</td></tr>
                  ) : tickets.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-indigo-800">{t.ticket_no}</div>
                        <div className="text-slate-600">{t.raised_by_name} • {t.project_site}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{t.subject}</div>
                        {t.resolution_note && (
                          <div className="text-[11px] text-emerald-700 mt-0.5">Note: {t.resolution_note}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-bold">{t.priority}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          t.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : t.status === 'IN_PROGRESS' ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : 'bg-sky-50 text-sky-800 border-sky-300'
                        }`}>
                          {t.status}
                        </span>
                      </td>
                      {canManageIt && (
                        <td className="py-3 px-4 text-right space-x-1.5">
                          {t.status !== 'RESOLVED' && (
                            <>
                              <button onClick={() => handleTicketStatus(t, 'IN_PROGRESS')} className="px-2 py-1 bg-amber-100 text-amber-800 rounded font-bold">In Progress</button>
                              <button onClick={() => handleTicketStatus(t, 'RESOLVED')} className="px-2 py-1 bg-emerald-700 text-white rounded font-bold">Resolve</button>
                            </>
                          )}
                        </td>
                      )}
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
'@ | Set-Content -Path "app\it-desk\page.tsx" -Encoding UTF8