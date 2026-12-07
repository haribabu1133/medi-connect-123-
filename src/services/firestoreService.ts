import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildSampleAppointments,
  buildSampleMedicalRecords,
  buildSamplePrescriptions,
  DEFAULT_SYSTEM_SETTINGS,
  INITIAL_DEPARTMENTS,
  INITIAL_DOCTORS,
} from '../data/seedData';
import type {
  Appointment,
  AppointmentStatus,
  AppointmentType,
  AuditLogEntry,
  CareRelationship,
  Department,
  DoctorProfile,
  MedicalRecord,
  MedicalReport,
  NotificationItem,
  NotificationType,
  Prescription,
  ReportCategory,
  SystemSettings,
  UserProfile,
  UserRole,
} from '../types/mediconnect';
import { buildSlotKey } from '../utils/scheduleUtils';

export const ALLOWED_REPORT_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

export const SAFE_REPORT_DATA_URL_REGEX =
  /^data:(application\/pdf|image\/(png|jpeg|jpg|webp|gif));base64,[A-Za-z0-9+/=]+$/;

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function makeBookingCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `MC-2026-${num}`;
}

function safeName(val: string | undefined, fallback: string, maxLen = 120): string {
  const trimmed = (val || '').trim();
  return (trimmed.length >= 2 ? trimmed : fallback).slice(0, maxLen);
}

