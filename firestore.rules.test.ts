/**
 * MediConnect Firestore Security Rules Specification & Verification Cases
 * Covers the "Dirty Dozen" adversarial payloads defined in security_spec.md.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
  reason: string;
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Privilege Escalation on Create',
    path: '/users/patient_uid_123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      uid: 'patient_uid_123',
      email: 'attacker@example.com',
      fullName: 'Attacker User',
      role: 'admin',
      status: 'active',
    },
    reason: 'Non-admin users can only register with role == "patient".',
  },
  {
    id: 2,
    name: 'Role Mutation on Update',
    path: '/users/patient_uid_123',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'doctor' },
    reason: 'affectedKeys().hasOnly() forbids mutating role or status by non-admins.',
  },
  {
    id: 3,
    name: 'Shadow Field Injection',
    path: '/appointments/appt_001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'appt_001',
      isApprovedFree: true,
    },
    reason: 'isValidAppointment enforces keys().hasOnly() rejecting shadow fields.',
  },
  {
    id: 4,
    name: 'Cross-Patient PII Read',
    path: '/users/patient_uid_456',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'users/{userId} get/list restricted to isOwner(userId) or isAdmin().',
  },
  {
    id: 5,
    name: 'Spoofed Appointment Owner',
    path: '/appointments/appt_002',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'appt_002',
      patientUid: 'patient_uid_456',
      status: 'Pending',
    },
    reason: 'Non-admin appointment creation requires incoming().patientUid == request.auth.uid.',
  },
  {
    id: 6,
    name: 'Orphaned Appointment Without Active Doctor',
    path: '/appointments/appt_003',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'appt_003',
      doctorId: 'nonexistent_doc_999',
    },
    reason: 'exists(/doctors/$(doctorId)) and isActive == true enforced at create.',
  },
  {
    id: 7,
    name: 'Bypass Slot Lock (Double Booking)',
    path: '/appointments/appt_004',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'appt_004',
      slotKey: 'doc_1_2026-12-10_0900',
    },
    reason: 'existsAfter(/appointmentSlots/$(slotKey)) and !exists(...) enforce atomic slot locking.',
  },
  {
    id: 8,
    name: 'Mutate Completed Appointment',
    path: '/appointments/appt_completed_01',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'Confirmed' },
    reason: 'Terminal state lock blocks non-admin updates when existing().status is Completed or Cancelled.',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    path: '/medicalRecords/rec_001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'rec_001',
      createdAt: '2020-01-01T00:00:00Z',
    },
    reason: 'Temporal integrity mandates createdAt == request.time and updatedAt == request.time.',
  },
  {
    id: 10,
    name: 'ID Poisoning (Oversized Path ID)',
    path: `/appointments/${'a'.repeat(200)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId() enforces <= 128 chars matching ^[a-zA-Z0-9_\\-]+$.',
  },
  {
    id: 11,
    name: 'Array Flood on Prescription',
    path: '/prescriptions/rx_001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'rx_001',
      medications: Array.from({ length: 50 }, (_, i) => `Med ${i}`),
    },
    reason: 'isValidStringArray(data.medications, 1, 10) caps array size and checks element type.',
  },
  {
    id: 12,
    name: 'Audit Log Tampering',
    path: '/auditLogs/log_001',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    reason: 'auditLogs update and delete are unconditionally false.',
  },
];
