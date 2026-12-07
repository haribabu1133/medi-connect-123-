export type UserRole = 'patient' | 'doctor' | 'admin';
export type UserStatus = 'active' | 'inactive';
export type AppointmentType = 'In-Person' | 'Video Consultation';
export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
export type ReportCategory = 'Lab Result' | 'Radiology' | 'Cardiology' | 'Consultation Note' | 'Other';
export type NotificationType = 'appointment' | 'prescription' | 'report' | 'system';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  FULL_NAME_MAX: 120,
  EMAIL_MAX: 160,
  PHONE_MAX: 30,
  REASON_MAX: 500,
  NOTES_MAX: 1000,
  CLINICAL_NOTES_MAX: 2000,
  MAX_MEDICATIONS: 10,
  MAX_REPORT_BYTES: 500 * 1024,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  allergies?: string;
  chronicConditions?: string;
  doctorId?: string;
  avatarUrl?: string;
  clinicalAccessAuthorized?: boolean;
  scheduleManagementAuthorized?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareRelationship {
  id: string;
  doctorId: string;
  doctorUid?: string;
  patientUid: string;
  patientName: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DoctorProfile {
  id: string;
  uid?: string;
  name: string;
  specialization: string;
  departmentId: string;
  hospital: string;
  qualifications: string;
  experienceYears: number;
  consultationFee: number;
  bio?: string;
  avatarUrl?: string;
  rating?: number;
  reviewCount?: number;
  availableDays?: string[];
  startHour?: string;
  endHour?: string;
  breakStart?: string;
  breakEnd?: string;
  slotDurationMin?: number;
  maxDailyCapacity?: number;
  blockedDates?: string[];
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Department {
  id: string;
  name: string;
  hospital: string;
  headDoctor?: string;
  description?: string;
  baseFee: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id: string;
  bookingCode: string;
  slotKey: string;
  patientUid: string;
  patientName: string;
  doctorId: string;
  doctorUid?: string;
  doctorName: string;
  specialization: string;
  hospital: string;
  date: string;
  timeSlot: string;
  type: AppointmentType;
  status: AppointmentStatus;
  reason: string;
  notes?: string;
  fee: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MedicalRecord {
  id: string;
  patientUid: string;
  patientName: string;
  doctorId: string;
  doctorUid?: string;
  doctorName: string;
  recordDate: string;
  diagnosis: string;
  allergies?: string;
  conditions?: string;
  vitalsSummary?: string;
  clinicalNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PrescriptionStatus = 'draft' | 'issued';

export interface Prescription {
  id: string;
  patientUid: string;
  patientName: string;
  doctorId: string;
  doctorUid?: string;
  doctorName: string;
  specialization?: string;
  appointmentId?: string;
  diagnosis: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  duration: string;
  medications: string[];
  instructions?: string;
  status?: PrescriptionStatus;
  issuedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MedicalReport {
  id: string;
  patientUid: string;
  patientName: string;
  uploadedByUid: string;
  doctorId?: string;
  doctorUid?: string;
  authorizedDoctorIds?: string[];
  title: string;
  category: ReportCategory;
  reportDate: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  summary?: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  relatedId?: string;
  createdAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail?: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  createdAt?: unknown;
}

export interface SystemSettings {
  hospitalName: string;
  tagline?: string;
  supportEmail: string;
  supportPhone?: string;
  address?: string;
  appointmentRemindersEnabled: boolean;
  allowVideoConsultations: boolean;
  sessionTimeoutMin?: number;
  requireEmailVerification?: boolean;
  updatedAt?: unknown;
}
