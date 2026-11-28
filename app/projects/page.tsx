'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  PlusCircle,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface ProjectRow {
  id: string | number;
  project_name?: string | null;
  name?: string | null;
  location?: string | null;
  client_name?: string | null;
  project_type?: string | null;
  status?: string | null;
  created_at?: string | null;
}

const PROJECTS_LOCAL_KEY = 'ue_projects_master_v1';

function readLocalProjects(): ProjectRow[] {
  try {
    const raw = localStorage.getItem(PROJECTS_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectRow[]) : [];
  } catch {
    return [];
  }
}

function saveLocalProjects(rows: ProjectRow[]) {
  try {
    localStorage.setItem(PROJECTS_LOCAL_KEY, JSON.stringify(rows));
  } catch {}
}

export default function ProjectsMasterPage() {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [projectName, setProjectName] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [clientName, setClientName] = useState<string>('');
  const [projectType, setProjectType] = useState<string>('Real Estate');
  const [status, setStatus] = useState<string>('ACTIVE');

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const local = readLocalProjects();

    try {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        setErrorMsg(`Supabase fetch warning: ${error.message}`);
        setProjects(local);
        return;
      }

      const rows = Array.isArray(data) ? (data as ProjectRow[]) : [];
      const cleanedRows = rows.filter(
        (r) => !(r.name || r.project_name || '').toLowerCase().includes('godrej zen')
      );
      setProjects(cleanedRows);
      saveLocalProjects(cleanedRows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load projects.');
      setProjects(local);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const cleanName = projectName.trim();
    const cleanLocation = location.trim();
    const cleanClient = clientName.trim() || 'UNIVERSAL ENGICON PVT LTD';

    if (!cleanName) {
      setErrorMsg('Please enter Project / Site Name.');
      setSubmitting(false);
      return;
    }

    try {
      const primaryPayload: Record<string, string | null> = {
        name: cleanName,
        location: cleanLocation || null,
        client_name: cleanClient,
        project_type: projectType,
        status,
      };

      let { data, error } = await supabase
        .from('projects')
        .insert([primaryPayload])
        .select('*');

      if (error && error.message.includes('column')) {
        const minimalPayload: Record<string, string | null> = {
          name: cleanName,
          location: cleanLocation || null,
          status,
        };
        const retry = await supabase
          .from('projects')
          .insert([minimalPayload])
          .select('*');
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        setErrorMsg(`Database save failed: ${error.message}`);
        return;
      }

      await loadProjects();
      setStatusMsg(`Project "${cleanName}" saved to Supabase.`);
      setProjectName('');
      setLocation('');
      setClientName('');

      if (Array.isArray(data) && data.length > 0) {
        setProjects((prev) => {
          const exists = prev.some((r) => String(r.id) === String(data[0].id));
          const merged = exists ? prev : ([data[0], ...prev] as ProjectRow[]);
          saveLocalProjects(merged);
          return merged;
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unexpected error saving project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf7f2] text-stone-900 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)]">
          <div>
            <div className="inline-flex items-center gap-2 text-amber-700 text-xs font-extrabold uppercase tracking-widest">
              <Building2 className="w-4 h-4" />
              Project &amp; Site Master
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight mt-1">
              Projects &amp; Sites — UNIVERSAL ENGICON PVT LTD
            </h1>
            <p className="text-xs text-stone-600 mt-1">
              Yahan se add kiye gaye sabhi projects Material Request, BOQ, DPR, Store aur Site Payments mein dikhenge.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/mr"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold uppercase tracking-wide shadow-[0_3px_0_#92400e] transition-all"
            >
              Go to MR Module
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={loadProjects}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4efe6] hover:bg-stone-200 text-stone-800 border border-stone-300 text-xs font-bold uppercase shadow-[0_3px_0_#d6cfc2] transition-all cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <form
          onSubmit={handleAddProject}
          className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] space-y-4"
        >
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
            + Add New Project / Site
          </h2>

          {statusMsg && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Project / Site Name *
              </label>
              <input
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. SAHAR APARTMENT"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                City / Site Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. PATNA"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Category
              </label>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              >
                <option value="Real Estate">Real Estate</option>
                <option value="Civil & Infra">Civil &amp; Infra</option>
                <option value="Commercial">Commercial</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="PLANNING">PLANNING</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Client / Ownership Entity
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="LANDOWNER 50% BUILDER 50%"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-[#faf7f2] font-extrabold text-sm shadow-[0_4px_0_#44403c] transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {submitting ? 'Saving Project...' : 'Save New Project'}
          </button>
        </form>

        <div className="bg-white border border-stone-200 rounded-2xl shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200 bg-[#f7f3eb]">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
              Active Projects ({projects.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#faf7f2] text-stone-600 uppercase border-b border-stone-200">
                  <th className="py-3.5 px-4 font-extrabold">Project / Site Name</th>
                  <th className="py-3.5 px-4 font-extrabold">Type</th>
                  <th className="py-3.5 px-4 font-extrabold">Location</th>
                  <th className="py-3.5 px-4 font-extrabold">Client</th>
                  <th className="py-3.5 px-4 font-extrabold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-stone-500">
                      {loading
                        ? 'Loading projects...'
                        : 'No projects yet. Add your first project using the form above.'}
                    </td>
                  </tr>
                ) : (
                  projects.map((p) => {
                    const title = p.name || p.project_name || `#${p.id}`;
                    return (
                      <tr key={String(p.id)} className="hover:bg-[#faf7f2]">
                        <td className="py-3.5 px-4 font-bold text-stone-900">{title}</td>
                        <td className="py-3.5 px-4 text-stone-700">{p.project_type || 'Real Estate'}</td>
                        <td className="py-3.5 px-4 text-stone-700">{p.location || '-'}</td>
                        <td className="py-3.5 px-4 text-stone-700">{p.client_name || '-'}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 font-extrabold">
                            {p.status || 'ACTIVE'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}