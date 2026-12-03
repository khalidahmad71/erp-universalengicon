'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { normalizeErpRole, setErpRoleCookieClient } from '@/lib/rbac';
import {
  Building2,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  ArrowRight,
} from 'lucide-react';

const MD_ALLOWED_EMAILS = [
  'md@universalengicon.com',
  'khalidahmad@universalengicon.com',
];

export default function EnterpriseLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [resetLoading, setResetLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Corporate Email aur Password dono enter karein.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data.user) {
        setErrorMsg(error?.message || 'Invalid login credentials.');
        setLoading(false);
        return;
      }

      // Fetch assigned role from profiles table
      let rawRole = (data.user.user_metadata?.role as string) || '';
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profile) {
        if (profile.is_active === false) {
          await supabase.auth.signOut();
          setErrorMsg(
            'Aapka ERP account abhi IT Provisioning Desk se activate nahi hua hai.'
          );
          setLoading(false);
          return;
        }
        if (profile.role) {
          rawRole = String(profile.role);
        }
      }

      // Enforce MD role for Managing Director emails
      if (MD_ALLOWED_EMAILS.includes(cleanEmail)) {
        rawRole = 'MD';
      }

      const finalRole = normalizeErpRole(rawRole);
      setErpRoleCookieClient(finalRole);

      router.push('/');
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Login process mein error aaya.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMdPasswordReset = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg('Password reset ke liye pehle apna MD email address enter karein.');
      return;
    }

    if (!MD_ALLOWED_EMAILS.includes(cleanEmail)) {
      setErrorMsg(
        'Self-service password reset sirf Managing Director (MD) email ke liye enabled hai. Staff users IT Admin se sampark karein.'
      );
      return;
    }

    setResetLoading(true);
    try {
      const redirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}/login`
          : 'https://erp-universalengicon.vercel.app/login';

      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo,
      });

      if (error) {
        setErrorMsg(`Reset email error: ${error.message}`);
      } else {
        setInfoMsg(
          `Password recovery link ${cleanEmail} par bhej diya gaya hai. Apna inbox check karein.`
        );
      }
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Corporate Header */}
        <div className="bg-slate-900 text-white px-7 py-6 border-b-4 border-amber-500">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500 text-slate-950 rounded-xl shadow">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
                Enterprise Resource Planning
              </div>
              <h1 className="text-lg font-extrabold tracking-tight">
                UNIVERSAL ENGICON PVT LTD
              </h1>
            </div>
          </div>
          <p className="text-xs text-slate-300 mt-2">
            Civil Construction, Infrastructure &amp; Real Estate • Patna, Bihar
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="p-7 space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-slate-100 px-3 py-2 rounded-lg border border-slate-200">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Role-Based Access Control (RBAC) Secured Portal</span>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{infoMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-700 mb-1.5">
              Corporate Email ID
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="khalidahmad@universalengicon.com"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold uppercase text-slate-700">
                Password
              </label>
              <button
                type="button"
                disabled={resetLoading}
                onClick={handleMdPasswordReset}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:underline disabled:opacity-50"
              >
                <KeyRound className="w-3 h-3" />
                {resetLoading ? 'Sending...' : 'MD Reset Password'}
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Toggle password visibility"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-[0_3px_0_0_#f59e0b] active:translate-y-[1px] transition-all disabled:opacity-50"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In to ERP Portal'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}