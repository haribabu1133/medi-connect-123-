import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  CheckCheck,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminCreateOrUpdateUser,
  saveDepartment,
  saveSystemSettings,
  writeAuditLog,
} from '../../services/firestoreService';
import type {
  Appointment,
  AuditLogEntry,
  Department,
  DoctorProfile,
  SystemSettings,
  UserProfile,
  UserRole,
} from '../../types/mediconnect';
import {
  downloadAnalyticsPdf,
  exportCsvReport,
} from '../../utils/pdfGenerator';
import {
  DepartmentDistributionChart,
  WeeklyVolumeChart,
} from '../../components/ui/AnalyticsCharts';

// ---------------------------------------------------------------------------
// 23. Department Management Page
// ---------------------------------------------------------------------------
export function AdminDepartmentsPage({
  departments,
  onReload,
}: {
  departments: Department[];
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState({
    name: '',
    hospital: 'MediConnect Medical Center',
    headDoctor: '',
    description: '',
    baseFee: 150,
    isActive: true,
  });

  const openNew = () => {
    setEditing(null);
    setForm({
      name: '',
      hospital: 'MediConnect Medical Center',
      headDoctor: '',
      description: '',
      baseFee: 150,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({
      name: d.name,
      hospital: d.hospital,
      headDoctor: d.headDoctor || '',
      description: d.description || '',
      baseFee: d.baseFee,
      isActive: d.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const id = editing?.id || `dept_${Date.now()}`;
    try {
      await saveDepartment(
        {
          id,
          name: form.name.trim(),
          hospital: form.hospital.trim(),
          headDoctor: form.headDoctor.trim(),
          description: form.description.trim(),
          baseFee: Number(form.baseFee),
          isActive: form.isActive,
        },
        !editing
      );
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: editing ? 'ADMIN_UPDATE_DEPARTMENT' : 'ADMIN_CREATE_DEPARTMENT',
        targetType: 'department',
        targetId: id,
        details: form.name,
      });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editing ? 'Department updated' : 'Department created',
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save department.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">
            Department & Specialty Management
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Configure clinical specialties, lead physicians, hospital wings, and base consultation fees.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Department
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {departments.map((dept) => (
          <div
            key={dept.id}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-[#2563EB] shrink-0" />
                  <h2 className="text-base font-semibold text-[#0F172A]">{dept.name}</h2>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    dept.isActive ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {dept.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-xs text-[#0D9488] font-medium mt-1.5">{dept.hospital}</p>
              <p className="text-xs text-[#64748B] mt-2 leading-relaxed">{dept.description}</p>
            </div>

            <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
              <div>
                <span className="text-[#64748B] block">Lead: {dept.headDoctor || 'Unassigned'}</span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  Base Fee: ${dept.baseFee}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openEdit(dept)}
                className="inline-flex items-center gap-1 px-3 py-1.5 font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {editing ? 'Edit Department' : 'Create Department'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Department / Specialty Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Hospital Facility
              </label>
              <input
                type="text"
                required
                value={form.hospital}
                onChange={(e) => setForm((p) => ({ ...p, hospital: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Head Physician
                </label>
                <input
                  type="text"
                  value={form.headDoctor}
                  onChange={(e) => setForm((p) => ({ ...p, headDoctor: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Base Fee ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.baseFee}
                  onChange={(e) => setForm((p) => ({ ...p, baseFee: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#0F172A]">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              />
              Department is active for bookings
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-lg"
              >
                Save Department
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 24. Reports and Analytics Page
// ---------------------------------------------------------------------------
export function AdminAnalyticsPage({
  users,
  doctors,
  appointments,
  departments,
  settings,
}: {
  users: UserProfile[];
  doctors: DoctorProfile[];
  appointments: Appointment[];
  departments: Department[];
  settings: SystemSettings;
}) {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');

  const analytics = useMemo(() => {
    const completed = appointments.filter((a) => a.status === 'Completed').length;
    const pending = appointments.filter((a) => a.status === 'Pending').length;
    const revenue = appointments
      .filter((a) => a.status !== 'Cancelled')
      .reduce((sum, a) => sum + a.fee, 0);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const lastSixMonths = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      return { key: `${yyyy}-${mm}`, label: monthNames[d.getMonth()] };
    });

    const chartData =
      period === 'weekly'
        ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, idx) => {
            const matching = appointments.filter((a) => {
              const parsed = new Date(`${a.date}T12:00:00`);
              return !Number.isNaN(parsed.getTime()) && (parsed.getDay() + 6) % 7 === idx;
            });
            return {
              label,
              value: matching.length,
              secondaryValue: matching.filter((a) => a.status === 'Completed').length,
            };
          })
        : lastSixMonths.map((m) => {
            const matching = appointments.filter((a) => a.date.startsWith(m.key));
            return {
              label: m.label,
              value: matching.length,
              secondaryValue: matching.filter((a) => a.status === 'Completed').length,
            };
          });

    const deptStats = departments.map((dept) => {
      const deptAppts = appointments.filter((a) => a.specialization === dept.name);
      return {
        name: dept.name,
        count: deptAppts.length,
        revenue: deptAppts.reduce((s, a) => s + a.fee, 0),
      };
    });

    const doctorPerf = doctors.map((doc) => {
      const docsAppts = appointments.filter((a) => a.doctorId === doc.id);
      const docDone = docsAppts.filter((a) => a.status === 'Completed').length;
      const docRev = docsAppts
        .filter((a) => a.status !== 'Cancelled')
        .reduce((s, a) => s + a.fee, 0);
      return {
        id: doc.id,
        name: doc.name,
        specialization: doc.specialization,
        total: docsAppts.length,
        completed: docDone,
        revenue: docRev,
      };
    });

    return { completed, pending, revenue, chartData, deptStats, doctorPerf };
  }, [appointments, departments, doctors, period]);

  const handleExportCsv = () => {
    exportCsvReport(
      `MediConnect_Appointments_${new Date().toISOString().slice(0, 10)}.csv`,
      ['Booking Code', 'Patient', 'Doctor', 'Specialty', 'Date', 'Time', 'Type', 'Status', 'Fee'],
      appointments.map((a) => [
        a.bookingCode,
        a.patientName,
        a.doctorName,
        a.specialization,
        a.date,
        a.timeSlot,
        a.type,
        a.status,
        a.fee,
      ])
    );
  };

  const handleExportPdf = () => {
    downloadAnalyticsPdf({
      hospitalName: settings.hospitalName,
      totalPatients: users.filter((u) => u.role === 'patient').length,
      totalDoctors: doctors.length,
      totalAppointments: appointments.length,
      completedAppointments: analytics.completed,
      pendingAppointments: analytics.pending,
      estimatedRevenue: analytics.revenue,
      departmentStats: analytics.deptStats,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">Reports & Analytics</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Hospital appointment throughput, physician performance, and exportable executive reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize ${
                  period === p ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-200 bg-white rounded-lg hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#0D9488]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8]"
          >
            <Download className="w-4 h-4" />
            Export PDF Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-[#64748B]">Consultation Revenue</p>
          <p className="text-2xl font-display font-bold tabular-nums text-[#0F172A] mt-1">
            ${analytics.revenue.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-[#64748B]">Registered Patients</p>
          <p className="text-2xl font-display font-bold tabular-nums text-[#2563EB] mt-1">
            {users.filter((u) => u.role === 'patient').length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-[#64748B]">Completed Consultations</p>
          <p className="text-2xl font-display font-bold tabular-nums text-[#16A34A] mt-1">
            {analytics.completed}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-[#64748B]">Pending Approvals</p>
          <p className="text-2xl font-display font-bold tabular-nums text-[#D97706] mt-1">
            {analytics.pending}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <WeeklyVolumeChart
            data={analytics.chartData}
            title={
              period === 'weekly'
                ? 'Weekly Appointment & Completion Volume'
                : '6-Month Patient Consultation Growth'
            }
          />
        </div>
        <div className="lg:col-span-5">
          <DepartmentDistributionChart items={analytics.deptStats} />
        </div>
      </div>

      {/* Doctor Performance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-[#0F172A]">Physician Performance Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-[#64748B] bg-[#F8FAFC]">
                <th className="py-3 px-6">Specialist</th>
                <th className="py-3 px-6">Department</th>
                <th className="py-3 px-6 text-right">Appointments</th>
                <th className="py-3 px-6 text-right">Completed</th>
                <th className="py-3 px-6 text-right">Consultation Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {analytics.doctorPerf.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 px-6 font-semibold text-[#0F172A]">{d.name}</td>
                  <td className="py-3 px-6 text-xs text-[#0D9488]">{d.specialization}</td>
                  <td className="py-3 px-6 text-right font-mono tabular-nums">{d.total}</td>
                  <td className="py-3 px-6 text-right font-mono tabular-nums text-[#16A34A]">
                    {d.completed}
                  </td>
                  <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold">
                    ${d.revenue.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 25. Settings, User Access Control & Notifications
// ---------------------------------------------------------------------------
export function AdminSettingsPage({
  settings,
  users,
  doctors = [],
  auditLogs,
  onReload,
}: {
  settings: SystemSettings;
  users: UserProfile[];
  doctors?: DoctorProfile[];
  auditLogs: AuditLogEntry[];
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const [form, setForm] = useState<SystemSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await saveSystemSettings(form);
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: 'UPDATE_SYSTEM_SETTINGS',
        targetType: 'systemSettings',
        targetId: 'public',
        details: form.hospitalName,
      });
      pushToast({ type: 'success', title: 'System settings saved' });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to save settings',
        description: err instanceof Error ? err.message : 'Unable to save.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUserPermissionUpdate = async (
    user: UserProfile,
    updates: Partial<UserProfile>,
    auditDetail: string
  ) => {
    if (!firebaseUser) return;
    try {
      await adminCreateOrUpdateUser({ ...user, ...updates }, false);
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: 'UPDATE_USER_ACCESS',
        targetType: 'user',
        targetId: user.uid,
        details: `${user.email}: ${auditDetail}`,
      });
      pushToast({
        type: 'success',
        title: 'User permissions updated',
        description: `${user.fullName} — ${auditDetail}`,
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Permission update failed',
        description: err instanceof Error ? err.message : 'Check permissions.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#0F172A]">
          System Settings & Access Control
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Configure hospital profile, security timeouts, user role permissions, and audit trails.
        </p>
      </div>

      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <h2 className="text-base font-semibold text-[#0F172A]">Hospital Profile & Policies</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Hospital Name</label>
            <input
              type="text"
              required
              value={form.hospitalName}
              onChange={(e) => setForm((p) => ({ ...p, hospitalName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Support Email</label>
            <input
              type="email"
              required
              value={form.supportEmail}
              onChange={(e) => setForm((p) => ({ ...p, supportEmail: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Support Phone</label>
            <input
              type="text"
              value={form.supportPhone || ''}
              onChange={(e) => setForm((p) => ({ ...p, supportPhone: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Session Timeout (Minutes)
            </label>
            <input
              type="number"
              min={5}
              max={480}
              value={form.sessionTimeoutMin || 60}
              onChange={(e) =>
                setForm((p) => ({ ...p, sessionTimeoutMin: Number(e.target.value) }))
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#0F172A] mb-1">Hospital Address</label>
          <input
            type="text"
            value={form.address || ''}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="flex items-center gap-2 text-sm text-[#0F172A]">
            <input
              type="checkbox"
              checked={form.appointmentRemindersEnabled}
              onChange={(e) =>
                setForm((p) => ({ ...p, appointmentRemindersEnabled: e.target.checked }))
              }
            />
            Enable automated appointment reminders
          </label>
          <label className="flex items-center gap-2 text-sm text-[#0F172A]">
            <input
              type="checkbox"
              checked={form.allowVideoConsultations}
              onChange={(e) =>
                setForm((p) => ({ ...p, allowVideoConsultations: e.target.checked }))
              }
            />
            Allow Video Consultations
          </label>
          <label className="flex items-center gap-2 text-sm text-[#0F172A]">
            <input
              type="checkbox"
              checked={Boolean(form.requireEmailVerification)}
              onChange={(e) =>
                setForm((p) => ({ ...p, requireEmailVerification: e.target.checked }))
              }
            />
            Enforce verified email sessions
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8]"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>

      {/* Role-Based Access Control Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
            <h2 className="text-base font-semibold text-[#0F172A]">User Role & Access Control</h2>
          </div>
          <p className="text-xs text-[#64748B]">
            Patient, Doctor, and Hospital Admin accounts operate in strictly separated portals. Assign Physician Profiles to doctor accounts here, and grant Schedule Override access only when an administrator needs to edit physician consultation hours directly.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-[#64748B] bg-[#F8FAFC]">
                <th className="py-3 px-6">User</th>
                <th className="py-3 px-6">Status</th>
                <th className="py-3 px-6">Assigned Role</th>
                <th className="py-3 px-6">Physician Link / Admin Oversight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 px-6">
                    <p className="font-semibold text-[#0F172A]">{u.fullName}</p>
                    <p className="text-xs text-[#64748B]">{u.email}</p>
                  </td>
                  <td className="py-3 px-6 text-xs capitalize text-[#16A34A]">{u.status}</td>
                  <td className="py-3 px-6">
                    <select
                      value={u.role}
                      onChange={(e) => {
                        const nextRole = e.target.value as UserRole;
                        handleUserPermissionUpdate(
                          u,
                          {
                            role: nextRole,
                            clinicalAccessAuthorized: false,
                            scheduleManagementAuthorized:
                              nextRole === 'admin' ? Boolean(u.scheduleManagementAuthorized) : false,
                          },
                          `role -> ${nextRole}`
                        );
                      }}
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="patient">Patient</option>
                      <option value="doctor">Doctor</option>
                      <option value="admin">Hospital Admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-6 text-xs">
                    {u.role === 'doctor' ? (
                      <select
                        value={u.doctorId || ''}
                        onChange={(e) =>
                          handleUserPermissionUpdate(
                            u,
                            { doctorId: e.target.value },
                            `linked doctorId -> ${e.target.value || 'none'}`
                          )
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white max-w-[200px]"
                      >
                        <option value="">Link Physician Profile...</option>
                        {doctors.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    ) : u.role === 'admin' ? (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] text-[#64748B]">
                          Admin Portal Operations
                        </span>
                        <label className="inline-flex items-center gap-2 text-xs text-[#0F172A]">
                          <input
                            type="checkbox"
                            checked={Boolean(u.scheduleManagementAuthorized)}
                            onChange={(e) =>
                              handleUserPermissionUpdate(
                                u,
                                { scheduleManagementAuthorized: e.target.checked },
                                `scheduleManagementAuthorized=${e.target.checked}`
                              )
                            }
                          />
                          Schedule Override Access
                        </label>
                      </div>
                    ) : (
                      <span className="text-[#64748B]">Standard patient scope</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-[#0F172A]">Immutable Security Audit Log</h2>
        </div>
        <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
          {auditLogs.length === 0 ? (
            <p className="p-6 text-xs text-[#64748B]">No audit entries recorded yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="px-6 py-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-semibold text-[#0F172A]">{log.action}</span>
                  <span className="text-[#64748B] ml-2">
                    {log.actorEmail || log.actorUid} · {log.details}
                  </span>
                </div>
                <span className="text-[#0D9488] capitalize">{log.actorRole}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared Notification Center Page
// ---------------------------------------------------------------------------
export function NotificationsCenterPage() {
  const { notifications, markNotificationAsRead } = useAuth();

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">Notification Center</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Appointment reminders, booking confirmations, digital prescriptions, and report alerts.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
            <p className="text-base font-semibold text-[#0F172A]">You’re all caught up</p>
            <p className="text-sm text-[#64748B] mt-1">
              Booking confirmations and clinical updates will appear here.
            </p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex items-start justify-between gap-4 ${
                !n.isRead ? 'bg-[#2563EB]/[0.03]' : ''
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-[#64748B]">
                  <span className="font-semibold text-[#0D9488] capitalize">{n.type}</span>
                  {!n.isRead && (
                    <span className="text-[#2563EB] font-semibold">· Unread</span>
                  )}
                </div>
                <h2 className="text-sm font-semibold text-[#0F172A] mt-1">{n.title}</h2>
                <p className="text-sm text-[#64748B] mt-0.5 leading-relaxed">{n.message}</p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markNotificationAsRead(n.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#2563EB] border border-[#2563EB]/20 rounded-lg hover:bg-[#2563EB]/5 shrink-0"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
