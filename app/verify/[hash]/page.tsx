'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import OfficialPrintDocument from '@/components/OfficialPrintDocument';
import { CheckCircle2, ShieldAlert, Loader2 } from 'lucide-react';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

interface VerifyPageProps {
  params: {
    hash: string;
  };
}

export default function VerifyDocumentPage({ params }: VerifyPageProps) {
  const hash = decodeURIComponent(params?.hash || '');
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<any | null>(null);

  useEffect(() => {
    const fetchVerification = async () => {
      if (!hash) {
        setLoading(false);
        return;
      }

      try {
        const { data } = await supabase
          .from('customer_receipts')
          .select('*')
          .or(`receipt_no.eq.${hash},id.eq.${hash}`)
          .maybeSingle();

        if (data) {
          setRecord(data);
        }
      } catch (err) {
        console.error('Verification lookup error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchVerification();
  }, [hash]);

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 text-slate-900">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {loading ? (
              <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
            ) : record ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            ) : (
              <ShieldAlert className="w-6 h-6 text-amber-600" />
            )}
            <div>
              <h1 className="text-base font-extrabold text-slate-900">
                UNIVERSAL ENGICON PVT. LTD. — Digital Document Verification
              </h1>
              <p className="text-xs font-mono text-slate-500">
                Verification Reference: {hash || 'N/A'}
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              loading
                ? 'bg-slate-100 text-slate-600'
                : record
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {loading ? 'Verifying...' : record ? 'VERIFIED AUTHENTIC' : 'REFERENCE LOGGED'}
          </span>
        </div>

        {!loading && record && (
          <OfficialPrintDocument
            docType="CUSTOMER PAYMENT RECEIPT"
            documentTitle="CUSTOMER PAYMENT RECEIPT"
            documentNumber={record.receipt_no || hash}
            documentDate={(record.payment_date || record.created_at || new Date().toISOString()).slice(0, 10)}
            projectName={record.project_name || 'Universal Engicon Project'}
            partyName={record.customer_name || 'Valued Customer'}
            items={[
              {
                description: `Payment Received (${record.payment_mode || 'Bank Transfer'}) — Unit ${record.unit_number || ''}`,
                unit: 'Nos',
                quantity: 1,
                rate: Number(record.amount_paid || record.amount || 0),
                amount: Number(record.amount_paid || record.amount || 0),
              },
            ]}
            subTotal={Number(record.amount_paid || record.amount || 0)}
            gstAmount={0}
            grandTotal={Number(record.amount_paid || record.amount || 0)}
            termsOrRemarks="Digitally verified via UNIVERSAL ENGICON PVT. LTD. Enterprise QR Verification Portal."
          />
        )}

        {!loading && !record && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
            No matching payment receipt found for reference <span className="font-mono font-bold">{hash}</span>, or the document has not been synced yet.
          </div>
        )}
      </div>
    </div>
  );
}