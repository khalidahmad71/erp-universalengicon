import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

// Public QR verification: returns ONLY the fields printed on the receipt,
// looked up by exact receipt number. No other customer data leaves the server.
export async function GET(req: Request) {
  const ref = new URL(req.url).searchParams.get('ref')?.trim() || '';
  if (!ref || ref.length > 80 || !/^[A-Za-z0-9/_-]+$/.test(ref)) {
    return NextResponse.json({ found: false }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ found: false }, { status: 500 });

  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await db
    .from('customer_receipts')
    .select('receipt_no, payment_date, created_at, project_name, customer_name, payment_mode, unit_number, amount_paid, amount')
    .eq('receipt_no', ref)
    .maybeSingle();

  if (!data) return NextResponse.json({ found: false });
  return NextResponse.json({ found: true, record: data });
}
