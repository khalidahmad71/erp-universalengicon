import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { parseErpRole } from '@/lib/rbac';
import {
  MD_EMAILS,
  clearCookieHeaders,
  getRequestSession,
  sessionCookieHeaders,
  signSession,
} from '@/lib/session';

export const dynamic = 'force-dynamic';

function withCookies(res: NextResponse, cookies: string[]) {
  cookies.forEach((c) => res.headers.append('Set-Cookie', c));
  return res;
}

// POST { accessToken } -> verifies the Supabase login on the server, reads the
// role from the profiles table and issues the signed ERP session cookie.
export async function POST(req: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anon) {
      return NextResponse.json({ success: false, error: 'Supabase settings missing on server.' }, { status: 500 });
    }

    const { accessToken } = await req.json().catch(() => ({ accessToken: '' }));
    if (!accessToken || typeof accessToken !== 'string') {
      return NextResponse.json({ success: false, error: 'Login token missing.' }, { status: 400 });
    }

    // 1. Ask Supabase who this token belongs to (cannot be faked by the browser)
    const authClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: userErr } = await authClient.auth.getUser(accessToken);
    const user = userData?.user;
    if (userErr || !user || !user.email) {
      return NextResponse.json({ success: false, error: 'Login verify nahi hua. Dobara sign in karein.' }, { status: 401 });
    }
    const email = user.email.trim().toLowerCase();

    // 2. Role from profiles (service key if available, else the user's own token)
    const db = service
      ? createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } })
      : createClient(url, anon, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: `Bearer ${accessToken}` } },
        });
    const { data: profile } = await db
      .from('profiles')
      .select('role, full_name')
      .eq('id', user.id)
      .maybeSingle();

    let role = parseErpRole(profile?.role as string | undefined);
    if (MD_EMAILS.includes(email)) role = 'MD';

    if (!role) {
      return withCookies(
        NextResponse.json(
          {
            success: false,
            error: 'Aapke account ko abhi koi ERP role nahi mila hai. HR / IT Admin se role assign karwayein.',
          },
          { status: 403 }
        ),
        clearCookieHeaders()
      );
    }

    const name = String(profile?.full_name || user.user_metadata?.full_name || email);
    const token = await signSession({ uid: user.id, email, name, role });

    return withCookies(NextResponse.json({ success: true, role, name, email }), sessionCookieHeaders(token, role));
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Session error' },
      { status: 500 }
    );
  }
}

// GET -> who am I (from the signed cookie)
export async function GET(req: Request) {
  const s = await getRequestSession(req);
  if (!s) return NextResponse.json({ success: false }, { status: 401 });
  return NextResponse.json({ success: true, role: s.role, name: s.name, email: s.email });
}

// DELETE -> sign out
export async function DELETE() {
  return withCookies(NextResponse.json({ success: true }), clearCookieHeaders());
}
