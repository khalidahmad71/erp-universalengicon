'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/auditLogger';
import {
  FileCheck2,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Printer,
  Trash2,
  Building2,
  AlertCircle,
  X,
  Lock,
  FileText,
} from 'lucide-react';

type ErpRole =
  | 'MD'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'SITE_ENGINEER'
  | 'STORE_MANAGER'
  | 'ACCOUNTANT';

interface POLineItem {
  id: string;
  material_name: string;
  hsn_code: string;
  unit: string;
  quantity: number;
  unit_rate: number;
  amount: number;
}

interface PurchaseOrderRecord {
  id: string;
  po_number: string;
  po_date: string;
  mr_reference: string;
  project_id: string;
  project_name: string;
  vendor_id: string;
  vendor_name: string;
  vendor_gstin: string;
  vendor_address: string;
  delivery_address: string;
  payment_terms: string;
  gst_type: 'CGST_SGST' | 'IGST';
  gst_rate: number;
  subtotal: number;
  gst_amount: number;
  grand_total: number;
  items: POLineItem[];
  approval_tier: string;
  required_approver_role: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  created_by_role: string;
  approved_by: string | null;
  approved_by_role: string | null;
  approved_at: string | null;
  approval_remarks: string | null;
  created_at: string;
}

interface MasterOption {
  id: string;
  name: string;
  gstin?: string;
  address?: string;
}

const ROLE_RANK: Record<ErpRole, number> = {
  SITE_ENGINEER: 0,
  STORE_MANAGER: 1,
  ACCOUNTANT: 1,
  PURCHASE_OFFICER: 2,
  PURCHASE_MANAGER: 3,
  VP_PROCUREMENT: 4,
  MD: 5,
};

const ROLE_LABELS: Record<ErpRole, string> = {
  MD: 'Managing Director (Unlimited Authority)',
  VP_PROCUREMENT: 'VP Procurement (Above ₹5,00,000)',
  PURCHASE_MANAGER: 'Purchase Manager (₹20,001 – ₹5,00,000)',
  PURCHASE_OFFICER: 'Purchase Officer (Up to ₹20,000)',
  SITE_ENGINEER: 'Site Engineer (Restricted — View & MR Only)',
  STORE_MANAGER: 'Central Store Manager (View Only)',
  ACCOUNTANT: 'Finance & GST Accountant (View Only)',
};

const UNITS = ['Bags', 'MT', 'Cum', 'Sqft', 'Rmt', 'Nos', 'Kg', 'Ltr', 'Set', 'Lot'];

function evaluateApprovalPolicy(grandTotal: number): {
  tier: string;
  requiredRole: ErpRole;
  label: string;
} {
  if (grandTotal <= 20000) {
    return {
      tier: 'TIER_1',
      requiredRole: 'PURCHASE_OFFICER',
      label: 'Tier 1 (Up to ₹20,000) — Purchase Officer',
    };
  }
  if (grandTotal <= 500000) {
    return {
      tier: 'TIER_2',
      requiredRole: 'PURCHASE_MANAGER',
      label: 'Tier 2 (₹20,001 – ₹5,00,000) — Purchase Manager',
    };
  }
  return {
    tier: 'TIER_3',
    requiredRole: 'VP_PROCUREMENT',
    label: 'Tier 3 (Above ₹5,00,000) — VP Procurement / MD',
  };
}

function canRoleApprovePO(currentRole: ErpRole, grandTotal: number): {
  allowed: boolean;
  reason: string;
} {
  if (currentRole === 'SITE_ENGINEER' || currentRole === 'STORE_MANAGER' || currentRole === 'ACCOUNTANT') {
    return {
      allowed: false,
      reason: `Role ${currentRole} ko PO approve karne ki authority nahi hai.`,
    };
  }

  const policy = evaluateApprovalPolicy(grandTotal);
  const userRank = ROLE_RANK[currentRole] ?? 0;
  const requiredRank = ROLE_RANK[policy.requiredRole] ?? 99;

  if (userRank >= requiredRank) {
    return { allowed: true, reason: 'Authorized under Procurement Policy' };
  }

  return {
    allowed: false,
    reason: `PO value ₹${grandTotal.toLocaleString('en-IN')} ke liye ${policy.requiredRole} (ya higher) approval zaroori hai. Aapka role (${currentRole}) is limit se niche hai.`,
  };
}

