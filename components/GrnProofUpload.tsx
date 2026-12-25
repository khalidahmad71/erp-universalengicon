'use client';

import React, { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Upload, ExternalLink, Loader2, CheckCircle2 } from 'lucide-react';

interface GrnProofUploadProps {
  grnNo: string;
  invoiceUrl?: string | null;
  weighbridgeUrl?: string | null;
  onUploaded?: (field: 'invoice_photo_url' | 'weighbridge_photo_url', url: string) => void;
}

export default function GrnProofUpload({
  grnNo,
  invoiceUrl,
  weighbridgeUrl,
  onUploaded,
}: GrnProofUploadProps) {
  const supabase = createClient();
  const [uploadingField, setUploadingField] = useState<'invoice' | 'weighbridge' | null>(null);
  const [localInvUrl, setLocalInvUrl] = useState(invoiceUrl || '');
  const [localWbUrl, setLocalWbUrl] = useState(weighbridgeUrl || '');

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'invoice' | 'weighbridge'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(type);
    const ext = file.name.split('.').pop() || 'jpg';
    const filePath = `${grnNo}/${type}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('grn-proofs')
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      alert(`Upload failed: ${uploadError.message}`);
      setUploadingField(null);
      return;
    }

    const { data: urlData } = supabase.storage.from('grn-proofs').getPublicUrl(filePath);
    const publicUrl = urlData.publicUrl;
    const dbField = type === 'invoice' ? 'invoice_photo_url' : 'weighbridge_photo_url';

    const { error: dbError } = await supabase
      .from('grn_entries')
      .update({ [dbField]: publicUrl })
      .eq('grn_no', grnNo);

    setUploadingField(null);

    if (dbError) {
      alert(`DB update failed: ${dbError.message}`);
      return;
    }

    if (type === 'invoice') setLocalInvUrl(publicUrl);
    else setLocalWbUrl(publicUrl);

    if (onUploaded) onUploaded(dbField, publicUrl);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {/* Invoice Upload */}
      <div className="inline-flex items-center gap-1">
        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-indigo-300 bg-indigo-50 px-2 py-1 font-semibold text-indigo-700 hover:bg-indigo-100">
          {uploadingField === 'invoice' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : localInvUrl ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          Invoice
          <input
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={(e) => handleUpload(e, 'invoice')}
          />
        </label>
        {localInvUrl && (
          <a
            href={localInvUrl}
            target="_blank"
            rel="noreferrer"
            title="View Invoice"
            className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {/* Weighbridge Slip Upload */}
      <div className="inline-flex items-center gap-1">
        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-teal-300 bg-teal-50 px-2 py-1 font-semibold text-teal-700 hover:bg-teal-100">
          {uploadingField === 'weighbridge' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : localWbUrl ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          Kanta Slip
          <input
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={(e) => handleUpload(e, 'weighbridge')}
          />
        </label>
        {localWbUrl && (
          <a
            href={localWbUrl}
            target="_blank"
            rel="noreferrer"
            title="View Weighbridge Slip"
            className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}