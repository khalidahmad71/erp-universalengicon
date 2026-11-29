'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Warehouse,
  ClipboardCheck,
  Package,
  Truck,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Printer,
  Building2,
  ShieldCheck,
  Lock,
  Layers,
  IndianRupee,
} from 'lucide-react';

type ErpRole =
  | 'MD'
  | 'STORE_MANAGER'
  | 'VP_PROCUREMENT'
  | 'PURCHASE_MANAGER'
  | 'PURCHASE_OFFICER'
  | 'SITE_ENGINEER'
  | 'ACCOUNTANT';

interface POItem {
  id: string;
  material_name: string;
  hsn_code?: string;
  unit: string;
  quantity: number;
  unit_rate: number;
  amount: number;
}

interface ApprovedPO {
  id: string;
  po_number: string;
  po_date: string;
  project_id: string;
  project_name: string;
  vendor_id: string;
  vendor_name: string;
  vendor_gstin: string;
  gst_type: 'CGST_SGST' | 'IGST';
  gst_rate: number;
  subtotal: number;
  gst_amount: number;
  grand_total: number;
  items: POItem[];
  status: string;
  grn_status: 'PENDING' | 'PARTIAL' | 'COMPLETED';
  approved_by: string | null;
}

interface GRNItemInput {
  id: string;
  material_name: string;
  hsn_code: string;
  unit: string;
  ordered_qty: number;
  previously_received_qty: number;
  remaining_qty: number;
  received_qty: number;
  unit_rate: number;
  line_taxable: number;
}

interface GRNRecord {
  id: string;
  grn_number: string;
  grn_date: string;
  po_id: string;
  po_number: string;
  project_name: string;
  vendor_name: string;
  vendor_gstin: string;
  challan_number: string;
  invoice_number: string;
  vehicle_number: string;
  received_by: string;
  qc_status: string;
  items: any[];
  taxable_value: number;
  gst_amount: number;
  total_value: number;
  remarks: string;
  created_at: string;
}

interface InventoryItem {
  id: string;
  material_name: string;
  unit: string;
  project_name: string;
  current_stock: number;
  last_unit_rate: number;
  stock_value: number;
  last_grn_number: string;
  updated_at: string;
}

const ROLE_LABELS: Record<ErpRole, string> = {
  STORE_MANAGER: 'Central Store & GRN Manager (Full Store Access)',
  MD: 'Managing Director (Full Access)',
  SITE_ENGINEER: 'Site Engineer (View Stock & GRN Only)',
  PURCHASE_MANAGER: 'Purchase Manager (View Only)',
  PURCHASE_OFFICER: 'Purchase Officer (View Only)',
  VP_PROCUREMENT: 'VP Procurement (View Only)',
  ACCOUNTANT: 'Finance & GST Accountant (View Ledger Sync)',
};

function canReceiveGRN(role: ErpRole): boolean {
  return role === 'STORE_MANAGER' || role === 'MD';
}

