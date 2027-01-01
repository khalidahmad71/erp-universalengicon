'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/auditLogger';
import { normalizeErpRole, setErpRoleCookieClient, clearErpRoleCookieClient, canCreatePO, canApprovePO, type ErpRole } from '@/lib/rbac';
import PoExtrasPanel, { PoExtrasData, PoQrVerificationStamp } from '@/components/PoExtrasPanel';
import PoTermsBuilder from '@/components/PoTermsBuilder';
import { useWorkSession } from '@/hooks/useWorkSession';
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
  UserCheck,
  Ban,
} from 'lucide-react';


type PoTypeOption =
  | 'Material PO'
  | 'Service / Work Order'
  | 'Rental (Plant & Machinery)'
  | 'Rate Contract (ARC)';

interface POLineItem {
  id: string;
  material_name: string;
  hsn_code: string;
  unit: string;
  quantity: number;
  unit_rate: number;
  gst_rate: number;
  amount: number;
  gst_amount: number;
  total_with_gst: number;
}

interface DeliveryLot {
  id: string;
  lot_label: string;
  delivery_date: string;
  quantity_desc: string;
  remarks: string;
}

interface PurchaseOrderRecord {
  id: string;
  po_number: string;
  po_type: PoTypeOption;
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
  payment_advance_pct: number;
  payment_delivery_pct: number;
  payment_final_pct: number;
  advance_bg_required: boolean;
  advance_bg_details: string;
  ld_clause: string;
  terms_and_conditions?: string | null;
  freight_charges: number;
  freight_gst_rate: number;
  loading_packaging_charges: number;
  loading_gst_rate: number;
  revision_no: number;
  revision_reason: string;
  mtc_required: boolean;
  is_code_spec: string;
  tolerance_pct: number;
  delivery_schedule: DeliveryLot[];
  gst_type: 'CGST_SGST' | 'IGST';
  gst_rate: number;
  subtotal: number;
  gst_amount: number;
  grand_total: number;
  items: POLineItem[];
  approval_tier: string;
  required_approver_role: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SHORT_CLOSED';
  created_by_role: string;
  approved_by: string | null;
  approved_by_role: string | null;
  approved_at: string | null;
  approval_remarks: string | null;
  short_close_reason?: string | null;
  short_closed_at?: string | null;
  short_closed_by?: string | null;
  created_at: string;
  // PO Extras fields
  cs_ref_no?: string | null;
  cs_l1_vendor?: string | null;
  cs_l1_amount?: number | null;
  cs_l2_vendor?: string | null;
  cs_l2_amount?: number | null;
  cs_l3_vendor?: string | null;
  cs_l3_amount?: number | null;
  non_l1_justification?: string | null;
  billing_gstin?: string | null;
  shipping_gstin?: string | null;
  shipping_pincode?: string | null;
  transporter_name?: string | null;
  site_contact_name?: string | null;
  site_contact_phone?: string | null;
  eway_bill_required?: boolean | null;
  qr_verify_code?: string | null;
  vendor_ack_status?: 'PENDING_SEND' | 'SENT' | 'ACCEPTED' | 'DISPATCHED' | null;
  vendor_ack_date?: string | null;
  vendor_ack_remarks?: string | null;
}

interface MasterOption {
  id: string;
  name: string;
  gstin?: string;
  address?: string;
}

interface MaterialMasterOption {
  id: string;
  name: string;
  hsn_code: string;
  gst_rate: number;
  unit: string;
}


const MD_EMAILS = ['md@universalengicon.com', 'khalidahmad@universalengicon.com'];
const PO_TYPES: PoTypeOption[] = [
  'Material PO',
  'Service / Work Order',
  'Rental (Plant & Machinery)',
  'Rate Contract (ARC)',
];
const UNITS = ['Bags', 'MT', 'Cum', 'Sqft', 'Rmt', 'Nos', 'Kg', 'Ltr', 'Set', 'Lot'];
const GST_SLABS = [0, 5, 12, 18, 28];

function detectMaterialTax(
  materialName: string,
  catalog: MaterialMasterOption[]
): { hsn_code: string; gst_rate: number; unit?: string } {
  const clean = materialName.trim().toLowerCase();
  if (!clean) return { hsn_code: '', gst_rate: 18 };

  const exactMatch = catalog.find((m) => m.name.trim().toLowerCase() === clean);
  if (exactMatch) {
    return {
      hsn_code: exactMatch.hsn_code || '3917',
      gst_rate: Number(exactMatch.gst_rate ?? 18),
      unit: exactMatch.unit,
    };
  }

  const partialMatch = catalog.find(
    (m) =>
      clean.includes(m.name.trim().toLowerCase()) ||
      m.name.trim().toLowerCase().includes(clean)
  );
  if (partialMatch && clean.length >= 3) {
    return {
      hsn_code: partialMatch.hsn_code || '3917',
      gst_rate: Number(partialMatch.gst_rate ?? 18),
      unit: partialMatch.unit,
    };
  }

  if (clean.includes('cement') || clean.includes('opc') || clean.includes('ppc')) {
    return { hsn_code: '2523', gst_rate: 28, unit: 'Bags' };
  }
  if (clean.includes('sand') || clean.includes('balu')) {
    return { hsn_code: '2505', gst_rate: 5, unit: 'Cum' };
  }
  if (
    clean.includes('aggregate') ||
    clean.includes('stone') ||
    clean.includes('gitti') ||
    clean.includes('chips')
  ) {
    return { hsn_code: '2517', gst_rate: 5, unit: 'Cum' };
  }
  if (clean.includes('brick') || clean.includes('fly ash')) {
    return { hsn_code: '6904', gst_rate: 5, unit: 'Nos' };
  }
  if (
    clean.includes('steel') ||
    clean.includes('tmt') ||
    clean.includes('rebar') ||
    clean.includes('saria') ||
    clean.includes('binding wire')
  ) {
    return { hsn_code: '7214', gst_rate: 18, unit: 'MT' };
  }
  if (clean.includes('pipe') || clean.includes('cpvc') || clean.includes('upvc')) {
    return { hsn_code: '3917', gst_rate: 18, unit: 'Rmt' };
  }
  if (clean.includes('cable') || clean.includes('wire') || clean.includes('switch')) {
    return { hsn_code: '8544', gst_rate: 18, unit: 'Nos' };
  }
  if (clean.includes('paint') || clean.includes('primer') || clean.includes('putty')) {
    return { hsn_code: '3209', gst_rate: 18, unit: 'Ltr' };
  }
  if (clean.includes('tile') || clean.includes('granite') || clean.includes('marble')) {
    return { hsn_code: '6907', gst_rate: 18, unit: 'Sqft' };
  }
  if (clean.includes('bitumen') || clean.includes('tar')) {
    return { hsn_code: '2713', gst_rate: 18, unit: 'MT' };
  }

  return { hsn_code: '3917', gst_rate: 18 };
}

