'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ClipboardList,
  PlusCircle,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Package,
  Clock,
} from 'lucide-react';
import { useWorkSession } from '@/hooks/useWorkSession';
import { supabase } from '@/lib/supabase';
import { getClientErpRole } from '@/lib/erp-session';
import type { ErpRole } from '@/lib/rbac';

interface ProjectOption {
  id: string | number;
  name?: string | null;
  project_name?: string | null;
  site_name?: string | null;
  title?: string | null;
}

interface MaterialCatalogItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  hsn_code: string;
  gst_rate: number;
}

interface MaterialRequestRow {
  id: string | number;
  mr_no?: string | null;
  mr_number?: string | null;
  project_id?: string | number | null;
  project_name?: string | null;
  project_site?: string | null;
  site_name?: string | null;
  project?: string | { name?: string | null; title?: string | null } | null;
  projects?: { name?: string | null; title?: string | null; site_name?: string | null } | null;
  material_desc?: string | null;
  material_name?: string | null;
  item_name?: string | null;
  quantity?: number | null;
  unit?: string | null;
  requested_by?: string | null;
  needed_by?: string | null;
  required_by?: string | null;
  status?: string | null;
  remarks?: string | null;
  created_at?: string | null;
}

const MR_LOCAL_STORAGE_KEY = 'ue_material_requests_cache_v1';
const PROJECTS_LOCAL_KEY = 'ue_projects_master_v1';

const DEFAULT_MATERIALS_CATALOG: MaterialCatalogItem[] = [
  { id: 'def-1', name: 'OPC 53 Grade Cement (50 Kg Bag)', category: 'Civil & Structural', unit: 'Bags', hsn_code: '2523', gst_rate: 28 },
  { id: 'def-2', name: 'PPC Cement (50 Kg Bag)', category: 'Civil & Structural', unit: 'Bags', hsn_code: '2523', gst_rate: 28 },
  { id: 'def-3', name: 'TMT Steel Bar Fe-550D — 8mm', category: 'Civil & Structural', unit: 'MT', hsn_code: '7214', gst_rate: 18 },
  { id: 'def-4', name: 'TMT Steel Bar Fe-550D — 10mm', category: 'Civil & Structural', unit: 'MT', hsn_code: '7214', gst_rate: 18 },
  { id: 'def-5', name: 'TMT Steel Bar Fe-550D — 12mm', category: 'Civil & Structural', unit: 'MT', hsn_code: '7214', gst_rate: 18 },
  { id: 'def-6', name: 'TMT Steel Bar Fe-550D — 16mm', category: 'Civil & Structural', unit: 'MT', hsn_code: '7214', gst_rate: 18 },
  { id: 'def-7', name: 'TMT Steel Bar Fe-550D — 20mm', category: 'Civil & Structural', unit: 'MT', hsn_code: '7214', gst_rate: 18 },
  { id: 'def-8', name: 'TMT Steel Bar Fe-550D — 25mm', category: 'Civil & Structural', unit: 'MT', hsn_code: '7214', gst_rate: 18 },
  { id: 'def-9', name: 'Annealed Binding Wire (18 Gauge)', category: 'Civil & Structural', unit: 'Kg', hsn_code: '7217', gst_rate: 18 },
  { id: 'def-10', name: 'Coarse River Sand (Sone Balu)', category: 'Civil & Structural', unit: 'Cum', hsn_code: '2505', gst_rate: 5 },
  { id: 'def-11', name: 'Fine Plaster Sand', category: 'Civil & Structural', unit: 'Cum', hsn_code: '2505', gst_rate: 5 },
  { id: 'def-12', name: 'Crushed Stone Aggregate 20mm (Gitti)', category: 'Civil & Structural', unit: 'Cum', hsn_code: '2517', gst_rate: 5 },
  { id: 'def-13', name: 'Crushed Stone Aggregate 10mm', category: 'Civil & Structural', unit: 'Cum', hsn_code: '2517', gst_rate: 5 },
  { id: 'def-14', name: 'Red Clay Bricks (First Class)', category: 'Masonry & Blocks', unit: 'Nos', hsn_code: '6904', gst_rate: 5 },
  { id: 'def-15', name: 'AAC Blocks (600x200x200mm)', category: 'Masonry & Blocks', unit: 'Cum', hsn_code: '6810', gst_rate: 18 },
  { id: 'def-16', name: 'Fly Ash Bricks', category: 'Masonry & Blocks', unit: 'Nos', hsn_code: '6810', gst_rate: 5 },
  { id: 'def-17', name: 'Block Joining Mortar (40 Kg Bag)', category: 'Masonry & Blocks', unit: 'Bags', hsn_code: '3824', gst_rate: 18 },
  { id: 'def-18', name: 'Waterproofing Compound (Integral Liquid)', category: 'Chemicals & Waterproofing', unit: 'Ltr', hsn_code: '3824', gst_rate: 18 },
  { id: 'def-19', name: 'SBR Latex Waterproofing Chemical', category: 'Chemicals & Waterproofing', unit: 'Ltr', hsn_code: '3824', gst_rate: 18 },
  { id: 'def-20', name: 'Shuttering Plywood (12mm Marine Grade)', category: 'Formwork & Shuttering', unit: 'Nos', hsn_code: '4412', gst_rate: 18 },
  { id: 'def-21', name: 'Shuttering Release Oil', category: 'Formwork & Shuttering', unit: 'Ltr', hsn_code: '2710', gst_rate: 18 },
  { id: 'def-22', name: 'CPVC Pipe 1 Inch (SDR-11)', category: 'Plumbing & Sanitary', unit: 'Rmt', hsn_code: '3917', gst_rate: 18 },
  { id: 'def-23', name: 'UPVC SWR Pipe 4 Inch (110mm)', category: 'Plumbing & Sanitary', unit: 'Rmt', hsn_code: '3917', gst_rate: 18 },
  { id: 'def-24', name: 'FR PVC Insulated Copper Wire 1.5 sq.mm', category: 'Electrical & Conduit', unit: 'Nos', hsn_code: '8544', gst_rate: 18 },
  { id: 'def-25', name: 'FR PVC Insulated Copper Wire 2.5 sq.mm', category: 'Electrical & Conduit', unit: 'Nos', hsn_code: '8544', gst_rate: 18 },
  { id: 'def-26', name: 'Heavy Duty PVC Conduit Pipe 25mm', category: 'Electrical & Conduit', unit: 'Rmt', hsn_code: '3917', gst_rate: 18 },
  { id: 'def-27', name: 'Vitrified Floor Tiles (600x600mm)', category: 'Finishing & Paint', unit: 'Sqft', hsn_code: '6907', gst_rate: 18 },
  { id: 'def-28', name: 'White Cement Wall Putty (40 Kg Bag)', category: 'Finishing & Paint', unit: 'Bags', hsn_code: '3214', gst_rate: 18 },
  { id: 'def-29', name: 'Interior Acrylic Emulsion Paint', category: 'Finishing & Paint', unit: 'Ltr', hsn_code: '3209', gst_rate: 18 },
  { id: 'def-30', name: 'Exterior Weatherproof Emulsion Paint', category: 'Finishing & Paint', unit: 'Ltr', hsn_code: '3209', gst_rate: 18 },
];

