import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { parseErpRole } from '@/lib/rbac';
import { MD_EMAILS, requireRole } from '@/lib/session';

export async function POST(req: Request) {
  // Only HR / IT heads (and MD / Admin) may create or change logins
  const auth = await requireRole(req, ['IT_ADMIN', 'IT_HEAD', 'HR_MANAGER']);
  if (auth instanceof Response) return auth;

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Server .env.local mein NEXT_PUBLIC_SUPABASE_URL ya SUPABASE_SERVICE_ROLE_KEY missing hai.',
        },
        { status: 500 }
      );
    }

    const body = await req.json();
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const fullName = String(
      body.fullName || body.full_name || cleanEmail.split('@')[0]
    ).trim();
    const role = parseErpRole(String(body.role || ''));
    if (!role) {
      return NextResponse.json(
        { success: false, error: 'Valid ERP role select karein.' },
        { status: 400 }
      );
    }
    const callerIsTop = auth.role === 'MD' || auth.role === 'ADMIN';
    if ((role === 'MD' || role === 'ADMIN') && !callerIsTop) {
      return NextResponse.json(
        { success: false, error: 'MD / ADMIN login sirf MD bana sakte hain.' },
        { status: 403 }
      );
    }
    const branchCode = String(body.branchCode || body.branch_code || 'PAT-HQ').trim();
    const tempPassword = String(
      body.tempPassword ||
        body.password ||
        `Uepl@${crypto.randomUUID().slice(0, 8)}`
    ).trim();
    const requestId = body.requestId ? String(body.requestId) : null;

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return NextResponse.json(
        { success: false, error: 'Valid official email ID enter karein.' },
        { status: 400 }
      );
    }

    if (MD_EMAILS.includes(cleanEmail) && !callerIsTop) {
      return NextResponse.json(
        { success: false, error: 'MD ka email sirf MD khud badal sakte hain.' },
        { status: 403 }
      );
    }

    if (tempPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Password kam se kam 8 characters ka hona chahiye.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    let userId = '';

    // 1. Seedha createUser try karein (listUsers avoid karke)
    const { data: createdData, error: createErr } =
      await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role,
          erp_role: role,
          branch_code: branchCode,
        },
      });

    if (!createErr && createdData?.user) {
      userId = createdData.user.id;
    } else {
      // Agar user pehle se registered hai, to profiles table se ID nikal kar update karein
      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('email', cleanEmail)
        .maybeSingle();

      if (!existingProfile?.id) {
        return NextResponse.json(
          {
            success: false,
            error: `User creation error: ${createErr?.message || 'Could not create or locate user'}`,
          },
          { status: 400 }
        );
      }

      const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
        existingProfile.id,
        {
          password: tempPassword,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            role,
            erp_role: role,
            branch_code: branchCode,
          },
        }
      );

      if (updateErr) {
        return NextResponse.json(
          { success: false, error: `Auth update error: ${updateErr.message}` },
          { status: 400 }
        );
      }

      userId = existingProfile.id;
    }

    // 2. public.profiles table mein role aur details sync karein
    const { error: profileErr } = await supabaseAdmin.from('profiles').upsert(
      {
        id: userId,
        email: cleanEmail,
        full_name: fullName,
        role,
        branch_code: branchCode,
      },
      { onConflict: 'id' }
    );

    if (profileErr) {
      return NextResponse.json(
        { success: false, error: `Profiles sync error: ${profileErr.message}` },
        { status: 400 }
      );
    }

    // 3. Agar HR Provisioning ticket ID di gayi hai to use PROVISIONED mark karein
    if (requestId) {
      await supabaseAdmin
        .from('hr_provisioning_requests')
        .update({
          status: 'PROVISIONED',
          provisioned_at: new Date().toISOString(),
        })
        .eq('id', requestId);
    }

    return NextResponse.json({
      success: true,
      userId,
      email: cleanEmail,
      fullName,
      role,
      tempPassword,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Unexpected server error',
      },
      { status: 500 }
    );
  }
}