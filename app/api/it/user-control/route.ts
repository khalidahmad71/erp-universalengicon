import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { parseErpRole } from '@/lib/rbac';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, userId, newRole } = body as {
      action: 'LOCK' | 'UNLOCK' | 'UPDATE_ROLE' | 'FORCE_LOGOUT';
      userId: string;
      newRole?: string;
    };

    if (!userId || !action) {
      return NextResponse.json(
        { success: false, error: 'userId aur action zaroori hain.' },
        { status: 400 }
      );
    }

    if (action === 'LOCK') {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        ban_duration: '876000h', // ~100 years suspend
      });
      if (error) throw error;
      return NextResponse.json({ success: true, message: 'User account locked.' });
    }

    if (action === 'UNLOCK') {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        ban_duration: 'none',
      });
      if (error) throw error;
      return NextResponse.json({ success: true, message: 'User account unlocked.' });
    }

    if (action === 'UPDATE_ROLE') {
      if (!newRole) {
        return NextResponse.json(
          { success: false, error: 'newRole zaroori hai.' },
          { status: 400 }
        );
      }

      const normalizedRole = parseErpRole(newRole);
      if (!normalizedRole || normalizedRole === 'PENDING') {
        return NextResponse.json(
          { success: false, error: `Invalid ERP Role: "${newRole}". Valid role code enter karein.` },
          { status: 400 }
        );
      }

      const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        user_metadata: { role: normalizedRole },
      });
      if (authErr) throw authErr;

      const { error: profErr } = await supabaseAdmin
        .from('profiles')
        .update({ role: normalizedRole })
        .eq('id', userId);
      if (profErr) throw profErr;

      return NextResponse.json({
        success: true,
        role: normalizedRole,
        message: `Role updated to ${normalizedRole}.`,
      });
    }

    if (action === 'FORCE_LOGOUT') {
      const { error } = await supabaseAdmin.auth.admin.signOut(userId, 'global');
      if (error) throw error;
      return NextResponse.json({
        success: true,
        message: 'User logged out from all devices.',
      });
    }

    return NextResponse.json(
      { success: false, error: 'Invalid action.' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'IT User Control API error.' },
      { status: 500 }
    );
  }
}