export default function CentralStoreGRNPage() {
  const [currentRole, setCurrentRole] = useState<ErpRole>('STORE_MANAGER');
  const [activeTab, setActiveTab] = useState<'PENDING_PO' | 'GRN_REGISTER' | 'INVENTORY'>(
    'PENDING_PO'
  );

  const [approvedPOs, setApprovedPOs] = useState<ApprovedPO[]>([]);
  const [grnList, setGrnList] = useState<GRNRecord[]>([]);
  const [inventoryList, setInventoryList] = useState<InventoryItem[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // GRN Modal State
  const [selectedPO, setSelectedPO] = useState<ApprovedPO | null>(null);
  const [grnForm, setGrnForm] = useState({
    grn_number: '',
    grn_date: new Date().toISOString().split('T')[0],
    challan_number: '',
    invoice_number: '',
    vehicle_number: '',
    received_by: 'Central Store Manager',
    qc_status: 'PASSED',
    remarks: '',
  });
  const [grnItems, setGrnItems] = useState<GRNItemInput[]>([]);

  // A4 Print Modal State
  const [printGRN, setPrintGRN] = useState<GRNRecord | null>(null);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  useEffect(() => {
    try {
      const saved =
        typeof window !== 'undefined' ? (localStorage.getItem('erp_role') as ErpRole | null) : null;
      if (saved && ROLE_LABELS[saved]) {
        setCurrentRole(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchAllStoreData = async () => {
    setLoading(true);
    setErrorMsg(null);

    const [poRes, grnRes, invRes] = await Promise.all([
      supabase
        .from('purchase_orders')
        .select('*')
        .eq('status', 'APPROVED')
        .order('created_at', { ascending: false }),
      supabase.from('goods_receipt_notes').select('*').order('created_at', { ascending: false }),
      supabase.from('inventory').select('*').order('material_name', { ascending: true }),
    ]);

    if (poRes.error) {
      setErrorMsg(`Approved POs load error: ${poRes.error.message}`);
    } else {
      const normalizedPOs: ApprovedPO[] = ((poRes.data as any[]) || []).map((row) => ({
        id: String(row.id),
        po_number: String(row.po_number || ''),
        po_date: String(row.po_date || ''),
        project_id: String(row.project_id || ''),
        project_name: String(row.project_name || ''),
        vendor_id: String(row.vendor_id || ''),
        vendor_name: String(row.vendor_name || ''),
        vendor_gstin: String(row.vendor_gstin || ''),
        gst_type: (row.gst_type === 'IGST' ? 'IGST' : 'CGST_SGST') as 'CGST_SGST' | 'IGST',
        gst_rate: Number(row.gst_rate ?? 18),
        subtotal: Number(row.subtotal ?? 0),
        gst_amount: Number(row.gst_amount ?? 0),
        grand_total: Number(row.grand_total ?? 0),
        items: Array.isArray(row.items) ? row.items : [],
        status: String(row.status || 'APPROVED'),
        grn_status: (row.grn_status || 'PENDING') as 'PENDING' | 'PARTIAL' | 'COMPLETED',
        approved_by: row.approved_by || null,
      }));
      setApprovedPOs(normalizedPOs);
    }

    if (!grnRes.error && grnRes.data) {
      setGrnList(
        (grnRes.data as any[]).map((g) => ({
          ...g,
          grn_number: String(g.grn_number || ''),
          po_number: String(g.po_number || ''),
          project_name: String(g.project_name || ''),
          vendor_name: String(g.vendor_name || ''),
          vendor_gstin: String(g.vendor_gstin || ''),
          challan_number: String(g.challan_number || ''),
          invoice_number: String(g.invoice_number || ''),
          vehicle_number: String(g.vehicle_number || ''),
          received_by: String(g.received_by || 'Central Store Manager'),
          qc_status: String(g.qc_status || 'PASSED'),
          items: Array.isArray(g.items) ? g.items : [],
          taxable_value: Number(g.taxable_value ?? 0),
          gst_amount: Number(g.gst_amount ?? 0),
          total_value: Number(g.total_value ?? 0),
          remarks: String(g.remarks || ''),
        }))
      );
    }

    if (!invRes.error && invRes.data) {
      setInventoryList(
        (invRes.data as any[]).map((inv) => ({
          id: String(inv.id),
          material_name: String(inv.material_name || ''),
          unit: String(inv.unit || 'Nos'),
          project_name: String(inv.project_name || 'Central Store - Patna'),
          current_stock: Number(inv.current_stock ?? 0),
          last_unit_rate: Number(inv.last_unit_rate ?? 0),
          stock_value: Number(inv.stock_value ?? 0),
          last_grn_number: String(inv.last_grn_number || '-'),
          updated_at: String(inv.updated_at || ''),
        }))
      );
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchAllStoreData();
  }, []);

  // Calculate previously received qty per material for a given PO from existing GRNs
  const getPreviouslyReceivedMap = (poNumber: string): Record<string, number> => {
    const map: Record<string, number> = {};
    grnList
      .filter((g) => g.po_number === poNumber)
      .forEach((g) => {
        (g.items || []).forEach((it: any) => {
          const key = String(it.material_name || '').trim().toLowerCase();
          const qty = Number(it.received_qty ?? 0);
          map[key] = (map[key] || 0) + qty;
        });
      });
    return map;
  };

  const openReceiveModal = (po: ApprovedPO) => {
    if (!canReceiveGRN(currentRole)) {
      setErrorMsg(
        `Access Restricted: Role ${currentRole} ko GRN create karne ki permission nahi hai. Sirf Store Manager ya MD material receive kar sakte hain.`
      );
      return;
    }

    const prevMap = getPreviouslyReceivedMap(po.po_number);
    const nextSeq = String(grnList.length + 1).padStart(3, '0');

    setSelectedPO(po);
    setGrnForm({
      grn_number: `UEPL/GRN/2026-27/${nextSeq}`,
      grn_date: new Date().toISOString().split('T')[0],
      challan_number: '',
      invoice_number: '',
      vehicle_number: '',
      received_by: 'Central Store Manager',
      qc_status: 'PASSED',
      remarks: '',
    });

    const mappedItems: GRNItemInput[] = po.items.map((item, idx) => {
      const key = item.material_name.trim().toLowerCase();
      const prevQty = prevMap[key] || 0;
      const ordered = Number(item.quantity) || 0;
      const remaining = Math.max(0, Number((ordered - prevQty).toFixed(3)));
      const rate = Number(item.unit_rate) || 0;
      return {
        id: item.id || String(idx),
        material_name: item.material_name,
        hsn_code: item.hsn_code || '',
        unit: item.unit || 'Nos',
        ordered_qty: ordered,
        previously_received_qty: prevQty,
        remaining_qty: remaining,
        received_qty: remaining,
        unit_rate: rate,
        line_taxable: Number((remaining * rate).toFixed(2)),
      };
    });

    setGrnItems(mappedItems);
  };

  const handleQtyChange = (id: string, val: number) => {
    setGrnItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const cleanQty = Math.max(0, val);
        return {
          ...item,
          received_qty: cleanQty,
          line_taxable: Number((cleanQty * item.unit_rate).toFixed(2)),
        };
      })
    );
  };

  // Live GRN Valuation & Fulfillment Status Preview
  const grnSummary = useMemo(() => {
    if (!selectedPO) {
      return { taxable: 0, gst: 0, total: 0, nextPoStatus: 'PENDING' as 'PARTIAL' | 'COMPLETED' };
    }
    const taxable = Number(
      grnItems.reduce((sum, i) => sum + (Number(i.line_taxable) || 0), 0).toFixed(2)
    );
    const gst = Number(((taxable * Number(selectedPO.gst_rate)) / 100).toFixed(2));
    const total = Number((taxable + gst).toFixed(2));

    const allFulfilled = grnItems.every(
      (i) => i.previously_received_qty + i.received_qty >= i.ordered_qty
    );
    const nextPoStatus: 'PARTIAL' | 'COMPLETED' = allFulfilled ? 'COMPLETED' : 'PARTIAL';

    return { taxable, gst, total, nextPoStatus };
  }, [grnItems, selectedPO]);

  const handleConfirmGRN = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPO) return;
    if (!canReceiveGRN(currentRole)) {
      setErrorMsg(`Role ${currentRole} ko GRN post karne ki authority nahi hai.`);
      return;
    }

    const receivingItems = grnItems.filter((i) => i.received_qty > 0);
    if (receivingItems.length === 0) {
      setErrorMsg('Kam se kam ek item ki received quantity 0 se zyada honi chahiye.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.rpc('process_grn_receipt', {
      p_grn_number: grnForm.grn_number.trim(),
      p_grn_date: grnForm.grn_date,
      p_po_id: selectedPO.id,
      p_po_number: selectedPO.po_number,
      p_project_id: selectedPO.project_id || '',
      p_project_name: selectedPO.project_name,
      p_vendor_id: selectedPO.vendor_id || '',
      p_vendor_name: selectedPO.vendor_name,
      p_vendor_gstin: selectedPO.vendor_gstin || '',
      p_challan_number: grnForm.challan_number.trim(),
      p_invoice_number: grnForm.invoice_number.trim(),
      p_vehicle_number: grnForm.vehicle_number.trim().toUpperCase(),
      p_received_by: grnForm.received_by.trim() || 'Central Store Manager',
      p_qc_status: grnForm.qc_status,
      p_items: receivingItems,
      p_taxable_value: grnSummary.taxable,
      p_gst_amount: grnSummary.gst,
      p_total_value: grnSummary.total,
      p_remarks: grnForm.remarks.trim(),
      p_po_grn_status: grnSummary.nextPoStatus,
    });

    setSubmitting(false);

    if (error) {
      setErrorMsg(`GRN Sync Error: ${error.message}`);
    } else {
      const savedGrnNo = grnForm.grn_number;
      setSelectedPO(null);
      showToast(
        `${savedGrnNo} post ho gaya — Inventory stock aur Finance Ledger automatically update ho gaye.`
      );
      fetchAllStoreData();
    }
  };

  // KPI Metrics
  const kpis = useMemo(() => {
    const pendingPOs = approvedPOs.filter((p) => p.grn_status !== 'COMPLETED');
    const totalInventoryValuation = inventoryList.reduce((s, i) => s + i.stock_value, 0);
    return {
      awaitingReceiptCount: pendingPOs.length,
      totalGrnCount: grnList.length,
      skuCount: inventoryList.length,
      totalInventoryValuation,
    };
  }, [approvedPOs, grnList, inventoryList]);

  const filteredPOs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedPOs.filter((po) => {
      if (!q) return true;
      return (
        po.po_number.toLowerCase().includes(q) ||
        po.vendor_name.toLowerCase().includes(q) ||
        po.project_name.toLowerCase().includes(q)
      );
    });
  }, [approvedPOs, searchQuery]);

  const filteredGRNs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return grnList.filter((g) => {
      if (!q) return true;
      return (
        g.grn_number.toLowerCase().includes(q) ||
        g.po_number.toLowerCase().includes(q) ||
        g.vendor_name.toLowerCase().includes(q) ||
        g.project_name.toLowerCase().includes(q)
      );
    });
  }, [grnList, searchQuery]);

  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inventoryList.filter((inv) => {
      if (!q) return true;
      return (
        inv.material_name.toLowerCase().includes(q) ||
        inv.project_name.toLowerCase().includes(q) ||
        inv.last_grn_number.toLowerCase().includes(q)
      );
    });
  }, [inventoryList, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-600 text-white rounded-lg shadow-sm">
            <Warehouse className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Central Store, GRN &amp; Live Inventory Sync
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              UNIVERSAL ENGICON PVT LTD • Approved PO Receipt → Auto Stock Increment &amp; Finance Ledger Posting
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg">
            <span className="text-xs font-bold text-slate-600 uppercase">Active Role:</span>
            <select
              value={currentRole}
              onChange={(e) => setCurrentRole(e.target.value as ErpRole)}
              className="text-xs font-bold text-emerald-800 bg-transparent focus:outline-none"
            >
              {(Object.keys(ROLE_LABELS) as ErpRole[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={fetchAllStoreData}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-[0_2px_0_0_#cbd5e1] hover:bg-slate-100 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Sync Store
          </button>
        </div>
      </div>

      {/* Role Notice for Read-Only Users */}
      {!canReceiveGRN(currentRole) && (
        <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-900 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <strong>View-Only Access ({currentRole}):</strong> Aap live inventory stock aur GRN records dekh sakte hain, lekin material receive (GRN) post karne ka adhikar sirf <strong>Central Store Manager</strong> aur <strong>MD</strong> ke paas hai.
          </div>
        </div>
      )}

      {/* Alerts */}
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

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-amber-700">Approved POs Awaiting GRN</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{kpis.awaitingReceiptCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Ready for inward receipt</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700">Total GRNs Posted</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{kpis.totalGrnCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Synced with Finance Ledger</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-indigo-700">Active Stock Items (SKUs)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{kpis.skuCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Across sites &amp; central store</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-blue-700">Total Stock Valuation</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            ₹{kpis.totalInventoryValuation.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">At latest GRN landed rate</p>
        </div>
      </div>

      {/* Navigation Tabs & Search */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab('PENDING_PO')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                activeTab === 'PENDING_PO'
                  ? 'bg-emerald-600 text-white shadow-[0_2px_0_0_#065f46]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Truck className="w-4 h-4" />
              Approved POs for GRN ({approvedPOs.length})
            </button>

            <button
              onClick={() => setActiveTab('GRN_REGISTER')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                activeTab === 'GRN_REGISTER'
                  ? 'bg-emerald-600 text-white shadow-[0_2px_0_0_#065f46]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              GRN Register ({grnList.length})
            </button>

            <button
              onClick={() => setActiveTab('INVENTORY')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all ${
                activeTab === 'INVENTORY'
                  ? 'bg-emerald-600 text-white shadow-[0_2px_0_0_#065f46]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Package className="w-4 h-4" />
              Live Inventory Stock ({inventoryList.length})
            </button>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PO, GRN, material, vendor..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* TAB 1: APPROVED PURCHASE ORDERS AWAITING GRN */}
        {activeTab === 'PENDING_PO' && (
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Loading Approved Purchase Orders...
              </div>
            ) : filteredPOs.length === 0 ? (
              <div className="p-12 text-center">
                <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-slate-700 font-semibold">Koi Approved Purchase Order nahi mila</p>
                <p className="text-xs text-slate-500 mt-1">
                  Sirf wahi POs yahan dikhte hain jo Procurement / MD dwara <strong>APPROVED</strong> ho chuke hain.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3.5 px-4">Approved PO</th>
                    <th className="py-3.5 px-4">Vendor &amp; Project</th>
                    <th className="py-3.5 px-4">Items</th>
                    <th className="py-3.5 px-4 text-right">PO Value (₹)</th>
                    <th className="py-3.5 px-4">GRN Status</th>
                    <th className="py-3.5 px-4 text-right">Store Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredPOs.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-indigo-700">{po.po_number}</div>
                        <div className="text-xs text-slate-500">Date: {po.po_date}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{po.vendor_name}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3" />
                          {po.project_name}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                          <Layers className="w-3.5 h-3.5 text-emerald-600" />
                          {po.items.length} Line Items
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        ₹{po.grand_total.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4">
                        {po.grn_status === 'COMPLETED' && (
                          <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">
                            100% Received
                          </span>
                        )}
                        {po.grn_status === 'PARTIAL' && (
                          <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-blue-100 text-blue-800">
                            Partially Received
                          </span>
                        )}
                        {po.grn_status === 'PENDING' && (
                          <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800">
                            Awaiting Delivery
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {po.grn_status === 'COMPLETED' ? (
                          <span className="text-xs font-semibold text-emerald-700">
                            GRN Completed
                          </span>
                        ) : (
                          <button
                            onClick={() => openReceiveModal(po)}
                            disabled={!canReceiveGRN(currentRole)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg shadow-[0_2px_0_0_#065f46] hover:bg-emerald-700 transition-all disabled:opacity-40"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            Receive Material (GRN)
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 2: GRN REGISTER */}
        {activeTab === 'GRN_REGISTER' && (
          <div className="overflow-x-auto">
            {filteredGRNs.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Abhi tak koi GRN generate nahi hua hai. Approved PO select karke material receive karein.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3.5 px-4">GRN No &amp; Date</th>
                    <th className="py-3.5 px-4">Linked PO &amp; Vendor</th>
                    <th className="py-3.5 px-4">Challan / Invoice / Vehicle</th>
                    <th className="py-3.5 px-4 text-right">Posted Value (₹)</th>
                    <th className="py-3.5 px-4">QC &amp; Ledger</th>
                    <th className="py-3.5 px-4 text-right">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredGRNs.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-emerald-700">{g.grn_number}</div>
                        <div className="text-xs text-slate-500">{g.grn_date}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{g.vendor_name}</div>
                        <div className="text-xs text-indigo-700 font-medium">
                          PO: {g.po_number} • {g.project_name}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div>Challan: {g.challan_number || '-'}</div>
                        <div>
                          Inv: {g.invoice_number || '-'} | Veh: {g.vehicle_number || '-'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-bold text-slate-900">
                          ₹{g.total_value.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Base ₹{g.taxable_value.toLocaleString('en-IN')} + GST ₹
                          {g.gst_amount.toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> {g.qc_status} • Synced
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setPrintGRN(g)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                        >
                          <Printer className="w-3.5 h-3.5" /> A4 GRN Slip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 3: LIVE INVENTORY STOCK */}
        {activeTab === 'INVENTORY' && (
          <div className="overflow-x-auto">
            {filteredInventory.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Inventory abhi empty hai. GRN confirm hote hi material stock automatically yahan add ho jayega.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <th className="py-3.5 px-4">Material Description</th>
                    <th className="py-3.5 px-4">Site / Store Location</th>
                    <th className="py-3.5 px-4 text-right">Available Stock</th>
                    <th className="py-3.5 px-4 text-right">Last Rate (₹)</th>
                    <th className="py-3.5 px-4 text-right">Stock Valuation (₹)</th>
                    <th className="py-3.5 px-4">Last GRN Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredInventory.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4 font-bold text-slate-900">{inv.material_name}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{inv.project_name}</td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-emerald-700">
                        {inv.current_stock.toLocaleString('en-IN')} {inv.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        ₹{inv.last_unit_rate.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        ₹{inv.stock_value.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-indigo-700">
                        {inv.last_grn_number}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* CREATE GRN & SYNC MODAL */}
      {selectedPO && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Material Inward Receipt (GRN) — {selectedPO.po_number}
                </h2>
                <p className="text-xs text-slate-500">
                  Vendor: {selectedPO.vendor_name} • Destination: {selectedPO.project_name}
                </p>
              </div>
              <button
                onClick={() => setSelectedPO(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmGRN} className="p-5 space-y-5">
              {/* Auto-Sync Banner */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-xs text-emerald-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <IndianRupee className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Atomic Sync: GRN post hote hi Inventory Stock badhega aur Finance Ledger mein Vendor Payable book ho jayega.
                  </span>
                </div>
                <span className="px-2.5 py-1 bg-emerald-700 text-white font-bold rounded">
                  PO Status → {grnSummary.nextPoStatus}
                </span>
              </div>

              {/* Gate Entry & Challan Details */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    GRN Number
                  </label>
                  <input
                    required
                    type="text"
                    value={grnForm.grn_number}
                    onChange={(e) => setGrnForm({ ...grnForm, grn_number: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-bold text-emerald-700 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Receipt Date
                  </label>
                  <input
                    required
                    type="date"
                    value={grnForm.grn_date}
                    onChange={(e) => setGrnForm({ ...grnForm, grn_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Delivery Challan No. *
                  </label>
                  <input
                    required
                    type="text"
                    value={grnForm.challan_number}
                    onChange={(e) => setGrnForm({ ...grnForm, challan_number: e.target.value })}
                    placeholder="DC-2026-881"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Tax Invoice No.
                  </label>
                  <input
                    type="text"
                    value={grnForm.invoice_number}
                    onChange={(e) => setGrnForm({ ...grnForm, invoice_number: e.target.value })}
                    placeholder="GST/INV/042"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Vehicle / Truck No.
                  </label>
                  <input
                    type="text"
                    value={grnForm.vehicle_number}
                    onChange={(e) => setGrnForm({ ...grnForm, vehicle_number: e.target.value })}
                    placeholder="BR-01-GA-4521"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    QC Inspection Status
                  </label>
                  <select
                    value={grnForm.qc_status}
                    onChange={(e) => setGrnForm({ ...grnForm, qc_status: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="PASSED">PASSED — Accepted in Good Condition</option>
                    <option value="CONDITIONAL">CONDITIONAL — Accepted with Remarks</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Received By (Store Officer)
                  </label>
                  <input
                    type="text"
                    value={grnForm.received_by}
                    onChange={(e) => setGrnForm({ ...grnForm, received_by: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* PO Line Items Verification Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-100 px-4 py-2.5 text-xs font-bold uppercase text-slate-700 border-b border-slate-200">
                  Verify Physical Received Quantities
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                        <th className="py-2.5 px-3">Material</th>
                        <th className="py-2.5 px-3 text-right">Ordered</th>
                        <th className="py-2.5 px-3 text-right">Prev. Recv</th>
                        <th className="py-2.5 px-3 text-right">Balance</th>
                        <th className="py-2.5 px-3 text-right">Receiving Now *</th>
                        <th className="py-2.5 px-3 text-right">Rate (₹)</th>
                        <th className="py-2.5 px-3 text-right">Taxable (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {grnItems.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {item.material_name}{' '}
                            <span className="text-slate-500 font-normal">({item.unit})</span>
                          </td>
                          <td className="py-2.5 px-3 text-right">{item.ordered_qty}</td>
                          <td className="py-2.5 px-3 text-right text-slate-500">
                            {item.previously_received_qty}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                            {item.remaining_qty}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <input
                              type="number"
                              min="0"
                              max={item.remaining_qty}
                              step="any"
                              value={item.received_qty}
                              onChange={(e) => handleQtyChange(item.id, Number(e.target.value))}
                              className="w-24 px-2 py-1 text-right font-bold border border-emerald-400 rounded bg-emerald-50/40 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {item.unit_rate.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold">
                            {item.line_taxable.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-slate-50 p-3.5 border-t border-slate-200 flex flex-col items-end text-xs space-y-1">
                  <div>
                    GRN Taxable Value: <strong>₹{grnSummary.taxable.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    Input GST ({selectedPO.gst_rate}%):{' '}
                    <strong>₹{grnSummary.gst.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="text-sm font-extrabold text-emerald-800 pt-1">
                    Total Ledger Posting Value: ₹{grnSummary.total.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Store Inspection / Weighbridge Remarks
                </label>
                <input
                  type="text"
                  value={grnForm.remarks}
                  onChange={(e) => setGrnForm({ ...grnForm, remarks: e.target.value })}
                  placeholder="Weight slip verified, bags intact..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedPO(null)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 rounded-lg shadow-[0_3px_0_0_#065f46] hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting
                    ? 'Syncing Stock & Ledger...'
                    : 'Confirm GRN & Sync Stock + Ledger'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 PRINTABLE GRN SLIP MODAL */}
      {printGRN && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden">
            <div className="p-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-sm font-bold text-slate-800">
                A4 Goods Receipt Note (GRN) Voucher
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
                >
                  <Printer className="w-4 h-4" /> Print / Save A4 GRN
                </button>
                <button
                  onClick={() => setPrintGRN(null)}
                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 text-slate-900 text-xs">
              <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
                <div>
                  <h1 className="text-xl font-extrabold tracking-wide">
                    UNIVERSAL ENGICON PVT LTD
                  </h1>
                  <p className="text-[11px] text-slate-600 font-medium">
                    Central Store &amp; Site Material Management Division
                  </p>
                  <p className="text-[11px] text-slate-600">Head Office: Patna, Bihar, India</p>
                </div>
                <div className="text-right">
                  <div className="text-base font-extrabold uppercase text-emerald-800">
                    GOODS RECEIPT NOTE (GRN)
                  </div>
                  <div className="font-bold mt-1">GRN No: {printGRN.grn_number}</div>
                  <div>Date: {printGRN.grn_date}</div>
                  <div>PO Ref: {printGRN.po_number}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border border-slate-300 rounded p-3">
                <div>
                  <div className="font-bold uppercase text-slate-500 text-[10px] mb-1">
                    Supplier Details
                  </div>
                  <div className="font-bold text-sm">{printGRN.vendor_name}</div>
                  {printGRN.vendor_gstin && <div>GSTIN: {printGRN.vendor_gstin}</div>}
                  <div>Challan No: {printGRN.challan_number || '-'}</div>
                  <div>Invoice No: {printGRN.invoice_number || '-'}</div>
                </div>
                <div className="border-l border-slate-300 pl-4">
                  <div className="font-bold uppercase text-slate-500 text-[10px] mb-1">
                    Receiving Store &amp; Logistics
                  </div>
                  <div className="font-bold text-sm">{printGRN.project_name}</div>
                  <div>Vehicle No: {printGRN.vehicle_number || '-'}</div>
                  <div>QC Status: {printGRN.qc_status}</div>
                  <div>Received By: {printGRN.received_by}</div>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-400">
                <thead>
                  <tr className="bg-slate-100 font-bold">
                    <th className="border border-slate-400 py-2 px-2 text-center">#</th>
                    <th className="border border-slate-400 py-2 px-2 text-left">Material</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Ordered</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Received</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Rate (₹)</th>
                    <th className="border border-slate-400 py-2 px-2 text-right">Value (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {printGRN.items.map((it: any, idx: number) => (
                    <tr key={idx}>
                      <td className="border border-slate-400 py-1.5 px-2 text-center">{idx + 1}</td>
                      <td className="border border-slate-400 py-1.5 px-2">{it.material_name}</td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right">
                        {it.ordered_qty} {it.unit}
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right font-bold">
                        {it.received_qty} {it.unit}
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right">
                        {Number(it.unit_rate).toLocaleString('en-IN')}
                      </td>
                      <td className="border border-slate-400 py-1.5 px-2 text-right font-semibold">
                        {Number(it.line_taxable).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end">
                <div className="w-64 border border-slate-400 p-3 space-y-1">
                  <div className="flex justify-between">
                    <span>Taxable Value:</span>
                    <strong>₹{printGRN.taxable_value.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Input GST:</span>
                    <strong>₹{printGRN.gst_amount.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="flex justify-between border-t border-slate-400 pt-1 text-sm font-extrabold">
                    <span>Total Booked:</span>
                    <span>₹{printGRN.total_value.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="pt-8 border-t border-slate-300 flex items-end justify-between">
                <div>
                  <div className="mt-6 border-t border-slate-700 pt-1 text-[11px]">
                    Store Keeper / QC Signatory
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold">For UNIVERSAL ENGICON PVT LTD</div>
                  <div className="mt-6 border-t border-slate-700 pt-1 text-[11px]">
                    Project Manager / Authorized Signatory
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