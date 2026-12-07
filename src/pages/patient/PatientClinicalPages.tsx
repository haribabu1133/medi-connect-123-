import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Download,
  Eye,
  FileText,
  FolderUp,
  Lock,
  Pill,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  ALLOWED_REPORT_MIME_TYPES,
  deleteMedicalReport,
  getReportFileDataUrl,
  SAFE_REPORT_DATA_URL_REGEX,
  uploadMedicalReport,
} from '../../services/firestoreService';
import type {
  MedicalRecord,
  MedicalReport,
  Prescription,
  ReportCategory,
} from '../../types/mediconnect';
import {
  downloadMedicalRecordPdf,
  downloadPrescriptionPdf,
} from '../../utils/pdfGenerator';
import { ConfirmDialog } from '../../components/ui/StatusBadge';

// ---------------------------------------------------------------------------
// Medical Records Page
// ---------------------------------------------------------------------------
export function MedicalRecordsPage({
  records,
  reports,
  onNavigate,
}: {
  records: MedicalRecord[];
  reports: MedicalReport[];
  onNavigate: (route: string) => void;
}) {
  const { profile } = useAuth();
  const [search, setSearch] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter(
      (r) =>
        !q ||
        r.diagnosis.toLowerCase().includes(q) ||
        r.doctorName.toLowerCase().includes(q) ||
        (r.clinicalNotes || '').toLowerCase().includes(q)
    );
  }, [records, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">Medical Records</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Longitudinal diagnoses, allergies, chronic conditions, and downloadable visit summaries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/patient/reports')}
          className="px-4 py-2 border border-slate-200 bg-white text-sm font-medium text-[#0F172A] rounded-lg hover:bg-slate-50 whitespace-nowrap"
        >
          View Uploaded Reports ({reports.length})
        </button>
      </div>

      {/* Allergies & Conditions Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Reported Allergies</p>
          <p className="text-sm font-semibold text-[#0F172A] mt-1">
            {profile?.allergies || records[0]?.allergies || 'No known drug allergies recorded'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Existing Conditions</p>
          <p className="text-sm font-semibold text-[#0F172A] mt-1">
            {profile?.chronicConditions || records[0]?.conditions || 'None listed on profile'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Blood Group & Emergency Contact</p>
          <p className="text-sm font-semibold text-[#0F172A] mt-1">
            {profile?.bloodGroup || '—'} · {profile?.emergencyContactName || 'Not specified'}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter diagnoses, physicians, or notes..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <ClipboardList className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
          <p className="text-base font-semibold text-[#0F172A]">No medical records found</p>
          <p className="text-sm text-[#64748B] mt-1">
            Clinical visit summaries added by your physicians will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rec) => (
            <div
              key={rec.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                  <span className="font-mono tabular-nums text-[#0F172A] font-medium">
                    {rec.recordDate}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{rec.doctorName}</span>
                </div>
                <h2 className="text-base font-semibold text-[#0F172A]">{rec.diagnosis}</h2>
                {rec.vitalsSummary && (
                  <p className="text-xs font-mono text-[#0D9488]">{rec.vitalsSummary}</p>
                )}
                {rec.clinicalNotes && (
                  <p className="text-sm text-[#64748B] line-clamp-2 max-w-3xl">
                    {rec.clinicalNotes}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedRecord(rec)}
                  className="px-3.5 py-2 text-xs font-medium text-[#0F172A] border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  View Full Note
                </button>
                <button
                  type="button"
                  onClick={() => downloadMedicalRecordPdf(rec)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8]"
                >
                  <Download className="w-3.5 h-3.5" />
                  PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#0F172A]">{selectedRecord.diagnosis}</h3>
              <button type="button" onClick={() => setSelectedRecord(null)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div className="text-xs text-[#64748B] space-y-1">
              <p>Physician: {selectedRecord.doctorName}</p>
              <p>Date: {selectedRecord.recordDate}</p>
              <p>Vitals: {selectedRecord.vitalsSummary || '—'}</p>
            </div>
            <div className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm text-[#0F172A] leading-relaxed">
              {selectedRecord.clinicalNotes || 'No detailed remarks.'}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => downloadMedicalRecordPdf(selectedRecord)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                Download Visit Summary PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Digital Prescriptions Page
// ---------------------------------------------------------------------------
export function PrescriptionsPage({ prescriptions }: { prescriptions: Prescription[] }) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prescriptions.filter(
      (rx) =>
        !q ||
        rx.medicationName.toLowerCase().includes(q) ||
        rx.doctorName.toLowerCase().includes(q) ||
        rx.diagnosis.toLowerCase().includes(q)
    );
  }, [prescriptions, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">Digital Prescriptions</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Review active medication schedules, physician instructions, and export pharmacy-ready PDFs.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search medication or doctor..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Pill className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
          <p className="text-base font-semibold text-[#0F172A]">No prescriptions found</p>
          <p className="text-sm text-[#64748B] mt-1">
            Digital prescriptions created by your doctors will be listed here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((rx) => (
            <div
              key={rx.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-[#64748B]">Issued {rx.issuedDate}</p>
                    <h2 className="text-lg font-semibold text-[#0F172A] mt-0.5">
                      {rx.medicationName}
                    </h2>
                    <p className="text-xs text-[#0D9488] font-medium mt-0.5">
                      {rx.doctorName} · {rx.specialization || 'General Practice'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadPrescriptionPdf(rx)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563EB] text-white text-xs font-semibold rounded-lg hover:bg-[#1D4ED8] shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[#64748B] block">Dosage</span>
                    <span className="font-semibold text-[#0F172A]">{rx.dosage}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Frequency</span>
                    <span className="font-semibold text-[#0F172A]">{rx.frequency}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Duration</span>
                    <span className="font-semibold text-[#0F172A]">{rx.duration}</span>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold text-[#0F172A] mb-1">
                    Diagnosis: {rx.diagnosis}
                  </p>
                  {rx.medications && rx.medications.length > 0 && (
                    <ul className="text-xs text-[#64748B] space-y-1 mt-2">
                      {rx.medications.map((m, idx) => (
                        <li key={idx}>• {m}</li>
                      ))}
                    </ul>
                  )}
                  {rx.instructions && (
                    <p className="text-xs text-[#64748B] mt-3 p-3 bg-[#F8FAFC] rounded-lg border border-slate-100">
                      {rx.instructions}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Medical Reports Page (Upload, Filter, Preview & Download)
// ---------------------------------------------------------------------------
export function MedicalReportsPage({
  reports,
  authorizedDoctorIds = [],
  onReload,
}: {
  reports: MedicalReport[];
  authorizedDoctorIds?: string[];
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, profile, pushToast } = useAuth();
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ReportCategory>('Lab Result');
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [summary, setSummary] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mime: string;
    size: number;
    dataUrl: string;
  } | null>(null);

  const [previewData, setPreviewData] = useState<{
    report: MedicalReport;
    dataUrl: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MedicalReport | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const normalizedMime = (file.type || '').toLowerCase().trim();
    if (!ALLOWED_REPORT_MIME_TYPES.has(normalizedMime)) {
      pushToast({
        type: 'error',
        title: 'Unsupported file format',
        description: 'Please upload a PDF, PNG, JPG, WEBP, or GIF report file.',
      });
      e.target.value = '';
      return;
    }
    if (file.size > 500 * 1024) {
      pushToast({
        type: 'error',
        title: 'File exceeds 500 KB limit',
        description: 'Please upload a compressed PDF or image under 500 KB.',
      });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && SAFE_REPORT_DATA_URL_REGEX.test(reader.result)) {
        setSelectedFile({
          name: file.name,
          mime: normalizedMime,
          size: file.size,
          dataUrl: reader.result,
        });
        if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
      } else {
        pushToast({
          type: 'error',
          title: 'Invalid file contents',
          description: 'Selected file could not be verified as a safe PDF or image.',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !selectedFile) {
      pushToast({
        type: 'error',
        title: 'Choose a file first',
        description: 'Select a PDF or image report to upload.',
      });
      return;
    }
    setUploading(true);
    try {
      await uploadMedicalReport({
        patientUid: firebaseUser.uid,
        patientName: profile?.fullName || 'Patient',
        uploadedByUid: firebaseUser.uid,
        authorizedDoctorIds,
        title: title.trim() || selectedFile.name,
        category,
        reportDate,
        fileName: selectedFile.name,
        mimeType: selectedFile.mime,
        fileSizeBytes: selectedFile.size,
        summary: summary.trim(),
        dataUrl: selectedFile.dataUrl,
      });
      setTitle('');
      setSummary('');
      setSelectedFile(null);
      pushToast({
        type: 'success',
        title: 'Medical report uploaded',
        description: 'Report is now securely stored in your chart.',
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Unable to save report.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (report: MedicalReport) => {
    try {
      const url = await getReportFileDataUrl(report.id);
      if (!url) {
        pushToast({
          type: 'error',
          title: 'File unavailable',
          description: 'Could not retrieve the stored file.',
        });
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      a.download = report.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Download failed',
        description: err instanceof Error ? err.message : 'Unable to download report.',
      });
    }
  };

  const handlePreview = async (report: MedicalReport) => {
    try {
      const url = await getReportFileDataUrl(report.id);
      if (!url) {
        pushToast({ type: 'error', title: 'Preview unavailable' });
        return;
      }
      setPreviewData({ report, dataUrl: url });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Preview failed',
        description: err instanceof Error ? err.message : 'Unable to load preview.',
      });
    }
  };

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (dateFilter && r.reportDate !== dateFilter) return false;
      return true;
    });
  }, [reports, categoryFilter, dateFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#0F172A]">Medical Reports</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Upload PDF lab results or imaging scans, filter by date and category, and download anytime.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Form */}
        <form
          onSubmit={handleUpload}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 text-[#2563EB]">
            <FolderUp className="w-5 h-5" />
            <h2 className="text-base font-semibold text-[#0F172A]">Upload New Report</h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Report Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Complete Blood Count (CBC)"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {(['Lab Result', 'Radiology', 'Cardiology', 'Consultation Note', 'Other'] as ReportCategory[]).map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Report Date</label>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              PDF or Image File (Max 500 KB)
            </label>
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="block w-full text-xs text-[#64748B] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#2563EB]/10 file:text-[#2563EB] hover:file:bg-[#2563EB]/15"
            />
            {selectedFile && (
              <p className="text-xs text-[#0D9488] mt-1.5 font-mono">
                Selected: {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Summary Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Ordering clinic or key findings..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          {authorizedDoctorIds.length > 0 && (
            <p className="text-xs text-[#0D9488]">
              Automatically shared with your {authorizedDoctorIds.length} assigned MediConnect physician
              {authorizedDoctorIds.length === 1 ? '' : 's'}.
            </p>
          )}

          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="w-full py-2.5 px-4 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {uploading ? 'Uploading Report...' : 'Upload Medical Report'}
          </button>
        </form>

        {/* Reports List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="All">All Categories</option>
              <option value="Lab Result">Lab Result</option>
              <option value="Radiology">Radiology</option>
              <option value="Cardiology">Cardiology</option>
              <option value="Consultation Note">Consultation Note</option>
              <option value="Other">Other</option>
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            {(categoryFilter !== 'All' || dateFilter) && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('All');
                  setDateFilter('');
                }}
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <FileText className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
              <p className="text-base font-semibold text-[#0F172A]">No reports uploaded yet</p>
              <p className="text-sm text-[#64748B] mt-1">
                Use the upload panel to store lab PDFs or imaging scans securely.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((rep) => (
                <div
                  key={rep.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#0D9488]">{rep.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{rep.reportDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {Math.max(1, Math.round(rep.fileSizeBytes / 1024))} KB
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#0F172A] mt-1 truncate">
                      {rep.title}
                    </h3>
                    <p className="text-xs text-[#64748B] truncate">{rep.fileName}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePreview(rep)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(rep)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rep)}
                      className="p-1.5 text-[#DC2626] border border-red-200 rounded-lg hover:bg-red-50"
                      aria-label="Delete report"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Preview Modal */}
      {previewData && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#0F172A]">{previewData.report.title}</h3>
                <p className="text-xs text-[#64748B]">{previewData.report.fileName}</p>
              </div>
              <button type="button" onClick={() => setPreviewData(null)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 max-h-[65vh] flex items-center justify-center">
              {previewData.report.mimeType.startsWith('image/') ? (
                <img
                  src={previewData.dataUrl}
                  alt={previewData.report.title}
                  className="max-h-[62vh] object-contain"
                />
              ) : (
                <iframe
                  title={previewData.report.title}
                  src={previewData.dataUrl}
                  className="w-full h-[60vh]"
                />
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Medical Report?"
        description={`Remove "${deleteTarget?.title}" permanently from your MediConnect report vault?`}
        confirmLabel="Delete Report"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteMedicalReport(deleteTarget.id);
            setDeleteTarget(null);
            pushToast({ type: 'info', title: 'Report deleted' });
            await onReload();
          } catch (err) {
            pushToast({
              type: 'error',
              title: 'Delete failed',
              description: err instanceof Error ? err.message : 'Unable to delete report.',
            });
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Patient Profile & Password Page
// ---------------------------------------------------------------------------
export function PatientProfilePage() {
  const { profile, updateOwnProfile, changeUserPassword, pushToast } = useAuth();
  const [form, setForm] = useState({
    fullName: profile?.fullName || '',
    phone: profile?.phone || '',
    dateOfBirth: profile?.dateOfBirth || '',
    gender: profile?.gender || '',
    bloodGroup: profile?.bloodGroup || 'O+',
    address: profile?.address || '',
    emergencyContactName: profile?.emergencyContactName || '',
    emergencyContactPhone: profile?.emergencyContactPhone || '',
    allergies: profile?.allergies || '',
    chronicConditions: profile?.chronicConditions || '',
  });
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setForm({
      fullName: profile.fullName || '',
      phone: profile.phone || '',
      dateOfBirth: profile.dateOfBirth || '',
      gender: profile.gender || '',
      bloodGroup: profile.bloodGroup || 'O+',
      address: profile.address || '',
      emergencyContactName: profile.emergencyContactName || '',
      emergencyContactPhone: profile.emergencyContactPhone || '',
      allergies: profile.allergies || '',
      chronicConditions: profile.chronicConditions || '',
    });
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.fullName.trim().length < 2) {
      pushToast({
        type: 'error',
        title: 'Invalid full name',
        description: 'Full name must be at least 2 characters.',
      });
      return;
    }
    setSaving(true);
    try {
      await updateOwnProfile(form);
      pushToast({
        type: 'success',
        title: 'Profile updated',
        description: 'Your personal and medical intake information has been saved.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6 || newPassword !== confirmPassword) {
      pushToast({
        type: 'error',
        title: 'Invalid password',
        description: 'Passwords must match and be at least 6 characters.',
      });
      return;
    }
    setUpdatingPass(true);
    try {
      await changeUserPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      pushToast({ type: 'success', title: 'Password updated successfully' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Password update note',
        description:
          err instanceof Error
            ? err.message
            : 'If you signed in with Google, manage your password through your Google Account settings.',
      });
    } finally {
      setUpdatingPass(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#0F172A]">Patient Profile</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Manage your contact details, emergency contact, baseline medical info, and account password.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
          {profile?.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.fullName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-[#2563EB] text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
              {(profile?.fullName || 'P').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">{profile?.fullName}</h2>
            <p className="text-xs text-[#64748B]">{profile?.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Full Name (Editable)
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              placeholder="Enter your full name"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
            />
            <p className="text-[11px] text-[#64748B] mt-1">
              Updates your display name across your profile, appointments, and account header.
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Phone Number</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+1 (415) 555-0190"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Date of Birth</label>
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Select</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Blood Group</label>
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#0F172A] mb-1">Home Address</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            placeholder="Street, City, State"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Emergency Contact Name
            </label>
            <input
              type="text"
              value={form.emergencyContactName}
              onChange={(e) => setForm((p) => ({ ...p, emergencyContactName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Emergency Contact Phone
            </label>
            <input
              type="tel"
              value={form.emergencyContactPhone}
              onChange={(e) => setForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Known Allergies</label>
            <input
              type="text"
              value={form.allergies}
              onChange={(e) => setForm((p) => ({ ...p, allergies: e.target.value }))}
              placeholder="e.g., Penicillin, Latex"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Existing Conditions
            </label>
            <input
              type="text"
              value={form.chronicConditions}
              onChange={(e) => setForm((p) => ({ ...p, chronicConditions: e.target.value }))}
              placeholder="e.g., Asthma, Hypertension"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            <User className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#2563EB]" />
          <h2 className="text-base font-semibold text-[#0F172A]">Change Password</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={updatingPass}
            className="px-4 py-2 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60"
          >
            {updatingPass ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
