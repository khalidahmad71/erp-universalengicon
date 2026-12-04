'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { normalizeErpRole, setErpRoleCookieClient } from '@/lib/rbac';
import {
  Building2,
  Mail,
  Lock,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  UserCog,
  X,
} from 'lucide-react';

const MD_EMAILS = ['md@universalengicon.com', 'khalidahmad@universalengicon.com'];

export default function EnterpriseLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Direct ERP Bootstrap Modal (Create IT_ADMIN / HR_MANAGER directly from ERP)
  const [showBootstrap, setShowBootstrap] = useState(false);
  const [bootEmail, setBootEmail] = useState('it@universalengicon.com');
  const [bootName, setBootName] = useState('IT Department Admin');
  const [bootRole, setBootRole] = useState<'IT_ADMIN' | 'HR_MANAGER'>('IT_ADMIN');
  const [bootPassword, setBootPassword] = useState('Uepl@2026');
  const [bootLoading, setBootLoading] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);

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

    if (error || !data.user) {
      setLoading(false);
      setErrorMsg(error?.message || 'Invalid login credentials.');
      return;
    }

    let rawRole = (data.user.user_metadata?.role as string) || '';

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profile?.role) {
      rawRole = String(profile.role);
    }

    if (MD_EMAILS.includes(cleanEmail)) {
      rawRole = 'MD';
    }

    const verifiedRole = normalizeErpRole(rawRole);
    setErpRoleCookieClient(verifiedRole);
    setLoading(false);

    if (verifiedRole === 'IT_ADMIN' || verifiedRole === 'HR_MANAGER') {
      window.location.href = '/hr-provisioning';
    } else if (
      verifiedRole === 'PURCHASE_OFFICER' ||
      verifiedRole === 'PURCHASE_MANAGER' ||
      verifiedRole === 'VP_PROCUREMENT'
    ) {
      window.location.href = '/po';
    } else {
      window.location.href = '/';
    }
  };

  const handleDirectDepartmentSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBootLoading(true);
    setBootError(null);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const cleanBootEmail = bootEmail.trim().toLowerCase();
      const cleanBootPass = bootPassword.trim();

      const res = await fetch('/api/it/provision-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanBootEmail,
          fullName: bootName.trim(),
          role: bootRole,
          branchCode: 'PAT-HQ',
          tempPassword: cleanBootPass,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setBootLoading(false);
        setBootError(data.error || 'Account setup failed.');
        return;
      }

      // Account bante hi automatic Sign-In karke page shift karein
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanBootEmail,
        password: cleanBootPass,
      });

      setBootLoading(false);

      if (signInErr) {
        setEmail(cleanBootEmail);
        setPassword(cleanBootPass);
        setShowBootstrap(false);
        setErrorMsg(
          `Account ban gaya, lekin auto-login mein error aaya: ${signInErr.message}`
        );
        return;
      }

      const verifiedRole = normalizeErpRole(bootRole);
      setErpRoleCookieClient(verifiedRole);
      setShowBootstrap(false);
      window.location.href = '/hr-provisioning';
    } catch (err) {
      setBootLoading(false);
      setBootError(err instanceof Error ? err.message : 'Network error.');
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

          {/* Direct ERP Admin / HR Setup Trigger */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">First-time Department Setup?</span>
            <button
              type="button"
              onClick={() => {
                setBootError(null);
                setShowBootstrap(true);
              }}
              className="inline-flex items-center gap-1.5 font-bold text-sky-700 hover:text-sky-900"
            >
              <UserCog className="w-4 h-4" />
              Create IT Admin / HR Login
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Create IT_ADMIN or HR_MANAGER directly from ERP */}
      {showBootstrap && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-sky-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  Direct ERP Department Admin Setup
                </h2>
              </div>
              <button
                onClick={() => setShowBootstrap(false)}
                className="p-1 text-slate-500 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDirectDepartmentSetup} className="p-5 space-y-3.5 text-sm">
              {bootError && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-800 p-2.5 rounded-lg text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{bootError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Select Department Head Role
                </label>
                <select
                  value={bootRole}
                  onChange={(e) => {
                    const r = e.target.value as 'IT_ADMIN' | 'HR_MANAGER';
                    setBootRole(r);
                    if (r === 'IT_ADMIN') {
                      setBootEmail('it@universalengicon.com');
                      setBootName('IT Department Admin');
                    } else {
                      setBootEmail('hr@universalengicon.com');
                      setBootName('HR Manager - Patna HO');
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="IT_ADMIN">IT_ADMIN (Creates All Staff Logins)</option>
                  <option value="HR_MANAGER">HR_MANAGER (Staff Onboarding &amp; Roles)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  required
                  type="text"
                  value={bootName}
                  onChange={(e) => setBootName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Official Login Email
                </label>
                <input
                  required
                  type="email"
                  value={bootEmail}
                  onChange={(e) => setBootEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Set Password
                </label>
                <input
                  required
                  type="text"
                  value={bootPassword}
                  onChange={(e) => setBootPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBootstrap(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bootLoading}
                  className="px-4 py-2 text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 rounded-lg disabled:opacity-50"
                >
                  {bootLoading ? 'Creating & Logging In...' : `Create ${bootRole} Account`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
