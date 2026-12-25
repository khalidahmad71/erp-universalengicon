'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { exportToCsv } from '@/lib/exportCsv';
import {
  Camera,
  Plus,
  RefreshCw,
  Trash2,
  X,
  Download,
  MapPin,
  Calendar,
  Loader2,
  ExternalLink,
  Search,
} from 'lucide-react';

interface SitePhotoRow {
  id: string;
  photo_date: string;
  project_site: string;
  wbs_stage: string;
  title: string;
  location_tag: string | null;
  uploaded_by: string | null;
  image_url: string;
  remarks: string | null;
  created_at?: string;
}

const WBS_STAGES = [
  'EXCAVATION',
  'FOUNDATION',
  'SUPERSTRUCTURE',
  'MASONRY_BRICKWORK',
  'PLASTERING',
  'MEP_SERVICES',
  'FINISHING',
  'SAFETY_INSPECTION',
  'OTHER',
];

const INITIAL_FORM = {
  photo_date: new Date().toISOString().split('T')[0],
  project_site: '',
  wbs_stage: 'SUPERSTRUCTURE',
  title: '',
  location_tag: '',
  uploaded_by: '',
  remarks: '',
};

export default function SiteGalleryPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<SitePhotoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filterStage, setFilterStage] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<SitePhotoRow | null>(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('site_photos')
      .select('*')
      .order('photo_date', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) setErrorMsg(error.message);
    else setRows((data as SitePhotoRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpen = () => {
    setFormData({
      ...INITIAL_FORM,
      photo_date: new Date().toISOString().split('T')[0],
    });
    setSelectedFile(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      alert('Please select a photo file to upload.');
      return;
    }

    setUploading(true);
    setErrorMsg('');

    const ext = selectedFile.name.split('.').pop() || 'jpg';
    const safeSite = formData.project_site.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'site';
    const filePath = `${safeSite}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('site-gallery')
      .upload(filePath, selectedFile, { upsert: true });

    if (uploadError) {
      setUploading(false);
      setErrorMsg(`Upload failed: ${uploadError.message}`);
      return;
    }

    const { data: urlData } = supabase.storage.from('site-gallery').getPublicUrl(filePath);
    const imageUrl = urlData.publicUrl;

    const { error: dbError } = await supabase.from('site_photos').insert([
      {
        photo_date: formData.photo_date,
        project_site: formData.project_site.trim(),
        wbs_stage: formData.wbs_stage,
        title: formData.title.trim(),
        location_tag: formData.location_tag.trim() || null,
        uploaded_by: formData.uploaded_by.trim() || null,
        image_url: imageUrl,
        remarks: formData.remarks.trim() || null,
      },
    ]);

    setUploading(false);
    if (dbError) {
      setErrorMsg(dbError.message);
      return;
    }

    setShowModal(false);
    setSelectedFile(null);
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this site progress photo?')) return;
    await supabase.from('site_photos').delete().eq('id', id);
    if (previewPhoto?.id === id) setPreviewPhoto(null);
    loadData();
  };

  const handleExport = () => {
    exportToCsv(
      `site-gallery-${new Date().toISOString().split('T')[0]}.csv`,
      filteredRows.map((r) => ({
        Date: r.photo_date,
        Project_Site: r.project_site,
        WBS_Stage: r.wbs_stage,
        Title: r.title,
        Location: r.location_tag || '',
        Uploaded_By: r.uploaded_by || '',
        Image_URL: r.image_url,
        Remarks: r.remarks || '',
      }))
    );
  };

  const filteredRows = rows.filter((r) => {
    const matchesStage = filterStage === 'ALL' || r.wbs_stage === filterStage;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.project_site.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      (r.location_tag && r.location_tag.toLowerCase().includes(q));
    return matchesStage && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Camera className="h-6 w-6 text-slate-900" />
            <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
              Site Photo Gallery &amp; Progress Log
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Date-wise and WBS stage-wise construction photo archive for client review and audit proof.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={handleOpen}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Upload Photo
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by project site, title, or location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={filterStage}
          onChange={(e) => setFilterStage(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
        >
          <option value="ALL">All WBS Stages</option>
          {WBS_STAGES.map((st) => (
            <option key={st} value={st}>
              {st.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Gallery Grid */}
      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center text-slate-500">
          Loading site photos...
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center text-slate-500">
          No site photos found. Click <strong>&ldquo;Upload Photo&rdquo;</strong> to add progress proof.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredRows.map((p) => (
            <div
              key={p.id}
              className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
            >
              <div
                className="relative h-48 cursor-pointer overflow-hidden bg-slate-100"
                onClick={() => setPreviewPhoto(p)}
              >
                <img
                  src={p.image_url}
                  alt={p.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute left-2 top-2 rounded bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
                  {p.wbs_stage.replace('_', ' ')}
                </span>
              </div>
              <div className="p-4">
                <h3 className="line-clamp-1 text-sm font-bold text-slate-900">{p.title}</h3>
                <p className="mt-0.5 text-xs font-semibold text-indigo-700">{p.project_site}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> {p.photo_date}
                  </span>
                  {p.location_tag && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {p.location_tag}
                    </span>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                  <a
                    href={p.image_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Full Size
                  </a>
                  <button
                    onClick={() => handleDelete(p.id)}
                    title="Delete Photo"
                    className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <div>
                <h2 className="text-sm font-bold">{previewPhoto.title}</h2>
                <p className="text-xs text-slate-300">
                  {previewPhoto.project_site} • {previewPhoto.wbs_stage.replace('_', ' ')} • {previewPhoto.photo_date}
                </p>
              </div>
              <button onClick={() => setPreviewPhoto(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex max-h-[65vh] items-center justify-center bg-slate-950">
              <img
                src={previewPhoto.image_url}
                alt={previewPhoto.title}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            {previewPhoto.remarks && (
              <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-700">
                <strong>Remarks:</strong> {previewPhoto.remarks}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-3 text-white">
              <h2 className="text-base font-semibold">Upload Site Progress Photo</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="date"
                  value={formData.photo_date}
                  onChange={(e) => setFormData({ ...formData, photo_date: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={formData.wbs_stage}
                  onChange={(e) => setFormData({ ...formData, wbs_stage: e.target.value })}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {WBS_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="Project / Site *"
                value={formData.project_site}
                onChange={(e) => setFormData({ ...formData, project_site: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Photo Title (e.g. 2nd Floor Slab Casting Complete) *"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Location / Grid / Tower"
                  value={formData.location_tag}
                  onChange={(e) => setFormData({ ...formData, location_tag: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Uploaded By (Site Engineer)"
                  value={formData.uploaded_by}
                  onChange={(e) => setFormData({ ...formData, uploaded_by: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Select Image File *
                </label>
                <input
                  required
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Remarks / Observations (Optional)"
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-md border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white"
                >
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {uploading ? 'Uploading...' : 'Save Photo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}