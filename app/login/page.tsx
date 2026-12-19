'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { normalizeErpRole } from '@/lib/rbac';
import {
  Building2,
  Mail,
  Lock,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

/** Exchange the Supabase login for the server-signed ERP session cookie. */
async function startErpSession(accessToken: string) {
  const res = await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'ERP session start nahi hua.');
  }
  return normalizeErpRole(data.role);
}

function homeFor(role: string) {
  if (role === 'IT_ADMIN' || role === 'IT_HEAD' || role === 'HR_MANAGER') return '/hr-provisioning';
  if (role === 'PURCHASE_OFFICER' || role === 'PURCHASE_MANAGER' || role === 'VP_PROCUREMENT') return '/po';
  if (role === 'RE_SALES_MANAGER') return '/leads';
  return '/';
}

export default function EnterpriseLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // If Supabase still remembers the user (ERP cookie expired), restart the session silently
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token || cancelled) return;
      try {
        const role = await startErpSession(token);
        if (!cancelled) window.location.href = homeFor(role);
      } catch {
        /* stay on login page */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error || !data.session) {
      setLoading(false);
      setErrorMsg(error?.message || 'Invalid login credentials.');
      return;
    }

    try {
      const role = await startErpSession(data.session.access_token);
      window.location.href = homeFor(role);
    } catch (err) {
      await supabase.auth.signOut();
      setLoading(false);
      setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-950 p-6 text-white border-b border-amber-500/30">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500 text-slate-950 rounded-xl font-bold">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                Enterprise Resource Planning
              </p>
              <h1 className="text-lg font-extrabold tracking-tight">
                UNIVERSAL ENGICON PVT LTD
              </h1>
              <p className="text-[11px] text-slate-400">
                Civil Construction, Infrastructure &amp; Real Estate • Patna, Bihar
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700">
            <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" />
            <span>Role-Based Access Control (RBAC) Secured Portal</span>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-3 py-2.5 rounded-lg text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2.5 rounded-lg text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                Corporate Email ID
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="department@universalengicon.com"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg shadow-md transition-all disabled:opacity-50"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In to ERP Portal'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="pt-3 border-t border-slate-200 text-[11px] text-slate-500">
            Naya login chahiye? HR Manager / IT Admin se ERP ke andar account banwayein.
          </p>
        </div>
      </div>

    </div>
  );
}