function getProjectLabel(p?: ProjectOption | null): string {
  if (!p) return '';
  const vals = [p.name, p.project_name, p.site_name, p.title];
  const hit = vals.find((v) => typeof v === 'string' && v.trim().length > 0);
  return hit ? hit.trim() : '';
}

function resolveRowProjectName(
  row?: Partial<MaterialRequestRow> | null,
  projectLookup?: Map<string, string>
): string {
  if (!row) return '';

  if (typeof row.project === 'string' && row.project.trim()) {
    return row.project.trim();
  }
  if (typeof row.project === 'object' && row.project) {
    const nested = row.project.name || row.project.title;
    if (typeof nested === 'string' && nested.trim()) return nested.trim();
  }

  const anyRow = row as Record<string, unknown>;
  const extraVals = [
    anyRow.project_title,
    anyRow.site,
    anyRow.work_site,
    anyRow.projectName,
    anyRow.siteName,
  ];
  const foundExtra = extraVals.find(
    (v) => typeof v === 'string' && v.trim().length > 0
  ) as string | undefined;
  if (foundExtra) return foundExtra.trim();

  const directCandidates = [
    row.project_name,
    row.project_site,
    row.site_name,
    row.projects?.name,
    row.projects?.title,
    row.projects?.site_name,
  ];
  const foundDirect = directCandidates.find(
    (v) => typeof v === 'string' && v.trim().length > 0
  );
  if (foundDirect) return foundDirect.trim();

  if (row.project_id !== undefined && row.project_id !== null && projectLookup) {
    const mapped = projectLookup.get(String(row.project_id));
    if (mapped) return mapped;
  }

  return '';
}

