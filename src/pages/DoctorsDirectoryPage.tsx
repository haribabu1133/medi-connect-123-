import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  GraduationCap,
  Search,
  Star,
} from 'lucide-react';
import type { DoctorProfile } from '../types/mediconnect';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/ui/BrandLogo';
import { DoctorAvatar } from '../components/DoctorAvatar';
import { formatReadableDate, getNextAvailableDates } from '../utils/scheduleUtils';

export function FindDoctorsView({
  doctors,
  initialSpec = '',
  inPortal = false,
  onNavigate,
}: {
  doctors: DoctorProfile[];
  initialSpec?: string;
  inPortal?: boolean;
  onNavigate: (route: string) => void;
}) {
  const { firebaseUser, activePortal } = useAuth();
  const portalRoute =
    activePortal === 'admin'
      ? '/admin/dashboard'
      : activePortal === 'doctor'
      ? '/doctor/dashboard'
      : '/patient/dashboard';
  const [searchTerm, setSearchTerm] = useState('');
  const [specialization, setSpecialization] = useState(initialSpec || 'All');
  const [hospital, setHospital] = useState('All');
  const [sortBy, setSortBy] = useState<'rating' | 'fee_asc' | 'exp_desc'>('rating');

  const specializations = useMemo(
    () => ['All', ...Array.from(new Set(doctors.map((d) => d.specialization)))],
    [doctors]
  );

  const hospitals = useMemo(
    () => ['All', ...Array.from(new Set(doctors.map((d) => d.hospital)))],
    [doctors]
  );

  const filteredDoctors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return doctors
      .filter((d) => d.isActive)
      .filter((d) => {
        if (specialization !== 'All' && d.specialization !== specialization) return false;
        if (hospital !== 'All' && d.hospital !== hospital) return false;
        if (
          q &&
          !d.name.toLowerCase().includes(q) &&
          !d.specialization.toLowerCase().includes(q) &&
          !d.hospital.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'fee_asc') return a.consultationFee - b.consultationFee;
        if (sortBy === 'exp_desc') return b.experienceYears - a.experienceYears;
        return (b.rating || 4.8) - (a.rating || 4.8);
      });
  }, [doctors, searchTerm, specialization, hospital, sortBy]);

  const content = (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#0F172A]">Find Specialists</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Search verified hospital physicians, inspect availability, and book consultations.
          </p>
        </div>
        <p className="text-xs text-[#64748B] font-mono tabular-nums">
          {filteredDoctors.length} specialists available
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search doctor name..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
          />
        </div>
        <select
          value={specialization}
          onChange={(e) => setSpecialization(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#2563EB]"
        >
          {specializations.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All Specializations' : s}
            </option>
          ))}
        </select>
        <select
          value={hospital}
          onChange={(e) => setHospital(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#2563EB]"
        >
          {hospitals.map((h) => (
            <option key={h} value={h}>
              {h === 'All' ? 'All Hospitals' : h}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'rating' | 'fee_asc' | 'exp_desc')}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#2563EB]"
        >
          <option value="rating">Sort: Highest Rated</option>
          <option value="fee_asc">Sort: Lowest Fee</option>
          <option value="exp_desc">Sort: Most Experienced</option>
        </select>
      </div>

      {/* Grid */}
      {filteredDoctors.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-[#0F172A]">No matching doctors found</p>
          <p className="text-sm text-[#64748B] mt-1 mb-4">
            Try clearing your filters or searching another medical specialty.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setSpecialization('All');
              setHospital('All');
            }}
            className="px-4 py-2 text-sm font-medium text-white bg-[#2563EB] rounded-lg"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDoctors.map((doc) => {
            const nextDates = getNextAvailableDates(doc, 1);
            return (
              <div
                key={doc.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-4">
                    <DoctorAvatar name={doc.name} avatarUrl={doc.avatarUrl} size="lg" />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-semibold text-[#0F172A] truncate">{doc.name}</h2>
                      <p className="text-xs font-medium text-[#0D9488] mt-0.5">
                        {doc.specialization}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-[#64748B] mt-1.5 tabular-nums">
                        <span className="inline-flex items-center gap-1 text-[#0F172A] font-medium">
                          <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                          {(doc.rating || 4.9).toFixed(1)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.experienceYears} yrs exp</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-[#64748B]">
                    <p className="flex items-center gap-2">
                      <GraduationCap className="w-3.5 h-3.5 shrink-0 text-[#2563EB]" />
                      <span className="truncate">{doc.qualifications}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 shrink-0 text-[#0D9488]" />
                      <span className="truncate">{doc.hospital}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 shrink-0 text-[#64748B]" />
                      <span>
                        Next open: {nextDates[0] ? formatReadableDate(nextDates[0]) : 'Check schedule'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] text-[#64748B] block">Consultation</span>
                    <span className="text-base font-bold text-[#0F172A] font-mono tabular-nums">
                      ${doc.consultationFee}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/doctors/${doc.id}`)}
                      className="px-3 py-2 text-xs font-medium text-[#0F172A] border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                    >
                      View Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!firebaseUser) return onNavigate('/login');
                        if (activePortal === 'admin') return onNavigate('/admin/appointments');
                        if (activePortal === 'doctor') return onNavigate('/doctor/appointments');
                        return onNavigate(`/patient/book/${doc.id}`);
                      }}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] whitespace-nowrap"
                    >
                      {firebaseUser && activePortal === 'admin'
                        ? 'Schedule'
                        : firebaseUser && activePortal === 'doctor'
                        ? 'My Schedule'
                        : 'Book Now'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  if (inPortal) return content;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-8">
        <button type="button" onClick={() => onNavigate('/')}>
          <BrandLogo />
        </button>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#64748B]">
          <button type="button" onClick={() => onNavigate('/')} className="hover:text-[#0F172A]">
            Home
          </button>
          <span className="text-[#0F172A]">Find Doctors</span>
        </nav>
        <button
          type="button"
          onClick={() => onNavigate(firebaseUser ? portalRoute : '/login')}
          className="px-4 py-2 bg-[#2563EB] text-white text-sm font-medium rounded-lg hover:bg-[#1D4ED8]"
        >
          {firebaseUser
            ? activePortal === 'admin'
              ? 'Admin Portal'
              : activePortal === 'doctor'
              ? 'Doctor Dashboard'
              : 'Patient Portal'
            : 'Sign In'}
        </button>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">{content}</main>
    </div>
  );
}

export function DoctorProfileView({
  doctor,
  inPortal = false,
  onNavigate,
}: {
  doctor?: DoctorProfile;
  inPortal?: boolean;
  onNavigate: (route: string) => void;
}) {
  const { firebaseUser, activePortal } = useAuth();
  const portalRoute =
    activePortal === 'admin'
      ? '/admin/dashboard'
      : activePortal === 'doctor'
      ? '/doctor/dashboard'
      : '/patient/dashboard';

  if (!doctor) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-md">
          <h2 className="text-lg font-semibold text-[#0F172A]">Specialist Not Found</h2>
          <p className="text-sm text-[#64748B] mt-2 mb-5">
            The requested doctor profile is unavailable or has been deactivated.
          </p>
          <button
            type="button"
            onClick={() => onNavigate(inPortal ? '/patient/doctors' : '/doctors')}
            className="px-4 py-2 bg-[#2563EB] text-white text-sm font-medium rounded-lg"
          >
            Back to Directory
          </button>
        </div>
      </div>
    );
  }

  const upcomingDates = getNextAvailableDates(doctor, 6);

  const body = (
    <div className="max-w-4xl mx-auto space-y-6">
      <button
        type="button"
        onClick={() => onNavigate(inPortal ? '/patient/doctors' : '/doctors')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Find Doctors
      </button>

      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start gap-5">
            <DoctorAvatar name={doctor.name} avatarUrl={doctor.avatarUrl} size="xl" />
            <div>
              <p className="text-xs font-semibold text-[#0D9488]">{doctor.specialization}</p>
              <h1 className="text-2xl font-display font-bold text-[#0F172A] mt-0.5">
                {doctor.name}
              </h1>
              <p className="text-sm text-[#64748B] mt-1">{doctor.qualifications}</p>
              <p className="text-xs text-[#64748B] mt-2 flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-[#2563EB]" />
                {doctor.hospital}
              </p>
            </div>
          </div>

          <div className="sm:text-right border-t sm:border-t-0 pt-4 sm:pt-0 border-slate-100">
            <p className="text-xs text-[#64748B]">Consultation Fee</p>
            <p className="text-2xl font-display font-bold text-[#0F172A] font-mono tabular-nums mt-0.5">
              ${doctor.consultationFee}
            </p>
            <button
              type="button"
              onClick={() => {
                if (!firebaseUser) return onNavigate('/login');
                if (activePortal === 'admin') return onNavigate('/admin/appointments');
                if (activePortal === 'doctor') return onNavigate('/doctor/appointments');
                return onNavigate(`/patient/book/${doctor.id}`);
              }}
              className="mt-3 w-full sm:w-auto px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              {firebaseUser && activePortal === 'admin'
                ? 'Manage Appointments'
                : firebaseUser && activePortal === 'doctor'
                ? 'Open My Schedule'
                : 'Book Appointment'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-8 pt-6 border-t border-slate-200">
          <div>
            <p className="text-xs text-[#64748B]">Experience</p>
            <p className="text-base font-semibold text-[#0F172A] tabular-nums mt-0.5">
              {doctor.experienceYears} Years
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Patient Rating</p>
            <p className="text-base font-semibold text-[#0F172A] tabular-nums mt-0.5">
              {(doctor.rating || 4.9).toFixed(1)} / 5.0 ({doctor.reviewCount || 150})
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Slot Duration</p>
            <p className="text-base font-semibold text-[#0F172A] tabular-nums mt-0.5">
              {doctor.slotDurationMin || 30} min
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0F172A] mb-3">Clinical Biography</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            {doctor.bio ||
              `${doctor.name} practices ${doctor.specialization} at ${doctor.hospital}, providing evidence-based outpatient diagnostics and ongoing care management.`}
          </p>

          <h3 className="text-sm font-semibold text-[#0F172A] mt-6 mb-2">Consultation Schedule</h3>
          <div className="space-y-1.5 text-xs text-[#64748B]">
            <p className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
              Available Days: {(doctor.availableDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).join(', ')}
            </p>
            <p className="flex items-center gap-2 font-mono tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#0D9488]" />
              Hours: {doctor.startHour || '09:00'} – {doctor.endHour || '17:00'} (Break:{' '}
              {doctor.breakStart || '12:30'}–{doctor.breakEnd || '13:30'})
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0F172A] mb-3">Upcoming Open Dates</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {upcomingDates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  if (!firebaseUser) return onNavigate('/login');
                  if (activePortal === 'admin') return onNavigate('/admin/appointments');
                  if (activePortal === 'doctor') return onNavigate('/doctor/appointments');
                  return onNavigate(`/patient/book/${doctor.id}?date=${d}`);
                }}
                className="p-3 text-left border border-slate-200 rounded-lg hover:border-[#2563EB] hover:bg-[#2563EB]/[0.03] transition-colors"
              >
                <span className="block text-xs font-semibold text-[#0F172A]">
                  {formatReadableDate(d)}
                </span>
                <span className="block text-[11px] text-[#0D9488] mt-0.5">Slots available</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  if (inPortal) return body;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between">
        <button type="button" onClick={() => onNavigate('/')}>
          <BrandLogo />
        </button>
        <button
          type="button"
          onClick={() => onNavigate(firebaseUser ? portalRoute : '/login')}
          className="px-4 py-2 bg-[#2563EB] text-white text-sm font-medium rounded-lg"
        >
          {firebaseUser
            ? activePortal === 'admin'
              ? 'Admin Portal'
              : activePortal === 'doctor'
              ? 'Doctor Dashboard'
              : 'Patient Portal'
            : 'Sign In'}
        </button>
      </header>
      <main className="px-4 sm:px-6 lg:px-8 py-10">{body}</main>
    </div>
  );
}