function recalcItem(item: POLineItem): POLineItem {
  const qty = Number(item.quantity) || 0;
  const rate = Number(item.unit_rate) || 0;
  const gstRate = Number(item.gst_rate) || 0;
  const baseAmount = Number((qty * rate).toFixed(2));
  const gstAmt = Number(((baseAmount * gstRate) / 100).toFixed(2));
  const totalWithGst = Number((baseAmount + gstAmt).toFixed(2));
  return {
    ...item,
    amount: baseAmount,
    gst_amount: gstAmt,
    total_with_gst: totalWithGst,
  };
}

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
  if (canApprovePO(currentRole, grandTotal)) {
    return { allowed: true, reason: 'Authorized under Procurement Policy' };
  }
  const policy = evaluateApprovalPolicy(grandTotal);
  return {
    allowed: false,
    reason: `PO value ₹${grandTotal.toLocaleString('en-IN')} ke liye ${policy.requiredRole} (ya higher) approval zaroori hai. Aapka logged-in role (${currentRole}) is limit se niche hai.`,
  };
} {
  if (
    !['PURCHASE_OFFICER', 'PURCHASE_MANAGER', 'VP_PROCUREMENT', 'MD', 'ADMIN'].includes(
      currentRole
    )
  ) {
    return {
      allowed: false,
      reason: `Aapke logged-in role (${currentRole}) ko PO approve karne ki authority nahi hai.`,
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
    reason: `PO value ₹${grandTotal.toLocaleString('en-IN')} ke liye ${policy.requiredRole} (ya higher) approval zaroori hai. Aapka logged-in role (${currentRole}) is limit se niche hai.`,
  };
}

function canRoleCreatePO(currentRole: ErpRole): boolean {
  return canCreatePO(currentRole);
}

const INITIAL_PO_FORM = {
  po_number: '',
  po_type: 'Material PO' as PoTypeOption,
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
  payment_advance_pct: 20,
  payment_delivery_pct: 60,
  payment_final_pct: 20,
  advance_bg_required: false,
  advance_bg_details: '',
  ld_clause: '0.5% per week of delay, max 5%',
  terms_and_conditions: '',
  freight_charges: 0,
  freight_gst_rate: 18,
  loading_packaging_charges: 0,
  loading_gst_rate: 18,
  revision_no: 0,
  revision_reason: '',
  mtc_required: true,
  is_code_spec: 'IS 1786 Fe-500D',
  tolerance_pct: 2,
  gst_type: 'CGST_SGST' as 'CGST_SGST' | 'IGST',
};

export default function PurchaseOrderApprovalPage() {
  const router = useRouter();

  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [projects, setProjects] = useState<MasterOption[]>([]);
  const [vendors, setVendors] = useState<MasterOption[]>([]);
  const [materialsMaster, setMaterialsMaster] = useState<MaterialMasterOption[]>([]);
  const [approvedMRs, setApprovedMRs] = useState<any[]>([]);

  const [currentRole, setCurrentRole] = useState<ErpRole | null>(null);
  const [loggedInEmail, setLoggedInEmail] = useState<string>('');
  const [loggedInName, setLoggedInName] = useState<string>('');
  const [authChecking, setAuthChecking] = useState<boolean>(true);

  const {
    activeTab,
    setActiveTab,
    formData: poForm,
    setFormData: setPoForm,
    hasRestoredDraft,
    clearDraft,
  } = useWorkSession({
    pageLabel: 'Purchase Orders (PO)',
    draftKey: 'po_create_draft',
    defaultTab: 'PENDING_APPROVAL',
    initialForm: INITIAL_PO_FORM,
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  

  const [lineItems, setLineItems] = useState<POLineItem[]>([
    {
      id: '1',
      material_name: '',
      hsn_code: '',
      unit: 'Bags',
      quantity: 1,
      unit_rate: 0,
      gst_rate: 18,
      amount: 0,
      gst_amount: 0,
      total_with_gst: 0,
    },
  ]);

  const [deliveryLots, setDeliveryLots] = useState<DeliveryLot[]>([
    {
      id: 'lot-1',
      lot_label: 'Lot 1',
      delivery_date: new Date().toISOString().split('T')[0],
      quantity_desc: '',
      remarks: '',
    },
  ]);

  const [reviewPO, setReviewPO] = useState<PurchaseOrderRecord | null>(null);
  const [approvalRemarks, setApprovalRemarks] = useState<string>('');
  const [shortClosePO, setShortClosePO] = useState<PurchaseOrderRecord | null>(null);
  const [shortCloseReason, setShortCloseReason] = useState<string>('');
  const [printPO, setPrintPO] = useState<PurchaseOrderRecord | null>(null);
  const [extrasPO, setExtrasPO] = useState<PoExtrasData | null>(null);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4500);
  };

  useEffect(() => {
    const resolveAuthenticatedUser = async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error || !user || !user.email) {
          clearErpRoleCookieClient();
          router.replace('/login');
          return;
        }

        const cleanEmail = user.email.trim().toLowerCase();
        setLoggedInEmail(cleanEmail);

        let rawRole = (user.user_metadata?.role as string) || '';
        let displayName = (user.user_metadata?.full_name as string) || cleanEmail;

        const { data: profile } = await supabase
          .from('profiles')
          .select('role, full_name')
          .eq('id', user.id)
          .maybeSingle();

        if (profile?.role) rawRole = String(profile.role);
        if (profile?.full_name) displayName = String(profile.full_name);

        if (MD_EMAILS.includes(cleanEmail)) {
          rawRole = 'MD';
        }

        const verifiedRole = normalizeErpRole(rawRole);
        setErpRoleCookieClient(verifiedRole);
        setCurrentRole(verifiedRole as any);
        setLoggedInName(displayName);
      } catch {
        clearErpRoleCookieClient();
        router.replace('/login');
      } finally {
        setAuthChecking(false);
      }
    };

    resolveAuthenticatedUser();
  }, [router]);

  const fetchAllData = async () => {
    setLoading(true);
    setErrorMsg(null);

    const [poRes, projRes, vendRes, mrRes, matRes] = await Promise.all([
      supabase.from('purchase_orders').select('*').order('created_at', { ascending: false }),
      supabase.from('projects').select('id, name').order('name', { ascending: true }),
      supabase.from('vendors').select('*').order('name', { ascending: true }),
      supabase
        .from('material_requests')
        .select('*')
        .eq('status', 'APPROVED')
        .order('created_at', { ascending: false }),
      supabase.from('materials').select('*').order('name', { ascending: true }),
    ]);

    if (poRes.error) {
      setErrorMsg(`Purchase Orders load error: ${poRes.error.message}`);
    } else {
      const normalized = ((poRes.data as any[]) || []).map((row) => {
        const fallbackRate = Number(row.gst_rate ?? 18);
        const rawItems = Array.isArray(row.items) ? row.items : [];
        const hydratedItems: POLineItem[] = rawItems.map((it: any) => {
          const itemRate = Number(it.gst_rate ?? fallbackRate);
          const base = Number(
            it.amount ?? Number(it.quantity || 0) * Number(it.unit_rate || 0)
          );
          const gstAmt = Number(it.gst_amount ?? ((base * itemRate) / 100).toFixed(2));
          return {
            id: String(it.id || crypto.randomUUID()),
            material_name: String(it.material_name || ''),
            hsn_code: String(it.hsn_code || ''),
            unit: String(it.unit || 'Nos'),
            quantity: Number(it.quantity || 0),
            unit_rate: Number(it.unit_rate || 0),
            gst_rate: itemRate,
            amount: base,
            gst_amount: gstAmt,
            total_with_gst: Number(it.total_with_gst ?? (base + gstAmt).toFixed(2)),
          };
        });

        return {
          ...row,
          po_number: String(row.po_number || ''),
          po_type: (row.po_type || 'Material PO') as PoTypeOption,
          project_name: String(row.project_name || ''),
          vendor_name: String(row.vendor_name || ''),
          vendor_gstin: String(row.vendor_gstin || ''),
          vendor_address: String(row.vendor_address || ''),
          delivery_address: String(row.delivery_address || 'Site Store - Patna, Bihar'),
          payment_terms: String(row.payment_terms || '30 Days after GRN & QC Verification'),
          payment_advance_pct: Number(row.payment_advance_pct ?? 0),
          payment_delivery_pct: Number(row.payment_delivery_pct ?? 100),
          payment_final_pct: Number(row.payment_final_pct ?? 0),
          advance_bg_required: Boolean(row.advance_bg_required ?? false),
          advance_bg_details: String(row.advance_bg_details || ''),
          ld_clause: String(row.ld_clause || '0.5% per week of delay, max 5%'),
          terms_and_conditions: row.terms_and_conditions ? String(row.terms_and_conditions) : null,
          freight_charges: Number(row.freight_charges ?? 0),
          freight_gst_rate: Number(row.freight_gst_rate ?? 18),
          loading_packaging_charges: Number(row.loading_packaging_charges ?? 0),
          loading_gst_rate: Number(row.loading_gst_rate ?? 18),
          revision_no: Number(row.revision_no ?? 0),
          revision_reason: String(row.revision_reason || ''),
          mtc_required: Boolean(row.mtc_required ?? true),
          is_code_spec: String(row.is_code_spec || ''),
          tolerance_pct: Number(row.tolerance_pct ?? 2),
          delivery_schedule: Array.isArray(row.delivery_schedule) ? row.delivery_schedule : [],
          gst_type: (row.gst_type === 'IGST' ? 'IGST' : 'CGST_SGST') as 'CGST_SGST' | 'IGST',
          gst_rate: fallbackRate,
          subtotal: Number(row.subtotal ?? 0),
          gst_amount: Number(row.gst_amount ?? 0),
          grand_total: Number(row.grand_total ?? 0),
          items: hydratedItems,
          required_approver_role: String(
            row.required_approver_role ||
              evaluateApprovalPolicy(Number(row.grand_total ?? 0)).requiredRole
          ),
          status: (row.status || 'PENDING_APPROVAL') as PurchaseOrderRecord['status'],
          // Extras
          cs_ref_no: row.cs_ref_no ? String(row.cs_ref_no) : null,
          cs_l1_vendor: row.cs_l1_vendor ? String(row.cs_l1_vendor) : null,
          cs_l1_amount: row.cs_l1_amount != null ? Number(row.cs_l1_amount) : null,
          cs_l2_vendor: row.cs_l2_vendor ? String(row.cs_l2_vendor) : null,
          cs_l2_amount: row.cs_l2_amount != null ? Number(row.cs_l2_amount) : null,
          cs_l3_vendor: row.cs_l3_vendor ? String(row.cs_l3_vendor) : null,
          cs_l3_amount: row.cs_l3_amount != null ? Number(row.cs_l3_amount) : null,
          non_l1_justification: row.non_l1_justification ? String(row.non_l1_justification) : null,
          billing_gstin: row.billing_gstin ? String(row.billing_gstin) : null,
          shipping_gstin: row.shipping_gstin ? String(row.shipping_gstin) : null,
          shipping_pincode: row.shipping_pincode ? String(row.shipping_pincode) : null,
          transporter_name: row.transporter_name ? String(row.transporter_name) : null,
          site_contact_name: row.site_contact_name ? String(row.site_contact_name) : null,
          site_contact_phone: row.site_contact_phone ? String(row.site_contact_phone) : null,
          eway_bill_required: Boolean(row.eway_bill_required),
          qr_verify_code: row.qr_verify_code ? String(row.qr_verify_code) : null,
          vendor_ack_status: (row.vendor_ack_status as PurchaseOrderRecord['vendor_ack_status']) || 'PENDING_SEND',
          vendor_ack_date: row.vendor_ack_date ? String(row.vendor_ack_date) : null,
          vendor_ack_remarks: row.vendor_ack_remarks ? String(row.vendor_ack_remarks) : null,
        };
      });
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

    if (!matRes.error && matRes.data) {
      setMaterialsMaster(
        matRes.data.map((m: any) => {
          const nameStr = String(m.name || m.material_name || '');
          const detected = detectMaterialTax(nameStr, []);
          return {
            id: String(m.id),
            name: nameStr,
            hsn_code: String(m.hsn_code || detected.hsn_code),
            gst_rate: Number(m.gst_rate ?? detected.gst_rate),
            unit: String(m.unit || detected.unit || 'Nos'),
          };
        })
      );
    }

    setLoading(false);
  };

  useEffect(() => {
    if (!authChecking && currentRole) {
      fetchAllData();
    }
  }, [authChecking, currentRole]);

  const generateNextPONumber = () => {
    const nextSeq = String(orders.length + 1).padStart(3, '0');
    return `UEPL/PO/2026-27/${nextSeq}`;
  };

  const openCreateModal = () => {
    if (!currentRole || !canRoleCreatePO(currentRole)) {
      setErrorMsg(
        `Maker-Checker Policy: Logged-in role ${currentRole} ko Purchase Order create karne ki permission nahi hai.`
      );
      return;
    }
    if (!hasRestoredDraft || !poForm.vendor_name) {
      setPoForm({
      po_number: generateNextPONumber(),
      po_type: 'Material PO',
      po_date: new Date().toISOString().split('T')[0],
      mr_reference: '',
      project_id: projects[0]?.id || '',
      project_name: projects[0]?.name || '',
      vendor_id: '',
      vendor_name: '',
      vendor_gstin: '',
      vendor_address: '',
      delivery_address: 'Site Store - Patna, Bihar',
      payment_terms: '20% Advance, 60% against GRN, 20% after 30 days',
      payment_advance_pct: 20,
      payment_delivery_pct: 60,
      payment_final_pct: 20,
      advance_bg_required: false,
      advance_bg_details: '',
      ld_clause: '0.5% per week of delay, max 5%',
      terms_and_conditions: '',
      freight_charges: 0,
      freight_gst_rate: 18,
      loading_packaging_charges: 0,
      loading_gst_rate: 18,
      revision_no: 0,
      revision_reason: '',
      mtc_required: true,
      is_code_spec: 'IS 1786 Fe-500D',
      tolerance_pct: 2,
      gst_type: 'CGST_SGST',
      });
    } else if (!poForm.po_number) {
      setPoForm((prev) => ({ ...prev, po_number: generateNextPONumber() }));
    }
    setLineItems([
      {
        id: crypto.randomUUID(),
        material_name: '',
        hsn_code: '',
        unit: 'Bags',
        quantity: 1,
        unit_rate: 0,
        gst_rate: 18,
        amount: 0,
        gst_amount: 0,
        total_with_gst: 0,
      },
    ]);
    setDeliveryLots([
      {
        id: crypto.randomUUID(),
        lot_label: 'Lot 1',
        delivery_date: new Date().toISOString().split('T')[0],
        quantity_desc: '',
        remarks: '',
      },
    ]);
    setShowCreateModal(true);
  };

  const handleVendorSelect = (vendorId: string) => {
    const found = vendors.find((v) => v.id === vendorId);
    if (found) {
      const cleanGstin = (found.gstin || '').trim().toUpperCase();
      const autoGstType =
        cleanGstin.length >= 2 && !cleanGstin.startsWith('10') ? 'IGST' : 'CGST_SGST';
      setPoForm((prev) => ({
        ...prev,
        vendor_id: found.id,
        vendor_name: found.name,
        vendor_gstin: cleanGstin,
        vendor_address: found.address || '',
        gst_type: autoGstType,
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
    const mrMaterial = String(mr.material_desc || mr.material_name || mr.item_name || '');
    setPoForm((prev) => ({
      ...prev,
      mr_reference: refCode,
      project_name: String(mr.project_name || prev.project_name),
    }));
    if (mrMaterial) {
      const taxInfo = detectMaterialTax(mrMaterial, materialsMaster);
      const item = recalcItem({
        id: crypto.randomUUID(),
        material_name: mrMaterial,
        hsn_code: taxInfo.hsn_code,
        unit: String(mr.unit || taxInfo.unit || 'Nos'),
        quantity: Number(mr.quantity || 1),
        unit_rate: 0,
        gst_rate: taxInfo.gst_rate,
        amount: 0,
        gst_amount: 0,
        total_with_gst: 0,
      });
      setLineItems([item]);
    }
  };

  const handleMaterialNameChange = (id: string, newName: string) => {
    const taxInfo = detectMaterialTax(newName, materialsMaster);
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated: POLineItem = {
          ...item,
          material_name: newName,
          hsn_code: taxInfo.hsn_code || item.hsn_code,
          gst_rate: taxInfo.gst_rate,
          unit: taxInfo.unit || item.unit,
        };
        return recalcItem(updated);
      })
    );
  };

  const updateLineItem = (id: string, field: keyof POLineItem, value: string | number) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: value } as POLineItem;
        return recalcItem(updated);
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
        gst_rate: 18,
        amount: 0,
        gst_amount: 0,
        total_with_gst: 0,
      },
    ]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const addDeliveryLot = () => {
    setDeliveryLots((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        lot_label: `Lot ${prev.length + 1}`,
        delivery_date: new Date().toISOString().split('T')[0],
        quantity_desc: '',
        remarks: '',
      },
    ]);
  };

  const updateDeliveryLot = (id: string, field: keyof DeliveryLot, value: string) => {
    setDeliveryLots((prev) =>
      prev.map((lot) => (lot.id === id ? { ...lot, [field]: value } : lot))
    );
  };

  const removeDeliveryLot = (id: string) => {
    if (deliveryLots.length <= 1) return;
    setDeliveryLots((prev) => prev.filter((lot) => lot.id !== id));
  };

  const totals = useMemo(() => {
    const subtotal = Number(
      lineItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0).toFixed(2)
    );
    const itemsGst = Number(
      lineItems.reduce((sum, item) => sum + (Number(item.gst_amount) || 0), 0).toFixed(2)
    );
    const freightCharges = Number(Number(poForm.freight_charges || 0).toFixed(2));
    const freightGst = Number(
      ((freightCharges * Number(poForm.freight_gst_rate || 0)) / 100).toFixed(2)
    );
    const loadingCharges = Number(Number(poForm.loading_packaging_charges || 0).toFixed(2));
    const loadingGst = Number(
      ((loadingCharges * Number(poForm.loading_gst_rate || 0)) / 100).toFixed(2)
    );
    const totalGst = Number((itemsGst + freightGst + loadingGst).toFixed(2));
    const cgstAmount =
      poForm.gst_type === 'CGST_SGST' ? Number((totalGst / 2).toFixed(2)) : 0;
    const sgstAmount =
      poForm.gst_type === 'CGST_SGST' ? Number((totalGst - cgstAmount).toFixed(2)) : 0;
    const igstAmount = poForm.gst_type === 'IGST' ? totalGst : 0;
    const grandTotal = Number(
      (subtotal + freightCharges + loadingCharges + totalGst).toFixed(2)
    );
    const taxableTotal = subtotal + freightCharges + loadingCharges;
    const effectiveRate =
      taxableTotal > 0 ? Number(((totalGst / taxableTotal) * 100).toFixed(2)) : 0;
    const policy = evaluateApprovalPolicy(grandTotal);
    const paymentPctSum =
      Number(poForm.payment_advance_pct || 0) +
      Number(poForm.payment_delivery_pct || 0) +
      Number(poForm.payment_final_pct || 0);

    return {
      subtotal,
      itemsGst,
      freightCharges,
      freightGst,
      loadingCharges,
      loadingGst,
      gstAmount: totalGst,
      cgstAmount,
      sgstAmount,
      igstAmount,
      grandTotal,
      effectiveRate,
      policy,
      paymentPctSum,
    };
  }, [
    lineItems,
    poForm.gst_type,
    poForm.freight_charges,
    poForm.freight_gst_rate,
    poForm.loading_packaging_charges,
    poForm.loading_gst_rate,
    poForm.payment_advance_pct,
    poForm.payment_delivery_pct,
    poForm.payment_final_pct,
  ]);

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRole || !canRoleCreatePO(currentRole)) {
      setErrorMsg(`Maker-Checker Policy: ${currentRole} ko PO issue karne ka adhikar nahi hai.`);
      return;
    }
    if (!poForm.mr_reference.trim()) {
      setErrorMsg(
        'Strict Procurement Policy: Approved Material Request (MR / Indent) select kiye bina Purchase Order create nahi ho sakta.'
      );
      return;
    }
    if (!poForm.project_name.trim() || !poForm.vendor_name.trim()) {
      setErrorMsg('Project / Site aur Vendor ka naam zaroori hai.');
      return;
    }
    if (totals.paymentPctSum !== 100) {
      setErrorMsg(
        `Payment milestone split total 100% hona chahiye (abhi ${totals.paymentPctSum}% hai).`
      );
      return;
    }
    const validItems = lineItems.filter((i) => i.material_name.trim() && i.quantity > 0);
    if (validItems.length === 0) {
      setErrorMsg('Kam se kam ek valid material item aur quantity enter karein.');
      return;
    }
    const validLots = deliveryLots.filter((l) => l.quantity_desc.trim() || l.lot_label.trim());

    setSubmitting(true);
    setErrorMsg(null);

    const cleanPONumber = poForm.po_number.trim();
    const structuredPaymentSummary = `${poForm.payment_advance_pct}% Advance, ${poForm.payment_delivery_pct}% on GRN, ${poForm.payment_final_pct}% Final`;
    const qrToken = `UEPL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const { error } = await supabase.from('purchase_orders').insert([
      {
        po_number: cleanPONumber,
        po_type: poForm.po_type,
        po_date: poForm.po_date,
        mr_reference: poForm.mr_reference.trim(),
        project_id: poForm.project_id,
        project_name: poForm.project_name.trim(),
        vendor_id: poForm.vendor_id,
        vendor_name: poForm.vendor_name.trim(),
        vendor_gstin: poForm.vendor_gstin.trim().toUpperCase(),
        vendor_address: poForm.vendor_address.trim(),
        delivery_address: poForm.delivery_address.trim(),
        payment_terms: poForm.payment_terms.trim() || structuredPaymentSummary,
        payment_advance_pct: Number(poForm.payment_advance_pct || 0),
        payment_delivery_pct: Number(poForm.payment_delivery_pct || 0),
        payment_final_pct: Number(poForm.payment_final_pct || 0),
        advance_bg_required: Boolean(poForm.advance_bg_required),
        advance_bg_details: poForm.advance_bg_details.trim(),
        ld_clause: poForm.ld_clause.trim(),
        terms_and_conditions: poForm.terms_and_conditions.trim() || null,
        freight_charges: Number(poForm.freight_charges || 0),
        freight_gst_rate: Number(poForm.freight_gst_rate || 0),
        loading_packaging_charges: Number(poForm.loading_packaging_charges || 0),
        loading_gst_rate: Number(poForm.loading_gst_rate || 0),
        revision_no: Number(poForm.revision_no || 0),
        revision_reason: poForm.revision_reason.trim(),
        mtc_required: Boolean(poForm.mtc_required),
        is_code_spec: poForm.is_code_spec.trim(),
        tolerance_pct: Number(poForm.tolerance_pct ?? 2),
        delivery_schedule: validLots,
        gst_type: poForm.gst_type,
        gst_rate: totals.effectiveRate,
        subtotal: totals.subtotal,
        gst_amount: totals.gstAmount,
        grand_total: totals.grandTotal,
        items: validItems,
        approval_tier: totals.policy.tier,
        required_approver_role: totals.policy.requiredRole,
        status: 'PENDING_APPROVAL',
        created_by_role: currentRole,
        qr_verify_code: qrToken,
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
          mr_reference: poForm.mr_reference.trim(),
          po_type: poForm.po_type,
          vendor_name: poForm.vendor_name.trim(),
          project_name: poForm.project_name.trim(),
          grand_total: totals.grandTotal,
          revision_no: Number(poForm.revision_no || 0),
          created_by_email: loggedInEmail,
          created_by_role: currentRole,
          required_approver_role: totals.policy.requiredRole,
        },
      });
      await clearDraft();
      setShowCreateModal(false);
      showToast(
        `${cleanPONumber} (MR: ${poForm.mr_reference.trim()}, Rev ${poForm.revision_no}) approval queue mein bhej diya gaya.`
      );
      fetchAllData();
    }
  };

  const handleApprovePO = async () => {
    if (!reviewPO || !currentRole) return;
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
        approved_by: `${loggedInName} (${currentRole})`,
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
          approved_by_email: loggedInEmail,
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
    if (!reviewPO || !currentRole) return;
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
        approved_by: `${loggedInName} (${currentRole})`,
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
          rejected_by_email: loggedInEmail,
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

  const handleShortClosePO = async () => {
    if (!shortClosePO || !currentRole) return;
    if (!shortCloseReason.trim()) {
      setErrorMsg('Short-Close karne ka reason likhna zaroori hai.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase
      .from('purchase_orders')
      .update({
        status: 'SHORT_CLOSED',
        short_close_reason: shortCloseReason.trim(),
        short_closed_at: new Date().toISOString(),
        short_closed_by: `${loggedInName} (${currentRole})`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', shortClosePO.id);

    setSubmitting(false);

    if (error) {
      setErrorMsg(`Short-Close failed: ${error.message}`);
    } else {
      await logAuditEvent({
        action: 'SHORT_CLOSE_PO',
        module: 'PURCHASE_ORDERS',
        recordId: shortClosePO.po_number,
        details: {
          reason: shortCloseReason.trim(),
          closed_by_email: loggedInEmail,
          closed_by_role: currentRole,
        },
      });
      setShortClosePO(null);
      setShortCloseReason('');
      showToast(`${shortClosePO.po_number} short-close kar diya gaya (balance budget released).`);
      fetchAllData();
    }
  };

  const stats = useMemo(() => {
    const pendingList = orders.filter((o) => o.status === 'PENDING_APPROVAL');
    const approvedList = orders.filter((o) => o.status === 'APPROVED');
    const shortClosedList = orders.filter((o) => o.status === 'SHORT_CLOSED');
    const rejectedList = orders.filter((o) => o.status === 'REJECTED');
    return {
      pendingCount: pendingList.length,
      pendingValue: pendingList.reduce((s, o) => s + o.grand_total, 0),
      approvedCount: approvedList.length,
      approvedValue: approvedList.reduce((s, o) => s + o.grand_total, 0),
      shortClosedCount: shortClosedList.length,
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
        po.po_type.toLowerCase().includes(q) ||
        po.vendor_name.toLowerCase().includes(q) ||
        po.project_name.toLowerCase().includes(q) ||
        po.required_approver_role.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [orders, activeTab, searchQuery]);

  if (authChecking || !currentRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-sm font-semibold text-slate-600">
        Verifying Department Session &amp; RBAC Authority...
      </div>
    );
  }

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
              UNIVERSAL ENGICON PVT LTD • Mandatory Approved MR/Indent • Split Delivery • Short-Close • CS &amp; QR Verification
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-300 px-3.5 py-2 rounded-lg">
            <UserCheck className="w-4 h-4 text-indigo-700 shrink-0" />
            <div className="text-xs">
              <span className="font-bold text-indigo-900">{currentRole}</span>
              <span className="text-slate-500 ml-1.5">({loggedInEmail})</span>
            </div>
          </div>

          <button
            onClick={fetchAllData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {canRoleCreatePO(currentRole) && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 border border-indigo-700 rounded-lg shadow-[0_3px_0_0_#3730a3] hover:bg-indigo-700 active:translate-y-[1px] transition-all"
            >
              <Plus className="w-4 h-4" />
              Create Purchase Order
            </button>
          )}
        </div>
      </div>

      {!canRoleCreatePO(currentRole) && (
        <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-900 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <strong>Maker-Checker Policy ({currentRole}):</strong> Purchase Order sirf{' '}
            <strong>Purchase Officer</strong> ya <strong>Purchase Manager</strong> hi create kar sakte hain.
          </div>
        </div>
      )}

      {hasRestoredDraft && canRoleCreatePO(currentRole) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 bg-indigo-50 border border-indigo-200 text-indigo-950 px-4 py-3 rounded-xl text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-semibold">
            <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Saved PO Draft mila hai ({poForm.vendor_name || poForm.po_number || 'In Progress'}).</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              Resume Draft
            </button>
            <button
              type="button"
              onClick={() => clearDraft()}
              className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50"
            >
              Discard
            </button>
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

        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-700">Short-Closed POs</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.shortClosedCount} POs</p>
          <p className="text-xs text-slate-500 mt-0.5">Balance qty closed</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-rose-700">Rejected POs</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.rejectedCount} POs</p>
          <p className="text-xs text-slate-500 mt-0.5">Requires revision</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'PENDING_APPROVAL', label: `Pending (${stats.pendingCount})` },
              { key: 'APPROVED', label: `Approved (${stats.approvedCount})` },
              { key: 'SHORT_CLOSED', label: `Short-Closed (${stats.shortClosedCount})` },
              { key: 'REJECTED', label: `Rejected (${stats.rejectedCount})` },
              { key: 'ALL', label: `All (${orders.length})` },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key as any)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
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
              placeholder="Search PO no, type, vendor, project..."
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
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <th className="py-3.5 px-4">PO Details &amp; Type</th>
                  <th className="py-3.5 px-4">Project &amp; Vendor</th>
                  <th className="py-3.5 px-4 text-right">Grand Total</th>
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
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-indigo-700">{po.po_number}</span>
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-700 rounded">
                            Rev {po.revision_no || 0}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-teal-700 mt-0.5">
                          {po.po_type}
                        </div>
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
                        {po.vendor_ack_status && po.vendor_ack_status !== 'PENDING_SEND' && (
                          <div className="text-[10px] font-bold text-indigo-700 mt-0.5">
                            Vendor: {po.vendor_ack_status}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-bold text-slate-900">
                          ₹{po.grand_total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Base ₹{po.subtotal.toLocaleString('en-IN')} + GST ₹
                          {po.gst_amount.toLocaleString('en-IN')}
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
                        {po.status === 'SHORT_CLOSED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-slate-200 text-slate-800">
                            <Ban className="w-3 h-3" /> Short-Closed
                          </span>
                        )}
                        {po.status === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-rose-100 text-rose-800">
                            <XCircle className="w-3 h-3" /> Rejected
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            onClick={() => setExtrasPO(po)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-300 rounded-lg hover:bg-teal-100"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Extras
                          </button>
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
                            <>
                              {po.status === 'APPROVED' && authCheck.allowed && (
                                <button
                                  onClick={() => {
                                    setShortClosePO(po);
                                    setShortCloseReason('');
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                                >
                                  Short-Close
                                </button>
                              )}
                              <button
                                onClick={() => setPrintPO(po)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                A4 PO Print
                              </button>
                            </>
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
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Issue New Purchase Order — UNIVERSAL ENGICON PVT LTD
                </h2>
                <p className="text-xs text-slate-500">
                  Mandatory Approved MR/Indent + Auto GST/HSN + Freight/Loading GST + Payment Split + Advance BG + Terms Checklist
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

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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
                    PO Type *
                  </label>
                  <select
                    value={poForm.po_type}
                    onChange={(e) =>
                      setPoForm({ ...poForm, po_type: e.target.value as PoTypeOption })
                    }
                    className="w-full px-3 py-2 text-sm font-semibold border border-slate-300 rounded-lg bg-white"
                  >
                    {PO_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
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
                    Approved Material Indent (MR) *
                  </label>
                  <select
                    required
                    onChange={(e) => handleMRSelect(e.target.value)}
                    className={`w-full px-3 py-2 text-sm border rounded-lg bg-white ${
                      !poForm.mr_reference.trim()
                        ? 'border-amber-400 ring-1 ring-amber-200'
                        : 'border-emerald-400'
                    }`}
                  >
                    <option value="">-- Select Approved MR (Mandatory) --</option>
                    {approvedMRs.map((mr) => (
                      <option key={mr.id} value={mr.id}>
                        {mr.mr_number || `MR-${String(mr.id).slice(0, 6)}`} —{' '}
                        {mr.material_desc || mr.material_name || mr.project_name}
                      </option>
                    ))}
                  </select>
                  {approvedMRs.length === 0 && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-600">
                      Abhi koi APPROVED MR available nahi hai. Pehle MR module mein indent approve karwayein.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Project / Site *
                  </label>
                  {projects.length > 0 && (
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
                  )}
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
                  {vendors.length > 0 && (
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
                  )}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Vendor GSTIN (Auto-detects CGST+SGST vs IGST)
                  </label>
                  <input
                    type="text"
                    value={poForm.vendor_gstin}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      const autoType =
                        val.length >= 2 && !val.startsWith('10') ? 'IGST' : 'CGST_SGST';
                      setPoForm({ ...poForm, vendor_gstin: val, gst_type: autoType });
                    }}
                    placeholder="10AAAAA0000A1Z5"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    GST Supply Mode
                  </label>
                  <select
                    value={poForm.gst_type}
                    onChange={(e) =>
                      setPoForm({
                        ...poForm,
                        gst_type: e.target.value as 'CGST_SGST' | 'IGST',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="CGST_SGST">Intra-State Bihar (CGST + SGST)</option>
                    <option value="IGST">Inter-State Supply (IGST)</option>
                  </select>
                </div>
              </div>

              {/* COMMERCIAL, FREIGHT GST, PAYMENT SPLIT & ADVANCE BG */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4 text-xs">
                <div className="font-extrabold uppercase text-slate-800">
                  Commercial Terms, Separate GST Charges, Payment Split &amp; Advance BG
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Freight / Cartage (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={poForm.freight_charges}
                      onChange={(e) =>
                        setPoForm({ ...poForm, freight_charges: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Freight GST %</label>
                    <select
                      value={poForm.freight_gst_rate}
                      onChange={(e) =>
                        setPoForm({ ...poForm, freight_gst_rate: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-bold"
                    >
                      {GST_SLABS.map((s) => (
                        <option key={s} value={s}>{s}%</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Loading / Packaging (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={poForm.loading_packaging_charges}
                      onChange={(e) =>
                        setPoForm({ ...poForm, loading_packaging_charges: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Loading GST %</label>
                    <select
                      value={poForm.loading_gst_rate}
                      onChange={(e) =>
                        setPoForm({ ...poForm, loading_gst_rate: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-bold"
                    >
                      {GST_SLABS.map((s) => (
                        <option key={s} value={s}>{s}%</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Payment Milestone Split & Advance BG */}
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Advance %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={poForm.payment_advance_pct}
                      onChange={(e) =>
                        setPoForm({ ...poForm, payment_advance_pct: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">On GRN %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={poForm.payment_delivery_pct}
                      onChange={(e) =>
                        setPoForm({ ...poForm, payment_delivery_pct: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Final %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={poForm.payment_final_pct}
                      onChange={(e) =>
                        setPoForm({ ...poForm, payment_final_pct: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-1 pb-2">
                    <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={poForm.advance_bg_required}
                        onChange={(e) =>
                          setPoForm({ ...poForm, advance_bg_required: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span>Adv. BG Req.</span>
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">
                      Advance BG Ref / Expiry Details
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. SBI BG #12345 valid till Mar 2027"
                      value={poForm.advance_bg_details}
                      onChange={(e) =>
                        setPoForm({ ...poForm, advance_bg_details: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                </div>
                {totals.paymentPctSum !== 100 && (
                  <p className="text-[11px] font-bold text-rose-600">
                    Warning: Payment split total abhi {totals.paymentPctSum}% hai (100% hona chahiye).
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tolerance (± %)</label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step="0.5"
                      value={poForm.tolerance_pct}
                      onChange={(e) =>
                        setPoForm({ ...poForm, tolerance_pct: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">IS Code / Make Spec</label>
                    <input
                      type="text"
                      value={poForm.is_code_spec}
                      onChange={(e) => setPoForm({ ...poForm, is_code_spec: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={poForm.mtc_required}
                        onChange={(e) =>
                          setPoForm({ ...poForm, mtc_required: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span>MTC &amp; Lab Test Mandatory</span>
                    </label>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Revision No. (Rev)</label>
                    <input
                      type="number"
                      min={0}
                      value={poForm.revision_no}
                      onChange={(e) =>
                        setPoForm({ ...poForm, revision_no: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">LD (Late Delivery) Clause</label>
                    <input
                      type="text"
                      value={poForm.ld_clause}
                      onChange={(e) => setPoForm({ ...poForm, ld_clause: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Amendment / Revision Reason</label>
                    <input
                      type="text"
                      placeholder="e.g. Qty updated per revised BBS"
                      value={poForm.revision_reason}
                      onChange={(e) => setPoForm({ ...poForm, revision_reason: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                </div>
              </div>

              {/* DELIVERY SCHEDULE (SPLIT DELIVERY / LOTS) */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between border-b border-slate-200">
                  <span className="text-xs font-bold uppercase text-slate-700">
                    Delivery Schedule (Split Delivery / Lots)
                  </span>
                  <button
                    type="button"
                    onClick={addDeliveryLot}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Lot
                  </button>
                </div>
                <div className="p-3 space-y-2">
                  {deliveryLots.map((lot) => (
                    <div key={lot.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                      <input
                        type="text"
                        placeholder="Lot 1"
                        value={lot.lot_label}
                        onChange={(e) => updateDeliveryLot(lot.id, 'lot_label', e.target.value)}
                        className="col-span-3 sm:col-span-2 px-2.5 py-1.5 border border-slate-300 rounded-lg font-semibold"
                      />
                      <input
                        type="date"
                        value={lot.delivery_date}
                        onChange={(e) => updateDeliveryLot(lot.id, 'delivery_date', e.target.value)}
                        className="col-span-9 sm:col-span-3 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Qty / Desc (e.g. 50 MT)"
                        value={lot.quantity_desc}
                        onChange={(e) => updateDeliveryLot(lot.id, 'quantity_desc', e.target.value)}
                        className="col-span-6 sm:col-span-3 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Site remark"
                        value={lot.remarks}
                        onChange={(e) => updateDeliveryLot(lot.id, 'remarks', e.target.value)}
                        className="col-span-5 sm:col-span-3 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => removeDeliveryLot(lot.id)}
                        disabled={deliveryLots.length === 1}
                        className="col-span-1 p-1 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-30 flex justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* LINE ITEMS */}
              <datalist id="erp-materials-list">
                {materialsMaster.map((m) => (
                  <option key={m.id} value={m.name}>
                    HSN {m.hsn_code} • GST {m.gst_rate}%
                  </option>
                ))}
              </datalist>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between border-b border-slate-200">
                  <span className="text-xs font-bold uppercase text-slate-700">
                    Material Line Items (Auto HSN &amp; Material-Wise GST %)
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
                        list="erp-materials-list"
                        type="text"
                        placeholder="Type Cement, TMT Steel, Sand..."
                        value={item.material_name}
                        onChange={(e) => handleMaterialNameChange(item.id, e.target.value)}
                        className="col-span-12 sm:col-span-4 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="HSN"
                        value={item.hsn_code}
                        onChange={(e) => updateLineItem(item.id, 'hsn_code', e.target.value)}
                        className="col-span-3 sm:col-span-1 px-2 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                      />
                      <select
                        value={item.unit}
                        onChange={(e) => updateLineItem(item.id, 'unit', e.target.value)}
                        className="col-span-3 sm:col-span-1 px-1.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {UNITS.map((u) => (
                          <option key={u} value={u}>{u}</option>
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
                        className="col-span-3 sm:col-span-1 px-2 py-1.5 text-xs border border-slate-300 rounded-lg text-right"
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
                        className="col-span-3 sm:col-span-2 px-2 py-1.5 text-xs border border-slate-300 rounded-lg text-right"
                      />
                      <select
                        value={item.gst_rate}
                        onChange={(e) =>
                          updateLineItem(item.id, 'gst_rate', Number(e.target.value))
                        }
                        className="col-span-5 sm:col-span-1 px-1 py-1.5 text-xs font-bold text-indigo-800 border border-indigo-200 rounded-lg bg-indigo-50"
                      >
                        {GST_SLABS.map((slab) => (
                          <option key={slab} value={slab}>{slab}%</option>
                        ))}
                      </select>
                      <div className="col-span-7 sm:col-span-2 flex items-center justify-end gap-1.5">
                        <div className="text-right">
                          <div className="text-xs font-bold text-slate-900">
                            ₹{item.total_with_gst.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            +₹{item.gst_amount.toLocaleString('en-IN')} GST
                          </div>
                        </div>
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
                  <div>Material Taxable Base: <strong>₹{totals.subtotal.toLocaleString('en-IN')}</strong></div>
                  <div>Freight ({poForm.freight_gst_rate}% GST): <strong>₹{totals.freightCharges.toLocaleString('en-IN')} (+₹{totals.freightGst.toLocaleString('en-IN')})</strong></div>
                  <div>Loading/Packaging ({poForm.loading_gst_rate}% GST): <strong>₹{totals.loadingCharges.toLocaleString('en-IN')} (+₹{totals.loadingGst.toLocaleString('en-IN')})</strong></div>
                  <div>Total GST ({poForm.gst_type === 'CGST_SGST' ? 'CGST + SGST' : 'IGST'}): <strong>₹{totals.gstAmount.toLocaleString('en-IN')}</strong></div>
                  <div className="text-base font-extrabold text-indigo-800 pt-1 border-t border-slate-300 mt-1">
                    Grand Total: ₹{totals.grandTotal.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* STANDARD TERMS & CONDITIONS PRESET + CHECKLIST BUILDER */}
              <PoTermsBuilder
                value={poForm.terms_and_conditions}
                onChange={(formatted) =>
                  setPoForm((prev) => ({ ...prev, terms_and_conditions: formatted }))
                }
              />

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
                  PO Review — {reviewPO.po_number} ({reviewPO.po_type}, Rev {reviewPO.revision_no || 0})
                </h2>
                <p className="text-xs text-slate-500">
                  {reviewPO.vendor_name} • {reviewPO.project_name}
                </p>
              </div>
              <button onClick={() => setReviewPO(null)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div><strong>Payment Split:</strong> {reviewPO.payment_advance_pct}% / {reviewPO.payment_delivery_pct}% / {reviewPO.payment_final_pct}%</div>
                <div><strong>Advance BG:</strong> {reviewPO.advance_bg_required ? reviewPO.advance_bg_details || 'Required' : 'Not Required'}</div>
                <div><strong>LD Clause:</strong> {reviewPO.ld_clause}</div>
                <div><strong>QC / Tolerance:</strong> {reviewPO.mtc_required ? 'MTC Mandatory' : 'Standard'} • ±{reviewPO.tolerance_pct}%</div>
              </div>

              {reviewPO.terms_and_conditions && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="font-bold uppercase text-slate-700 mb-1">
                    Selected Terms &amp; Conditions
                  </div>
                  <div className="whitespace-pre-line text-[11px] text-slate-700 leading-relaxed">
                    {reviewPO.terms_and_conditions}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Approver Remarks</label>
                <textarea
                  rows={2}
                  value={approvalRemarks}
                  onChange={(e) => setApprovalRemarks(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={submitting || !canRoleApprovePO(currentRole, reviewPO.grand_total).allowed}
                onClick={handleRejectPO}
                className="px-4 py-2 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-300 rounded-lg disabled:opacity-40"
              >
                Reject PO
              </button>
              <button
                type="button"
                disabled={submitting || !canRoleApprovePO(currentRole, reviewPO.grand_total).allowed}
                onClick={handleApprovePO}
                className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg disabled:opacity-40"
              >
                Approve &amp; Issue PO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SHORT-CLOSE MODAL */}
      {shortClosePO && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-amber-50">
              <h2 className="text-base font-bold text-amber-950">
                Short-Close PO — {shortClosePO.po_number}
              </h2>
              <button onClick={() => setShortClosePO(null)}>
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <p className="text-slate-600">
                Is action se remaining un-delivered quantity cancel ho jayegi aur PO status <strong>SHORT_CLOSED</strong> mark ho jayega.
              </p>
              <textarea
                rows={3}
                placeholder="Reason (e.g. 80% material received, balance 20% no longer required at site)"
                value={shortCloseReason}
                onChange={(e) => setShortCloseReason(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setShortClosePO(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={handleShortClosePO}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg"
              >
                {submitting ? 'Closing...' : 'Confirm Short-Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PO EXTRAS MODAL (CS, E-Way/GSTIN, Vendor Ack, QR) */}
      {extrasPO && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-100 rounded-xl shadow-2xl w-full max-w-4xl p-4 my-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                PO Extras &amp; Compliance — {extrasPO.po_number}
              </h2>
              <button
                onClick={() => setExtrasPO(null)}
                className="p-1.5 bg-white border border-slate-300 rounded-lg hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <PoExtrasPanel
              po={extrasPO}
              onUpdated={() => {
                fetchAllData();
              }}
            />
          </div>
        </div>
      )}

      {/* A4 PRINTABLE PO WITH QR VERIFICATION & FULL EPC TERMS */}
      {printPO && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden my-6">
            <div className="p-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-sm font-bold text-slate-800">
                A4 Corporate Purchase Order Preview
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-lg"
                >
                  <Printer className="w-4 h-4" /> Print / Save A4 PDF
                </button>
                <button onClick={() => setPrintPO(null)}>
                  <X className="w-5 h-5 text-slate-600" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-slate-900 text-xs">
              <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between">
                <div>
                  <h1 className="text-xl font-extrabold tracking-wide">UNIVERSAL ENGICON PVT LTD</h1>
                  <p className="text-[11px] text-slate-600">
                    Civil Construction, Infrastructure &amp; Real Estate Developers • Patna, Bihar
                  </p>
                  {printPO.billing_gstin && (
                    <p className="text-[10px] font-mono text-slate-700 mt-0.5">
                      Billing GSTIN: <strong>{printPO.billing_gstin}</strong>
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-sm font-extrabold uppercase text-indigo-800">{printPO.po_type}</div>
                  <div className="font-bold">PO No: {printPO.po_number} (Rev {printPO.revision_no || 0})</div>
                  <div>Date: {printPO.po_date}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border border-slate-300 rounded p-3">
                <div>
                  <div className="font-bold uppercase text-slate-500 text-[10px]">Supplier / Vendor</div>
                  <div className="font-bold text-sm">{printPO.vendor_name}</div>
                  {printPO.vendor_gstin && <div>GSTIN: {printPO.vendor_gstin}</div>}
                </div>
                <div className="border-l border-slate-300 pl-4">
                  <div className="font-bold uppercase text-slate-500 text-[10px]">Project &amp; Delivery</div>
                  <div className="font-bold text-sm">{printPO.project_name}</div>
                  <div>{printPO.delivery_address} {printPO.shipping_pincode ? `- ${printPO.shipping_pincode}` : ''}</div>
                  {printPO.shipping_gstin && <div>Site GSTIN: {printPO.shipping_gstin}</div>}
                  {printPO.transporter_name && <div>Transporter: {printPO.transporter_name}</div>}
                  {(printPO.site_contact_name || printPO.site_contact_phone) && (
                    <div>Contact: {printPO.site_contact_name} {printPO.site_contact_phone}</div>
                  )}
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-400">
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="border border-slate-400 py-1.5 px-2">#</th>
                    <th className="border border-slate-400 py-1.5 px-2 text-left">Material Description</th>
                    <th className="border border-slate-400 py-1.5 px-2">HSN</th>
                    <th className="border border-slate-400 py-1.5 px-2 text-right">Qty</th>
                    <th className="border border-slate-400 py-1.5 px-2 text-right">Rate (₹)</th>
                    <th className="border border-slate-400 py-1.5 px-2">GST %</th>
                    <th className="border border-slate-400 py-1.5 px-2 text-right">Total (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {printPO.items.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td className="border border-slate-400 py-1.5 px-2 text-center">{idx + 1}</td>
                      <td className="border border-slate-400 py-1.5 px-2">{item.material_name}</td>
                      <td className="border border-slate-400 py-1.5 px-2 text-center">{item.hsn_code || '-'}</td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right">{item.quantity} {item.unit}</td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right">{Number(item.unit_rate).toLocaleString('en-IN')}</td>
                      <td className="border border-slate-400 py-1.5 px-2 text-center">{item.gst_rate}%</td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right font-semibold">{Number(item.total_with_gst).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {printPO.delivery_schedule?.length > 0 && (
                <div className="border border-slate-300 rounded p-2.5 text-[11px]">
                  <div className="font-bold uppercase text-slate-600 text-[10px] mb-1">Delivery Schedule (Lots)</div>
                  {printPO.delivery_schedule.map((lot, i) => (
                    <div key={lot.id || i}>
                      <strong>{lot.lot_label}:</strong> {lot.delivery_date} — {lot.quantity_desc} {lot.remarks ? `(${lot.remarks})` : ''}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end">
                <div className="w-72 border border-slate-400 p-3 space-y-1 text-[11px]">
                  <div className="flex justify-between"><span>Material Subtotal:</span><strong>₹{printPO.subtotal.toLocaleString('en-IN')}</strong></div>
                  <div className="flex justify-between"><span>Freight ({printPO.freight_gst_rate}% GST):</span><strong>₹{printPO.freight_charges.toLocaleString('en-IN')}</strong></div>
                  <div className="flex justify-between"><span>Loading/Pkg ({printPO.loading_gst_rate}% GST):</span><strong>₹{printPO.loading_packaging_charges.toLocaleString('en-IN')}</strong></div>
                  <div className="flex justify-between"><span>Total GST:</span><strong>₹{printPO.gst_amount.toLocaleString('en-IN')}</strong></div>
                  <div className="flex justify-between border-t border-slate-400 pt-1 text-sm font-extrabold">
                    <span>Grand Total:</span><span>₹{printPO.grand_total.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* TERMS & CONDITIONS BLOCK (PO-SPECIFIC CHECKLIST OR FALLBACK) */}
              <div className="border border-slate-300 rounded p-3 text-[10px] leading-relaxed text-slate-700 space-y-1">
                <div className="font-extrabold uppercase text-slate-900">Terms &amp; Conditions</div>
                {printPO.terms_and_conditions ? (
                  <div className="whitespace-pre-line">{printPO.terms_and_conditions}</div>
                ) : (
                  <>
                    <p><strong>1. Quality &amp; Inspection:</strong> All supplies must conform to {printPO.is_code_spec || 'applicable IS Codes'}. {printPO.mtc_required ? 'Valid Mill Test Certificate (MTC) and third-party lab clearance are mandatory prior to GRN acceptance.' : 'Material is subject to site inspection.'} Quantity tolerance: ±{printPO.tolerance_pct}%.</p>
                    <p><strong>2. Payment &amp; Advance BG:</strong> {printPO.payment_advance_pct}% Advance / {printPO.payment_delivery_pct}% on GRN / {printPO.payment_final_pct}% Final. {printPO.advance_bg_required ? `Advance Bank Guarantee mandatory (${printPO.advance_bg_details || 'to be submitted prior to release'}).` : ''}</p>
                    <p><strong>3. Liquidated Damages (LD):</strong> Delay beyond the committed delivery schedule attracts LD of {printPO.ld_clause}. Time is of the essence of this Purchase Order.</p>
                    <p><strong>4. Indemnity &amp; Statutory Compliance:</strong> The Supplier shall indemnify Universal Engicon Pvt. Ltd. against all third-party claims, statutory defaults (GST, E-Way Bill, PF/ESIC), and defective material losses during transit and warranty period.</p>
                    <p><strong>5. Arbitration &amp; Jurisdiction:</strong> Any dispute arising out of this PO shall be referred to a sole arbitrator appointed in accordance with the Arbitration and Conciliation Act, 1996. Subject strictly to the exclusive jurisdiction of the courts at <strong>Patna, Bihar</strong>.</p>
                  </>
                )}
              </div>

              <div className="pt-4 border-t border-slate-300 flex items-end justify-between gap-4 text-[11px]">
                <div className="space-y-1">
                  <div><strong>Status:</strong> {printPO.status}</div>
                  {printPO.approved_by && <div><strong>Approved By:</strong> {printPO.approved_by}</div>}
                  {printPO.cs_ref_no && <div><strong>CS Ref:</strong> {printPO.cs_ref_no}</div>}
                  {printPO.eway_bill_required && <div><strong>E-Way Bill:</strong> Mandatory</div>}
                  {printPO.short_close_reason && <div><strong>Short-Close Reason:</strong> {printPO.short_close_reason}</div>}
                </div>

                <PoQrVerificationStamp
                  poNumber={printPO.po_number}
                  verifyCode={printPO.qr_verify_code}
                />

                <div className="text-right">
                  <div className="font-bold">For UNIVERSAL ENGICON PVT LTD</div>
                  <div className="mt-7 border-t border-slate-700 pt-1">Authorized Signatory</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}