function readLocalCache(): MaterialRequestRow[] {
  try {
    const raw = localStorage.getItem(MR_LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MaterialRequestRow[]) : [];
  } catch {
    return [];
  }
}

function saveLocalCache(rows: MaterialRequestRow[]) {
  try {
    localStorage.setItem(MR_LOCAL_STORAGE_KEY, JSON.stringify(rows));
  } catch {}
}

function readLocalProjects(): ProjectOption[] {
  try {
    const raw = localStorage.getItem(PROJECTS_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectOption[]) : [];
  } catch {
    return [];
  }
}

function saveLocalProjects(rows: ProjectOption[]) {
  try {
    localStorage.setItem(PROJECTS_LOCAL_KEY, JSON.stringify(rows));
  } catch {}
}

const INITIAL_MR_DRAFT = {
  selectedProject: '',
  materialName: '',
  quantity: '',
  unit: 'Bags',
  neededBy: '',
  remarks: '',
};

export default function MaterialRequestsPage() {
  const [role, setRole] = useState<ErpRole | null>(null);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [materialsList, setMaterialsList] = useState<MaterialCatalogItem[]>(
    DEFAULT_MATERIALS_CATALOG
  );
  const [mrs, setMrs] = useState<MaterialRequestRow[]>([]);
  const [selectedMrId, setSelectedMrId] = useState<string | number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [savingQuickProj, setSavingQuickProj] = useState<boolean>(false);
  const [savingQuickMat, setSavingQuickMat] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [mrNo, setMrNo] = useState<string>('');
  const {
    formData: mrDraft,
    setFormData: setMrDraft,
    hasRestoredDraft,
    clearDraft,
  } = useWorkSession({
    pageLabel: 'Material Requests (MR)',
    draftKey: 'mr_create_draft',
    defaultTab: 'CREATE',
    initialForm: INITIAL_MR_DRAFT,
  });

  const { selectedProject, materialName, quantity, unit, neededBy, remarks } = mrDraft;
  const setSelectedProject = (v: string) => setMrDraft((p) => ({ ...p, selectedProject: v }));
  const setMaterialName = (v: string) => setMrDraft((p) => ({ ...p, materialName: v }));
  const setQuantity = (v: string) => setMrDraft((p) => ({ ...p, quantity: v }));
  const setUnit = (v: string) => setMrDraft((p) => ({ ...p, unit: v }));
  const setNeededBy = (v: string) => setMrDraft((p) => ({ ...p, neededBy: v }));
  const setRemarks = (v: string) => setMrDraft((p) => ({ ...p, remarks: v }));

  const [showQuickProjectBox, setShowQuickProjectBox] = useState<boolean>(false);
  const [quickProjectName, setQuickProjectName] = useState<string>('');

  // Quick Add Material State
  const [showQuickMatBox, setShowQuickMatBox] = useState<boolean>(false);
  const [quickMatName, setQuickMatName] = useState<string>('');
  const [quickMatUnit, setQuickMatUnit] = useState<string>('Nos');
  const [quickMatGst, setQuickMatGst] = useState<number>(18);

  const generateMrNo = () => {
    const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const rand = Math.floor(100 + Math.random() * 900);
    return `MR-UEPL-${stamp}-${rand}`;
  };

  const projectLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      const label = getProjectLabel(p);
      if (label && p.id !== undefined && p.id !== null) {
        map.set(String(p.id), label);
      }
    }
    return map;
  }, [projects]);

  const projectIdByName = useMemo(() => {
    const map = new Map<string, string | number>();
    for (const p of projects) {
      const label = getProjectLabel(p);
      if (label && p.id !== undefined && p.id !== null) {
        map.set(label.toLowerCase(), p.id);
      }
    }
    return map;
  }, [projects]);

  // Group materials by category for clean dropdown optgroups
  const groupedMaterials = useMemo(() => {
    const groups = new Map<string, MaterialCatalogItem[]>();
    for (const item of materialsList) {
      const cat = item.category || 'Civil & Structural';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat)!.push(item);
    }
    return Array.from(groups.entries());
  }, [materialsList]);

  const selectedMaterialMeta = useMemo(
    () =>
      materialsList.find(
        (m) => m.name.trim().toLowerCase() === materialName.trim().toLowerCase()
      ) || null,
    [materialsList, materialName]
  );

  const loadEmptyOrLiveData = useCallback(
    async (preferredSelectedId?: string | number | null) => {
      setLoading(true);
      setErrorMsg(null);
      const localProjects = readLocalProjects();

      try {
        const [projRes, matRes] = await Promise.all([
          supabase.from('projects').select('*').order('id', { ascending: false }),
          supabase.from('materials').select('*').order('name', { ascending: true }),
        ]);

        const dbProjects: ProjectOption[] =
          !projRes.error && Array.isArray(projRes.data)
            ? (projRes.data as ProjectOption[]).filter(
                (p) => !getProjectLabel(p).toLowerCase().includes('godrej zen')
              )
            : [];

        const loadedProjects = dbProjects.length > 0 ? dbProjects : localProjects;
        setProjects(loadedProjects);
        if (dbProjects.length > 0) saveLocalProjects(dbProjects);

        // Merge DB materials with fallback catalog
        if (!matRes.error && Array.isArray(matRes.data) && matRes.data.length > 0) {
          const seen = new Set<string>();
          const mergedCatalog: MaterialCatalogItem[] = [];

          for (const raw of matRes.data as any[]) {
            const name = String(raw.name || raw.material_name || '').trim();
            if (!name) continue;
            const key = name.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            mergedCatalog.push({
              id: String(raw.id || key),
              name,
              category: String(raw.category || 'Civil & Structural'),
              unit: String(raw.unit || 'Nos'),
              hsn_code: String(raw.hsn_code || '3917'),
              gst_rate: Number(raw.gst_rate ?? 18),
            });
          }

          for (const def of DEFAULT_MATERIALS_CATALOG) {
            const key = def.name.toLowerCase();
            if (!seen.has(key)) {
              seen.add(key);
              mergedCatalog.push(def);
            }
          }
          setMaterialsList(mergedCatalog);
        } else {
          setMaterialsList(DEFAULT_MATERIALS_CATALOG);
        }

        const lookup = new Map<string, string>();
        for (const p of loadedProjects) {
          const label = getProjectLabel(p);
          if (label && p.id !== undefined && p.id !== null) {
            lookup.set(String(p.id), label);
          }
        }

        const cachedRows = readLocalCache();
        const cacheMap = new Map<string, string>();
        for (const c of cachedRows) {
          const cProj = resolveRowProjectName(c, lookup);
          if (cProj) {
            cacheMap.set(String(c.id), cProj);
            const code = c.mr_number || c.mr_no;
            if (code) cacheMap.set(String(code), cProj);
          }
        }

        const { data: mrData, error: mrErr } = await supabase
          .from('material_requests')
          .select('*')
          .order('id', { ascending: false });

        if (mrErr || !Array.isArray(mrData)) {
          setMrs(cachedRows);
        } else {
          const mergedRows = (mrData as MaterialRequestRow[]).map((row) => {
            const resolved = resolveRowProjectName(row, lookup);
            const code = row.mr_number || row.mr_no;
            const fallbackProj =
              resolved ||
              cacheMap.get(String(row.id)) ||
              (code ? cacheMap.get(String(code)) : '') ||
              '';
            return {
              ...row,
              project_name: fallbackProj || row.project_name || '',
            };
          });

          setMrs(mergedRows);
          saveLocalCache(mergedRows);

          const targetId = preferredSelectedId ?? selectedMrId;
          if (mergedRows.length > 0) {
            const matchedRow =
              targetId !== null && targetId !== undefined
                ? mergedRows.find((r) => String(r.id) === String(targetId))
                : mergedRows[0];

            const activeRow = matchedRow ?? mergedRows[0];
            setSelectedMrId(activeRow.id);
          }
        }
      } catch {
        setProjects(localProjects);
        setMrs(readLocalCache());
      } finally {
        setLoading(false);
      }
    },
    [selectedMrId]
  );

  useEffect(() => {
    setRole(getClientErpRole());
    setMrNo(generateMrNo());
    loadEmptyOrLiveData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMaterialDropdownChange = (selectedVal: string) => {
    if (selectedVal === '__ADD_MAT__') {
      setShowQuickMatBox(true);
      return;
    }
    setMaterialName(selectedVal);
    const found = materialsList.find(
      (m) => m.name.trim().toLowerCase() === selectedVal.trim().toLowerCase()
    );
    if (found?.unit) {
      setUnit(found.unit);
    }
  };

  const handleQuickAddMaterial = async () => {
    const cleanName = quickMatName.trim();
    if (!cleanName) return;

    setSavingQuickMat(true);
    setErrorMsg(null);

    try {
      const { data, error } = await supabase
        .from('materials')
        .insert([
          {
            name: cleanName,
            category: 'Site Custom Items',
            unit: quickMatUnit,
            hsn_code: '3917',
            gst_rate: quickMatGst,
          },
        ])
        .select('*');

      const newItem: MaterialCatalogItem = {
        id:
          Array.isArray(data) && data.length > 0 && data[0]?.id
            ? String(data[0].id)
            : `custom-${Date.now()}`,
        name: cleanName,
        category: 'Site Custom Items',
        unit: quickMatUnit,
        hsn_code: '3917',
        gst_rate: quickMatGst,
      };

      if (error) {
        // Still allow selecting locally even if DB insert hits RLS
        setErrorMsg(`Material added to dropdown (DB warning: ${error.message})`);
      } else {
        setStatusMsg(`New material "${cleanName}" (${quickMatGst}% GST) added to Master.`);
      }

      setMaterialsList((prev) => [newItem, ...prev]);
      setMaterialName(cleanName);
      setUnit(quickMatUnit);
      setQuickMatName('');
      setShowQuickMatBox(false);
    } finally {
      setSavingQuickMat(false);
    }
  };

  const handleQuickAddProject = async () => {
    const cleanName = quickProjectName.trim();
    if (!cleanName) return;

    setSavingQuickProj(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const { data, error } = await supabase
        .from('projects')
        .insert([
          {
            name: cleanName,
            client_name: 'UNIVERSAL ENGICON PVT LTD',
            status: 'ACTIVE',
          },
        ])
        .select('*');

      if (error) {
        setErrorMsg(`Project save failed: ${error.message}`);
        return;
      }

      const savedProj: ProjectOption =
        Array.isArray(data) && data.length > 0
          ? (data[0] as ProjectOption)
          : { id: cleanName, name: cleanName };

      const nextProjects = [savedProj, ...projects];
      setProjects(nextProjects);
      saveLocalProjects(nextProjects);
      setSelectedProject(cleanName);
      setQuickProjectName('');
      setShowQuickProjectBox(false);
      setStatusMsg(`New project "${cleanName}" saved to Supabase and selected.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save new project.');
    } finally {
      setSavingQuickProj(false);
    }
  };

  const projectSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      const label = getProjectLabel(p);
      if (label && !label.toLowerCase().includes('godrej zen')) set.add(label);
    }
    for (const row of mrs) {
      const proj = resolveRowProjectName(row, projectLookup);
      if (proj && !proj.toLowerCase().includes('godrej zen')) set.add(proj);
    }
    return Array.from(set);
  }, [projects, mrs, projectLookup]);

  const activeMr = useMemo(
    () => mrs.find((item) => String(item.id) === String(selectedMrId)) || null,
    [mrs, selectedMrId]
  );

  const activeMrProject = useMemo(
    () => resolveRowProjectName(activeMr, projectLookup),
    [activeMr, projectLookup]
  );

  const handleSelectMrRow = (row: MaterialRequestRow) => {
    setSelectedMrId(row.id);
    const proj = resolveRowProjectName(row, projectLookup);
    if (proj) {
      setSelectedProject(proj);
    }
  };

  const handleAssignProjectToMr = async (
    targetRow: MaterialRequestRow,
    projName: string
  ) => {
    const cleanProj = projName.trim();
    if (!cleanProj) return;

    const rawProjId = projectIdByName.get(cleanProj.toLowerCase()) ?? null;
    const numericProjId =
      rawProjId !== null && Number.isInteger(Number(rawProjId))
        ? Number(rawProjId)
        : null;

    setSelectedMrId(targetRow.id);
    setSelectedProject(cleanProj);

    const updated = mrs.map((r) =>
      String(r.id) === String(targetRow.id)
        ? {
            ...r,
            project_name: cleanProj,
            project_id: numericProjId ?? r.project_id ?? null,
          }
        : r
    );
    setMrs(updated);
    saveLocalCache(updated);

    try {
      const { error } = await supabase
        .from('material_requests')
        .update({
          project_name: cleanProj,
          ...(numericProjId !== null ? { project_id: numericProjId } : {}),
        })
        .eq('id', targetRow.id);

      if (error) {
        setErrorMsg(`Project link update warning: ${error.message}`);
      } else {
        setStatusMsg(
          `MR ${targetRow.mr_number ?? targetRow.mr_no ?? `#${targetRow.id}`} linked to "${cleanProj}".`
        );
      }
    } catch {}
  };

  const handleCreateMr = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const qtyNum = Number(quantity);
    const cleanProject = selectedProject.trim();
    const cleanMaterial = materialName.trim();

    if (!cleanProject || !cleanMaterial || !Number.isFinite(qtyNum) || qtyNum <= 0) {
      setErrorMsg(
        'Please select a Project/Site, select a Material from the dropdown, and enter Quantity > 0.'
      );
      setSubmitting(false);
      return;
    }

    const rawProjId = projectIdByName.get(cleanProject.toLowerCase()) ?? null;
    const numericProjId =
      rawProjId !== null && Number.isInteger(Number(rawProjId))
        ? Number(rawProjId)
        : null;

    const primaryPayload: Record<string, unknown> = {
      mr_number: mrNo,
      project_name: cleanProject,
      material_desc: cleanMaterial,
      quantity: qtyNum,
      unit,
      requested_by: role ?? 'SITE_ENGINEER',
      status: 'PENDING_APPROVAL',
    };

    try {
      let { data: insertedData, error } = await supabase
        .from('material_requests')
        .insert([primaryPayload])
        .select('*');

      if (error) {
        const altPayload: Record<string, unknown> = {
          mr_no: mrNo,
          project_id: numericProjId,
          project_name: cleanProject,
          material_name: cleanMaterial,
          quantity: qtyNum,
          unit,
          status: 'PENDING_APPROVAL',
        };
        const retry = await supabase
          .from('material_requests')
          .insert([altPayload])
          .select('*');
        insertedData = retry.data;
        error = retry.error;
      }

      if (error) {
        setErrorMsg(`Database save failed: ${error.message}`);
        return;
      }

      const realRow =
        Array.isArray(insertedData) && insertedData.length > 0
          ? (insertedData[0] as MaterialRequestRow)
          : null;

      const realId = realRow?.id ?? Date.now();

      try {
        await supabase.from('erp_audit_logs').insert([
          {
            action: 'MR_CREATED',
            module: 'MATERIAL_REQUEST',
            performed_by: `Role: ${role ?? 'SITE_ENGINEER'}`,
            role_used: role ?? 'SITE_ENGINEER',
            details: `${mrNo} | Project: ${cleanProject} | ${cleanMaterial}: ${qtyNum} ${unit}`,
          },
        ]);
      } catch {}

      const persistedRow: MaterialRequestRow = {
        ...(realRow ?? {}),
        id: realId,
        mr_number: realRow?.mr_number ?? mrNo,
        mr_no: realRow?.mr_no ?? mrNo,
        project_id: numericProjId,
        project_name: cleanProject,
        material_desc: realRow?.material_desc ?? cleanMaterial,
        material_name: realRow?.material_name ?? cleanMaterial,
        quantity: qtyNum,
        unit,
        needed_by: neededBy || '-',
        status: realRow?.status ?? 'PENDING_APPROVAL',
        remarks: remarks.trim() || '-',
        created_at: realRow?.created_at ?? new Date().toISOString(),
      };

      const nextList = [persistedRow, ...mrs.filter((r) => String(r.id) !== String(realId))];
      saveLocalCache(nextList);
      await loadEmptyOrLiveData(realId);

      setSelectedProject(cleanProject);
      await clearDraft();
      setStatusMsg(`Material Request ${mrNo} created for "${cleanProject}".`);
      setMaterialName('');
      setQuantity('');
      setNeededBy('');
      setRemarks('');
      setMrNo(generateMrNo());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create Material Request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf7f2] text-stone-900 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Card */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)]">
          <div>
            <div className="inline-flex items-center gap-2 text-amber-700 text-xs font-extrabold uppercase tracking-widest">
              <ClipboardList className="w-4 h-4" />
              Material Indent &amp; Requisition
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight mt-1">
              Material Requests (MR) — UNIVERSAL ENGICON PVT LTD
            </h1>
            <p className="text-xs text-stone-600 mt-1">
              Active Role:{' '}
              <span className="font-bold text-stone-900">
                {role ?? 'SITE_ENGINEER'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold uppercase tracking-wide shadow-[0_3px_0_#92400e] transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              + Manage / Add Projects
            </Link>
            <button
              type="button"
              onClick={() => loadEmptyOrLiveData()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4efe6] hover:bg-stone-200 text-stone-800 border border-stone-300 text-xs font-bold uppercase shadow-[0_3px_0_#d6cfc2] transition-all cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Selected MR -> Indenting Project / Site Display Card */}
        <div className="bg-white border-2 border-amber-500/60 rounded-2xl p-5 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-700">
              Indenting Project / Site Against MR
            </p>
            <p className="text-lg font-extrabold text-stone-900 mt-0.5">
              {activeMrProject || selectedProject || 'No project linked yet'}
            </p>
            <p className="text-xs text-stone-600 mt-0.5">
              {activeMr
                ? `Selected MR: ${activeMr.mr_number ?? activeMr.mr_no ?? `#${activeMr.id}`}`
                : 'Select or add a project below, then submit your MR'}
            </p>
          </div>

          {projectSuggestions.length > 0 && activeMr && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-stone-600">
                Link Project to Selected MR:
              </span>
              {projectSuggestions.map((proj) => (
                <button
                  key={proj}
                  type="button"
                  onClick={() => handleAssignProjectToMr(activeMr, proj)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    activeMrProject === proj
                      ? 'bg-stone-900 text-[#faf7f2] border-stone-900'
                      : 'bg-[#f4efe6] hover:bg-amber-100 text-stone-900 border-stone-300'
                  }`}
                >
                  {proj}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Create MR Form Card */}
        <form
          onSubmit={handleCreateMr}
          className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] space-y-4"
        >
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
            Generate New Material Request
          </h2>

          {hasRestoredDraft && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0 text-amber-700" />
                <span>Saved MR Draft restored ({materialName || selectedProject || 'In Progress'}).</span>
              </div>
              <button
                type="button"
                onClick={() => clearDraft()}
                className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-700 font-bold hover:bg-rose-50 cursor-pointer"
              >
                Discard Draft
              </button>
            </div>
          )}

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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                MR Number *
              </label>
              <input
                type="text"
                required
                value={mrNo}
                onChange={(e) => setMrNo(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase text-stone-700">
                  Indenting Project / Site *
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickProjectBox((prev) => !prev)}
                  className="text-[11px] font-extrabold text-amber-700 hover:underline cursor-pointer"
                >
                  {showQuickProjectBox ? 'Cancel' : '+ Quick Add Project'}
                </button>
              </div>

              {showQuickProjectBox ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={quickProjectName}
                    onChange={(e) => setQuickProjectName(e.target.value)}
                    placeholder="Enter new project name..."
                    className="flex-1 px-3 py-2.5 rounded-xl bg-[#fdfbf7] border-2 border-amber-500 text-sm text-stone-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={savingQuickProj}
                    onClick={handleQuickAddProject}
                    className="px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {savingQuickProj ? '...' : 'Save'}
                  </button>
                </div>
              ) : projectSuggestions.length > 0 ? (
                <select
                  required
                  value={selectedProject}
                  onChange={(e) => {
                    if (e.target.value === '__ADD_NEW__') {
                      setShowQuickProjectBox(true);
                    } else {
                      setSelectedProject(e.target.value);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
                >
                  <option value="">-- Select Indenting Project --</option>
                  {projectSuggestions.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                  <option value="__ADD_NEW__">+ Add New Project...</option>
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  placeholder="Enter project/site or click + Quick Add Project"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
                />
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase text-stone-700">
                  Material Item (Select from Master) *
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickMatBox((prev) => !prev)}
                  className="text-[11px] font-extrabold text-amber-700 hover:underline cursor-pointer"
                >
                  {showQuickMatBox ? 'Cancel' : '+ Quick Add Material'}
                </button>
              </div>

              {showQuickMatBox ? (
                <div className="space-y-2 p-2.5 rounded-xl bg-amber-50 border border-amber-300">
                  <input
                    type="text"
                    value={quickMatName}
                    onChange={(e) => setQuickMatName(e.target.value)}
                    placeholder="Material name (e.g. River Sand)"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-stone-300 text-xs font-semibold text-stone-900"
                  />
                  <div className="flex gap-2">
                    <select
                      value={quickMatUnit}
                      onChange={(e) => setQuickMatUnit(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-bold"
                    >
                      <option value="Bags">Bags</option>
                      <option value="MT">MT</option>
                      <option value="Cum">Cum</option>
                      <option value="Sqft">Sqft</option>
                      <option value="Rmt">Rmt</option>
                      <option value="Nos">Nos</option>
                      <option value="Kg">Kg</option>
                      <option value="Ltr">Ltr</option>
                    </select>
                    <select
                      value={quickMatGst}
                      onChange={(e) => setQuickMatGst(Number(e.target.value))}
                      className="px-2 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-bold"
                    >
                      <option value={5}>5% GST</option>
                      <option value={12}>12% GST</option>
                      <option value={18}>18% GST</option>
                      <option value={28}>28% GST</option>
                    </select>
                    <button
                      type="button"
                      disabled={savingQuickMat}
                      onClick={handleQuickAddMaterial}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      {savingQuickMat ? '...' : 'Save & Select'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <select
                    required
                    value={materialName}
                    onChange={(e) => handleMaterialDropdownChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
                  >
                    <option value="">-- Select Material from Catalog ({materialsList.length}) --</option>
                    {groupedMaterials.map(([category, items]) => (
                      <optgroup key={category} label={category}>
                        {items.map((mat) => (
                          <option key={mat.id} value={mat.name}>
                            {mat.name} ({mat.unit} • {mat.gst_rate}% GST)
                          </option>
                        ))}
                      </optgroup>
                    ))}
                    <option value="__ADD_MAT__">+ Add New Material to Master...</option>
                  </select>
                  {selectedMaterialMeta && (
                    <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800">
                      <Package className="w-3 h-3" />
                      UOM: {selectedMaterialMeta.unit} • HSN {selectedMaterialMeta.hsn_code} • Auto PO GST: {selectedMaterialMeta.gst_rate}%
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Required Quantity *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Unit (Auto from Material)
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
              >
                <option value="Bags">Bags</option>
                <option value="MT">MT</option>
                <option value="Cum">Cum</option>
                <option value="Sqft">Sqft</option>
                <option value="Rmt">Rmt</option>
                <option value="Nos">Nos</option>
                <option value="Kg">Kg</option>
                <option value="Ltr">Ltr</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Needed By Date
              </label>
              <input
                type="date"
                value={neededBy}
                onChange={(e) => setNeededBy(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#fdfbf7] border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-amber-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-700 mb-1.5">
                Site Remarks
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Activity / BOQ reference"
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
            {submitting ? 'Submitting MR...' : 'Submit Material Request'}
          </button>
        </form>

        {/* MR List Table Card */}
        <div className="bg-white border border-stone-200 rounded-2xl shadow-[0_4px_0_#e7e2d8,0_10px_24px_rgba(28,25,23,0.06)] overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200 bg-[#f7f3eb] flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800">
              Material Requests ({mrs.length})
            </h2>
            <span className="text-xs text-stone-600 flex items-center gap-1.5 font-medium">
              <Building2 className="w-3.5 h-3.5 text-amber-700" />
              Click any MR row or assign its Project directly in the table
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#faf7f2] text-stone-600 uppercase border-b border-stone-200">
                  <th className="py-3.5 px-4 font-extrabold">MR No.</th>
                  <th className="py-3.5 px-4 font-extrabold">Indenting Project / Site</th>
                  <th className="py-3.5 px-4 font-extrabold">Material</th>
                  <th className="py-3.5 px-4 text-right font-extrabold">Qty</th>
                  <th className="py-3.5 px-4 font-extrabold">Needed By</th>
                  <th className="py-3.5 px-4 font-extrabold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {mrs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-stone-500">
                      {loading
                        ? 'Checking material requests...'
                        : 'No Material Requests yet. Use the form above to create your first MR.'}
                    </td>
                  </tr>
                ) : (
                  mrs.map((row) => {
                    const rowProj = resolveRowProjectName(row, projectLookup);
                    const rowOptions =
                      rowProj && !projectSuggestions.includes(rowProj)
                        ? [rowProj, ...projectSuggestions]
                        : projectSuggestions;
                    const isSelected = String(row.id) === String(selectedMrId);
                    return (
                      <tr
                        key={String(row.id)}
                        onClick={() => handleSelectMrRow(row)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-amber-50 border-l-4 border-amber-600'
                            : 'hover:bg-[#faf7f2]'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-extrabold text-stone-900">
                          {row.mr_number ?? row.mr_no ?? `#${row.id}`}
                        </td>
                        <td
                          className="py-3.5 px-4 font-bold text-stone-900"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {rowOptions.length > 0 ? (
                            <select
                              value={rowProj}
                              onChange={(e) => handleAssignProjectToMr(row, e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#fdfbf7] border border-stone-300 text-stone-900 font-bold text-xs focus:outline-none focus:border-amber-600"
                            >
                              <option value="">-- Select Project --</option>
                              {rowOptions.map((proj) => (
                                <option key={proj} value={proj}>
                                  {proj}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span>{rowProj || 'Unlinked'}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-stone-800 font-medium">
                          {row.material_desc ?? row.material_name ?? row.item_name ?? '-'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold text-stone-900">
                          {row.quantity ?? 0} {row.unit ?? ''}
                        </td>
                        <td className="py-3.5 px-4 text-stone-600">
                          {row.needed_by ?? row.required_by ?? '-'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 font-extrabold">
                            {row.status ?? 'PENDING'}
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