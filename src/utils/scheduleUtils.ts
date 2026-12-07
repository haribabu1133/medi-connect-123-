import type { DoctorProfile } from '../types/mediconnect';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function formatMinutes(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildSlotKey(doctorId: string, date: string, timeSlot: string): string {
  const cleanTime = timeSlot.replace(/[^a-zA-Z0-9]/g, '');
  return `${doctorId}_${date}_${cleanTime}`;
}

export function getWeekdayLabel(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map((n) => parseInt(n, 10));
  if (!year || !month || !day) return '';
  const dt = new Date(year, month - 1, day);
  return WEEKDAY_NAMES[dt.getDay()] || '';
}

export function isDateAvailableForDoctor(doctor: DoctorProfile, dateStr: string): boolean {
  if (!doctor.isActive) return false;
  if (doctor.blockedDates?.includes(dateStr)) return false;
  const availableDays = doctor.availableDays && doctor.availableDays.length > 0
    ? doctor.availableDays
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const dayName = getWeekdayLabel(dateStr);
  return availableDays.includes(dayName);
}

export interface TimeSlotOption {
  time: string;
  isBooked: boolean;
}

export function generateDoctorTimeSlots(
  doctor: DoctorProfile,
  dateStr: string,
  bookedTimes: Set<string>
): TimeSlotOption[] {
  if (!isDateAvailableForDoctor(doctor, dateStr)) {
    return [];
  }

  const start = parseMinutes(doctor.startHour || '09:00');
  const end = parseMinutes(doctor.endHour || '17:00');
  const duration = Math.max(15, doctor.slotDurationMin || 30);
  const breakStart = doctor.breakStart ? parseMinutes(doctor.breakStart) : -1;
  const breakEnd = doctor.breakEnd ? parseMinutes(doctor.breakEnd) : -1;
  const maxCapacity = doctor.maxDailyCapacity || 16;

  if (bookedTimes.size >= maxCapacity) {
    // All remaining slots are marked unavailable when capacity is reached
    const slots: TimeSlotOption[] = [];
    for (let t = start; t + duration <= end; t += duration) {
      if (breakStart >= 0 && breakEnd > breakStart && t >= breakStart && t < breakEnd) continue;
      const label = formatMinutes(t);
      slots.push({ time: label, isBooked: true });
    }
    return slots;
  }

  const slots: TimeSlotOption[] = [];
  for (let t = start; t + duration <= end; t += duration) {
    if (breakStart >= 0 && breakEnd > breakStart && t >= breakStart && t < breakEnd) {
      continue;
    }
    const label = formatMinutes(t);
    slots.push({
      time: label,
      isBooked: bookedTimes.has(label),
    });
  }
  return slots;
}

export function getNextAvailableDates(doctor: DoctorProfile, count = 14): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = 0; i < 45 && dates.length < count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    if (isDateAvailableForDoctor(doctor, iso)) {
      dates.push(iso);
    }
  }
  return dates;
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [year, month, day] = dateStr.split('-').map((n) => parseInt(n, 10));
  if (!year || !month || !day) return dateStr;
  const dt = new Date(year, month - 1, day);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
