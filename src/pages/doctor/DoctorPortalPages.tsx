import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Check,
  Clock,
  Download,
  Eye,
  FileEdit,
  FilePlus2,
  FolderUp,
  Lock,
  Pill,
  Plus,
  Search,
  Send,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  ALLOWED_REPORT_MIME_TYPES,
  createMedicalRecord,
  createPrescription,
  deletePrescriptionDraft,
  getBookedTimesForDoctorDate,
  getReportFileDataUrl,
  issuePrescriptionFromDraft,
  rescheduleAppointment,
  SAFE_REPORT_DATA_URL_REGEX,
  savePrescriptionDraft,
  updateAppointmentStatus,
  updateDoctorAvailability,
  updateDoctorProfileInfo,
  updatePrescriptionDraft,
  uploadMedicalReport,
  writeAuditLog,
} from '../../services/firestoreService';
import type {
  Appointment,
  DoctorProfile,
  MedicalRecord,
  MedicalReport,
  Prescription,
  ReportCategory,
} from '../../types/mediconnect';
import { downloadPrescriptionPdf } from '../../utils/pdfGenerator';
import { generateDoctorTimeSlots } from '../../utils/scheduleUtils';
import { AppointmentStatusText } from '../../components/ui/StatusBadge';
import { DoctorAvatar } from '../../components/DoctorAvatar';
import { WeeklyVolumeChart } from '../../components/ui/AnalyticsCharts';

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ---------------------------------------------------------------------------
// 14. Doctor Overview Page
// ---------------------------------------------------------------------------
export function DoctorOverviewPage({
  activeDoctor,
  allDoctors,
  onSelectDoctorId,
  appointments,
  onReload,
  onNavigate,
}: {
  activeDoctor?: DoctorProfile;
  allDoctors: DoctorProfile[];
  onSelectDoctorId: (id: string) => void;
  appointments: Appointment[];
  onReload: () => Promise<void>;
  onNavigate: (route: string) => void;
}) {
  const { isAdminUser, isClinicalAuthorized, firebaseUser, pushToast } = useAuth();
  const today = new Date().toISOString().slice(0, 10);

  const metrics = useMemo(() => {
    const todays = appointments.filter((a) => a.date === today && a.status !== 'Cancelled');
    const upcoming = appointments.filter(
      (a) => a.status === 'Confirmed' || a.status === 'Pending'
    );
    const completed = appointments.filter((a) => a.status === 'Completed');
    const pending = appointments.filter((a) => a.status === 'Pending');
    const uniquePatients = new Set(appointments.map((a) => a.patientUid)).size;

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

    return {
      todaysCount: todays.length,
      totalPatients: uniquePatients,
      upcomingCount: upcoming.length,
      completedCount: completed.length,
      pendingCount: pending.length,
      todaysList: todays,
      pendingList: pending,
      weeklyData,
    };
  }, [appointments, today]);

  const handleQuickStatus = async (appt: Appointment, nextStatus: 'Confirmed' | 'Cancelled' | 'Completed') => {
    if (!firebaseUser) return;
    try {
      await updateAppointmentStatus(appt, nextStatus);
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'doctor',
        action: `APPOINTMENT_${nextStatus.toUpperCase()}`,
        targetType: 'appointment',
        targetId: appt.id,
        details: `${appt.bookingCode} marked ${nextStatus}`,
      });
      pushToast({
        type: 'success',
        title: `Appointment ${nextStatus}`,
        description: `${appt.bookingCode} for ${appt.patientName}`,
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {activeDoctor && (
            <DoctorAvatar name={activeDoctor.name} avatarUrl={activeDoctor.avatarUrl} size="lg" />
          )}
          <div>
            <p className="text-xs font-medium text-[#0D9488]">
              {activeDoctor?.specialization || 'Clinical Workspace'} · {activeDoctor?.hospital}
            </p>
            <h1 className="text-2xl font-display font-bold text-[#0F172A] mt-0.5">
              {activeDoctor?.name || 'Physician Workspace'}
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              {activeDoctor?.qualifications} · Fee: ${activeDoctor?.consultationFee || 0}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdminUser && isClinicalAuthorized && (
            <select
              value={activeDoctor?.id || ''}
              onChange={(e) => onSelectDoctorId(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
              aria-label="Select physician profile"
            >
              {allDoctors.map((d) => (
                <option key={d.id} value={d.id}>
                  Viewing: {d.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/doctor/prescriptions')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Pill className="w-4 h-4" />
            Create Prescription
          </button>
        </div>
      </div>

      {!activeDoctor && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
          Your account is verified as a Physician, but a Hospital Administrator has not linked your specialist profile yet. Ask an administrator to select your Physician Profile in Settings &amp; Access.
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: "Today's Appointments", value: metrics.todaysCount, color: 'text-[#2563EB]' },
          { label: 'Assigned Patients', value: metrics.totalPatients, color: 'text-[#0F172A]' },
          { label: 'Upcoming Consults', value: metrics.upcomingCount, color: 'text-[#0D9488]' },
          { label: 'Completed', value: metrics.completedCount, color: 'text-[#16A34A]' },
          { label: 'Pending Requests', value: metrics.pendingCount, color: 'text-[#D97706]' },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-[#64748B]">{k.label}</p>
            <p className={`text-2xl font-display font-bold tabular-nums mt-1 ${k.color}`}>
              {k.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pending Requests */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Pending Appointment Requests</h2>
            <button
              type="button"
              onClick={() => onNavigate('/doctor/appointments')}
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              Manage all
            </button>
          </div>
          {metrics.pendingList.length === 0 ? (
            <p className="text-sm text-[#64748B] py-6 text-center">
              All incoming appointment requests have been reviewed.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.pendingList.slice(0, 5).map((a) => (
                <div key={a.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {a.patientName}
                    </p>
                    <p className="text-xs text-[#64748B] font-mono tabular-nums">
                      {a.date} · {a.timeSlot} · {a.type}
                    </p>
                    <p className="text-xs text-[#64748B] truncate mt-0.5">{a.reason}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(a, 'Confirmed')}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-[#0D9488] text-white rounded-md hover:bg-teal-700"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(a, 'Cancelled')}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#DC2626] border border-red-200 rounded-md hover:bg-red-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Today's Schedule */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Today’s Schedule ({today})</h2>
            <button
              type="button"
              onClick={() => onNavigate('/doctor/availability')}
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              Edit hours
            </button>
          </div>
          {metrics.todaysList.length === 0 ? (
            <div className="py-8 text-center">
              <CalendarClock className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
              <p className="text-sm text-[#64748B]">No appointments scheduled for today.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.todaysList.map((a) => (
                <div key={a.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono tabular-nums text-[#2563EB] font-semibold">
                      {a.timeSlot} · {a.bookingCode}
                    </p>
                    <p className="text-sm font-semibold text-[#0F172A]">{a.patientName}</p>
                    <AppointmentStatusText status={a.status} />
                  </div>
                  {a.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(a, 'Completed')}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#16A34A] text-white rounded-lg hover:bg-green-700"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <WeeklyVolumeChart
        data={metrics.weeklyData}
        title="My Weekly Consultation Activity"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 15. Doctor Appointment Management Page
// ---------------------------------------------------------------------------
export function DoctorAppointmentsPage({
  activeDoctor,
  appointments,
  onReload,
}: {
  activeDoctor?: DoctorProfile;
  appointments: Appointment[];
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const [range, setRange] = useState<'all' | 'today' | 'week'>('all');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [clinicalNote, setClinicalNote] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const [bookedSlots, setBookedSlots] = useState<Set<string>>(new Set());

  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments
      .filter((a) => {
        if (range === 'today') return a.date === today;
        if (range === 'week') return a.date >= today && a.date <= nextWeek;
        return true;
      })
      .filter((a) => statusFilter === 'All' || a.status === statusFilter)
      .filter(
        (a) =>
          !q ||
          a.patientName.toLowerCase().includes(q) ||
          a.bookingCode.toLowerCase().includes(q)
      );
  }, [appointments, range, statusFilter, search, today, nextWeek]);

  useEffect(() => {
    if (!rescheduleTarget || !newDate) return;
    getBookedTimesForDoctorDate(rescheduleTarget.doctorId, newDate)
      .then(setBookedSlots)
      .catch(() => setBookedSlots(new Set()));
  }, [rescheduleTarget, newDate]);

  const handleStatus = async (
    appt: Appointment,
    status: 'Confirmed' | 'Completed' | 'Cancelled',
    notes?: string
  ) => {
    if (!firebaseUser) return;
    try {
      await updateAppointmentStatus(appt, status, notes);
      pushToast({
        type: 'success',
        title: `Appointment ${status}`,
        description: `${appt.bookingCode} updated.`,
      });
      setSelectedAppt(null);
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update appointment.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#0F172A]">
          Appointment Management
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Review daily and weekly consultations, approve requests, reschedule, or mark visits completed.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'all', label: 'All Dates' },
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'Next 7 Days' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                range === r.id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient or ID..."
              className="pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#64748B]">
            No appointments match the selected filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-[#64748B] bg-[#F8FAFC]">
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((a) => {
                  const locked = a.status === 'Completed' || a.status === 'Cancelled';
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                        {a.bookingCode}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#0F172A]">{a.patientName}</td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                        {a.date} · {a.timeSlot}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#64748B] max-w-xs truncate">
                        {a.reason}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <AppointmentStatusText status={a.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAppt(a);
                              setClinicalNote(a.notes || '');
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            Consult
                          </button>
                          {!locked && a.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => handleStatus(a, 'Confirmed')}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-[#0D9488] text-white rounded-md"
                            >
                              Accept
                            </button>
                          )}
                          {!locked && (
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleTarget(a);
                                setNewDate(a.date);
                                setNewSlot('');
                              }}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#2563EB] border border-[#2563EB]/20 rounded-md"
                            >
                              Reschedule
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Consultation & Complete Modal */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-mono text-[#64748B]">{selectedAppt.bookingCode}</p>
                <h3 className="text-lg font-semibold text-[#0F172A]">
                  Patient: {selectedAppt.patientName}
                </h3>
              </div>
              <button type="button" onClick={() => setSelectedAppt(null)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div className="p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs text-[#0F172A]">
              <span className="font-semibold block mb-1">Chief Complaint / Reason:</span>
              {selectedAppt.reason}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Consultation Remarks
              </label>
              <textarea
                rows={3}
                value={clinicalNote}
                onChange={(e) => setClinicalNote(e.target.value)}
                placeholder="Summarize consultation findings and follow-up plan..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {selectedAppt.status !== 'Completed' && selectedAppt.status !== 'Cancelled' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStatus(selectedAppt, 'Cancelled', clinicalNote)}
                    className="px-3.5 py-2 text-xs font-medium text-[#DC2626] border border-red-200 rounded-lg"
                  >
                    Reject / Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatus(selectedAppt, 'Completed', clinicalNote)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#16A34A] text-white rounded-lg"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark Completed
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && activeDoctor && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                Reschedule {rescheduleTarget.bookingCode}
              </h3>
              <button type="button" onClick={() => setRescheduleTarget(null)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <input
              type="date"
              min={today}
              value={newDate}
              onChange={(e) => {
                setNewDate(e.target.value);
                setNewSlot('');
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <div className="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto">
              {generateDoctorTimeSlots(activeDoctor, newDate, bookedSlots).map((s) => (
                <button
                  key={s.time}
                  type="button"
                  disabled={s.isBooked}
                  onClick={() => setNewSlot(s.time)}
                  className={`py-2 text-xs font-mono rounded-lg border ${
                    s.isBooked
                      ? 'bg-slate-100 text-slate-400 line-through'
                      : newSlot === s.time
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'border-slate-200'
                  }`}
                >
                  {s.time}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 text-xs border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newSlot}
                onClick={async () => {
                  try {
                    await rescheduleAppointment(rescheduleTarget, newDate, newSlot, 'doctor');
                    setRescheduleTarget(null);
                    pushToast({ type: 'success', title: 'Appointment rescheduled' });
                    await onReload();
                  } catch (err) {
                    pushToast({
                      type: 'error',
                      title: 'Reschedule failed',
                      description:
                        err instanceof Error ? err.message : 'Unable to reschedule slot.',
                    });
                  }
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-lg disabled:opacity-50"
              >
                Confirm New Slot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 16. Doctor Availability Management Page
// ---------------------------------------------------------------------------
export function DoctorAvailabilityPage({
  activeDoctor,
  onReload,
}: {
  activeDoctor?: DoctorProfile;
  onReload: () => Promise<void>;
}) {
  const { pushToast } = useAuth();
  const [days, setDays] = useState<string[]>(
    activeDoctor?.availableDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
  );
  const [startHour, setStartHour] = useState(activeDoctor?.startHour || '09:00');
  const [endHour, setEndHour] = useState(activeDoctor?.endHour || '17:00');
  const [breakStart, setBreakStart] = useState(activeDoctor?.breakStart || '12:30');
  const [breakEnd, setBreakEnd] = useState(activeDoctor?.breakEnd || '13:30');
  const [slotDurationMin, setSlotDurationMin] = useState(activeDoctor?.slotDurationMin || 30);
  const [maxDailyCapacity, setMaxDailyCapacity] = useState(activeDoctor?.maxDailyCapacity || 14);
  const [blockedDates, setBlockedDates] = useState<string[]>(activeDoctor?.blockedDates || []);
  const [newBlockDate, setNewBlockDate] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeDoctor) return;
    setDays(activeDoctor.availableDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    setStartHour(activeDoctor.startHour || '09:00');
    setEndHour(activeDoctor.endHour || '17:00');
    setBreakStart(activeDoctor.breakStart || '12:30');
    setBreakEnd(activeDoctor.breakEnd || '13:30');
    setSlotDurationMin(activeDoctor.slotDurationMin || 30);
    setMaxDailyCapacity(activeDoctor.maxDailyCapacity || 14);
    setBlockedDates(activeDoctor.blockedDates || []);
  }, [activeDoctor]);

  const toggleDay = (d: string) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoctor) return;
    setSaving(true);
    try {
      await updateDoctorAvailability(activeDoctor.id, {
        availableDays: days,
        startHour,
        endHour,
        breakStart,
        breakEnd,
        slotDurationMin: Number(slotDurationMin),
        maxDailyCapacity: Number(maxDailyCapacity),
        blockedDates,
      });
      pushToast({
        type: 'success',
        title: 'Availability updated',
        description: 'Patient booking slots now reflect your updated schedule.',
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to save schedule',
        description: err instanceof Error ? err.message : 'Unable to update schedule.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#0F172A]">
          Availability & Schedule Control
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Configure consultation days, hours, breaks, slot intervals, and blocked holiday dates for{' '}
          <span className="font-semibold text-[#0F172A]">{activeDoctor?.name}</span>.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-[#0F172A] mb-2">
            Active Consultation Days
          </label>
          <div className="flex flex-wrap gap-2">
            {DAYS_OF_WEEK.map((d) => {
              const selected = days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                    selected
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white text-[#64748B] border-slate-200 hover:text-[#0F172A]'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Start Time</label>
            <input
              type="time"
              value={startHour}
              onChange={(e) => setStartHour(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">End Time</label>
            <input
              type="time"
              value={endHour}
              onChange={(e) => setEndHour(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Break Start</label>
            <input
              type="time"
              value={breakStart}
              onChange={(e) => setBreakStart(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Break End</label>
            <input
              type="time"
              value={breakEnd}
              onChange={(e) => setBreakEnd(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Slot Duration (Minutes)
            </label>
            <select
              value={slotDurationMin}
              onChange={(e) => setSlotDurationMin(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {[15, 20, 30, 45, 60].map((m) => (
                <option key={m} value={m}>
                  {m} minutes per slot
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Maximum Daily Appointments
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={maxDailyCapacity}
              onChange={(e) => setMaxDailyCapacity(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200">
          <label className="block text-sm font-semibold text-[#0F172A] mb-2">
            Block Unavailable Dates
          </label>
          <div className="flex items-center gap-2 mb-3">
            <input
              type="date"
              value={newBlockDate}
              onChange={(e) => setNewBlockDate(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              onClick={() => {
                if (newBlockDate && !blockedDates.includes(newBlockDate)) {
                  setBlockedDates((p) => [...p, newBlockDate].sort());
                  setNewBlockDate('');
                }
              }}
              className="px-4 py-2 text-xs font-semibold bg-[#0F172A] text-white rounded-lg"
            >
              Block Date
            </button>
          </div>
          {blockedDates.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {blockedDates.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-red-50 text-[#DC2626] text-xs font-mono rounded-lg border border-red-200"
                >
                  {d}
                  <button
                    type="button"
                    onClick={() => setBlockedDates((p) => p.filter((x) => x !== d))}
                    aria-label={`Unblock ${d}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8]"
          >
            <Clock className="w-4 h-4" />
            {saving ? 'Saving Schedule...' : 'Save Availability Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 17. Doctor Patient Management Page
// ---------------------------------------------------------------------------
export function DoctorPatientsPage({
  activeDoctor,
  appointments,
  records,
  prescriptions,
  reports,
  onReload,
}: {
  activeDoctor?: DoctorProfile;
  appointments: Appointment[];
  records: MedicalRecord[];
  prescriptions: Prescription[];
  reports: MedicalReport[];
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const [search, setSearch] = useState('');
  const [selectedPatientUid, setSelectedPatientUid] = useState<string>('');
  const [showAddNote, setShowAddNote] = useState(false);
  const [showUploadReport, setShowUploadReport] = useState(false);
  const [uploadingReport, setUploadingReport] = useState(false);
  const [reportForm, setReportForm] = useState({
    title: '',
    category: 'Consultation Note' as ReportCategory,
    reportDate: new Date().toISOString().slice(0, 10),
    summary: '',
  });
  const [selectedReportFile, setSelectedReportFile] = useState<{
    name: string;
    mime: string;
    size: number;
    dataUrl: string;
  } | null>(null);

  const [previewReport, setPreviewReport] = useState<{
    report: MedicalReport;
    dataUrl: string;
  } | null>(null);

  const [noteForm, setNoteForm] = useState({
    diagnosis: '',
    allergies: '',
    conditions: '',
    vitalsSummary: '',
    clinicalNotes: '',
  });

  const assignedPatients = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; visits: number; lastDate: string }>();
    appointments.forEach((a) => {
      const prev = map.get(a.patientUid);
      if (!prev) {
        map.set(a.patientUid, {
          uid: a.patientUid,
          name: a.patientName,
          visits: 1,
          lastDate: a.date,
        });
      } else {
        prev.visits += 1;
        if (a.date > prev.lastDate) prev.lastDate = a.date;
      }
    });
    const list = Array.from(map.values());
    const q = search.trim().toLowerCase();
    return q ? list.filter((p) => p.name.toLowerCase().includes(q)) : list;
  }, [appointments, search]);

  const activePatient =
    assignedPatients.find((p) => p.uid === selectedPatientUid) || assignedPatients[0];

  const patientRecords = useMemo(
    () => records.filter((r) => r.patientUid === activePatient?.uid),
    [records, activePatient]
  );
  const patientPrescriptions = useMemo(
    () => prescriptions.filter((r) => r.patientUid === activePatient?.uid),
    [prescriptions, activePatient]
  );
  const patientReports = useMemo(
    () => reports.filter((r) => r.patientUid === activePatient?.uid),
    [reports, activePatient]
  );

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoctor || !activePatient || !firebaseUser) return;
    try {
      await createMedicalRecord({
        patientUid: activePatient.uid,
        patientName: activePatient.name,
        doctorId: activeDoctor.id,
        doctorUid: firebaseUser.uid,
        doctorName: activeDoctor.name,
        recordDate: new Date().toISOString().slice(0, 10),
        diagnosis: noteForm.diagnosis,
        allergies: noteForm.allergies,
        conditions: noteForm.conditions,
        vitalsSummary: noteForm.vitalsSummary,
        clinicalNotes: noteForm.clinicalNotes,
      });
      setNoteForm({
        diagnosis: '',
        allergies: '',
        conditions: '',
        vitalsSummary: '',
        clinicalNotes: '',
      });
      setShowAddNote(false);
      pushToast({ type: 'success', title: 'Clinical note saved to patient chart' });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to save clinical note',
        description: err instanceof Error ? err.message : 'Check permissions.',
      });
    }
  };

  const handleViewPatientReport = async (report: MedicalReport) => {
    try {
      const url = await getReportFileDataUrl(report.id);
      if (!url) {
        pushToast({ type: 'error', title: 'Report file unavailable' });
        return;
      }
      if (firebaseUser) {
        await writeAuditLog({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email || undefined,
          actorRole: 'doctor',
          action: 'VIEW_PATIENT_REPORT',
          targetType: 'medicalReport',
          targetId: report.id,
          details: `${report.title} (${report.patientName})`,
        });
      }
      setPreviewReport({ report, dataUrl: url });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Unable to open report',
        description: err instanceof Error ? err.message : 'Check permissions.',
      });
    }
  };

  const handleDownloadPatientReport = async (report: MedicalReport) => {
    try {
      const url = await getReportFileDataUrl(report.id);
      if (!url) {
        pushToast({ type: 'error', title: 'Report file unavailable' });
        return;
      }
      if (firebaseUser) {
        await writeAuditLog({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email || undefined,
          actorRole: 'doctor',
          action: 'DOWNLOAD_PATIENT_REPORT',
          targetType: 'medicalReport',
          targetId: report.id,
          details: `${report.title} (${report.patientName})`,
        });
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

  const handleReportFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const normalizedMime = (file.type || '').toLowerCase().trim();
    if (!ALLOWED_REPORT_MIME_TYPES.has(normalizedMime)) {
      pushToast({
        type: 'error',
        title: 'Unsupported format',
        description: 'Upload a PDF, PNG, JPG, WEBP, or GIF file.',
      });
      e.target.value = '';
      return;
    }
    if (file.size > 500 * 1024) {
      pushToast({
        type: 'error',
        title: 'File exceeds 500 KB',
        description: 'Please choose a compressed PDF or image under 500 KB.',
      });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && SAFE_REPORT_DATA_URL_REGEX.test(reader.result)) {
        setSelectedReportFile({
          name: file.name,
          mime: normalizedMime,
          size: file.size,
          dataUrl: reader.result,
        });
        if (!reportForm.title) {
          setReportForm((p) => ({ ...p, title: file.name.replace(/\.[^.]+$/, '') }));
        }
      } else {
        pushToast({ type: 'error', title: 'Invalid file contents' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDoctorUploadReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoctor || !activePatient || !firebaseUser || !selectedReportFile) return;
    setUploadingReport(true);
    try {
      const created = await uploadMedicalReport({
        patientUid: activePatient.uid,
        patientName: activePatient.name,
        uploadedByUid: firebaseUser.uid,
        doctorId: activeDoctor.id,
        doctorUid: firebaseUser.uid,
        authorizedDoctorIds: [activeDoctor.id],
        title: reportForm.title.trim() || selectedReportFile.name,
        category: reportForm.category,
        reportDate: reportForm.reportDate,
        fileName: selectedReportFile.name,
        mimeType: selectedReportFile.mime,
        fileSizeBytes: selectedReportFile.size,
        summary: reportForm.summary.trim(),
        dataUrl: selectedReportFile.dataUrl,
      });
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'doctor',
        action: 'UPLOAD_AUTHORIZED_REPORT',
        targetType: 'medicalReport',
        targetId: created.id,
        details: `Uploaded ${created.title} for ${activePatient.name}`,
      });
      setReportForm({
        title: '',
        category: 'Consultation Note',
        reportDate: new Date().toISOString().slice(0, 10),
        summary: '',
      });
      setSelectedReportFile(null);
      setShowUploadReport(false);
      pushToast({
        type: 'success',
        title: 'Authorized report uploaded',
        description: `Shared securely with ${activePatient.name}.`,
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload authorized report.',
      });
    } finally {
      setUploadingReport(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">Assigned Patients</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Review assigned patient visit history, prescriptions, and authorized reports, or upload clinical documents.
          </p>
        </div>
        {activePatient && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowUploadReport(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-200 bg-white text-[#0F172A] text-sm font-medium rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <FolderUp className="w-4 h-4 text-[#0D9488]" />
              Upload Authorized Report
            </button>
            <button
              type="button"
              onClick={() => setShowAddNote(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4" />
              Add Medical Note
            </button>
          </div>
        )}
      </div>

      {assignedPatients.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Users className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
          <p className="text-base font-semibold text-[#0F172A]">No assigned patients yet</p>
          <p className="text-sm text-[#64748B] mt-1">
            Patients who book appointments with {activeDoctor?.name} appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Patient Directory */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search assigned patients..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              {assignedPatients.map((p) => (
                <button
                  key={p.uid}
                  type="button"
                  onClick={() => setSelectedPatientUid(p.uid)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    activePatient?.uid === p.uid
                      ? 'border-[#2563EB] bg-[#2563EB]/[0.05]'
                      : 'border-slate-100 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#0F172A]">{p.name}</p>
                  <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                    {p.visits} visit{p.visits === 1 ? '' : 's'} · Last: {p.lastDate}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Patient Clinical Chart */}
          <div className="lg:col-span-8 space-y-6">
            {activePatient && (
              <>
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-lg font-semibold text-[#0F172A]">{activePatient.name}</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Clinical History ({patientRecords.length} records) ·{' '}
                    {patientPrescriptions.length} prescriptions · {patientReports.length} reports
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Diagnoses & Clinical Notes</h3>
                  {patientRecords.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No clinical records entered yet.</p>
                  ) : (
                    patientRecords.map((r) => (
                      <div key={r.id} className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-lg">
                        <div className="flex justify-between text-xs text-[#64748B]">
                          <span className="font-semibold text-[#0F172A]">{r.diagnosis}</span>
                          <span className="font-mono">{r.recordDate}</span>
                        </div>
                        {r.vitalsSummary && (
                          <p className="text-xs font-mono text-[#0D9488] mt-1">{r.vitalsSummary}</p>
                        )}
                        {r.clinicalNotes && (
                          <p className="text-xs text-[#64748B] mt-1.5">{r.clinicalNotes}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Issued Prescriptions</h3>
                  {patientPrescriptions.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No prescriptions recorded.</p>
                  ) : (
                    patientPrescriptions.map((rx) => (
                      <div
                        key={rx.id}
                        className="flex items-center justify-between p-3 border border-slate-200 rounded-lg text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A]">
                            {rx.medicationName} ({rx.dosage})
                          </p>
                          <p className="text-[#64748B]">
                            {rx.frequency} · {rx.duration} · {rx.issuedDate}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadPrescriptionPdf(rx)}
                          className="text-[#2563EB] font-semibold hover:underline"
                        >
                          PDF
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Uploaded Medical Reports
                  </h3>
                  {patientReports.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No patient-uploaded lab or radiology reports available.
                    </p>
                  ) : (
                    patientReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex items-center justify-between gap-3 p-3 border border-slate-200 rounded-lg text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] truncate">{rep.title}</p>
                          <p className="text-[#64748B]">
                            {rep.category} · {rep.reportDate} · {rep.fileName}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleViewPatientReport(rep)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPatientReport(rep)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#2563EB] text-white font-semibold rounded-md hover:bg-[#1D4ED8]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {showAddNote && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddRecord}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                Add Clinical Record — {activePatient?.name}
              </h3>
              <button type="button" onClick={() => setShowAddNote(false)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Diagnosis</label>
              <input
                type="text"
                required
                value={noteForm.diagnosis}
                onChange={(e) => setNoteForm((p) => ({ ...p, diagnosis: e.target.value }))}
                placeholder="Acute Sinusitis / Hypertension Follow-Up"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Vitals</label>
                <input
                  type="text"
                  value={noteForm.vitalsSummary}
                  onChange={(e) => setNoteForm((p) => ({ ...p, vitalsSummary: e.target.value }))}
                  placeholder="BP 120/78 · HR 72 bpm"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Allergies</label>
                <input
                  type="text"
                  value={noteForm.allergies}
                  onChange={(e) => setNoteForm((p) => ({ ...p, allergies: e.target.value }))}
                  placeholder="None known"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Clinical Notes
              </label>
              <textarea
                rows={4}
                required
                value={noteForm.clinicalNotes}
                onChange={(e) => setNoteForm((p) => ({ ...p, clinicalNotes: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddNote(false)}
                className="px-4 py-2 text-xs border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-lg"
              >
                Save Clinical Record
              </button>
            </div>
          </form>
        </div>
      )}

      {showUploadReport && activePatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleDoctorUploadReport}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                Upload Authorized Report — {activePatient.name}
              </h3>
              <button type="button" onClick={() => setShowUploadReport(false)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Report Title</label>
              <input
                type="text"
                required
                value={reportForm.title}
                onChange={(e) => setReportForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Cardiac Echocardiogram Summary"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">Category</label>
                <select
                  value={reportForm.category}
                  onChange={(e) =>
                    setReportForm((p) => ({ ...p, category: e.target.value as ReportCategory }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {(['Consultation Note', 'Lab Result', 'Radiology', 'Cardiology', 'Other'] as ReportCategory[]).map(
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
                  value={reportForm.reportDate}
                  onChange={(e) => setReportForm((p) => ({ ...p, reportDate: e.target.value }))}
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
                required
                accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
                onChange={handleReportFileSelect}
                className="block w-full text-xs text-[#64748B] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#2563EB]/10 file:text-[#2563EB]"
              />
              {selectedReportFile && (
                <p className="text-xs text-[#0D9488] mt-1 font-mono">
                  Selected: {selectedReportFile.name}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Clinical Summary (Optional)
              </label>
              <textarea
                rows={2}
                value={reportForm.summary}
                onChange={(e) => setReportForm((p) => ({ ...p, summary: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUploadReport(false)}
                className="px-4 py-2 text-xs border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingReport || !selectedReportFile}
                className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-lg disabled:opacity-50"
              >
                {uploadingReport ? 'Uploading...' : 'Upload Authorized Report'}
              </button>
            </div>
          </form>
        </div>
      )}

      {previewReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#0F172A]">
                  {previewReport.report.title}
                </h3>
                <p className="text-xs text-[#64748B]">{previewReport.report.fileName}</p>
              </div>
              <button type="button" onClick={() => setPreviewReport(null)}>
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>
            <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 max-h-[65vh] flex items-center justify-center">
              {previewReport.report.mimeType.startsWith('image/') ? (
                <img
                  src={previewReport.dataUrl}
                  alt={previewReport.report.title}
                  className="max-h-[62vh] object-contain"
                />
              ) : (
                <iframe
                  title={previewReport.report.title}
                  src={previewReport.dataUrl}
                  className="w-full h-[60vh]"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 18. Create Prescription Page
// ---------------------------------------------------------------------------
export function DoctorPrescriptionsPage({
  activeDoctor,
  appointments,
  prescriptions,
  drafts = [],
  onReload,
}: {
  activeDoctor?: DoctorProfile;
  appointments: Appointment[];
  prescriptions: Prescription[];
  drafts?: Prescription[];
  onReload: () => Promise<void>;
}) {
  const { firebaseUser, pushToast } = useAuth();

  const patientOptions = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; appointmentId?: string }>();
    appointments.forEach((a) => {
      if (!map.has(a.patientUid)) {
        map.set(a.patientUid, {
          uid: a.patientUid,
          name: a.patientName,
          appointmentId: a.id,
        });
      }
    });
    return Array.from(map.values());
  }, [appointments]);

  const [selectedPatientUid, setSelectedPatientUid] = useState(patientOptions[0]?.uid || '');
  const [diagnosis, setDiagnosis] = useState('');
  const [medicationName, setMedicationName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('Once daily');
  const [duration, setDuration] = useState('30 days');
  const [extraMeds, setExtraMeds] = useState<string[]>([]);
  const [newExtraMed, setNewExtraMed] = useState('');
  const [instructions, setInstructions] = useState('');
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [listTab, setListTab] = useState<'drafts' | 'issued'>(drafts.length > 0 ? 'drafts' : 'issued');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (
      patientOptions.length > 0 &&
      !patientOptions.some((p) => p.uid === selectedPatientUid)
    ) {
      setSelectedPatientUid(patientOptions[0].uid);
    }
  }, [patientOptions, selectedPatientUid]);

  const resetForm = () => {
    setEditingDraftId(null);
    setDiagnosis('');
    setMedicationName('');
    setDosage('');
    setFrequency('Once daily');
    setDuration('30 days');
    setExtraMeds([]);
    setInstructions('');
  };

  const loadDraftIntoForm = (draft: Prescription) => {
    setEditingDraftId(draft.id);
    setSelectedPatientUid(draft.patientUid);
    setDiagnosis(draft.diagnosis);
    setMedicationName(draft.medicationName);
    setDosage(draft.dosage);
    setFrequency(draft.frequency);
    setDuration(draft.duration);
    setExtraMeds(draft.medications.slice(1));
    setInstructions(draft.instructions || '');
  };

  const buildMedsList = () =>
    [
      `${medicationName.trim()} — ${dosage.trim()} (${frequency.trim()} for ${duration.trim()})`,
      ...extraMeds,
    ].slice(0, 10);

  const handleSaveDraft = async () => {
    if (!activeDoctor || !firebaseUser) return;
    const patient = patientOptions.find((p) => p.uid === selectedPatientUid) || patientOptions[0];
    if (!patient) {
      pushToast({
        type: 'error',
        title: 'No assigned patient selected',
        description: 'Select an assigned patient with an appointment before saving a draft.',
      });
      return;
    }
    if (diagnosis.trim().length < 2 || medicationName.trim().length < 2) {
      pushToast({
        type: 'error',
        title: 'Missing prescription fields',
        description: 'Enter at least a diagnosis and primary medication name to save a draft.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const medsList = buildMedsList();
      const todayStr = new Date().toISOString().slice(0, 10);
      if (editingDraftId) {
        await updatePrescriptionDraft(editingDraftId, {
          diagnosis: diagnosis.trim(),
          medicationName: medicationName.trim(),
          dosage: dosage.trim(),
          frequency: frequency.trim(),
          duration: duration.trim(),
          medications: medsList,
          instructions: instructions.trim(),
          issuedDate: todayStr,
        });
        pushToast({ type: 'success', title: 'Prescription draft updated' });
      } else {
        const saved = await savePrescriptionDraft({
          patientUid: patient.uid,
          patientName: patient.name,
          doctorId: activeDoctor.id,
          doctorUid: firebaseUser.uid,
          doctorName: activeDoctor.name,
          specialization: activeDoctor.specialization,
          appointmentId: patient.appointmentId,
          diagnosis: diagnosis.trim(),
          medicationName: medicationName.trim(),
          dosage: dosage.trim(),
          frequency: frequency.trim(),
          duration: duration.trim(),
          medications: medsList,
          instructions: instructions.trim(),
          issuedDate: todayStr,
        });
        await writeAuditLog({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email || undefined,
          actorRole: 'doctor',
          action: 'SAVE_PRESCRIPTION_DRAFT',
          targetType: 'prescriptionDraft',
          targetId: saved.id,
          details: `Saved draft ${saved.medicationName} for ${patient.name}`,
        });
        pushToast({ type: 'success', title: 'Prescription saved to drafts' });
      }
      resetForm();
      setListTab('drafts');
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Draft save failed',
        description: err instanceof Error ? err.message : 'Unable to save prescription draft.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoctor || !firebaseUser) return;
    const patient = patientOptions.find((p) => p.uid === selectedPatientUid) || patientOptions[0];
    if (!patient) {
      pushToast({
        type: 'error',
        title: 'No assigned patient',
        description: 'Prescriptions can only be issued for assigned patients.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const medsList = buildMedsList();
      let created: Prescription;

      if (editingDraftId) {
        const draftSource = drafts.find((d) => d.id === editingDraftId);
        created = await issuePrescriptionFromDraft({
          id: editingDraftId,
          patientUid: patient.uid,
          patientName: patient.name,
          doctorId: activeDoctor.id,
          doctorUid: firebaseUser.uid,
          doctorName: activeDoctor.name,
          specialization: activeDoctor.specialization,
          appointmentId: draftSource?.appointmentId || patient.appointmentId,
          diagnosis: diagnosis.trim(),
          medicationName: medicationName.trim(),
          dosage: dosage.trim(),
          frequency: frequency.trim(),
          duration: duration.trim(),
          medications: medsList,
          instructions: instructions.trim(),
          status: 'draft',
          issuedDate: new Date().toISOString().slice(0, 10),
          createdAt: draftSource?.createdAt || new Date().toISOString(),
        });
      } else {
        created = await createPrescription({
          patientUid: patient.uid,
          patientName: patient.name,
          doctorId: activeDoctor.id,
          doctorUid: firebaseUser.uid,
          doctorName: activeDoctor.name,
          specialization: activeDoctor.specialization,
          appointmentId: patient.appointmentId,
          diagnosis: diagnosis.trim(),
          medicationName: medicationName.trim(),
          dosage: dosage.trim(),
          frequency: frequency.trim(),
          duration: duration.trim(),
          medications: medsList,
          instructions: instructions.trim(),
          status: 'issued',
          issuedDate: new Date().toISOString().slice(0, 10),
        });
      }

      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'doctor',
        action: 'CREATE_PRESCRIPTION',
        targetType: 'prescription',
        targetId: created.id,
        details: `Issued ${created.medicationName} for ${patient.name}`,
      });

      resetForm();
      setListTab('issued');
      pushToast({
        type: 'success',
        title: 'Prescription issued',
        description: `Digital Rx saved and shared with ${patient.name}.`,
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Prescription failed',
        description: err instanceof Error ? err.message : 'Unable to save prescription.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueExistingDraft = async (draft: Prescription) => {
    if (!firebaseUser) return;
    setSubmitting(true);
    try {
      const issued = await issuePrescriptionFromDraft(draft);
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'doctor',
        action: 'ISSUE_PRESCRIPTION_DRAFT',
        targetType: 'prescription',
        targetId: issued.id,
        details: `Issued ${issued.medicationName} for ${draft.patientName}`,
      });
      if (editingDraftId === draft.id) resetForm();
      setListTab('issued');
      pushToast({
        type: 'success',
        title: 'Draft issued to patient',
        description: `${issued.medicationName} is now visible in ${draft.patientName}'s portal.`,
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Issue failed',
        description: err instanceof Error ? err.message : 'Unable to issue prescription.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDraft = async (draft: Prescription) => {
    try {
      await deletePrescriptionDraft(draft.id);
      if (editingDraftId === draft.id) resetForm();
      pushToast({ type: 'info', title: 'Draft deleted' });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unable to delete draft.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#0F172A]">
          Create & Manage Digital Prescriptions
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Draft prescriptions privately before clinical review, or issue final prescriptions directly to an assigned patient’s portal.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          {editingDraftId && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-800">
                Editing saved draft — changes remain private until issued
              </span>
              <button
                type="button"
                onClick={resetForm}
                className="text-amber-900 underline font-medium"
              >
                Cancel edit
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Assigned Patient
            </label>
            <select
              value={selectedPatientUid}
              disabled={Boolean(editingDraftId) || patientOptions.length === 0}
              onChange={(e) => setSelectedPatientUid(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
            >
              {patientOptions.length === 0 ? (
                <option value="">No assigned patients yet</option>
              ) : (
                patientOptions.map((p) => (
                  <option key={p.uid} value={p.uid}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Diagnosis</label>
            <input
              type="text"
              required
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="e.g., Mild Persistent Asthma"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Primary Medication Name
              </label>
              <input
                type="text"
                required
                value={medicationName}
                onChange={(e) => setMedicationName(e.target.value)}
                placeholder="e.g., Amoxicillin 500 mg"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Dosage</label>
              <input
                type="text"
                required
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder="e.g., 500 mg"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Frequency</label>
              <input
                type="text"
                required
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                placeholder="Twice daily after meals"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Duration</label>
              <input
                type="text"
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="14 days"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Additional Medications (Optional, max 9)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newExtraMed}
                onChange={(e) => setNewExtraMed(e.target.value)}
                placeholder="e.g., Omeprazole 20 mg — Once daily before breakfast"
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={() => {
                  if (newExtraMed.trim() && extraMeds.length < 9) {
                    setExtraMeds((p) => [...p, newExtraMed.trim()]);
                    setNewExtraMed('');
                  }
                }}
                className="px-3 py-2 text-xs font-semibold bg-slate-100 text-[#0F172A] rounded-lg hover:bg-slate-200"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {extraMeds.length > 0 && (
              <ul className="mt-2 space-y-1">
                {extraMeds.map((m, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between text-xs bg-[#F8FAFC] px-3 py-1.5 rounded border border-slate-200"
                  >
                    <span>{m}</span>
                    <button
                      type="button"
                      onClick={() => setExtraMeds((p) => p.filter((_, i) => i !== idx))}
                      className="text-[#DC2626]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Clinical Instructions
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Take with food, stay hydrated, and complete the full course..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={submitting || patientOptions.length === 0}
              onClick={handleSaveDraft}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 border border-slate-200 bg-white text-[#0F172A] text-sm font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              <FileEdit className="w-4 h-4 text-[#0D9488]" />
              {editingDraftId ? 'Update Draft' : 'Save as Draft'}
            </button>
            <button
              type="submit"
              disabled={submitting || patientOptions.length === 0}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Issuing...' : 'Issue Prescription'}
            </button>
          </div>
        </form>

        {/* Drafts & Issued Prescriptions */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setListTab('drafts')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  listTab === 'drafts' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                Drafts ({drafts.length})
              </button>
              <button
                type="button"
                onClick={() => setListTab('issued')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  listTab === 'issued' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                Issued ({prescriptions.length})
              </button>
            </div>
          </div>

          {listTab === 'drafts' ? (
            drafts.length === 0 ? (
              <p className="text-sm text-[#64748B] py-8 text-center">
                Saved prescription drafts appear here privately until you issue them.
              </p>
            ) : (
              <div className="space-y-3 max-h-[540px] overflow-y-auto">
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono text-amber-800 font-semibold">
                          DRAFT · {d.issuedDate} · Patient: {d.patientName}
                        </p>
                        <p className="text-sm font-semibold text-[#0F172A] mt-0.5">
                          {d.medicationName} ({d.dosage})
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {d.frequency} · {d.duration} · {d.diagnosis}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => loadDraftIntoForm(d)}
                        className="px-3 py-1.5 text-xs font-medium border border-slate-200 bg-white rounded-md hover:bg-slate-50"
                      >
                        Edit Draft
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleIssueExistingDraft(d)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#0D9488] text-white rounded-md hover:bg-teal-700"
                      >
                        Issue Now
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(d)}
                        className="px-2.5 py-1.5 text-xs font-medium text-[#DC2626] border border-red-200 bg-white rounded-md hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : prescriptions.length === 0 ? (
            <p className="text-sm text-[#64748B] py-8 text-center">
              Issued prescriptions will appear here for quick PDF download.
            </p>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto">
              {prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-xl flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-mono text-[#64748B]">
                      {rx.issuedDate} · Patient: {rx.patientName}
                    </p>
                    <p className="text-sm font-semibold text-[#0F172A] mt-0.5">
                      {rx.medicationName} ({rx.dosage})
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {rx.frequency} · {rx.duration} · {rx.diagnosis}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadPrescriptionPdf(rx)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 text-[#2563EB] rounded-lg hover:bg-slate-50 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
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
// 18b. Doctor Professional Profile & Security Page
// ---------------------------------------------------------------------------
export function DoctorProfilePage({
  activeDoctor,
  onReload,
}: {
  activeDoctor?: DoctorProfile;
  onReload: () => Promise<void>;
}) {
  const { profile, updateOwnProfile, changeUserPassword, pushToast } = useAuth();

  const [personalForm, setPersonalForm] = useState({
    fullName: profile?.fullName || '',
    phone: profile?.phone || '',
  });
  const [profForm, setProfForm] = useState({
    qualifications: activeDoctor?.qualifications || '',
    experienceYears: activeDoctor?.experienceYears || 0,
    consultationFee: activeDoctor?.consultationFee || 150,
    bio: activeDoctor?.bio || '',
  });
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);

  useEffect(() => {
    if (profile) {
      setPersonalForm({
        fullName: profile.fullName || '',
        phone: profile.phone || '',
      });
    }
  }, [profile]);

  useEffect(() => {
    if (activeDoctor) {
      setProfForm({
        qualifications: activeDoctor.qualifications || '',
        experienceYears: activeDoctor.experienceYears || 0,
        consultationFee: activeDoctor.consultationFee || 150,
        bio: activeDoctor.bio || '',
      });
    }
  }, [activeDoctor]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (personalForm.fullName.trim().length < 2) {
      pushToast({ type: 'error', title: 'Full name must be at least 2 characters.' });
      return;
    }
    setSaving(true);
    try {
      await updateOwnProfile({
        fullName: personalForm.fullName.trim(),
        phone: personalForm.phone.trim(),
      });
      if (activeDoctor) {
        await updateDoctorProfileInfo(activeDoctor.id, {
          qualifications: profForm.qualifications.trim(),
          experienceYears: Number(profForm.experienceYears),
          consultationFee: Number(profForm.consultationFee),
          bio: profForm.bio.trim(),
        });
      }
      pushToast({
        type: 'success',
        title: 'Professional profile updated',
        description: 'Your credentials and contact details have been saved.',
      });
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Profile update failed',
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
        description: err instanceof Error ? err.message : 'Unable to update password.',
      });
    } finally {
      setUpdatingPass(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#0F172A]">
          Physician Profile & Credentials
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Update your contact information, professional biography, qualifications, and consultation fee.
        </p>
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
          {activeDoctor && (
            <DoctorAvatar name={activeDoctor.name} avatarUrl={activeDoctor.avatarUrl} size="lg" />
          )}
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              {activeDoctor?.name || profile?.fullName}
            </h2>
            <p className="text-xs text-[#0D9488] font-medium">
              {activeDoctor?.specialization || 'Physician'} · {activeDoctor?.hospital}
            </p>
            <p className="text-xs text-[#64748B] mt-0.5">{profile?.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">
              Account Display Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={personalForm.fullName}
              onChange={(e) => setPersonalForm((p) => ({ ...p, fullName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1">Direct Phone</label>
            <input
              type="tel"
              value={personalForm.phone}
              onChange={(e) => setPersonalForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        {activeDoctor && (
          <>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Medical Qualifications & Board Certifications
              </label>
              <input
                type="text"
                required
                value={profForm.qualifications}
                onChange={(e) => setProfForm((p) => ({ ...p, qualifications: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Experience (Years)
                </label>
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={profForm.experienceYears}
                  onChange={(e) =>
                    setProfForm((p) => ({ ...p, experienceYears: Number(e.target.value) }))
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
                  max={10000}
                  value={profForm.consultationFee}
                  onChange={(e) =>
                    setProfForm((p) => ({ ...p, consultationFee: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">
                Clinical Biography
              </label>
              <textarea
                rows={4}
                value={profForm.bio}
                onChange={(e) => setProfForm((p) => ({ ...p, bio: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            <User className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Physician Profile'}
          </button>
        </div>
      </form>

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
