import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Edit3,
  Plus,
  Search,
  ShieldAlert,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminCreateOrUpdateUser,
  bookAppointment,
  ensureCareRelationship,
  getBookedTimesForDoctorDate,
  saveDoctor,
  syncDoctorAccountLink,
  updateAppointmentStatus,
  writeAuditLog,
} from '../../services/firestoreService';
import type {
  Appointment,
  AppointmentType,
  AuditLogEntry,
  Department,
  DoctorProfile,
  UserProfile,
  UserStatus,
} from '../../types/mediconnect';
import {
  DepartmentDistributionChart,
  WeeklyVolumeChart,
} from '../../components/ui/AnalyticsCharts';
import { AppointmentStatusText } from '../../components/ui/StatusBadge';
import { DoctorAvatar } from '../../components/DoctorAvatar';
import { generateDoctorTimeSlots, getNextAvailableDates } from '../../utils/scheduleUtils';

// ---------------------------------------------------------------------------
// 19. Admin Dashboard Overview
// ---------------------------------------------------------------------------
export function AdminOverviewPage({
  users,
  doctors,
  appointments,
  departments,
  auditLogs,
  onReload,
  onNavigate,
}: {
  users: UserProfile[];
  doctors: DoctorProfile[];
  appointments: Appointment[];
  departments: Department[];
  auditLogs: AuditLogEntry[];
  onReload: () => Promise<void>;
  onNavigate: (route: string) => void;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const today = new Date().toISOString().slice(0, 10);

  const metrics = useMemo(() => {
    const patients = users.filter((u) => u.role === 'patient').length;
    const totalDoctors = doctors.length;
    const totalAppointments = appointments.length;
    const todays = appointments.filter((a) => a.date === today && a.status !== 'Cancelled').length;
    const pending = appointments.filter((a) => a.status === 'Pending');
    const completed = appointments.filter((a) => a.status === 'Completed').length;

    // Weekly trend breakdown by actual appointment weekday
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weeklyData = days.map((label, idx) => {
      const matching = appointments.filter((a) => {
        const parsed = new Date(`${a.date}T12:00:00`);
        return !Number.isNaN(parsed.getTime()) && (parsed.getDay() + 6) % 7 === idx;
      });
      return {
        label,
        value: matching.length,
        secondaryValue: matching.filter((m) => m.status === 'Completed').length,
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

    return {
      patients,
      totalDoctors,
      totalAppointments,
      todays,
      pending,
      completed,
      weeklyData,
      deptStats,
    };
  }, [users, doctors, appointments, departments, today]);

  const handleQuickApprove = async (appt: Appointment, status: 'Confirmed' | 'Cancelled') => {
    if (!firebaseUser) return;
    try {
      await updateAppointmentStatus(appt, status);
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: `ADMIN_APPOINTMENT_${status.toUpperCase()}`,
        targetType: 'appointment',
        targetId: appt.id,
        details: `${appt.bookingCode} updated to ${status}`,
      });
      pushToast({ type: 'success', title: `Appointment ${status}` });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update appointment status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0D9488]">Enterprise Operations Control</p>
          <h1 className="text-2xl font-display font-bold text-[#0F172A] mt-0.5">
            Hospital Administrator Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/admin/doctors')}
            className="px-3.5 py-2 text-xs font-semibold border border-slate-200 bg-white rounded-lg hover:bg-slate-50"
          >
            Manage Doctors
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/analytics')}
            className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8]"
          >
            Reports & Export
          </button>
        </div>
      </div>

      {/* 6 Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Patients', value: metrics.patients, color: 'text-[#0F172A]' },
          { label: 'Total Doctors', value: metrics.totalDoctors, color: 'text-[#2563EB]' },
          { label: 'Total Appointments', value: metrics.totalAppointments, color: 'text-[#0F172A]' },
          { label: "Today's Visits", value: metrics.todays, color: 'text-[#0D9488]' },
          { label: 'Pending Approvals', value: metrics.pending.length, color: 'text-[#D97706]' },
          { label: 'Completed', value: metrics.completed, color: 'text-[#16A34A]' },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-[#64748B] truncate">{card.label}</p>
            <p className={`text-2xl font-display font-bold tabular-nums mt-1 ${card.color}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <WeeklyVolumeChart data={metrics.weeklyData} title="Weekly Consultation Throughput" />
        </div>
        <div className="lg:col-span-5">
          <DepartmentDistributionChart items={metrics.deptStats} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pending Queue */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Pending Appointment Approvals
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/admin/appointments')}
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              View all
            </button>
          </div>
          {metrics.pending.length === 0 ? (
            <p className="text-sm text-[#64748B] py-6 text-center">
              No pending appointments requiring administrator review.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.pending.slice(0, 5).map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {a.patientName} → {a.doctorName}
                    </p>
                    <p className="text-xs font-mono text-[#64748B] tabular-nums">
                      {a.bookingCode} · {a.date} · {a.timeSlot}
                    </p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickApprove(a, 'Confirmed')}
                      className="px-2.5 py-1 text-xs font-semibold bg-[#0D9488] text-white rounded-md"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickApprove(a, 'Cancelled')}
                      className="px-2.5 py-1 text-xs font-medium text-[#DC2626] border border-red-200 rounded-md"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Audit Feed */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Recent Security Audit Trail</h2>
            <button
              type="button"
              onClick={() => onNavigate('/admin/settings')}
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              Full log
            </button>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-[#64748B] py-6 text-center">
              Administrative and clinical mutations are logged here automatically.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono font-semibold text-[#0F172A] truncate">{log.action}</p>
                    <p className="text-[#64748B] truncate">
                      {log.actorEmail || log.actorUid} · {log.details || log.targetType}
                    </p>
                  </div>
                  <span className="text-[#0D9488] font-medium capitalize shrink-0">
                    {log.actorRole}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 20. Admin Patient Management
// ---------------------------------------------------------------------------
export function AdminPatientsPage({
  users,
  doctors = [],
  onReload,
}: {
  users: UserProfile[];
  doctors?: DoctorProfile[];
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [assignTarget, setAssignTarget] = useState<UserProfile | null>(null);
  const [assignDoctorId, setAssignDoctorId] = useState(doctors[0]?.id || '');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    bloodGroup: 'O+',
    allergies: '',
    status: 'active' as UserStatus,
  });

  const patients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => u.role === 'patient')
      .filter(
        (u) =>
          !q ||
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone || '').toLowerCase().includes(q)
      );
  }, [users, search]);

  const openCreate = () => {
    setEditingUser(null);
    setForm({
      fullName: '',
      email: '',
      phone: '',
      bloodGroup: 'O+',
      allergies: '',
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserProfile) => {
    setEditingUser(u);
    setForm({
      fullName: u.fullName,
      email: u.email,
      phone: u.phone || '',
      bloodGroup: u.bloodGroup || 'O+',
      allergies: u.allergies || '',
      status: u.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (form.fullName.trim().length < 2) {
      pushToast({
        type: 'error',
        title: 'Invalid name',
        description: 'Patient full name must be at least 2 characters.',
      });
      return;
    }
    try {
      const uid = editingUser?.uid || `pat_${Date.now()}`;
      await adminCreateOrUpdateUser(
        {
          uid,
          email: form.email.trim(),
          fullName: form.fullName.trim(),
          role: 'patient',
          status: form.status,
          phone: form.phone.trim(),
          bloodGroup: form.bloodGroup,
          allergies: form.allergies.trim(),
        },
        !editingUser
      );
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: editingUser ? 'ADMIN_UPDATE_PATIENT' : 'ADMIN_REGISTER_PATIENT',
        targetType: 'user',
        targetId: uid,
        details: form.fullName,
      });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingUser ? 'Patient record updated' : 'Patient registered',
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save patient.',
      });
    }
  };

  const handleAssignDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !assignDoctorId || !firebaseUser) return;
    const selectedDoc = doctors.find((d) => d.id === assignDoctorId);
    try {
      await ensureCareRelationship({
        doctorId: assignDoctorId,
        doctorUid: selectedDoc?.uid,
        patientUid: assignTarget.uid,
        patientName: assignTarget.fullName,
      });
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: 'ADMIN_ASSIGN_CARE_DOCTOR',
        targetType: 'careRelationship',
        targetId: `${assignDoctorId}_${assignTarget.uid}`,
        details: `Authorized ${selectedDoc?.name || assignDoctorId} for ${assignTarget.fullName}`,
      });
      setAssignTarget(null);
      pushToast({
        type: 'success',
        title: 'Physician care link authorized',
        description: `${selectedDoc?.name || 'Physician'} can now access ${assignTarget.fullName}'s authorized records.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Assignment failed',
        description: err instanceof Error ? err.message : 'Unable to authorize care relationship.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">Patient Management</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Register patients, update account details, and authorize care team assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4" />
          Register Patient
        </button>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-[#64748B]">
        <ShieldAlert className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
        <p>
          <span className="font-semibold text-[#0F172A]">Clinical Privacy Separation:</span>{' '}
          Administrative access is limited to patient account and operational metadata. Confidential clinical notes, prescriptions, and uploaded diagnostic reports remain restricted to assigned physicians unless compliance authorization is explicitly enabled.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient name, email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-[#64748B] bg-[#F8FAFC]">
                <th className="py-3 px-4">Patient Name</th>
                <th className="py-3 px-4">Email & Phone</th>
                <th className="py-3 px-4">Blood Group</th>
                <th className="py-3 px-4">Allergies</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {patients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-[#64748B]">
                    No patient accounts match your filter.
                  </td>
                </tr>
              ) : (
                patients.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4 font-semibold text-[#0F172A]">{u.fullName}</td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B]">
                      <span className="block text-[#0F172A]">{u.email}</span>
                      <span className="font-mono">{u.phone || '—'}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">{u.bloodGroup || '—'}</td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B] max-w-[200px] truncate">
                      {u.allergies || 'None'}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      <span
                        className={
                          u.status === 'active' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                        }
                      >
                        {u.status === 'active' ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {doctors.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setAssignTarget(u);
                              setAssignDoctorId(doctors[0]?.id || '');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0D9488] border border-teal-200 rounded-md hover:bg-teal-50"
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                            Assign Doctor
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {assignTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleAssignDoctor}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                Authorize Physician for {assignTarget.fullName}
              </h3>
              <button type="button" onClick={() => setAssignTarget(null)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <p className="text-xs text-[#64748B]">
              Creates an active care relationship so the selected physician can view authorized records and issue prescriptions.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Select Physician
              </label>
              <select
                value={assignDoctorId}
                onChange={(e) => setAssignDoctorId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialization})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="px-4 py-2 text-xs border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#0D9488] text-white rounded-lg"
              >
                Authorize Care Link
              </button>
            </div>
          </form>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {editingUser ? 'Edit Patient Record' : 'Register New Patient'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Phone</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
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
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Allergies</label>
              <input
                type="text"
                value={form.allergies}
                onChange={(e) => setForm((p) => ({ ...p, allergies: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Account Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as UserStatus }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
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
                Save Patient
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 21. Admin Doctor Management
// ---------------------------------------------------------------------------
export function AdminDoctorsPage({
  doctors,
  departments,
  isScheduleAuthorized = false,
  onReload,
}: {
  doctors: DoctorProfile[];
  departments: Department[];
  isScheduleAuthorized?: boolean;
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DoctorProfile | null>(null);

  const [form, setForm] = useState({
    name: '',
    uid: '',
    departmentId: departments[0]?.id || 'dept_cardiology',
    hospital: departments[0]?.hospital || 'MediConnect Medical Center',
    qualifications: '',
    experienceYears: 8,
    consultationFee: 160,
    bio: '',
    startHour: '09:00',
    endHour: '17:00',
    isActive: true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors.filter(
      (d) =>
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.specialization.toLowerCase().includes(q) ||
        d.hospital.toLowerCase().includes(q)
    );
  }, [doctors, search]);

  const openNew = () => {
    setEditing(null);
    const dept = departments[0];
    setForm({
      name: '',
      uid: '',
      departmentId: dept?.id || 'dept_cardiology',
      hospital: dept?.hospital || 'MediConnect Medical Center',
      qualifications: '',
      experienceYears: 8,
      consultationFee: dept?.baseFee || 160,
      bio: '',
      startHour: '09:00',
      endHour: '17:00',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (d: DoctorProfile) => {
    setEditing(d);
    setForm({
      name: d.name,
      uid: d.uid || '',
      departmentId: d.departmentId,
      hospital: d.hospital,
      qualifications: d.qualifications,
      experienceYears: d.experienceYears,
      consultationFee: d.consultationFee,
      bio: d.bio || '',
      startHour: d.startHour || '09:00',
      endHour: d.endHour || '17:00',
      isActive: d.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const dept = departments.find((d) => d.id === form.departmentId) || departments[0];
    const id = editing?.id || `doc_${Date.now()}`;
    const payload: DoctorProfile = {
      ...(editing || {}),
      id,
      uid: form.uid.trim() || undefined,
      name: form.name.trim(),
      specialization: dept?.name || 'General Medicine',
      departmentId: dept?.id || form.departmentId,
      hospital: form.hospital.trim(),
      qualifications: form.qualifications.trim(),
      experienceYears: Number(form.experienceYears),
      consultationFee: Number(form.consultationFee),
      bio: form.bio.trim(),
      isActive: form.isActive,
      availableDays: editing?.availableDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      startHour: isScheduleAuthorized ? form.startHour : editing?.startHour || '09:00',
      endHour: isScheduleAuthorized ? form.endHour : editing?.endHour || '17:00',
      breakStart: editing?.breakStart || '12:30',
      breakEnd: editing?.breakEnd || '13:30',
      slotDurationMin: editing?.slotDurationMin || 30,
      maxDailyCapacity: editing?.maxDailyCapacity || 14,
      blockedDates: editing?.blockedDates || [],
    };
    try {
      await saveDoctor(payload, !editing);
      if (payload.uid) {
        await syncDoctorAccountLink(id, payload.uid);
      }
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: editing ? 'ADMIN_UPDATE_DOCTOR' : 'ADMIN_ADD_DOCTOR',
        targetType: 'doctor',
        targetId: id,
        details: `${payload.name} (${payload.specialization})`,
      });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editing ? 'Doctor profile updated' : 'New doctor added',
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save doctor.',
      });
    }
  };

  const toggleActive = async (docProfile: DoctorProfile) => {
    try {
      await saveDoctor({ ...docProfile, isActive: !docProfile.isActive }, false);
      pushToast({
        type: 'info',
        title: docProfile.isActive ? 'Doctor deactivated' : 'Doctor activated',
        description: docProfile.name,
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Toggle failed',
        description: err instanceof Error ? err.message : 'Unable to update status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">Doctor Management</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Add physicians, assign departments and consultation fees, or toggle active status.
            {!isScheduleAuthorized &&
              ' Availability hours are managed by each doctor unless Schedule Override is authorized.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add New Doctor
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctor name, specialty, or hospital..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((doc) => (
          <div
            key={doc.id}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <DoctorAvatar name={doc.name} avatarUrl={doc.avatarUrl} size="md" />
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[#0F172A] truncate">{doc.name}</h2>
                    <p className="text-xs font-medium text-[#0D9488]">{doc.specialization}</p>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    doc.isActive ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {doc.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-3 truncate">{doc.qualifications}</p>
              <p className="text-xs text-[#64748B] mt-1 truncate">{doc.hospital}</p>
              <p className="text-xs font-mono tabular-nums text-[#0F172A] font-semibold mt-2">
                {doc.experienceYears} yrs · ${doc.consultationFee} fee
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openEdit(doc)}
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => toggleActive(doc)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  doc.isActive
                    ? 'border-red-200 text-[#DC2626] hover:bg-red-50'
                    : 'border-teal-200 text-[#0D9488] hover:bg-teal-50'
                }`}
              >
                {doc.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {editing ? 'Edit Doctor Profile' : 'Add Specialist Doctor'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Dr. Nora Lin"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Department</label>
                <select
                  value={form.departmentId}
                  onChange={(e) => {
                    const dept = departments.find((d) => d.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      departmentId: e.target.value,
                      hospital: dept?.hospital || p.hospital,
                    }));
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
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
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Qualifications
              </label>
              <input
                type="text"
                required
                value={form.qualifications}
                onChange={(e) => setForm((p) => ({ ...p, qualifications: e.target.value }))}
                placeholder="MD, FACP · Yale School of Medicine"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Experience (Years)
                </label>
                <input
                  type="number"
                  min={0}
                  max={70}
                  value={form.experienceYears}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, experienceYears: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Consultation Fee ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.consultationFee}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, consultationFee: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Biography</label>
              <textarea
                rows={3}
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Linked Physician Auth UID (Optional)
              </label>
              <input
                type="text"
                value={form.uid}
                onChange={(e) => setForm((p) => ({ ...p, uid: e.target.value }))}
                placeholder="Firebase User UID for physician login"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
            {isScheduleAuthorized && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1">
                    Schedule Start (Authorized)
                  </label>
                  <input
                    type="time"
                    value={form.startHour}
                    onChange={(e) => setForm((p) => ({ ...p, startHour: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1">
                    Schedule End (Authorized)
                  </label>
                  <input
                    type="time"
                    value={form.endHour}
                    onChange={(e) => setForm((p) => ({ ...p, endHour: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            )}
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
                Save Doctor
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 22. Admin Appointment Management
// ---------------------------------------------------------------------------
export function AdminAppointmentsPage({
  appointments,
  doctors = [],
  users = [],
  onReload,
}: {
  appointments: Appointment[];
  doctors?: DoctorProfile[];
  users?: UserProfile[];
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const activeDoctors = useMemo(() => doctors.filter((d) => d.isActive), [doctors]);
  const patientUsers = useMemo(() => users.filter((u) => u.role === 'patient'), [users]);

  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookPatientUid, setBookPatientUid] = useState('');
  const [bookDoctorId, setBookDoctorId] = useState('');
  const [bookDate, setBookDate] = useState('');
  const [bookSlot, setBookSlot] = useState('');
  const [bookType, setBookType] = useState<AppointmentType>('In-Person');
  const [bookReason, setBookReason] = useState('');
  const [bookedSlots, setBookedSlots] = useState<Set<string>>(new Set());
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const selectedBookDoctor = useMemo(
    () => activeDoctors.find((d) => d.id === bookDoctorId) || activeDoctors[0],
    [activeDoctors, bookDoctorId]
  );

  useEffect(() => {
    if (!bookModalOpen || !selectedBookDoctor || !bookDate) return;
    getBookedTimesForDoctorDate(selectedBookDoctor.id, bookDate)
      .then(setBookedSlots)
      .catch(() => setBookedSlots(new Set()));
  }, [bookModalOpen, selectedBookDoctor, bookDate]);

  const openBookModal = () => {
    const firstDoc = activeDoctors[0];
    const firstDate = firstDoc ? getNextAvailableDates(firstDoc, 1)[0] || '' : '';
    setBookPatientUid(patientUsers[0]?.uid || '');
    setBookDoctorId(firstDoc?.id || '');
    setBookDate(firstDate);
    setBookSlot('');
    setBookReason('');
    setBookModalOpen(true);
  };

  const handleAdminBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !selectedBookDoctor || !bookPatientUid || !bookSlot) return;
    const patient = patientUsers.find((u) => u.uid === bookPatientUid);
    if (!patient) return;
    setBookingSubmitting(true);
    try {
      const created = await bookAppointment({
        patientUid: patient.uid,
        patientName: patient.fullName,
        doctor: selectedBookDoctor,
        date: bookDate,
        timeSlot: bookSlot,
        type: bookType,
        reason: bookReason.trim() || 'Hospital scheduled consultation',
        initialStatus: 'Confirmed',
      });
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: 'ADMIN_BOOK_APPOINTMENT',
        targetType: 'appointment',
        targetId: created.id,
        details: `Booked ${created.bookingCode} for ${patient.fullName} with ${selectedBookDoctor.name}`,
      });
      setBookModalOpen(false);
      pushToast({
        type: 'success',
        title: 'Appointment scheduled',
        description: `${created.bookingCode} confirmed for ${patient.fullName}.`,
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Booking failed',
        description: err instanceof Error ? err.message : 'Unable to book appointment.',
      });
    } finally {
      setBookingSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments
      .filter((a) => statusFilter === 'All' || a.status === statusFilter)
      .filter(
        (a) =>
          !q ||
          a.bookingCode.toLowerCase().includes(q) ||
          a.patientName.toLowerCase().includes(q) ||
          a.doctorName.toLowerCase().includes(q)
      );
  }, [appointments, statusFilter, search]);

  const handleStatus = async (
    appt: Appointment,
    status: 'Confirmed' | 'Completed' | 'Cancelled'
  ) => {
    if (!firebaseUser) return;
    try {
      await updateAppointmentStatus(appt, status);
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'admin',
        action: `ADMIN_SET_${status.toUpperCase()}`,
        targetType: 'appointment',
        targetId: appt.id,
        details: `${appt.bookingCode}`,
      });
      pushToast({ type: 'success', title: `Appointment marked ${status}` });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update appointment status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">
            Hospital Appointment Operations
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Centralized oversight of all patient bookings, scheduling, approvals, and cancellations.
          </p>
        </div>
        {activeDoctors.length > 0 && patientUsers.length > 0 && (
          <button
            type="button"
            onClick={openBookModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Calendar className="w-4 h-4" />
            Book Appointment
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search booking ID, patient, doctor..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="All">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-[#64748B] bg-[#F8FAFC]">
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Doctor & Specialty</th>
                <th className="py-3 px-4">Date & Slot</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-4 font-mono text-xs">{a.bookingCode}</td>
                  <td className="py-3.5 px-4 font-medium text-[#0F172A]">{a.patientName}</td>
                  <td className="py-3.5 px-4 text-xs">
                    <span className="block font-semibold text-[#0F172A]">{a.doctorName}</span>
                    <span className="text-[#64748B]">{a.specialization}</span>
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                    {a.date} · {a.timeSlot}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <AppointmentStatusText status={a.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex gap-1.5">
                      {a.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleStatus(a, 'Confirmed')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#0D9488] text-white rounded-md"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                      )}
                      {a.status !== 'Completed' && a.status !== 'Cancelled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStatus(a, 'Completed')}
                            className="px-2.5 py-1 text-xs font-medium text-[#16A34A] border border-green-200 rounded-md"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatus(a, 'Cancelled')}
                            className="px-2.5 py-1 text-xs font-medium text-[#DC2626] border border-red-200 rounded-md"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {bookModalOpen && selectedBookDoctor && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleAdminBook}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                Book Appointment for Patient
              </h3>
              <button type="button" onClick={() => setBookModalOpen(false)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Patient</label>
                <select
                  value={bookPatientUid}
                  onChange={(e) => setBookPatientUid(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {patientUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Physician</label>
                <select
                  value={bookDoctorId}
                  onChange={(e) => {
                    const docMatch = activeDoctors.find((d) => d.id === e.target.value);
                    setBookDoctorId(e.target.value);
                    if (docMatch) {
                      const next = getNextAvailableDates(docMatch, 1)[0] || bookDate;
                      setBookDate(next);
                      setBookSlot('');
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {activeDoctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.specialization})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Date</label>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={bookDate}
                  onChange={(e) => {
                    setBookDate(e.target.value);
                    setBookSlot('');
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Consultation Type
                </label>
                <select
                  value={bookType}
                  onChange={(e) => setBookType(e.target.value as AppointmentType)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="In-Person">In-Person</option>
                  <option value="Video Consultation">Video Consultation</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Available Time Slots
              </label>
              <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                {generateDoctorTimeSlots(selectedBookDoctor, bookDate, bookedSlots).map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={s.isBooked}
                    onClick={() => setBookSlot(s.time)}
                    className={`py-1.5 text-xs font-mono rounded-lg border ${
                      s.isBooked
                        ? 'bg-slate-100 text-slate-400 line-through'
                        : bookSlot === s.time
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'border-slate-200 hover:border-[#2563EB]'
                    }`}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Visit Reason / Scheduling Note
              </label>
              <input
                type="text"
                required
                value={bookReason}
                onChange={(e) => setBookReason(e.target.value)}
                placeholder="Scheduled follow-up or referral visit"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBookModalOpen(false)}
                className="px-4 py-2 text-xs border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={bookingSubmitting || !bookSlot}
                className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-lg disabled:opacity-50"
              >
                {bookingSubmitting ? 'Scheduling...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
