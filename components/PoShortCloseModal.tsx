'use client';

import React, { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Ban, X } from 'lucide-react';

interface PoShortCloseModalProps {
  po: {
    id: string;
    po_no?: string;
    po_number?: string;
    quantity?: number;
    qty?: number;
    received_qty?: number;
  };
  onClose: () => void;
  onSuccess: () => void;
}

export default function PoShortCloseModal({
  po,
  onClose,
  onSuccess,
}: PoShortCloseModalProps) {
  const supabase = createClient();
  const orderedQty = Number(po.quantity ?? po.qty ?? 0);
  const receivedQty = Number(po.received_qty ?? 0);
  const defaultBalance = Math.max(orderedQty - receivedQty, 0);

  const [shortCloseQty, setShortCloseQty] = useState<string>(
    String(defaultBalance || orderedQty)
  );
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const poNo = po.po_no || po.po_number || po.id.slice(0, 8).toUpperCase();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const { error } = await supabase
      .from('purchase_orders')
      .update({
        status: 'SHORT_CLOSED',
        is_short_closed: true,
        short_close_qty: parseFloat(shortCloseQty) || 0,
        short_close_reason: reason.trim(),
        short_closed_at: new Date().toISOString(),
      })
      .eq('id', po.id);

    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    onSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-300 bg-white shadow-xl">
        <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold">Short-Close PO — {poNo}</h2>
          </div>
          <button type="button" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {errorMsg && (
            <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <span className="text-slate-500">Ordered Qty</span>
              <div className="font-bold text-slate-900">{orderedQty}</div>
            </div>
            <div>
              <span className="text-slate-500">Received Qty</span>
              <div className="font-bold text-emerald-700">{receivedQty}</div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
              Balance Qty to Cancel *
            </label>
            <input
              required
              type="number"
              step="0.001"
              min="0.001"
              value={shortCloseQty}
              onChange={(e) => setShortCloseQty(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
              Short-Close Reason *
            </label>
            <textarea
              required
              rows={2}
              placeholder="e.g. Site work completed, remaining qty not required."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              {saving ? 'Closing...' : 'Confirm Short-Close'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}