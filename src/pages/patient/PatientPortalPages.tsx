import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  FolderUp,
  Pill,
  Plus,
  Search,
  Stethoscope,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  bookAppointment,
  getBookedTimesForDoctorDate,
  rescheduleAppointment,
  updateAppointmentStatus,
  writeAuditLog,
} from '../../services/firestoreService';
import type {
  Appointment,
  AppointmentType,
  DoctorProfile,
  MedicalRecord,
  Prescription,
} from '../../types/mediconnect';
import { downloadAppointmentPdf } from '../../utils/pdfGenerator';
import {
  formatReadableDate,
  generateDoctorTimeSlots,
  getNextAvailableDates,
  isDateAvailableForDoctor,
} from '../../utils/scheduleUtils';
import { DoctorAvatar } from '../../components/DoctorAvatar';
import { AppointmentStatusText, ConfirmDialog } from '../../components/ui/StatusBadge';

export function PatientOverviewPage({
  appointments,
  prescriptions,
  records,
  doctors,
  loading,
  onNavigate,
}: {
  appointments: Appointment[];
  prescriptions: Prescription[];
  records: MedicalRecord[];
  doctors: DoctorProfile[];
  loading: boolean;
  onNavigate: (route: string) => void;
}) {
  const { profile, notifications } = useAuth();

  const stats = useMemo(() => {
    const total = appointments.length;
    const upcoming = appointments.filter(
      (a) => a.status === 'Pending' || a.status === 'Confirmed'
    ).length;
    const completed = appointments.filter((a) => a.status === 'Completed').length;
    const pending = appointments.filter((a) => a.status === 'Pending').length;
    return { total, upcoming, completed, pending };
  }, [appointments]);

  const nextAppointment = useMemo(() => {
    return appointments
      .filter((a) => a.status === 'Confirmed' || a.status === 'Pending')
      .sort((a, b) => `${a.date} ${a.timeSlot}`.localeCompare(`${b.date} ${b.timeSlot}`))[0];
  }, [appointments]);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0D9488]">Patient Health Hub</p>
          <h1 className="text-2xl font-display font-bold text-[#0F172A] mt-0.5">
            Welcome back, {profile?.fullName || 'Patient'}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Blood Group: {profile?.bloodGroup || 'Not set'} · Known Allergies:{' '}
            {profile?.allergies || 'None recorded'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/patient/reports')}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-200 bg-white text-sm font-medium text-[#0F172A] rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <FolderUp className="w-4 h-4 text-[#0D9488]" />
            Upload Report
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/patient/book')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Book Appointment
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Upcoming Appointments', value: stats.upcoming, accent: 'text-[#2563EB]' },
          { label: 'Total Appointments', value: stats.total, accent: 'text-[#0F172A]' },
          { label: 'Completed Visits', value: stats.completed, accent: 'text-[#16A34A]' },
          { label: 'Pending Approval', value: stats.pending, accent: 'text-[#D97706]' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-[#64748B]">{kpi.label}</p>
            {loading ? (
              <div className="h-8 w-16 bg-slate-100 rounded mt-2 animate-pulse" />
            ) : (
              <p className={`text-2xl font-display font-bold tabular-nums mt-1 ${kpi.accent}`}>
                {kpi.value}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Next Appointment & Quick Clinical Summary */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#0F172A]">Next Scheduled Visit</h2>
              <button
                type="button"
                onClick={() => onNavigate('/patient/appointments')}
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                View all appointments
              </button>
            </div>

            {nextAppointment ? (
              <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#64748B]">
                      {nextAppointment.bookingCode}
                    </p>
                    <h3 className="text-base font-semibold text-[#0F172A] mt-0.5">
                      {nextAppointment.doctorName}
                    </h3>
                    <p className="text-xs text-[#0D9488] font-medium">
                      {nextAppointment.specialization} · {nextAppointment.hospital}
                    </p>
                  </div>
                  <AppointmentStatusText status={nextAppointment.status} />
                </div>

                <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 text-[#0F172A] font-medium">
                      <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
                      {formatReadableDate(nextAppointment.date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#0F172A] font-medium">
                      <Clock className="w-3.5 h-3.5 text-[#0D9488]" />
                      {nextAppointment.timeSlot}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5" />
                      {nextAppointment.type}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadAppointmentPdf(nextAppointment)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Confirmation PDF
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center border border-dashed border-slate-200 rounded-xl">
                <CalendarClock className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
                <p className="text-sm font-medium text-[#0F172A]">No upcoming appointments</p>
                <p className="text-xs text-[#64748B] mt-1 mb-4">
                  Book a consultation with one of our {doctors.length} specialists.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/patient/book')}
                  className="px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
                >
                  Schedule Now
                </button>
              </div>
            )}
          </div>

          {/* Latest Prescriptions & Records */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#0F172A]">Recent Prescriptions</h2>
              <button
                type="button"
                onClick={() => onNavigate('/patient/prescriptions')}
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Open prescriptions
              </button>
            </div>
            {prescriptions.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4">
                No prescriptions issued yet. Issued prescriptions appear here automatically.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {prescriptions.slice(0, 3).map((rx) => (
                  <div key={rx.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">
                        {rx.medicationName} ({rx.dosage})
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5 truncate">
                        {rx.doctorName} · {rx.frequency} · Issued {rx.issuedDate}
                      </p>
                    </div>
                    <Pill className="w-4 h-4 text-[#0D9488] shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Activities & Medical History Snapshot */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#0F172A] mb-4">Recent Activity</h2>
            {notifications.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                Activity alerts for bookings, reports, and prescriptions will appear here.
              </p>
            ) : (
              <div className="space-y-3.5">
                {notifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                    <p className="text-xs font-semibold text-[#0F172A]">{n.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-[#0F172A]">Medical Records Snapshot</h2>
              <button
                type="button"
                onClick={() => onNavigate('/patient/records')}
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Full history
              </button>
            </div>
            <p className="text-xs text-[#64748B] mb-3 tabular-nums">
              {records.length} clinical record{records.length === 1 ? '' : 's'} on file
            </p>
            {records[0] ? (
              <div className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-lg">
                <p className="text-xs font-semibold text-[#0F172A]">{records[0].diagnosis}</p>
                <p className="text-xs text-[#64748B] mt-1">
                  {records[0].doctorName} · {records[0].recordDate}
                </p>
                {records[0].vitalsSummary && (
                  <p className="text-xs font-mono text-[#0D9488] mt-2">
                    {records[0].vitalsSummary}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">No clinical visit notes recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Book Appointment Page (Full 4-Step Atomic Booking Workflow)
// ---------------------------------------------------------------------------
export function BookAppointmentPage({
  doctors,
  initialDoctorId,
  initialDate,
  onAppointmentCreated,
  onNavigate,
}: {
  doctors: DoctorProfile[];
  initialDoctorId?: string;
  initialDate?: string;
  onAppointmentCreated: (appt: Appointment) => void;
  onNavigate: (route: string) => void;
}) {
  const { firebaseUser, profile, pushToast } = useAuth();
  const activeDoctors = useMemo(() => doctors.filter((d) => d.isActive), [doctors]);

  const [specFilter, setSpecFilter] = useState('All');
  const [selectedDoctorId, setSelectedDoctorId] = useState(
    initialDoctorId || activeDoctors[0]?.id || ''
  );
  const selectedDoctor = useMemo(
    () => activeDoctors.find((d) => d.id === selectedDoctorId) || activeDoctors[0],
    [activeDoctors, selectedDoctorId]
  );

  const availableDates = useMemo(
    () => (selectedDoctor ? getNextAvailableDates(selectedDoctor, 10) : []),
    [selectedDoctor]
  );

  const [selectedDate, setSelectedDate] = useState(
    initialDate && selectedDoctor && isDateAvailableForDoctor(selectedDoctor, initialDate)
      ? initialDate
      : availableDates[0] || new Date().toISOString().slice(0, 10)
  );
  const [bookedTimes, setBookedTimes] = useState<Set<string>>(new Set());
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [apptType, setApptType] = useState<AppointmentType>('In-Person');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);

  useEffect(() => {
    if (initialDoctorId) {
      setSelectedDoctorId(initialDoctorId);
    }
  }, [initialDoctorId]);

  useEffect(() => {
    if (initialDate && selectedDoctor && isDateAvailableForDoctor(selectedDoctor, initialDate)) {
      setSelectedDate(initialDate);
    }
  }, [initialDate, selectedDoctor]);

  useEffect(() => {
    if (selectedDoctor && !isDateAvailableForDoctor(selectedDoctor, selectedDate)) {
      const next = getNextAvailableDates(selectedDoctor, 1)[0];
      if (next) setSelectedDate(next);
    }
  }, [selectedDoctor, selectedDate]);

  useEffect(() => {
    if (!selectedDoctor || !selectedDate) return;
    let cancelled = false;
    setLoadingSlots(true);
    setSelectedSlot('');
    getBookedTimesForDoctorDate(selectedDoctor.id, selectedDate)
      .then((set) => {
        if (!cancelled) setBookedTimes(set);
      })
      .catch(() => {
        if (!cancelled) setBookedTimes(new Set());
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDoctor, selectedDate]);

  const slotOptions = useMemo(() => {
    if (!selectedDoctor || !selectedDate) return [];
    return generateDoctorTimeSlots(selectedDoctor, selectedDate, bookedTimes);
  }, [selectedDoctor, selectedDate, bookedTimes]);

  const specializations = useMemo(
    () => ['All', ...Array.from(new Set(activeDoctors.map((d) => d.specialization)))],
    [activeDoctors]
  );

  const filteredDoctors = useMemo(
    () =>
      activeDoctors.filter((d) => specFilter === 'All' || d.specialization === specFilter),
    [activeDoctors, specFilter]
  );

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !selectedDoctor) return;
    if (!selectedSlot) {
      pushToast({
        type: 'error',
        title: 'Select a time slot',
        description: 'Please pick an available consultation time before confirming.',
      });
      return;
    }
    if (reason.trim().length < 3) {
      pushToast({
        type: 'error',
        title: 'Reason required',
        description: 'Please enter a brief description of your visit reason.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await bookAppointment({
        patientUid: firebaseUser.uid,
        patientName: profile?.fullName || firebaseUser.displayName || 'Patient',
        doctor: selectedDoctor,
        date: selectedDate,
        timeSlot: selectedSlot,
        type: apptType,
        reason,
      });
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'patient',
        action: 'BOOK_APPOINTMENT',
        targetType: 'appointment',
        targetId: created.id,
        details: `${created.bookingCode} with ${selectedDoctor.name} on ${selectedDate} ${selectedSlot}`,
      });
      setConfirmedAppt(created);
      onAppointmentCreated(created);
      pushToast({
        type: 'success',
        title: 'Appointment Booked',
        description: `Confirmation code ${created.bookingCode} issued.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Booking failed',
        description: err instanceof Error ? err.message : 'Unable to reserve slot.',
      });
      // Refresh slot availability immediately
      const fresh = await getBookedTimesForDoctorDate(selectedDoctor.id, selectedDate).catch(
        () => new Set<string>()
      );
      setBookedTimes(fresh);
      setSelectedSlot('');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedAppt) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex items-center gap-3 text-[#16A34A] mb-4">
          <CheckCircle2 className="w-7 h-7" />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[#0D9488]">
              Appointment Confirmed
            </p>
            <h1 className="text-xl font-display font-bold text-[#0F172A]">
              Booking ID: <span className="font-mono">{confirmedAppt.bookingCode}</span>
            </h1>
          </div>
        </div>

        <p className="text-sm text-[#64748B] mb-6">
          Your appointment slot is locked and visible in both your schedule and {confirmedAppt.doctorName}’s queue.
        </p>

        <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[#64748B]">Specialist</span>
            <span className="font-semibold text-[#0F172A]">
              {confirmedAppt.doctorName} ({confirmedAppt.specialization})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Hospital</span>
            <span className="text-[#0F172A]">{confirmedAppt.hospital}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Date & Time</span>
            <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
              {formatReadableDate(confirmedAppt.date)} · {confirmedAppt.timeSlot}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Consultation Type</span>
            <span className="text-[#0F172A]">{confirmedAppt.type}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Fee</span>
            <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
              ${confirmedAppt.fee.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => downloadAppointmentPdf(confirmedAppt)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8]"
          >
            <Download className="w-4 h-4" />
            Download Confirmation PDF
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/patient/appointments')}
            className="px-4 py-2.5 border border-slate-200 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-slate-50"
          >
            Go to My Appointments
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-[#0F172A]">Book an Appointment</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Select a specialist, choose an available date and time slot, and confirm your consultation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step 1 & 2: Choose Specialist */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">01. Select Specialist</h2>
            <select
              value={specFilter}
              onChange={(e) => setSpecFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {specializations.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Specialties' : s}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {filteredDoctors.map((doc) => {
              const active = selectedDoctor?.id === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedDoctorId(doc.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center gap-3.5 ${
                    active
                      ? 'border-[#2563EB] bg-[#2563EB]/[0.04]'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <DoctorAvatar name={doc.name} avatarUrl={doc.avatarUrl} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">{doc.name}</p>
                    <p className="text-xs text-[#0D9488] font-medium">{doc.specialization}</p>
                    <p className="text-xs text-[#64748B] truncate mt-0.5">{doc.hospital}</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#0F172A] shrink-0">
                    ${doc.consultationFee}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3 & 4: Date, Slots & Confirmation */}
        <form
          onSubmit={handleConfirmBooking}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          {selectedDoctor && (
            <>
              <div className="pb-4 border-b border-slate-100 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#0D9488] font-medium">
                    {selectedDoctor.specialization}
                  </p>
                  <h2 className="text-lg font-semibold text-[#0F172A]">{selectedDoctor.name}</h2>
                  <p className="text-xs text-[#64748B]">{selectedDoctor.qualifications}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#64748B]">Consultation Fee</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-[#0F172A]">
                    ${selectedDoctor.consultationFee}
                  </p>
                </div>
              </div>

              {/* Date Picker */}
              <div>
                <label className="block text-sm font-semibold text-[#0F172A] mb-2">
                  02. Select Available Date
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-3">
                  {availableDates.slice(0, 5).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedDate(d)}
                      className={`p-2.5 text-left rounded-lg border text-xs transition-colors ${
                        selectedDate === d
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-slate-200 text-[#0F172A] hover:bg-slate-50'
                      }`}
                    >
                      <span className="block font-semibold">{formatReadableDate(d).split(',')[0]}</span>
                      <span className="block opacity-85 font-mono text-[11px] mt-0.5">{d}</span>
                    </button>
                  ))}
                </div>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
                {selectedDate && !isDateAvailableForDoctor(selectedDoctor, selectedDate) && (
                  <p className="text-xs text-[#DC2626] mt-1.5">
                    {selectedDoctor.name} is unavailable on this date. Please select an open date above.
                  </p>
                )}
              </div>

              {/* Time Slots */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-[#0F172A]">
                    03. Select Time Slot
                  </label>
                  <span className="text-xs text-[#64748B]">
                    {selectedDoctor.slotDurationMin || 30} min consultation
                  </span>
                </div>
                {loadingSlots ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : slotOptions.length === 0 ? (
                  <p className="text-sm text-[#64748B] p-4 bg-[#F8FAFC] rounded-lg border border-slate-200">
                    No consultation slots available on this date. Choose another available date.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {slotOptions.map((slot) => (
                      <button
                        key={slot.time}
                        type="button"
                        disabled={slot.isBooked}
                        onClick={() => setSelectedSlot(slot.time)}
                        className={`py-2.5 px-3 text-xs font-mono tabular-nums font-medium rounded-lg border transition-colors ${
                          slot.isBooked
                            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed line-through'
                            : selectedSlot === slot.time
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'bg-white border-slate-200 text-[#0F172A] hover:border-[#2563EB]'
                        }`}
                      >
                        {slot.time} {slot.isBooked ? '· Taken' : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Type & Reason */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    04. Consultation Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['In-Person', 'Video Consultation'] as AppointmentType[]).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setApptType(type)}
                        className={`py-2 px-2.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                          apptType === type
                            ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB]'
                            : 'border-slate-200 text-[#64748B]'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Patient Name
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={profile?.fullName || ''}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#64748B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  Reason for Consultation
                </label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe symptoms, follow-up questions, or test results to review..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedSlot}
                className="w-full py-3 px-4 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors"
              >
                {submitting
                  ? 'Confirming Booking...'
                  : `Confirm Appointment (${selectedSlot || 'Select Slot'})`}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// My Appointments Page
// ---------------------------------------------------------------------------
export function MyAppointmentsPage({
  appointments,
  doctors,
  loading,
  onReload,
  onNavigate,
}: {
  appointments: Appointment[];
  doctors: DoctorProfile[];
  loading: boolean;
  onReload: () => Promise<void>;
  onNavigate: (route: string) => void;
}) {
  const { firebaseUser, pushToast } = useAuth();
  const [tab, setTab] = useState<'all' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [detailAppt, setDetailAppt] = useState<Appointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const [rescheduleBooked, setRescheduleBooked] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments
      .filter((a) => {
        if (tab === 'upcoming') return a.status === 'Pending' || a.status === 'Confirmed';
        if (tab === 'completed') return a.status === 'Completed';
        if (tab === 'cancelled') return a.status === 'Cancelled';
        return true;
      })
      .filter((a) => {
        if (!q) return true;
        return (
          a.doctorName.toLowerCase().includes(q) ||
          a.bookingCode.toLowerCase().includes(q) ||
          a.specialization.toLowerCase().includes(q)
        );
      });
  }, [appointments, tab, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const rescheduleDoctor = useMemo(
    () => doctors.find((d) => d.id === rescheduleTarget?.doctorId),
    [doctors, rescheduleTarget]
  );

  useEffect(() => {
    if (!rescheduleTarget || !newDate) return;
    getBookedTimesForDoctorDate(rescheduleTarget.doctorId, newDate)
      .then(setRescheduleBooked)
      .catch(() => setRescheduleBooked(new Set()));
  }, [rescheduleTarget, newDate]);

  const handleCancel = async () => {
    if (!cancelTarget || !firebaseUser) return;
    try {
      await updateAppointmentStatus(cancelTarget, 'Cancelled');
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: 'patient',
        action: 'CANCEL_APPOINTMENT',
        targetType: 'appointment',
        targetId: cancelTarget.id,
        details: `Cancelled ${cancelTarget.bookingCode}`,
      });
      pushToast({
        type: 'info',
        title: 'Appointment cancelled',
        description: `${cancelTarget.bookingCode} has been cancelled and the slot released.`,
      });
      setCancelTarget(null);
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Cancellation failed',
        description: err instanceof Error ? err.message : 'Unable to cancel appointment.',
      });
    }
  };

  const handleRescheduleSave = async () => {
    if (!rescheduleTarget || !newDate || !newSlot) return;
    try {
      await rescheduleAppointment(rescheduleTarget, newDate, newSlot, 'patient');
      pushToast({
        type: 'success',
        title: 'Appointment rescheduled',
        description: `Moved to ${newDate} at ${newSlot}.`,
      });
      setRescheduleTarget(null);
      await onReload();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Reschedule failed',
        description: err instanceof Error ? err.message : 'Unable to reschedule.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">
            My Appointments & History
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Track upcoming visits, review past appointment history, reschedule, or download official confirmations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/patient/book')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Appointment
        </button>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'completed', label: 'Appointment History' },
              { id: 'cancelled', label: 'Cancelled' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search code, doctor..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-12 text-center">
            <Stethoscope className="w-8 h-8 text-[#64748B] mx-auto mb-2" />
            <p className="text-base font-semibold text-[#0F172A]">No appointments in this view</p>
            <p className="text-sm text-[#64748B] mt-1 mb-4">
              Book a new consultation or switch filter tabs above.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/patient/book')}
              className="px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
            >
              Book Appointment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-[#64748B] bg-[#F8FAFC]">
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Specialist</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginated.map((a) => {
                  const canModify = a.status === 'Pending' || a.status === 'Confirmed';
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs text-[#0F172A] whitespace-nowrap">
                        {a.bookingCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#0F172A]">{a.doctorName}</p>
                        <p className="text-xs text-[#64748B]">
                          {a.specialization} · {a.hospital}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#0F172A] whitespace-nowrap">
                        {a.date} · {a.timeSlot}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#64748B] whitespace-nowrap">
                        {a.type}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <AppointmentStatusText status={a.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailAppt(a)}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#0F172A] border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            Details
                          </button>
                          {canModify && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRescheduleTarget(a);
                                  setNewDate(a.date);
                                  setNewSlot('');
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-[#2563EB] border border-[#2563EB]/20 rounded-md hover:bg-[#2563EB]/5"
                              >
                                Reschedule
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancelTarget(a)}
                                className="px-2.5 py-1.5 text-xs font-medium text-[#DC2626] border border-red-200 rounded-md hover:bg-red-50"
                              >
                                Cancel
                              </button>
                            </>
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

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-[#64748B]">
            <span className="tabular-nums">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 border border-slate-200 rounded-md disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 border border-slate-200 rounded-md disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Appointment Details Modal */}
      {detailAppt && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-mono text-[#64748B]">{detailAppt.bookingCode}</p>
                <h3 className="text-lg font-semibold text-[#0F172A]">Appointment Details</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailAppt(null)}
                className="p-1.5 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Doctor</span>
                <span className="font-semibold text-[#0F172A]">{detailAppt.doctorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Date & Time</span>
                <span className="font-mono text-[#0F172A]">
                  {detailAppt.date} · {detailAppt.timeSlot}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Status</span>
                <AppointmentStatusText status={detailAppt.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Fee</span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  ${detailAppt.fee.toFixed(2)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <span className="text-xs text-[#64748B] block mb-1">Reason for Visit</span>
                <p className="text-xs text-[#0F172A]">{detailAppt.reason}</p>
              </div>
              {detailAppt.notes && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-xs text-[#64748B] block mb-1">Doctor Notes</span>
                  <p className="text-xs text-[#0F172A]">{detailAppt.notes}</p>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadAppointmentPdf(detailAppt)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
              >
                <FileText className="w-3.5 h-3.5" />
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && rescheduleDoctor && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                Reschedule {rescheduleTarget.bookingCode}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1 text-[#64748B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">New Date</label>
              <input
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={newDate}
                onChange={(e) => {
                  setNewDate(e.target.value);
                  setNewSlot('');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Available Time Slots
              </label>
              <div className="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto">
                {generateDoctorTimeSlots(rescheduleDoctor, newDate, rescheduleBooked).map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={s.isBooked}
                    onClick={() => setNewSlot(s.time)}
                    className={`py-2 text-xs font-mono rounded-lg border ${
                      s.isBooked
                        ? 'bg-slate-100 text-slate-400 line-through cursor-not-allowed'
                        : newSlot === s.time
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'border-slate-200 hover:border-[#2563EB]'
                    }`}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!newSlot}
                onClick={handleRescheduleSave}
                className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-lg disabled:opacity-50"
              >
                Save New Time
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Appointment?"
        description={`Are you sure you want to cancel booking ${cancelTarget?.bookingCode}? This frees the consultation slot for other patients.`}
        confirmLabel="Yes, Cancel Appointment"
        destructive
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