// ---------------------------------------------------------------------------
// Initial Seed Helper (3-Phase Ordered & Idempotent Admin Sentinel)
// ---------------------------------------------------------------------------
export async function seedInitialHospitalDataIfNeeded(
  adminUid: string,
  adminName: string
): Promise<boolean> {
  const settingsRef = doc(db, 'systemSettings', 'public');
  try {
    const existingSettings = await getDoc(settingsRef);
    if (existingSettings.exists()) {
      return false;
    }

    const displayAdminName = safeName(adminName, 'Auvexa Hospital Admin');

    // Phase 1: Seed missing departments first (required by doctors create rule)
    const existingDeptsSnap = await getDocs(query(collection(db, 'departments'), limit(100)));
    const existingDeptIds = new Set(existingDeptsSnap.docs.map((d) => d.id));
    const missingDepts = INITIAL_DEPARTMENTS.filter((dept) => !existingDeptIds.has(dept.id));

    if (missingDepts.length > 0) {
      const deptBatch = writeBatch(db);
      for (const dept of missingDepts) {
        deptBatch.set(doc(db, 'departments', dept.id), {
          id: dept.id,
          name: dept.name.slice(0, 100),
          hospital: dept.hospital.slice(0, 120),
          ...(dept.headDoctor ? { headDoctor: dept.headDoctor.slice(0, 120) } : {}),
          ...(dept.description ? { description: dept.description.slice(0, 500) } : {}),
          baseFee: Number(dept.baseFee),
          isActive: Boolean(dept.isActive),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await deptBatch.commit();
    }

    // Phase 2: Seed missing doctors (now departments exist in Firestore)
    const existingDoctorsSnap = await getDocs(query(collection(db, 'doctors'), limit(100)));
    const existingDoctorIds = new Set(existingDoctorsSnap.docs.map((d) => d.id));
    const missingDoctors = INITIAL_DOCTORS.filter((d) => !existingDoctorIds.has(d.id));

    if (missingDoctors.length > 0) {
      const docBatch = writeBatch(db);
      for (const doctor of missingDoctors) {
        docBatch.set(doc(db, 'doctors', doctor.id), {
          id: doctor.id,
          name: doctor.name.slice(0, 120),
          specialization: doctor.specialization.slice(0, 80),
          departmentId: doctor.departmentId,
          hospital: doctor.hospital.slice(0, 120),
          qualifications: doctor.qualifications.slice(0, 160),
          experienceYears: Math.round(doctor.experienceYears),
          consultationFee: Number(doctor.consultationFee),
          ...(doctor.bio ? { bio: doctor.bio.slice(0, 1000) } : {}),
          ...(doctor.avatarUrl ? { avatarUrl: doctor.avatarUrl.slice(0, 300) } : {}),
          ...(typeof doctor.rating === 'number' ? { rating: doctor.rating } : {}),
          ...(typeof doctor.reviewCount === 'number'
            ? { reviewCount: Math.round(doctor.reviewCount) }
            : {}),
          availableDays: doctor.availableDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
          startHour: doctor.startHour || '09:00',
          endHour: doctor.endHour || '17:00',
          breakStart: doctor.breakStart || '12:30',
          breakEnd: doctor.breakEnd || '13:30',
          slotDurationMin: Math.round(doctor.slotDurationMin || 30),
          maxDailyCapacity: Math.round(doctor.maxDailyCapacity || 14),
          blockedDates: doctor.blockedDates || [],
          isActive: Boolean(doctor.isActive),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await docBatch.commit();
    }

    // Phase 3: Seed sample clinical records, appointments/slots, welcome alert & final sentinel
    const sampleAppointments = buildSampleAppointments(adminUid, displayAdminName);
    const sampleRecords = buildSampleMedicalRecords(adminUid, displayAdminName);
    const sampleRx = buildSamplePrescriptions(adminUid, displayAdminName);

    const [apptChecks, slotChecks, recChecks, rxChecks] = await Promise.all([
      Promise.all(sampleAppointments.map((a) => getDoc(doc(db, 'appointments', a.id)))),
      Promise.all(
        sampleAppointments.map((a) => getDoc(doc(db, 'appointmentSlots', a.slotKey)))
      ),
      Promise.all(sampleRecords.map((r) => getDoc(doc(db, 'medicalRecords', r.id)))),
      Promise.all(sampleRx.map((rx) => getDoc(doc(db, 'prescriptions', rx.id)))),
    ]);

    const uniqueDoctorIds = Array.from(new Set(sampleAppointments.map((a) => a.doctorId)));
    const relChecks = await Promise.all(
      uniqueDoctorIds.map((docId) => getDoc(doc(db, 'careRelationships', `${docId}_${adminUid}`)))
    );

    const finalBatch = writeBatch(db);

    uniqueDoctorIds.forEach((docId, idx) => {
      if (!relChecks[idx].exists()) {
        const relId = `${docId}_${adminUid}`;
        finalBatch.set(doc(db, 'careRelationships', relId), {
          id: relId,
          doctorId: docId,
          patientUid: adminUid,
          patientName: displayAdminName,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    sampleAppointments.forEach((appt, idx) => {
      if (!apptChecks[idx].exists()) {
        finalBatch.set(doc(db, 'appointments', appt.id), {
          ...appt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (
          appt.status !== 'Cancelled' &&
          appt.status !== 'Completed' &&
          !slotChecks[idx].exists()
        ) {
          finalBatch.set(doc(db, 'appointmentSlots', appt.slotKey), {
            slotKey: appt.slotKey,
            doctorId: appt.doctorId,
            appointmentId: appt.id,
            date: appt.date,
            timeSlot: appt.timeSlot,
            createdAt: serverTimestamp(),
          });
        }
      }
    });

    sampleRecords.forEach((rec, idx) => {
      if (!recChecks[idx].exists()) {
        finalBatch.set(doc(db, 'medicalRecords', rec.id), {
          ...rec,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    sampleRx.forEach((rx, idx) => {
      if (!rxChecks[idx].exists()) {
        finalBatch.set(doc(db, 'prescriptions', rx.id), {
          ...rx,
          status: 'issued',
          createdAt: serverTimestamp(),
        });
      }
    });

    const welcomeNotifId = makeId('notif');
    finalBatch.set(doc(db, 'notifications', welcomeNotifId), {
      id: welcomeNotifId,
      recipientUid: adminUid,
      title: 'Welcome to MediConnect',
      message:
        'Your hospital directory, upcoming consultations, and digital health records are ready.',
      type: 'system',
      isRead: false,
      createdAt: serverTimestamp(),
    });

    // Sentinel written last so partial failures retry cleanly on next sign-in
    finalBatch.set(settingsRef, {
      ...DEFAULT_SYSTEM_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    await finalBatch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'systemSettings/public');
  }
}

// ---------------------------------------------------------------------------
// Users & Profiles
// ---------------------------------------------------------------------------
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(
  profile: Omit<UserProfile, 'createdAt' | 'updatedAt'>
): Promise<UserProfile> {
  const path = `users/${profile.uid}`;
  try {
    const cleanEmail = (profile.email || '').trim();
    const safeEmail = (cleanEmail.length >= 3 ? cleanEmail : 'patient@mediconnect.local').slice(
      0,
      160
    );
    const cleanPayload: Record<string, unknown> = {
      uid: profile.uid,
      email: safeEmail,
      fullName: safeName(profile.fullName, 'MediConnect User', 120),
      role: profile.role,
      status: profile.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (profile.phone?.trim()) cleanPayload.phone = profile.phone.trim().slice(0, 30);
    if (profile.dateOfBirth?.trim())
      cleanPayload.dateOfBirth = profile.dateOfBirth.trim().slice(0, 20);
    if (profile.gender?.trim()) cleanPayload.gender = profile.gender.trim().slice(0, 30);
    if (profile.bloodGroup?.trim())
      cleanPayload.bloodGroup = profile.bloodGroup.trim().slice(0, 10);
    if (profile.address?.trim()) cleanPayload.address = profile.address.trim().slice(0, 240);
    if (profile.emergencyContactName?.trim()) {
      cleanPayload.emergencyContactName = profile.emergencyContactName.trim().slice(0, 120);
    }
    if (profile.emergencyContactPhone?.trim()) {
      cleanPayload.emergencyContactPhone = profile.emergencyContactPhone.trim().slice(0, 30);
    }
    if (profile.allergies?.trim()) cleanPayload.allergies = profile.allergies.trim().slice(0, 500);
    if (profile.chronicConditions?.trim()) {
      cleanPayload.chronicConditions = profile.chronicConditions.trim().slice(0, 500);
    }
    if (profile.doctorId?.trim()) cleanPayload.doctorId = profile.doctorId.trim().slice(0, 128);
    if (profile.avatarUrl?.trim()) cleanPayload.avatarUrl = profile.avatarUrl.trim().slice(0, 300);
    if (typeof profile.clinicalAccessAuthorized === 'boolean') {
      cleanPayload.clinicalAccessAuthorized = profile.clinicalAccessAuthorized;
    }
    if (typeof profile.scheduleManagementAuthorized === 'boolean') {
      cleanPayload.scheduleManagementAuthorized = profile.scheduleManagementAuthorized;
    }

    await setDoc(doc(db, 'users', profile.uid), cleanPayload);
    const saved = await getDoc(doc(db, 'users', profile.uid));
    return saved.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<UserProfile>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const allowed: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.fullName === 'string') {
      const trimmed = updates.fullName.trim();
      if (trimmed.length < 2) {
        throw new Error('Full name must be at least 2 characters.');
      }
      allowed.fullName = trimmed.slice(0, 120);
    }
    const optionalStringFields: Array<[keyof UserProfile, number]> = [
      ['phone', 30],
      ['dateOfBirth', 20],
      ['gender', 30],
      ['bloodGroup', 10],
      ['address', 240],
      ['emergencyContactName', 120],
      ['emergencyContactPhone', 30],
      ['allergies', 500],
      ['chronicConditions', 500],
      ['avatarUrl', 300],
    ];
    for (const [key, max] of optionalStringFields) {
      const val = updates[key];
      if (typeof val === 'string') {
        allowed[key] = val.trim().slice(0, max);
      }
    }
    if (updates.role) allowed.role = updates.role;
    if (updates.status) allowed.status = updates.status;
    if (typeof updates.doctorId === 'string') {
      allowed.doctorId = updates.doctorId.trim().slice(0, 128);
    }
    if (typeof updates.clinicalAccessAuthorized === 'boolean') {
      allowed.clinicalAccessAuthorized = updates.clinicalAccessAuthorized;
    }
    if (typeof updates.scheduleManagementAuthorized === 'boolean') {
      allowed.scheduleManagementAuthorized = updates.scheduleManagementAuthorized;
    }

    await updateDoc(doc(db, 'users', uid), allowed);
  } catch (error) {
    if (error instanceof Error && error.message.includes('at least 2 characters')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminCreateOrUpdateUser(
  targetUser: Omit<UserProfile, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    if (isNew) {
      await createUserProfile(targetUser);
    } else {
      await updateUserProfile(targetUser.uid, targetUser);
    }
    const adminRef = doc(db, 'admins', targetUser.uid);
    const adminSnap = await getDoc(adminRef);
    if (targetUser.role === 'admin') {
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: targetUser.uid,
          email: targetUser.email.trim().slice(0, 160),
          fullName: safeName(targetUser.fullName, 'Hospital Admin', 120),
          createdAt: serverTimestamp(),
        });
      }
    } else if (adminSnap.exists()) {
      await deleteDoc(adminRef);
    }
    if (targetUser.role === 'doctor' && targetUser.doctorId) {
      const doctorRef = doc(db, 'doctors', targetUser.doctorId);
      const doctorSnap = await getDoc(doctorRef);
      if (doctorSnap.exists()) {
        await updateDoc(doctorRef, {
          uid: targetUser.uid,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncDoctorAccountLink(
  doctorId: string,
  userUid: string | undefined
): Promise<void> {
  if (!userUid?.trim()) return;
  const uid = userUid.trim().slice(0, 128);
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      await updateDoc(userRef, {
        role: existing.role === 'admin' ? 'admin' : 'doctor',
        doctorId,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Patient-Doctor Care Relationships
// ---------------------------------------------------------------------------
export async function ensureCareRelationship(input: {
  doctorId: string;
  doctorUid?: string;
  patientUid: string;
  patientName: string;
}): Promise<CareRelationship> {
  const relId = `${input.doctorId}_${input.patientUid}`;
  const path = `careRelationships/${relId}`;
  try {
    const relRef = doc(db, 'careRelationships', relId);
    const snap = await getDoc(relRef);
    const payload: Record<string, unknown> = {
      id: relId,
      doctorId: input.doctorId,
      patientUid: input.patientUid,
      patientName: safeName(input.patientName, 'Patient', 120),
      isActive: true,
      updatedAt: serverTimestamp(),
    };
    if (input.doctorUid) payload.doctorUid = input.doctorUid;

    if (!snap.exists()) {
      await setDoc(relRef, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(relRef, {
        patientName: safeName(input.patientName, 'Patient', 120),
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    }
    return { ...(payload as unknown as CareRelationship), createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listCareRelationshipsForPatient(
  patientUid: string
): Promise<CareRelationship[]> {
  try {
    const q = query(
      collection(db, 'careRelationships'),
      where('patientUid', '==', patientUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CareRelationship).filter((r) => r.isActive);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'careRelationships');
  }
}

export async function listCareRelationshipsForDoctor(
  doctorId: string
): Promise<CareRelationship[]> {
  try {
    const q = query(
      collection(db, 'careRelationships'),
      where('doctorId', '==', doctorId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CareRelationship).filter((r) => r.isActive);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'careRelationships');
  }
}

// ---------------------------------------------------------------------------
// Doctors & Departments
// ---------------------------------------------------------------------------
export async function listDoctors(includeInactive = false): Promise<DoctorProfile[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'doctors'), limit(100))
      : query(collection(db, 'doctors'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    if (snap.empty && !includeInactive) {
      return INITIAL_DOCTORS;
    }
    const list = snap.docs.map((d) => d.data() as DoctorProfile);
    return list.length > 0 ? list : INITIAL_DOCTORS;
  } catch (error) {
    console.warn('Using directory fallback while loading doctors:', error);
    return INITIAL_DOCTORS;
  }
}

export async function listDoctorsStrict(includeInactive = false): Promise<DoctorProfile[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'doctors'), limit(100))
      : query(collection(db, 'doctors'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DoctorProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'doctors');
  }
}

export async function saveDoctor(doctor: DoctorProfile, isNew: boolean): Promise<void> {
  const path = `doctors/${doctor.id}`;
  try {
    const docRef = doc(db, 'doctors', doctor.id);
    const existingSnap = isNew ? null : await getDoc(docRef);
    const shouldCreate = isNew || !existingSnap?.exists();

    const cleanPayload: Record<string, unknown> = {
      id: doctor.id,
      name: safeName(doctor.name, 'Dr. Staff Physician', 120),
      specialization: safeName(doctor.specialization, 'General Medicine', 80),
      departmentId: doctor.departmentId,
      hospital: safeName(doctor.hospital, 'MediConnect Medical Center', 120),
      qualifications: safeName(doctor.qualifications, 'MD', 160),
      experienceYears: Math.max(0, Math.min(80, Math.round(Number(doctor.experienceYears) || 0))),
      consultationFee: Math.max(0, Math.min(10000, Number(doctor.consultationFee) || 0)),
      isActive: Boolean(doctor.isActive),
      availableDays: Array.isArray(doctor.availableDays)
        ? doctor.availableDays.slice(0, 7)
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      startHour: (doctor.startHour || '09:00').slice(0, 10),
      endHour: (doctor.endHour || '17:00').slice(0, 10),
      breakStart: (doctor.breakStart || '12:30').slice(0, 10),
      breakEnd: (doctor.breakEnd || '13:30').slice(0, 10),
      slotDurationMin: Math.max(10, Math.min(120, Math.round(Number(doctor.slotDurationMin) || 30))),
      maxDailyCapacity: Math.max(
        1,
        Math.min(100, Math.round(Number(doctor.maxDailyCapacity) || 14))
      ),
      blockedDates: Array.isArray(doctor.blockedDates) ? doctor.blockedDates.slice(0, 60) : [],
      updatedAt: serverTimestamp(),
    };

    if (doctor.uid?.trim()) cleanPayload.uid = doctor.uid.trim().slice(0, 128);
    if (typeof doctor.bio === 'string') cleanPayload.bio = doctor.bio.trim().slice(0, 1000);
    if (doctor.avatarUrl?.trim()) cleanPayload.avatarUrl = doctor.avatarUrl.trim().slice(0, 300);
    if (typeof doctor.rating === 'number') {
      cleanPayload.rating = Math.max(0, Math.min(5, doctor.rating));
    }
    if (typeof doctor.reviewCount === 'number') {
      cleanPayload.reviewCount = Math.max(0, Math.round(doctor.reviewCount));
    }

    if (shouldCreate) {
      await setDoc(docRef, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, cleanPayload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateDoctorAvailability(
  doctorId: string,
  availability: Pick<
    DoctorProfile,
    | 'availableDays'
    | 'startHour'
    | 'endHour'
    | 'breakStart'
    | 'breakEnd'
    | 'slotDurationMin'
    | 'maxDailyCapacity'
    | 'blockedDates'
  >
): Promise<void> {
  const path = `doctors/${doctorId}`;
  try {
    const docRef = doc(db, 'doctors', doctorId);
    const snap = await getDoc(docRef);
    const cleanSchedule = {
      availableDays: (availability.availableDays || []).slice(0, 7),
      startHour: (availability.startHour || '09:00').slice(0, 10),
      endHour: (availability.endHour || '17:00').slice(0, 10),
      breakStart: (availability.breakStart || '12:30').slice(0, 10),
      breakEnd: (availability.breakEnd || '13:30').slice(0, 10),
      slotDurationMin: Math.max(
        10,
        Math.min(120, Math.round(Number(availability.slotDurationMin) || 30))
      ),
      maxDailyCapacity: Math.max(
        1,
        Math.min(100, Math.round(Number(availability.maxDailyCapacity) || 14))
      ),
      blockedDates: (availability.blockedDates || []).slice(0, 60),
      updatedAt: serverTimestamp(),
    };

    if (!snap.exists()) {
      const seedDoc = INITIAL_DOCTORS.find((d) => d.id === doctorId);
      if (!seedDoc) {
        throw new Error('Doctor record not found in database.');
      }
      await saveDoctor({ ...seedDoc, ...cleanSchedule } as DoctorProfile, true);
      return;
    }

    await updateDoc(docRef, cleanSchedule);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDoctorProfileInfo(
  doctorId: string,
  updates: {
    bio?: string;
    qualifications?: string;
    experienceYears?: number;
    consultationFee?: number;
  }
): Promise<void> {
  const path = `doctors/${doctorId}`;
  try {
    const docRef = doc(db, 'doctors', doctorId);
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.bio === 'string') payload.bio = updates.bio.trim().slice(0, 1000);
    if (typeof updates.qualifications === 'string' && updates.qualifications.trim().length >= 2) {
      payload.qualifications = updates.qualifications.trim().slice(0, 160);
    }
    if (typeof updates.experienceYears === 'number') {
      payload.experienceYears = Math.max(0, Math.min(80, Math.round(updates.experienceYears)));
    }
    if (typeof updates.consultationFee === 'number') {
      payload.consultationFee = Math.max(0, Math.min(10000, updates.consultationFee));
    }
    await updateDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listDepartments(includeInactive = false): Promise<Department[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'departments'), limit(100))
      : query(collection(db, 'departments'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return INITIAL_DEPARTMENTS;
    }
    return snap.docs.map((d) => d.data() as Department);
  } catch (error) {
    console.warn('Using fallback departments:', error);
    return INITIAL_DEPARTMENTS;
  }
}

export async function saveDepartment(department: Department, isNew: boolean): Promise<void> {
  const path = `departments/${department.id}`;
  try {
    const deptRef = doc(db, 'departments', department.id);
    const existingSnap = isNew ? null : await getDoc(deptRef);
    const shouldCreate = isNew || !existingSnap?.exists();

    const payload: Record<string, unknown> = {
      id: department.id,
      name: safeName(department.name, 'Medical Department', 100),
      hospital: safeName(department.hospital, 'MediConnect Medical Center', 120),
      description: (department.description || '').trim().slice(0, 500),
      baseFee: Math.max(0, Math.min(10000, Number(department.baseFee) || 0)),
      isActive: Boolean(department.isActive),
      updatedAt: serverTimestamp(),
    };
    if (typeof department.headDoctor === 'string') {
      payload.headDoctor = department.headDoctor.trim().slice(0, 120);
    }

    if (shouldCreate) {
      await setDoc(deptRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(deptRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Appointments & Atomic Double-Booking Guard
// ---------------------------------------------------------------------------
export async function getBookedTimesForDoctorDate(
  doctorId: string,
  date: string
): Promise<Set<string>> {
  try {
    const q = query(
      collection(db, 'appointmentSlots'),
      where('doctorId', '==', doctorId),
      limit(200)
    );
    const snap = await getDocs(q);
    const times = new Set<string>();
    snap.docs.forEach((d) => {
      const data = d.data() as { date?: string; timeSlot?: string };
      if (data.date === date && data.timeSlot) {
        times.add(data.timeSlot);
      }
    });
    return times;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointmentSlots');
  }
}

export async function listAppointmentsForPatient(patientUid: string): Promise<Appointment[]> {
  try {
    const q = query(
      collection(db, 'appointments'),
      where('patientUid', '==', patientUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Appointment)
      .sort((a, b) => `${b.date} ${b.timeSlot}`.localeCompare(`${a.date} ${a.timeSlot}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointments');
  }
}

export async function listAppointmentsForDoctor(
  doctorId?: string,
  doctorUid?: string
): Promise<Appointment[]> {
  try {
    const q = doctorId
      ? query(collection(db, 'appointments'), where('doctorId', '==', doctorId), limit(150))
      : query(collection(db, 'appointments'), where('doctorUid', '==', doctorUid || ''), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Appointment)
      .sort((a, b) => `${a.date} ${a.timeSlot}`.localeCompare(`${b.date} ${b.timeSlot}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointments');
  }
}

export async function listAllAppointments(): Promise<Appointment[]> {
  try {
    const q = query(collection(db, 'appointments'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Appointment)
      .sort((a, b) => `${b.date} ${b.timeSlot}`.localeCompare(`${a.date} ${a.timeSlot}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointments');
  }
}

export async function bookAppointment(input: {
  patientUid: string;
  patientName: string;
  doctor: DoctorProfile;
  date: string;
  timeSlot: string;
  type: AppointmentType;
  reason: string;
  initialStatus?: AppointmentStatus;
}): Promise<Appointment> {
  const id = makeId('appt');
  const bookingCode = makeBookingCode();
  const slotKey = buildSlotKey(input.doctor.id, input.date, input.timeSlot);
  const relId = `${input.doctor.id}_${input.patientUid}`;

  try {
    // Ensure doctor exists in Firestore before booking batch
    const doctorRef = doc(db, 'doctors', input.doctor.id);
    const doctorSnap = await getDoc(doctorRef);
    if (!doctorSnap.exists()) {
      throw new Error(
        'Doctor directory is still initializing. Please ask a Hospital Administrator to sign in once, or select an initialized specialist.'
      );
    }

    const [existingSlot, existingRel, existingReportsSnap] = await Promise.all([
      getDoc(doc(db, 'appointmentSlots', slotKey)),
      getDoc(doc(db, 'careRelationships', relId)),
      auth.currentUser?.uid === input.patientUid
        ? getDocs(
            query(
              collection(db, 'medicalReports'),
              where('patientUid', '==', input.patientUid),
              limit(50)
            )
          )
        : Promise.resolve(null),
    ]);

    if (existingSlot.exists()) {
      throw new Error('This time slot has already been booked. Please select another available slot.');
    }

    const batch = writeBatch(db);
    const appointmentPayload: Record<string, unknown> = {
      id,
      bookingCode,
      slotKey,
      patientUid: input.patientUid,
      patientName: safeName(input.patientName, 'Patient', 120),
      doctorId: input.doctor.id,
      doctorName: safeName(input.doctor.name, 'Physician', 120),
      specialization: safeName(input.doctor.specialization, 'General Medicine', 80),
      hospital: safeName(input.doctor.hospital, 'MediConnect Medical Center', 120),
      date: input.date,
      timeSlot: input.timeSlot,
      type: input.type,
      status: (input.initialStatus || 'Pending') as AppointmentStatus,
      reason: safeName(input.reason, 'Consultation request', 500),
      fee: Number(input.doctor.consultationFee) || 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.doctor.uid) {
      appointmentPayload.doctorUid = input.doctor.uid;
    }

    batch.set(doc(db, 'appointments', id), appointmentPayload);
    batch.set(doc(db, 'appointmentSlots', slotKey), {
      slotKey,
      doctorId: input.doctor.id,
      appointmentId: id,
      date: input.date,
      timeSlot: input.timeSlot,
      createdAt: serverTimestamp(),
    });

    if (!existingRel.exists()) {
      batch.set(doc(db, 'careRelationships', relId), {
        id: relId,
        doctorId: input.doctor.id,
        ...(input.doctor.uid ? { doctorUid: input.doctor.uid } : {}),
        patientUid: input.patientUid,
        patientName: safeName(input.patientName, 'Patient', 120),
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (existingReportsSnap) {
      existingReportsSnap.docs.forEach((repDoc) => {
        const repData = repDoc.data() as MedicalReport;
        const currentAuthDocs = repData.authorizedDoctorIds || [];
        if (!currentAuthDocs.includes(input.doctor.id) && currentAuthDocs.length < 20) {
          batch.update(repDoc.ref, {
            authorizedDoctorIds: arrayUnion(input.doctor.id),
          });
        }
      });
    }

    const patientNotifId = makeId('notif');
    batch.set(doc(db, 'notifications', patientNotifId), {
      id: patientNotifId,
      recipientUid: input.patientUid,
      title: 'Appointment Scheduled',
      message: `Booking ${bookingCode} with ${input.doctor.name} on ${input.date} at ${input.timeSlot}.`,
      type: 'appointment',
      isRead: false,
      relatedId: id,
      createdAt: serverTimestamp(),
    });

    if (input.doctor.uid && input.doctor.uid !== input.patientUid) {
      const docNotifId = makeId('notif');
      batch.set(doc(db, 'notifications', docNotifId), {
        id: docNotifId,
        recipientUid: input.doctor.uid,
        title: 'New Patient Appointment',
        message: `${safeName(input.patientName, 'Patient', 120)} booked ${bookingCode} on ${input.date} at ${input.timeSlot}.`,
        type: 'appointment',
        isRead: false,
        relatedId: id,
        createdAt: serverTimestamp(),
      });
    }

    const adminNotifId = makeId('notif');
    batch.set(doc(db, 'notifications', adminNotifId), {
      id: adminNotifId,
      recipientUid: 'admin_broadcast',
      title: 'New Appointment Booked',
      message: `${safeName(input.patientName, 'Patient', 120)} scheduled ${bookingCode} with ${input.doctor.name} (${input.date} · ${input.timeSlot}).`,
      type: 'appointment',
      isRead: false,
      relatedId: id,
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      ...(appointmentPayload as unknown as Appointment),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('already been booked') || error.message.includes('still initializing'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `appointments/${id}`);
  }
}

export async function rescheduleAppointment(
  appt: Appointment,
  newDate: string,
  newTimeSlot: string,
  actorRole: UserRole
): Promise<void> {
  const newSlotKey = buildSlotKey(appt.doctorId, newDate, newTimeSlot);
  if (newSlotKey === appt.slotKey) return;

  try {
    const [conflict, oldSlotSnap] = await Promise.all([
      getDoc(doc(db, 'appointmentSlots', newSlotKey)),
      appt.slotKey ? getDoc(doc(db, 'appointmentSlots', appt.slotKey)) : Promise.resolve(null),
    ]);
    if (conflict.exists()) {
      throw new Error('The selected time slot is no longer available. Please choose another slot.');
    }

    const batch = writeBatch(db);
    if (appt.slotKey && oldSlotSnap?.exists()) {
      batch.delete(doc(db, 'appointmentSlots', appt.slotKey));
    }
    batch.set(doc(db, 'appointmentSlots', newSlotKey), {
      slotKey: newSlotKey,
      doctorId: appt.doctorId,
      appointmentId: appt.id,
      date: newDate,
      timeSlot: newTimeSlot,
      createdAt: serverTimestamp(),
    });

    const nextStatus: AppointmentStatus = actorRole === 'patient' ? 'Pending' : appt.status;

    batch.update(doc(db, 'appointments', appt.id), {
      date: newDate,
      timeSlot: newTimeSlot,
      slotKey: newSlotKey,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    const patientReschedNotifId = makeId('notif');
    batch.set(doc(db, 'notifications', patientReschedNotifId), {
      id: patientReschedNotifId,
      recipientUid: appt.patientUid,
      title: 'Appointment Rescheduled',
      message: `${appt.bookingCode} with ${appt.doctorName} moved to ${newDate} at ${newTimeSlot}.`,
      type: 'appointment',
      isRead: false,
      relatedId: appt.id,
      createdAt: serverTimestamp(),
    });

    if (appt.doctorUid && appt.doctorUid !== appt.patientUid) {
      const docReschedNotifId = makeId('notif');
      batch.set(doc(db, 'notifications', docReschedNotifId), {
        id: docReschedNotifId,
        recipientUid: appt.doctorUid,
        title: 'Appointment Rescheduled',
        message: `${appt.bookingCode} (${appt.patientName}) rescheduled to ${newDate} at ${newTimeSlot}.`,
        type: 'appointment',
        isRead: false,
        relatedId: appt.id,
        createdAt: serverTimestamp(),
      });
    }

    const adminReschedNotifId = makeId('notif');
    batch.set(doc(db, 'notifications', adminReschedNotifId), {
      id: adminReschedNotifId,
      recipientUid: 'admin_broadcast',
      title: 'Appointment Rescheduled',
      message: `${appt.bookingCode}: ${appt.patientName} with ${appt.doctorName} moved to ${newDate} at ${newTimeSlot}.`,
      type: 'appointment',
      isRead: false,
      relatedId: appt.id,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('no longer available')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appt.id}`);
  }
}

export async function updateAppointmentStatus(
  appt: Appointment,
  status: AppointmentStatus,
  notes?: string
): Promise<void> {
  const path = `appointments/${appt.id}`;
  try {
    const oldSlotSnap =
      status === 'Cancelled' && appt.slotKey
        ? await getDoc(doc(db, 'appointmentSlots', appt.slotKey))
        : null;

    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof notes === 'string') {
      updatePayload.notes = notes.trim().slice(0, 1000);
    }
    batch.update(doc(db, 'appointments', appt.id), updatePayload);

    if (status === 'Cancelled' && appt.slotKey && oldSlotSnap?.exists()) {
      batch.delete(doc(db, 'appointmentSlots', appt.slotKey));
    }

    const notifId = makeId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: appt.patientUid,
      title: `Appointment ${status}`,
      message: `Your consultation ${appt.bookingCode} with ${appt.doctorName} (${appt.date}) is now ${status}.`,
      type: 'appointment',
      isRead: false,
      relatedId: appt.id,
      createdAt: serverTimestamp(),
    });

    if (appt.doctorUid && appt.doctorUid !== appt.patientUid) {
      const docStatusNotifId = makeId('notif');
      batch.set(doc(db, 'notifications', docStatusNotifId), {
        id: docStatusNotifId,
        recipientUid: appt.doctorUid,
        title: `Appointment ${status}`,
        message: `${appt.bookingCode} with ${appt.patientName} (${appt.date}) marked ${status}.`,
        type: 'appointment',
        isRead: false,
        relatedId: appt.id,
        createdAt: serverTimestamp(),
      });
    }

    const adminStatusNotifId = makeId('notif');
    batch.set(doc(db, 'notifications', adminStatusNotifId), {
      id: adminStatusNotifId,
      recipientUid: 'admin_broadcast',
      title: `Appointment ${status}`,
      message: `${appt.bookingCode}: ${appt.patientName} with ${appt.doctorName} (${appt.date}) is now ${status}.`,
      type: 'appointment',
      isRead: false,
      relatedId: appt.id,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Medical Records
// ---------------------------------------------------------------------------
export async function listMedicalRecordsForPatient(patientUid: string): Promise<MedicalRecord[]> {
  try {
    const q = query(
      collection(db, 'medicalRecords'),
      where('patientUid', '==', patientUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as MedicalRecord)
      .sort((a, b) => b.recordDate.localeCompare(a.recordDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'medicalRecords');
  }
}

export async function listMedicalRecordsForDoctor(doctorId: string): Promise<MedicalRecord[]> {
  try {
    const q = query(
      collection(db, 'medicalRecords'),
      where('doctorId', '==', doctorId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as MedicalRecord)
      .sort((a, b) => b.recordDate.localeCompare(a.recordDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'medicalRecords');
  }
}

export async function createMedicalRecord(
  input: Omit<MedicalRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<MedicalRecord> {
  const id = makeId('rec');
  try {
    const payload: Record<string, unknown> = {
      id,
      patientUid: input.patientUid,
      patientName: safeName(input.patientName, 'Patient', 120),
      doctorId: input.doctorId,
      doctorName: safeName(input.doctorName, 'Physician', 120),
      recordDate: input.recordDate,
      diagnosis: safeName(input.diagnosis, 'Clinical Evaluation', 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.doctorUid) payload.doctorUid = input.doctorUid;
    if (input.allergies?.trim()) payload.allergies = input.allergies.trim().slice(0, 300);
    if (input.conditions?.trim()) payload.conditions = input.conditions.trim().slice(0, 300);
    if (input.vitalsSummary?.trim()) {
      payload.vitalsSummary = input.vitalsSummary.trim().slice(0, 240);
    }
    if (input.clinicalNotes?.trim()) {
      payload.clinicalNotes = input.clinicalNotes.trim().slice(0, 2000);
    }

    await setDoc(doc(db, 'medicalRecords', id), payload);
    return { ...(payload as unknown as MedicalRecord), createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `medicalRecords/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Prescriptions
// ---------------------------------------------------------------------------
export async function listPrescriptionsForPatient(patientUid: string): Promise<Prescription[]> {
  try {
    const q = query(
      collection(db, 'prescriptions'),
      where('patientUid', '==', patientUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Prescription)
      .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'prescriptions');
  }
}

export async function listPrescriptionsForDoctor(doctorId: string): Promise<Prescription[]> {
  try {
    const q = query(
      collection(db, 'prescriptions'),
      where('doctorId', '==', doctorId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Prescription)
      .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'prescriptions');
  }
}

export async function createPrescription(
  input: Omit<Prescription, 'id' | 'createdAt'>
): Promise<Prescription> {
  const id = makeId('rx');
  try {
    const batch = writeBatch(db);
    const medications = input.medications.slice(0, 10);
    const payload: Record<string, unknown> = {
      id,
      patientUid: input.patientUid,
      patientName: safeName(input.patientName, 'Patient', 120),
      doctorId: input.doctorId,
      doctorName: safeName(input.doctorName, 'Physician', 120),
      diagnosis: safeName(input.diagnosis, 'Clinical Prescription', 240),
      medicationName: safeName(input.medicationName, 'Medication', 160),
      dosage: input.dosage.trim().slice(0, 80) || 'As directed',
      frequency: input.frequency.trim().slice(0, 80) || 'Daily',
      duration: input.duration.trim().slice(0, 80) || '30 days',
      medications:
        medications.length > 0
          ? medications
          : [`${input.medicationName} — ${input.dosage} (${input.frequency})`],
      status: 'issued',
      issuedDate: input.issuedDate,
      createdAt: serverTimestamp(),
    };
    if (input.doctorUid) payload.doctorUid = input.doctorUid;
    if (input.specialization) payload.specialization = input.specialization.slice(0, 80);
    if (input.appointmentId) payload.appointmentId = input.appointmentId.slice(0, 128);
    if (input.instructions?.trim()) payload.instructions = input.instructions.trim().slice(0, 1000);

    batch.set(doc(db, 'prescriptions', id), payload);

    const notifId = makeId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: input.patientUid,
      title: 'New Digital Prescription Issued',
      message: `${input.doctorName} prescribed ${input.medicationName} (${input.dosage}) for ${input.diagnosis}.`,
      type: 'prescription',
      isRead: false,
      relatedId: id,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { ...(payload as unknown as Prescription), createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `prescriptions/${id}`);
  }
}

export async function listPrescriptionDraftsForDoctor(doctorId: string): Promise<Prescription[]> {
  try {
    const q = query(
      collection(db, 'prescriptionDrafts'),
      where('doctorId', '==', doctorId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Prescription), status: 'draft' as const }))
      .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'prescriptionDrafts');
  }
}

export async function savePrescriptionDraft(
  input: Omit<Prescription, 'id' | 'createdAt' | 'updatedAt' | 'status'>
): Promise<Prescription> {
  const id = makeId('rxdraft');
  try {
    const medications = input.medications.slice(0, 10);
    const payload: Record<string, unknown> = {
      id,
      patientUid: input.patientUid,
      patientName: safeName(input.patientName, 'Patient', 120),
      doctorId: input.doctorId,
      doctorName: safeName(input.doctorName, 'Physician', 120),
      diagnosis: safeName(input.diagnosis, 'Clinical Draft', 240),
      medicationName: safeName(input.medicationName, 'Medication', 160),
      dosage: input.dosage.trim().slice(0, 80) || 'As directed',
      frequency: input.frequency.trim().slice(0, 80) || 'Daily',
      duration: input.duration.trim().slice(0, 80) || '30 days',
      medications:
        medications.length > 0
          ? medications
          : [`${input.medicationName} — ${input.dosage} (${input.frequency})`],
      status: 'draft',
      issuedDate: input.issuedDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.doctorUid) payload.doctorUid = input.doctorUid;
    if (input.specialization) payload.specialization = input.specialization.slice(0, 80);
    if (input.appointmentId) payload.appointmentId = input.appointmentId.slice(0, 128);
    if (input.instructions?.trim()) payload.instructions = input.instructions.trim().slice(0, 1000);

    await setDoc(doc(db, 'prescriptionDrafts', id), payload);
    return {
      ...(payload as unknown as Prescription),
      status: 'draft',
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `prescriptionDrafts/${id}`);
  }
}

export async function updatePrescriptionDraft(
  draftId: string,
  updates: Pick<
    Prescription,
    | 'diagnosis'
    | 'medicationName'
    | 'dosage'
    | 'frequency'
    | 'duration'
    | 'medications'
    | 'instructions'
    | 'issuedDate'
  >
): Promise<void> {
  const path = `prescriptionDrafts/${draftId}`;
  try {
    const medications = updates.medications.slice(0, 10);
    await updateDoc(doc(db, 'prescriptionDrafts', draftId), {
      diagnosis: safeName(updates.diagnosis, 'Clinical Draft', 240),
      medicationName: safeName(updates.medicationName, 'Medication', 160),
      dosage: updates.dosage.trim().slice(0, 80) || 'As directed',
      frequency: updates.frequency.trim().slice(0, 80) || 'Daily',
      duration: updates.duration.trim().slice(0, 80) || '30 days',
      medications:
        medications.length > 0
          ? medications
          : [`${updates.medicationName} — ${updates.dosage} (${updates.frequency})`],
      instructions: (updates.instructions || '').trim().slice(0, 1000),
      issuedDate: updates.issuedDate,
      status: 'draft',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePrescriptionDraft(draftId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'prescriptionDrafts', draftId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `prescriptionDrafts/${draftId}`);
  }
}

export async function issuePrescriptionFromDraft(draft: Prescription): Promise<Prescription> {
  const rxId = makeId('rx');
  try {
    const batch = writeBatch(db);
    const medications = draft.medications.slice(0, 10);
    const payload: Record<string, unknown> = {
      id: rxId,
      patientUid: draft.patientUid,
      patientName: safeName(draft.patientName, 'Patient', 120),
      doctorId: draft.doctorId,
      doctorName: safeName(draft.doctorName, 'Physician', 120),
      diagnosis: safeName(draft.diagnosis, 'Clinical Prescription', 240),
      medicationName: safeName(draft.medicationName, 'Medication', 160),
      dosage: draft.dosage.trim().slice(0, 80) || 'As directed',
      frequency: draft.frequency.trim().slice(0, 80) || 'Daily',
      duration: draft.duration.trim().slice(0, 80) || '30 days',
      medications,
      status: 'issued',
      issuedDate: new Date().toISOString().slice(0, 10),
      createdAt: serverTimestamp(),
    };
    if (draft.doctorUid) payload.doctorUid = draft.doctorUid;
    if (draft.specialization) payload.specialization = draft.specialization.slice(0, 80);
    if (draft.appointmentId) payload.appointmentId = draft.appointmentId.slice(0, 128);
    if (draft.instructions?.trim()) payload.instructions = draft.instructions.trim().slice(0, 1000);

    batch.set(doc(db, 'prescriptions', rxId), payload);
    batch.delete(doc(db, 'prescriptionDrafts', draft.id));

    const notifId = makeId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: draft.patientUid,
      title: 'New Digital Prescription Issued',
      message: `${draft.doctorName} prescribed ${draft.medicationName} (${draft.dosage}) for ${draft.diagnosis}.`,
      type: 'prescription',
      isRead: false,
      relatedId: rxId,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { ...(payload as unknown as Prescription), createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `prescriptions/${rxId}`);
  }
}

// ---------------------------------------------------------------------------
// Medical Reports & Report Files
// ---------------------------------------------------------------------------
export async function listMedicalReportsForPatient(patientUid: string): Promise<MedicalReport[]> {
  try {
    const q = query(
      collection(db, 'medicalReports'),
      where('patientUid', '==', patientUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as MedicalReport)
      .sort((a, b) => b.reportDate.localeCompare(a.reportDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'medicalReports');
  }
}

export async function listMedicalReportsByUploader(uid: string): Promise<MedicalReport[]> {
  try {
    const q = query(
      collection(db, 'medicalReports'),
      where('uploadedByUid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as MedicalReport)
      .sort((a, b) => b.reportDate.localeCompare(a.reportDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'medicalReports');
  }
}

export async function listMedicalReportsForDoctor(doctorId?: string): Promise<MedicalReport[]> {
  try {
    if (!doctorId) {
      const q = query(collection(db, 'medicalReports'), limit(100));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as MedicalReport)
        .sort((a, b) => b.reportDate.localeCompare(a.reportDate));
    }
    const q = query(
      collection(db, 'medicalReports'),
      where('authorizedDoctorIds', 'array-contains', doctorId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as MedicalReport)
      .sort((a, b) => b.reportDate.localeCompare(a.reportDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'medicalReports');
  }
}

export async function uploadMedicalReport(input: {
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
  dataUrl: string;
}): Promise<MedicalReport> {
  const normalizedMime = (input.mimeType || '').toLowerCase().trim();
  if (!ALLOWED_REPORT_MIME_TYPES.has(normalizedMime)) {
    throw new Error('Unsupported file format. Please upload a PDF, PNG, JPG, WEBP, or GIF file.');
  }
  if (!SAFE_REPORT_DATA_URL_REGEX.test(input.dataUrl)) {
    throw new Error('Invalid file encoding. Please upload a valid PDF or raster image file.');
  }
  if (input.dataUrl.length > 690000) {
    throw new Error('Selected file is too large. Please upload a PDF or image under 500 KB.');
  }

  const id = makeId('rep');
  try {
    const batch = writeBatch(db);
    const authorizedList = Array.from(
      new Set([...(input.authorizedDoctorIds || []), ...(input.doctorId ? [input.doctorId] : [])])
    ).slice(0, 20);

    const reportPayload: Record<string, unknown> = {
      id,
      patientUid: input.patientUid,
      patientName: safeName(input.patientName, 'Patient', 120),
      uploadedByUid: input.uploadedByUid,
      authorizedDoctorIds: authorizedList,
      title: safeName(input.title, 'Medical Report', 160),
      category: input.category,
      reportDate: input.reportDate,
      fileName: input.fileName.trim().slice(0, 160) || 'report.pdf',
      mimeType: normalizedMime.slice(0, 80),
      fileSizeBytes: Math.max(0, Math.min(1048576, Math.round(Number(input.fileSizeBytes) || 0))),
      createdAt: serverTimestamp(),
    };
    if (input.doctorId) reportPayload.doctorId = input.doctorId;
    if (input.doctorUid) reportPayload.doctorUid = input.doctorUid;
    if (input.summary?.trim()) reportPayload.summary = input.summary.trim().slice(0, 500);

    const filePayload: Record<string, unknown> = {
      reportId: id,
      patientUid: input.patientUid,
      uploadedByUid: input.uploadedByUid,
      dataUrl: input.dataUrl,
      createdAt: serverTimestamp(),
    };
    if (input.doctorId) filePayload.doctorId = input.doctorId;
    if (input.doctorUid) filePayload.doctorUid = input.doctorUid;

    batch.set(doc(db, 'medicalReports', id), reportPayload);
    batch.set(doc(db, 'reportFiles', id), filePayload);

    const notifId = makeId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: input.patientUid,
      title: 'Medical Report Uploaded',
      message: `${input.title} (${input.category}) is now available in your medical reports.`,
      type: 'report',
      isRead: false,
      relatedId: id,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { ...(reportPayload as unknown as MedicalReport), createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `medicalReports/${id}`);
  }
}

export async function getReportFileDataUrl(reportId: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'reportFiles', reportId));
    if (!snap.exists()) return null;
    const data = snap.data() as { dataUrl?: string };
    if (!data.dataUrl || !SAFE_REPORT_DATA_URL_REGEX.test(data.dataUrl)) {
      return null;
    }
    return data.dataUrl;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `reportFiles/${reportId}`);
  }
}

export async function deleteMedicalReport(reportId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'medicalReports', reportId));
    batch.delete(doc(db, 'reportFiles', reportId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `medicalReports/${reportId}`);
  }
}

// ---------------------------------------------------------------------------
// Notifications, Audit Logs, Settings & Public Contact
// ---------------------------------------------------------------------------
export async function listNotifications(
  recipientUid: string,
  includeAdminBroadcast = false
): Promise<NotificationItem[]> {
  try {
    const personalQuery = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', recipientUid),
      limit(50)
    );
    const [personalSnap, adminSnap] = await Promise.all([
      getDocs(personalQuery),
      includeAdminBroadcast
        ? getDocs(
            query(
              collection(db, 'notifications'),
              where('recipientUid', '==', 'admin_broadcast'),
              limit(50)
            )
          )
        : Promise.resolve(null),
    ]);

    const merged = new Map<string, NotificationItem>();
    personalSnap.docs.forEach((d) => {
      const item = d.data() as NotificationItem;
      merged.set(item.id, item);
    });
    adminSnap?.docs.forEach((d) => {
      const item = d.data() as NotificationItem;
      merged.set(item.id, item);
    });
    return Array.from(merged.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function createNotification(
  recipientUid: string,
  title: string,
  message: string,
  type: NotificationType,
  relatedId?: string
): Promise<void> {
  const id = makeId('notif');
  try {
    const payload: Record<string, unknown> = {
      id,
      recipientUid,
      title: safeName(title, 'Notification', 160),
      message: safeName(message, 'Update', 400),
      type,
      isRead: false,
      createdAt: serverTimestamp(),
    };
    if (relatedId) payload.relatedId = relatedId.slice(0, 128);
    await setDoc(doc(db, 'notifications', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function writeAuditLog(entry: {
  actorUid: string;
  actorEmail?: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
}): Promise<void> {
  const id = makeId('audit');
  try {
    const payload: Record<string, unknown> = {
      id,
      actorUid: entry.actorUid,
      actorRole: entry.actorRole,
      action: safeName(entry.action, 'ACTION', 120),
      targetType: safeName(entry.targetType, 'system', 60),
      createdAt: serverTimestamp(),
    };
    if (entry.actorEmail) payload.actorEmail = entry.actorEmail.slice(0, 160);
    if (entry.targetId) payload.targetId = entry.targetId.slice(0, 128);
    if (entry.details) payload.details = entry.details.slice(0, 400);
    await setDoc(doc(db, 'auditLogs', id), payload);
  } catch (error) {
    console.warn('Audit log write skipped:', error);
  }
}

export async function listAuditLogs(): Promise<AuditLogEntry[]> {
  try {
    const q = query(collection(db, 'auditLogs'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AuditLogEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

export async function getSystemSettings(): Promise<SystemSettings> {
  try {
    const snap = await getDoc(doc(db, 'systemSettings', 'public'));
    return snap.exists() ? (snap.data() as SystemSettings) : DEFAULT_SYSTEM_SETTINGS;
  } catch {
    return DEFAULT_SYSTEM_SETTINGS;
  }
}

export async function saveSystemSettings(settings: SystemSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'systemSettings', 'public'), {
      hospitalName: safeName(settings.hospitalName, 'MediConnect Medical Center', 160),
      tagline: (settings.tagline || '').trim().slice(0, 200),
      supportEmail: (settings.supportEmail || 'care@mediconnect.auvexa.tech').trim().slice(0, 160),
      supportPhone: (settings.supportPhone || '').trim().slice(0, 40),
      address: (settings.address || '').trim().slice(0, 240),
      appointmentRemindersEnabled: Boolean(settings.appointmentRemindersEnabled),
      allowVideoConsultations: Boolean(settings.allowVideoConsultations),
      sessionTimeoutMin: Math.max(
        5,
        Math.min(480, Math.round(Number(settings.sessionTimeoutMin) || 60))
      ),
      requireEmailVerification: Boolean(settings.requireEmailVerification),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'systemSettings/public');
  }
}

export async function submitContactInquiry(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const id = makeId('inq');
  try {
    await setDoc(doc(db, 'contactInquiries', id), {
      name: safeName(input.name, 'Visitor', 120),
      email: input.email.trim().slice(0, 160),
      subject: safeName(input.subject, 'General Inquiry', 160),
      message: safeName(input.message, 'General message', 1500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contactInquiries/${id}`);
  }
}
