import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  try {
    const { userId, email, newPassword } = await req.json();

    if ((!userId && !email) || !newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: "Valid email/userId aur kam se kam 6 characters ka password zaroori hai." },
        { status: 400 }
      );
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    let targetUserId = userId;

    if (!targetUserId && email) {
      const cleanEmail = email.trim().toLowerCase();
      const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      if (listErr) {
        return NextResponse.json({ error: listErr.message }, { status: 400 });
      }
      const found = listData.users.find(
        (u) => u.email?.toLowerCase() === cleanEmail
      );
      if (!found) {
        return NextResponse.json(
          { error: `User (${cleanEmail}) Auth system mein nahi mila.` },
          { status: 404 }
        );
      }
      targetUserId = found.id;
    }

    const { error } = await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
      password: newPassword.trim(),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    );
  }
}
