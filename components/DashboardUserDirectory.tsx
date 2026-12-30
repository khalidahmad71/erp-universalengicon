'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  Users,
  Search,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  ExternalLink,
  Mail,
  Phone,
  Building2,
} from 'lucide-react';

interface ProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  role: string | null;
  department?: string | null;
}

interface HrEmployeeRow {
  employee_code: string;
  full_name: string;
  designation: string;
  department: string;
  project_site: string;
  mobile: string | null;
  email: string | null;
  status: string;
}

interface CombinedUserRow {
  id: string;
  userIdEmail: string;
  fullName: string;
  employeeCode: string | null;
  phone: string;
  designation: string;
  erpRole: string;
  department: string;
  site: string | null;
}

export default function DashboardUserDirectory() {
  const [users, setUsers] = useState<CombinedUserRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setErrorMsg(null);

    const [profRes, empRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, email, full_name, role, department')
        .order('full_name', { ascending: true }),
      supabase
        .from('corporate_hr_employees')
        .select('employee_code, full_name, designation, department, project_site, mobile, email, status'),
    ]);

    if (profRes.error) {
      setErrorMsg(`Users load error: ${profRes.error.message}`);
      setLoading(false);
      return;
    }

    const profiles = (profRes.data as ProfileRow[]) || [];
    const hrEmployees = !empRes.error && empRes.data ? (empRes.data as HrEmployeeRow[]) : [];

    const hrByEmail = new Map<string, HrEmployeeRow>();
    for (const emp of hrEmployees) {
      if (emp.email) {
        hrByEmail.set(emp.email.trim().toLowerCase(), emp);
      }
    }

    const merged: CombinedUserRow[] = profiles.map((p) => {
      const cleanEmail = (p.email || '').trim().toLowerCase();
      const hrMatch = hrByEmail.get(cleanEmail);

      return {
        id: p.id,
        userIdEmail: p.email || '-',
        fullName: p.full_name || hrMatch?.full_name || 'ERP User',
        employeeCode: hrMatch?.employee_code || null,
        phone: hrMatch?.mobile?.trim() || '-',
        designation: hrMatch?.designation || p.role || 'Staff',
        erpRole: (p.role || 'STAFF').toUpperCase(),
        department: hrMatch?.department || p.department || 'Corporate',
        site: hrMatch?.project_site || null,
      };
    });

    setUsers(merged);
    setLoading(false);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.userIdEmail.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.designation.toLowerCase().includes(q) ||
        u.erpRole.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q) ||
        (u.employeeCode && u.employeeCode.toLowerCase().includes(q))
    );
  }, [users, searchQuery]);

  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      setTimeout(() => setCopiedEmail(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      {/* Header Bar */}
      <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 text-white rounded-lg shadow-xs">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm md:text-base font-extrabold text-slate-900">
              Active ERP Users Directory (User ID, Phone, Department &amp; Designation)
            </h2>
            <p className="text-xs text-slate-500">
              Total Active Logins: <strong className="text-indigo-700">{users.length}</strong> • IT module mein jaane ki zaroorat nahi
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, phone, dept, ID..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={loadUsers}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <Link
            href="/hr-provisioning"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
          >
            Manage in IT
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-50 text-rose-700 text-xs font-semibold border-b border-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Loading ERP Users Directory...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Koi matching user nahi mila.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600 z-10">
              <tr>
                <th className="py-2.5 px-4">Employee Name</th>
                <th className="py-2.5 px-4">User ID (Login Email)</th>
                <th className="py-2.5 px-4">Phone No.</th>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4">Designation</th>
                <th className="py-2.5 px-4">ERP Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-indigo-50/40 transition-colors">
                  <td className="py-2.5 px-4">
                    <div className="font-bold text-slate-900">{u.fullName}</div>
                    {u.employeeCode && (
                      <div className="text-[10px] font-mono text-sky-700">
                        {u.employeeCode}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono text-slate-800">{u.userIdEmail}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyEmail(u.userIdEmail)}
                        title="Copy User ID"
                        className="p-1 text-slate-400 hover:text-indigo-700 rounded cursor-pointer"
                      >
                        {copiedEmail === u.userIdEmail ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-1.5 font-mono text-slate-700">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{u.phone}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{u.department}</span>
                    </div>
                    {u.site && (
                      <div className="text-[10px] font-mono text-slate-400 pl-5">
                        Site: {u.site}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-800">
                    {u.designation}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded">
                      <ShieldCheck className="w-3 h-3" />
                      {u.erpRole}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}