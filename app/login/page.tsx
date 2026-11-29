'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ShieldCheck, Lock, Mail, AlertCircle, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const { data: authData, error: authErr } =
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

      if (authErr || !authData.user) {
        throw new Error(authErr?.message || 'Invalid email or password.');
      }

      // Fetch assigned role from public.profiles
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (profile && profile.is_active === false) {
        await supabase.auth.signOut();
        throw new Error('Aapka ERP account deactivate hai. MD ya IT Admin se sampark karein.');
      }

      const resolvedRole = (
        profile?.role ||
        (cleanEmail.startsWith('md@') || cleanEmail.startsWith('khalidahmad')
          ? 'MD'
          : cleanEmail.startsWith('admin@')
          ? 'ADMIN'
          : 'SITE_ENGINEER')
      ).toUpperCase();

      // Set erp_role cookie & localStorage for middleware & Sidebar
      document.cookie = `erp_role=${encodeURIComponent(
        resolvedRole
      )}; path=/; max-age=86400; SameSite=Lax`;
      localStorage.setItem('erp_role', resolvedRole);

      router.push('/');
      router.refresh();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Login failed. Credentials check karein.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-200 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-300 bg-white p-8 shadow-2xl">
        <div className="mb-6 border-b border-slate-200 pb-4 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-sky-600 text-white shadow-[0_3px_0_#0369a1]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="text-xs font-extrabold uppercase tracking-widest text-sky-700">
            Enterprise ERP Portal
          </div>
          <h1 className="mt-1 text-xl font-black text-slate-900">
            UNIVERSAL ENGICON PVT. LTD.
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Authorized Staff &amp; Management Sign-In
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
              Official Email ID
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@universalengicon.com"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm font-medium text-slate-900 outline-none focus:border-sky-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm font-medium text-slate-900 outline-none focus:border-sky-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-700 bg-sky-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_#0369a1] transition hover:bg-sky-700 active:translate-y-0.5 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing In...
              </>
            ) : (
              'Sign In to ERP Portal'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}