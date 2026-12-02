import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { normalizeErpRole } from '@/lib/rbac';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, ticketId, email, password, fullName, role, branchCode = 'PAT-HQ', profileId } = body;

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY missing in env.' }, { status: 500 });
    }

    const normalizedRole = normalizeErpRole(role);
    const cleanEmail = (email || '').trim().toLowerCase();

    if (action === 'ACTIVATE') {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return NextResponse.json({ error: 'Valid email ID required.' }, { status: 400 });
      }
      if (!password || password.length < 8) {
        return NextResponse.json({ error: 'Password kam se kam 8 characters ka hona chahiye.' }, { status: 400 });
      }

      const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers();
      if (listErr) return NextResponse.json({ error: listErr.message }, { status: 400 });

      const existing = listData.users.find((u) => u.email?.toLowerCase() === cleanEmail);
      let authUserId: string;

      if (existing) {
        const { data: upd, error: updErr } = await supabaseAdmin.auth.admin.updateUserById(existing.id, {
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName, role: normalizedRole },
        });
        if (updErr || !upd.user) return NextResponse.json({ error: updErr?.message || 'Update failed' }, { status: 400 });
        authUserId = upd.user.id;
      } else {
        const { data: crt, error: crtErr } = await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName, role: normalizedRole },
        });
        if (crtErr || !crt.user) return NextResponse.json({ error: crtErr?.message || 'Create failed' }, { status: 400 });
        authUserId = crt.user.id;
      }

      await supabaseAdmin.from('profiles').delete().ilike('email', cleanEmail).neq('id', authUserId);
      if (ticketId) {
        await supabaseAdmin.from('it_provisioning_requests').update({ corporate_email: cleanEmail }).eq('id', ticketId);
      }

      const { error: profErr } = await supabaseAdmin.from('profiles').upsert(
        { id: authUserId, email: cleanEmail, full_name: fullName, role: normalizedRole, branch_code: branchCode },
        { onConflict: 'id' }
      );
      if (profErr) return NextResponse.json({ error: profErr.message }, { status: 400 });

      if (ticketId) {
        await supabaseAdmin
          .from('it_provisioning_requests')
          .update({ status: 'ACTIVE', assigned_role: normalizedRole })
          .eq('id', ticketId);
      }

      return NextResponse.json({ success: true, userId: authUserId, role: normalizedRole });
    }

    if (action === 'UPDATE_ACTIVE_USER') {
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
      const authUser = listData?.users.find((u) => u.email?.toLowerCase() === cleanEmail);

      if (authUser) {
        const payload: { password?: string; user_metadata: { role: string } } = { user_metadata: { role: normalizedRole } };
        if (password && password.trim().length >= 8) payload.password = password.trim();
        const { error: authUpdErr } = await supabaseAdmin.auth.admin.updateUserById(authUser.id, payload);
        if (authUpdErr) return NextResponse.json({ error: authUpdErr.message }, { status: 400 });
      }

      if (profileId) {
        const { error: profUpdErr } = await supabaseAdmin.from('profiles').update({ role: normalizedRole }).eq('id', profileId);
        if (profUpdErr) return NextResponse.json({ error: profUpdErr.message }, { status: 400 });
      }

      if (ticketId) {
        await supabaseAdmin.from('it_provisioning_requests').update({ assigned_role: normalizedRole }).eq('id', ticketId);
      }

      return NextResponse.json({ success: true, role: normalizedRole });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Server error' }, { status: 500 });
  }
}