function canRoleCreatePO(currentRole: ErpRole): boolean {
  return ['MD', 'VP_PROCUREMENT', 'PURCHASE_MANAGER', 'PURCHASE_OFFICER'].includes(currentRole);
}

export default function PurchaseOrderApprovalPage() {
  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [projects, setProjects] = useState<MasterOption[]>([]);
  const [vendors, setVendors] = useState<MasterOption[]>([]);
  const [approvedMRs, setApprovedMRs] = useState<any[]>([]);

  const [currentRole, setCurrentRole] = useState<ErpRole>('MD');
  const [activeTab, setActiveTab] = useState<'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'ALL'>(
    'PENDING_APPROVAL'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [poForm, setPoForm] = useState({
    po_number: '',
    po_date: new Date().toISOString().split('T')[0],
    mr_reference: '',
    project_id: '',
    project_name: '',
    vendor_id: '',
    vendor_name: '',
    vendor_gstin: '',
    vendor_address: '',
    delivery_address: 'Site Store - Patna, Bihar',
    payment_terms: '30 Days after GRN & QC Verification',
    gst_type: 'CGST_SGST' as 'CGST_SGST' | 'IGST',
    gst_rate: 18,
  });

  const [lineItems, setLineItems] = useState<POLineItem[]>([
    {
      id: '1',
      material_name: '',
      hsn_code: '',
      unit: 'Bags',
      quantity: 1,
      unit_rate: 0,
      amount: 0,
    },
  ]);

  const [reviewPO, setReviewPO] = useState<PurchaseOrderRecord | null>(null);
  const [approvalRemarks, setApprovalRemarks] = useState<string>('');
  const [printPO, setPrintPO] = useState<PurchaseOrderRecord | null>(null);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4500);
  };

  useEffect(() => {
    try {
      const savedRole =
        typeof window !== 'undefined' ? (localStorage.getItem('erp_role') as ErpRole | null) : null;
      if (savedRole && ROLE_LABELS[savedRole]) {
        setCurrentRole(savedRole);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    setErrorMsg(null);

    const [poRes, projRes, vendRes, mrRes] = await Promise.all([
      supabase.from('purchase_orders').select('*').order('created_at', { ascending: false }),
      supabase.from('projects').select('id, name').order('name', { ascending: true }),
      supabase.from('vendors').select('*').order('name', { ascending: true }),
      supabase.from('material_requests').select('*').order('created_at', { ascending: false }),
    ]);

    if (poRes.error) {
      setErrorMsg(`Purchase Orders load error: ${poRes.error.message}`);
    } else {
      const normalized = ((poRes.data as any[]) || []).map((row) => ({
        ...row,
        po_number: String(row.po_number || ''),
        project_name: String(row.project_name || ''),
        vendor_name: String(row.vendor_name || ''),
        vendor_gstin: String(row.vendor_gstin || ''),
        vendor_address: String(row.vendor_address || ''),
        delivery_address: String(row.delivery_address || 'Site Store - Patna, Bihar'),
        payment_terms: String(row.payment_terms || '30 Days after GRN & QC Verification'),
        gst_type: (row.gst_type === 'IGST' ? 'IGST' : 'CGST_SGST') as 'CGST_SGST' | 'IGST',
        gst_rate: Number(row.gst_rate ?? 18),
        subtotal: Number(row.subtotal ?? 0),
        gst_amount: Number(row.gst_amount ?? 0),
        grand_total: Number(row.grand_total ?? 0),
        items: Array.isArray(row.items) ? row.items : [],
        required_approver_role: String(
          row.required_approver_role || evaluateApprovalPolicy(Number(row.grand_total ?? 0)).requiredRole
        ),
        status: (row.status || 'PENDING_APPROVAL') as 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED',
      }));
      setOrders(normalized);
    }

    if (!projRes.error && projRes.data) {
      setProjects(
        projRes.data.map((p: any) => ({
          id: String(p.id),
          name: String(p.name || p.project_name || 'Unnamed Project'),
        }))
      );
    }

    if (!vendRes.error && vendRes.data) {
      setVendors(
        vendRes.data.map((v: any) => ({
          id: String(v.id),
          name: String(v.name || v.vendor_name || 'Unnamed Vendor'),
          gstin: String(v.gstin || v.gst_number || ''),
          address: String(v.address || v.city || ''),
        }))
      );
    }

    if (!mrRes.error && mrRes.data) {
      setApprovedMRs(mrRes.data);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const generateNextPONumber = () => {
    const nextSeq = String(orders.length + 1).padStart(3, '0');
    return `UEPL/PO/2026-27/${nextSeq}`;
  };

  const openCreateModal = () => {
    if (!canRoleCreatePO(currentRole)) {
      setErrorMsg(
        `Access Restricted: ${currentRole} ko Purchase Order create karne ki permission nahi hai.`
      );
      return;
    }
    setPoForm({
      po_number: generateNextPONumber(),
      po_date: new Date().toISOString().split('T')[0],
      mr_reference: '',
      project_id: projects[0]?.id || '',
      project_name: projects[0]?.name || '',
      vendor_id: '',
      vendor_name: '',
      vendor_gstin: '',
      vendor_address: '',
      delivery_address: 'Site Store - Patna, Bihar',
      payment_terms: '30 Days after GRN & QC Verification',
      gst_type: 'CGST_SGST',
      gst_rate: 18,
    });
    setLineItems([
      {
        id: crypto.randomUUID(),
        material_name: '',
        hsn_code: '',
        unit: 'Bags',
        quantity: 1,
        unit_rate: 0,
        amount: 0,
      },
    ]);
    setShowCreateModal(true);
  };

  const handleVendorSelect = (vendorId: string) => {
    const found = vendors.find((v) => v.id === vendorId);
    if (found) {
      setPoForm((prev) => ({
        ...prev,
        vendor_id: found.id,
        vendor_name: found.name,
        vendor_gstin: found.gstin || '',
        vendor_address: found.address || '',
      }));
    } else {
      setPoForm((prev) => ({ ...prev, vendor_id: '', vendor_name: '' }));
    }
  };

  const handleProjectSelect = (projectId: string) => {
    const found = projects.find((p) => p.id === projectId);
    if (found) {
      setPoForm((prev) => ({
        ...prev,
        project_id: found.id,
        project_name: found.name,
      }));
    } else {
      setPoForm((prev) => ({ ...prev, project_id: '', project_name: '' }));
    }
  };

  const handleMRSelect = (mrId: string) => {
    const mr = approvedMRs.find((m) => String(m.id) === mrId);
    if (!mr) {
      setPoForm((prev) => ({ ...prev, mr_reference: '' }));
      return;
    }
    const refCode = String(mr.mr_number || mr.indent_no || `MR-${String(mr.id).slice(0, 6)}`);
    setPoForm((prev) => ({
      ...prev,
      mr_reference: refCode,
      project_name: String(mr.project_name || prev.project_name),
    }));
    if (mr.material_name) {
      setLineItems([
        {
          id: crypto.randomUUID(),
          material_name: String(mr.material_name),
          hsn_code: '',
          unit: String(mr.unit || 'Nos'),
          quantity: Number(mr.quantity || 1),
          unit_rate: 0,
          amount: 0,
        },
      ]);
    }
  };

  const updateLineItem = (id: string, field: keyof POLineItem, value: string | number) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: value };
        const qty = Number(updated.quantity) || 0;
        const rate = Number(updated.unit_rate) || 0;
        updated.amount = Number((qty * rate).toFixed(2));
        return updated;
      })
    );
  };

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        material_name: '',
        hsn_code: '',
        unit: 'Nos',
        quantity: 1,
        unit_rate: 0,
        amount: 0,
      },
    ]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const totals = useMemo(() => {
    const subtotal = lineItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const gstAmount = Number(((subtotal * Number(poForm.gst_rate)) / 100).toFixed(2));
    const grandTotal = Number((subtotal + gstAmount).toFixed(2));
    const policy = evaluateApprovalPolicy(grandTotal);
    return { subtotal, gstAmount, grandTotal, policy };
  }, [lineItems, poForm.gst_rate]);

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRoleCreatePO(currentRole)) {
      setErrorMsg(`Role ${currentRole} ko PO issue karne ka adhikar nahi hai.`);
      return;
    }
    if (!poForm.project_name.trim() || !poForm.vendor_name.trim()) {
      setErrorMsg('Project / Site aur Vendor ka naam zaroori hai.');
      return;
    }
    const validItems = lineItems.filter((i) => i.material_name.trim() && i.quantity > 0);
    if (validItems.length === 0) {
      setErrorMsg('Kam se kam ek valid material item aur quantity enter karein.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const cleanPONumber = poForm.po_number.trim();

    const { error } = await supabase.from('purchase_orders').insert([
      {
        po_number: cleanPONumber,
        po_date: poForm.po_date,
        mr_reference: poForm.mr_reference.trim(),
        project_id: poForm.project_id,
        project_name: poForm.project_name.trim(),
        vendor_id: poForm.vendor_id,
        vendor_name: poForm.vendor_name.trim(),
        vendor_gstin: poForm.vendor_gstin.trim().toUpperCase(),
        vendor_address: poForm.vendor_address.trim(),
        delivery_address: poForm.delivery_address.trim(),
        payment_terms: poForm.payment_terms.trim(),
        gst_type: poForm.gst_type,
        gst_rate: Number(poForm.gst_rate),
        subtotal: totals.subtotal,
        gst_amount: totals.gstAmount,
        grand_total: totals.grandTotal,
        items: validItems,
        approval_tier: totals.policy.tier,
        required_approver_role: totals.policy.requiredRole,
        status: 'PENDING_APPROVAL',
        created_by_role: currentRole,
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`PO creation failed: ${error.message}`);
    } else {
      await logAuditEvent({
        action: 'CREATE_PO',
        module: 'PURCHASE_ORDERS',
        recordId: cleanPONumber,
        details: {
          vendor_name: poForm.vendor_name.trim(),
          project_name: poForm.project_name.trim(),
          grand_total: totals.grandTotal,
          required_approver_role: totals.policy.requiredRole,
        },
      });
      setShowCreateModal(false);
      showToast(
        `${cleanPONumber} create ho gaya aur ${totals.policy.requiredRole} approval queue mein chala gaya.`
      );
      fetchAllData();
    }
  };

  const handleApprovePO = async () => {
    if (!reviewPO) return;
    const check = canRoleApprovePO(currentRole, reviewPO.grand_total);
    if (!check.allowed) {
      setErrorMsg(check.reason);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const remarksText = approvalRemarks.trim() || 'Approved per Procurement Policy';

    const { error } = await supabase
      .from('purchase_orders')
      .update({
        status: 'APPROVED',
        approved_by: `${currentRole} (Authorized Signatory)`,
        approved_by_role: currentRole,
        approved_at: new Date().toISOString(),
        approval_remarks: remarksText,
        updated_at: new Date().toISOString(),
      })
      .eq('id', reviewPO.id);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Approval failed: ${error.message}`);
    } else {
      await logAuditEvent({
        action: 'APPROVE_PO',
        module: 'PURCHASE_ORDERS',
        recordId: reviewPO.po_number,
        details: {
          vendor_name: reviewPO.vendor_name,
          grand_total: reviewPO.grand_total,
          approved_by_role: currentRole,
          remarks: remarksText,
        },
      });
      setReviewPO(null);
      setApprovalRemarks('');
      showToast(`${reviewPO.po_number} approved ho gaya.`);
      fetchAllData();
    }
  };

  const handleRejectPO = async () => {
    if (!reviewPO) return;
    const check = canRoleApprovePO(currentRole, reviewPO.grand_total);
    if (!check.allowed) {
      setErrorMsg(check.reason);
      return;
    }
    if (!approvalRemarks.trim()) {
      setErrorMsg('PO reject karne ke liye Remarks mein reason likhna zaroori hai.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const remarksText = approvalRemarks.trim();

    const { error } = await supabase
      .from('purchase_orders')
      .update({
        status: 'REJECTED',
        approved_by: currentRole,
        approved_by_role: currentRole,
        approved_at: new Date().toISOString(),
        approval_remarks: remarksText,
        updated_at: new Date().toISOString(),
      })
      .eq('id', reviewPO.id);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Rejection failed: ${error.message}`);
    } else {
      await logAuditEvent({
        action: 'REJECT_PO',
        module: 'PURCHASE_ORDERS',
        recordId: reviewPO.po_number,
        details: {
          vendor_name: reviewPO.vendor_name,
          grand_total: reviewPO.grand_total,
          rejected_by_role: currentRole,
          reason: remarksText,
        },
      });
      setReviewPO(null);
      setApprovalRemarks('');
      showToast(`${reviewPO.po_number} reject kar diya gaya.`);
      fetchAllData();
    }
  };

  const stats = useMemo(() => {
    const pendingList = orders.filter((o) => o.status === 'PENDING_APPROVAL');
    const approvedList = orders.filter((o) => o.status === 'APPROVED');
    const rejectedList = orders.filter((o) => o.status === 'REJECTED');
    return {
      pendingCount: pendingList.length,
      pendingValue: pendingList.reduce((s, o) => s + o.grand_total, 0),
      approvedCount: approvedList.length,
      approvedValue: approvedList.reduce((s, o) => s + o.grand_total, 0),
      rejectedCount: rejectedList.length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((po) => {
      const matchesTab = activeTab === 'ALL' ? true : po.status === activeTab;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        po.po_number.toLowerCase().includes(q) ||
        po.vendor_name.toLowerCase().includes(q) ||
        po.project_name.toLowerCase().includes(q) ||
        po.required_approver_role.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [orders, activeTab, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600 text-white rounded-lg shadow-sm">
            <FileCheck2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Purchase Orders &amp; Tiered Approval Center
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • Officer (≤₹20k) → Manager (₹20k–₹5L) → VP Procurement (&gt;₹5L)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg">
            <span className="text-xs font-bold text-slate-600 uppercase">Active Role:</span>
            <select
              value={currentRole}
              onChange={(e) => setCurrentRole(e.target.value as ErpRole)}
              className="text-xs font-bold text-indigo-800 bg-transparent focus:outline-none"
            >
              {(Object.keys(ROLE_LABELS) as ErpRole[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={fetchAllData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={openCreateModal}
            disabled={!canRoleCreatePO(currentRole)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 border border-indigo-700 rounded-lg shadow-[0_3px_0_0_#3730a3] hover:bg-indigo-700 active:translate-y-[1px] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            Create Purchase Order
          </button>
        </div>
      </div>

      {currentRole === 'SITE_ENGINEER' && (
        <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-900 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <strong>Site Engineer Policy Active:</strong> Aap PO status dekh sakte hain, lekin Purchase Order create ya approve karne ka adhikar sirf Procurement Department / MD ke paas hai. Material requirement ke liye Material Indent (MR) raise karein.
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-amber-700">Pending Approval</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.pendingCount} POs</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Value: ₹{stats.pendingValue.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700">Approved &amp; Issued</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.approvedCount} POs</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Value: ₹{stats.approvedValue.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-rose-700">Rejected POs</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.rejectedCount} POs</p>
          <p className="text-xs text-slate-500 mt-0.5">Requires revision</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-indigo-700">Approval Thresholds</p>
          <div className="text-xs text-slate-700 mt-1.5 space-y-0.5 font-medium">
            <div>≤ ₹20k: Purchase Officer</div>
            <div>₹20k–₹5L: Purchase Manager</div>
            <div>&gt; ₹5L: VP Procurement / MD</div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'PENDING_APPROVAL', label: `Pending Approval (${stats.pendingCount})` },
              { key: 'APPROVED', label: `Approved (${stats.approvedCount})` },
              { key: 'REJECTED', label: `Rejected (${stats.rejectedCount})` },
              { key: 'ALL', label: `All POs (${orders.length})` },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key as any)}
                className={`px-3.5 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                  activeTab === t.key
                    ? 'bg-indigo-600 text-white shadow-[0_2px_0_0_#3730a3]'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PO no, vendor, project, approver..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading Purchase Orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-700 font-semibold">Koi Purchase Order nahi mila</p>
              <p className="text-xs text-slate-500 mt-1">
                Naya Purchase Order issue karne ke liye &ldquo;Create Purchase Order&rdquo; button par click karein.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <th className="py-3.5 px-4">PO Details</th>
                  <th className="py-3.5 px-4">Project &amp; Vendor</th>
                  <th className="py-3.5 px-4 text-right">Grand Total (Incl. GST)</th>
                  <th className="py-3.5 px-4">Required Authority</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOrders.map((po) => {
                  const authCheck = canRoleApprovePO(currentRole, po.grand_total);
                  return (
                    <tr key={po.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-indigo-700">{po.po_number}</div>
                        <div className="text-xs text-slate-500">
                          Date: {po.po_date} {po.mr_reference ? `• Ref: ${po.mr_reference}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{po.vendor_name}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3" />
                          {po.project_name}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-bold text-slate-900">
                          ₹{po.grand_total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Base ₹{po.subtotal.toLocaleString('en-IN')} + {po.gst_rate}% GST
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {po.required_approver_role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {po.status === 'PENDING_APPROVAL' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800">
                            <Clock className="w-3 h-3" /> Pending Approval
                          </span>
                        )}
                        {po.status === 'APPROVED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" /> Approved
                          </span>
                        )}
                        {po.status === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-rose-100 text-rose-800">
                            <XCircle className="w-3 h-3" /> Rejected
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {po.status === 'PENDING_APPROVAL' ? (
                            <button
                              onClick={() => {
                                setReviewPO(po);
                                setApprovalRemarks('');
                              }}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                                authCheck.allowed
                                  ? 'text-white bg-emerald-600 shadow-[0_2px_0_0_#065f46] hover:bg-emerald-700'
                                  : 'text-slate-700 bg-slate-100 border border-slate-300 hover:bg-slate-200'
                              }`}
                            >
                              {authCheck.allowed ? 'Review & Approve' : 'View / Locked'}
                            </button>
                          ) : (
                            <button
                              onClick={() => setPrintPO(po)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              A4 PO Print
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* CREATE NEW PO MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Issue New Purchase Order — UNIVERSAL ENGICON PVT LTD
                </h2>
                <p className="text-xs text-slate-500">
                  Automated GST Calculation &amp; Policy-Based Approver Routing
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePO} className="p-5 space-y-5">
              <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-950">
                  <ShieldAlert className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Auto-Routed Approval Authority: {totals.policy.label}</span>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 bg-indigo-600 text-white rounded">
                  Approver: {totals.policy.requiredRole}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    PO Number (Auto)
                  </label>
                  <input
                    required
                    type="text"
                    value={poForm.po_number}
                    onChange={(e) => setPoForm({ ...poForm, po_number: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-bold text-indigo-700 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    PO Date
                  </label>
                  <input
                    required
                    type="date"
                    value={poForm.po_date}
                    onChange={(e) => setPoForm({ ...poForm, po_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Link Material Indent (MR)
                  </label>
                  <select
                    onChange={(e) => handleMRSelect(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">-- Direct PO / Optional MR --</option>
                    {approvedMRs.map((mr) => (
                      <option key={mr.id} value={mr.id}>
                        {mr.mr_number || `MR-${String(mr.id).slice(0, 6)}`} —{' '}
                        {mr.material_name || mr.project_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Project / Site *
                  </label>
                  {projects.length > 0 ? (
                    <select
                      value={poForm.project_id}
                      onChange={(e) => handleProjectSelect(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white mb-2"
                    >
                      <option value="">-- Select Master Project --</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <input
                    required
                    type="text"
                    value={poForm.project_name}
                    onChange={(e) => setPoForm({ ...poForm, project_name: e.target.value })}
                    placeholder="Project / Site Name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Vendor / Supplier *
                  </label>
                  {vendors.length > 0 ? (
                    <select
                      value={poForm.vendor_id}
                      onChange={(e) => handleVendorSelect(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white mb-2"
                    >
                      <option value="">-- Select Master Vendor --</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} {v.gstin ? `(${v.gstin})` : ''}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <input
                    required
                    type="text"
                    value={poForm.vendor_name}
                    onChange={(e) => setPoForm({ ...poForm, vendor_name: e.target.value })}
                    placeholder="Vendor Legal Name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Vendor GSTIN
                  </label>
                  <input
                    type="text"
                    value={poForm.vendor_gstin}
                    onChange={(e) => setPoForm({ ...poForm, vendor_gstin: e.target.value })}
                    placeholder="10AAAAA0000A1Z5"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    GST Mode
                  </label>
                  <select
                    value={poForm.gst_type}
                    onChange={(e) =>
                      setPoForm({ ...poForm, gst_type: e.target.value as 'CGST_SGST' | 'IGST' })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="CGST_SGST">Intra-State (CGST + SGST)</option>
                    <option value="IGST">Inter-State (IGST)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    GST Slab (%)
                  </label>
                  <select
                    value={poForm.gst_rate}
                    onChange={(e) => setPoForm({ ...poForm, gst_rate: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value={0}>0% (Exempt)</option>
                    <option value={5}>5% GST</option>
                    <option value={12}>12% GST</option>
                    <option value={18}>18% GST</option>
                    <option value={28}>28% GST</option>
                  </select>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between border-b border-slate-200">
                  <span className="text-xs font-bold uppercase text-slate-700">
                    Material / BOQ Line Items
                  </span>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Item Row
                  </button>
                </div>
                <div className="p-3 space-y-2.5">
                  {lineItems.map((item) => (
                    <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        required
                        type="text"
                        placeholder="Material description (e.g. OPC 53 Grade Cement)"
                        value={item.material_name}
                        onChange={(e) => updateLineItem(item.id, 'material_name', e.target.value)}
                        className="col-span-12 sm:col-span-4 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="HSN"
                        value={item.hsn_code}
                        onChange={(e) => updateLineItem(item.id, 'hsn_code', e.target.value)}
                        className="col-span-3 sm:col-span-2 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <select
                        value={item.unit}
                        onChange={(e) => updateLineItem(item.id, 'unit', e.target.value)}
                        className="col-span-3 sm:col-span-1 px-1.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        type="number"
                        min="0.01"
                        step="any"
                        placeholder="Qty"
                        value={item.quantity}
                        onChange={(e) =>
                          updateLineItem(item.id, 'quantity', Number(e.target.value))
                        }
                        className="col-span-3 sm:col-span-2 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg text-right"
                      />
                      <input
                        required
                        type="number"
                        min="0"
                        step="any"
                        placeholder="Rate (₹)"
                        value={item.unit_rate}
                        onChange={(e) =>
                          updateLineItem(item.id, 'unit_rate', Number(e.target.value))
                        }
                        className="col-span-3 sm:col-span-2 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg text-right"
                      />
                      <div className="col-span-12 sm:col-span-1 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => removeLineItem(item.id)}
                          disabled={lineItems.length === 1}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-col items-end text-xs space-y-1">
                  <div>
                    Subtotal: <strong>₹{totals.subtotal.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    {poForm.gst_type === 'CGST_SGST'
                      ? `CGST (${poForm.gst_rate / 2}%) + SGST (${poForm.gst_rate / 2}%)`
                      : `IGST (${poForm.gst_rate}%)`}
                    : <strong>₹{totals.gstAmount.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="text-base font-bold text-indigo-800 pt-1">
                    Grand Total: ₹{totals.grandTotal.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg shadow-[0_3px_0_0_#3730a3] hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit PO for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* APPROVAL REVIEW MODAL */}
      {reviewPO && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  PO Approval Review — {reviewPO.po_number}
                </h2>
                <p className="text-xs text-slate-500">
                  {reviewPO.vendor_name} • {reviewPO.project_name}
                </p>
              </div>
              <button
                onClick={() => setReviewPO(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {(() => {
                const check = canRoleApprovePO(currentRole, reviewPO.grand_total);
                return check.allowed ? (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-3.5 rounded-lg text-xs flex items-center gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <strong>Authorized Signatory Verified:</strong> Aapka role ({currentRole}) is{' '}
                      <strong>₹{reviewPO.grand_total.toLocaleString('en-IN')}</strong> ke PO ko approve karne ke liye authorized hai.
                    </div>
                  </div>
                ) : (
                  <div className="bg-rose-50 border border-rose-200 text-rose-900 p-3.5 rounded-lg text-xs flex items-center gap-2.5">
                    <Lock className="w-5 h-5 text-rose-600 shrink-0" />
                    <div>
                      <strong>Approval Locked by Policy:</strong> {check.reason}
                    </div>
                  </div>
                );
              })()}

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 border-b border-slate-200 font-bold text-slate-600">
                    <tr>
                      <th className="py-2 px-3">Material</th>
                      <th className="py-2 px-3 text-right">Qty</th>
                      <th className="py-2 px-3 text-right">Rate (₹)</th>
                      <th className="py-2 px-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {reviewPO.items.map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="py-2 px-3 font-medium">{it.material_name}</td>
                        <td className="py-2 px-3 text-right">
                          {it.quantity} {it.unit}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {Number(it.unit_rate).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold">
                          {Number(it.amount).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="bg-slate-50 p-3 border-t border-slate-200 text-right text-xs space-y-1">
                  <div>Subtotal: ₹{reviewPO.subtotal.toLocaleString('en-IN')}</div>
                  <div>
                    GST ({reviewPO.gst_rate}%): ₹{reviewPO.gst_amount.toLocaleString('en-IN')}
                  </div>
                  <div className="text-sm font-bold text-indigo-800">
                    Grand Total: ₹{reviewPO.grand_total.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Approver Remarks / Audit Note
                </label>
                <textarea
                  rows={2}
                  value={approvalRemarks}
                  onChange={(e) => setApprovalRemarks(e.target.value)}
                  placeholder="Rate verified against BOQ / rejection reason..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={submitting || !canRoleApprovePO(currentRole, reviewPO.grand_total).allowed}
                onClick={handleRejectPO}
                className="px-4 py-2 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-300 rounded-lg hover:bg-rose-100 disabled:opacity-40"
              >
                Reject PO
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setReviewPO(null)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={submitting || !canRoleApprovePO(currentRole, reviewPO.grand_total).allowed}
                  onClick={handleApprovePO}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg shadow-[0_3px_0_0_#065f46] hover:bg-emerald-700 disabled:opacity-40"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Processing...' : 'Approve & Issue PO'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A4 PRINTABLE COMPANY LETTERHEAD PO MODAL */}
      {printPO && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden">
            <div className="p-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-sm font-bold text-slate-800">
                A4 Corporate Purchase Order Preview
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
                >
                  <Printer className="w-4 h-4" /> Print / Save A4 PDF
                </button>
                <button
                  onClick={() => setPrintPO(null)}
                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 text-slate-900 text-xs">
              <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
                <div>
                  <h1 className="text-xl font-extrabold tracking-wide text-slate-900">
                    UNIVERSAL ENGICON PVT LTD
                  </h1>
                  <p className="text-[11px] text-slate-600 font-medium">
                    Civil Construction, Infrastructure &amp; Real Estate Developers
                  </p>
                  <p className="text-[11px] text-slate-600">Head Office: Patna, Bihar, India</p>
                </div>
                <div className="text-right">
                  <div className="text-base font-extrabold uppercase text-indigo-800">
                    PURCHASE ORDER
                  </div>
                  <div className="font-bold mt-1">PO No: {printPO.po_number}</div>
                  <div>Date: {printPO.po_date}</div>
                  {printPO.mr_reference && <div>Indent Ref: {printPO.mr_reference}</div>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border border-slate-300 rounded p-3">
                <div>
                  <div className="font-bold uppercase text-slate-500 text-[10px] mb-1">
                    Supplier / Vendor Details
                  </div>
                  <div className="font-bold text-sm">{printPO.vendor_name}</div>
                  {printPO.vendor_gstin && <div>GSTIN: {printPO.vendor_gstin}</div>}
                  {printPO.vendor_address && <div>{printPO.vendor_address}</div>}
                </div>
                <div className="border-l border-slate-300 pl-4">
                  <div className="font-bold uppercase text-slate-500 text-[10px] mb-1">
                    Project &amp; Delivery Destination
                  </div>
                  <div className="font-bold text-sm">{printPO.project_name}</div>
                  <div>{printPO.delivery_address}</div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    Terms: {printPO.payment_terms}
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-400">
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="border border-slate-400 py-2 px-2 text-center">#</th>
                    <th className="border border-slate-400 py-2 px-2 text-left">
                      Material Description
                    </th>
                    <th className="border border-slate-400 py-2 px-2 text-center">HSN</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Qty</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Rate (₹)</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {printPO.items.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td className="border border-slate-400 py-1.5 px-2 text-center">{idx + 1}</td>
                      <td className="border border-slate-400 py-1.5 px-2">{item.material_name}</td>
                      <td className="border border-slate-400 py-1.5 px-2 text-center">
                        {item.hsn_code || '-'}
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right">
                        {Number(item.unit_rate).toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right font-semibold">
                        {Number(item.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end">
                <div className="w-64 border border-slate-400 p-3 space-y-1">
                  <div className="flex justify-between">
                    <span>Taxable Subtotal:</span>
                    <strong>₹{printPO.subtotal.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {printPO.gst_type === 'CGST_SGST'
                        ? `CGST + SGST (${printPO.gst_rate}%):`
                        : `IGST (${printPO.gst_rate}%):`}
                    </span>
                    <strong>₹{printPO.gst_amount.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between border-t border-slate-400 pt-1 text-sm font-extrabold">
                    <span>Grand Total:</span>
                    <span>₹{printPO.grand_total.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="pt-8 border-t border-slate-300 flex items-end justify-between">
                <div className="text-[11px] text-slate-600">
                  <div>
                    <strong>Approval Status:</strong> {printPO.status}
                  </div>
                  {printPO.approved_by && (
                    <div>
                      <strong>Digitally Approved By:</strong> {printPO.approved_by}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div className="font-bold">For UNIVERSAL ENGICON PVT LTD</div>
                  <div className="mt-8 border-t border-slate-700 pt-1 text-[11px]">
                    Authorized Signatory
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}