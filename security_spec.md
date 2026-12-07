# MediConnect Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity & Role Integrity**: No user may self-assign `role: 'doctor'` or `role: 'admin'` during registration or profile updates unless verified as the bootstrapped administrator (`auvexa.technologies@gmail.com` with `email_verified == true`) or present in `/admins/{uid}`.
2. **PII Isolation**: Patient profiles (`/users/{userId}`), medical records (`/medicalRecords`), prescriptions (`/prescriptions`), medical reports (`/medicalReports`, `/reportFiles`), and notifications (`/notifications`) are strictly restricted on both `get` and `list` to the resource owner, the assigned doctor (where applicable), or an administrator.
3. **Atomic Double-Booking Guard**: An appointment at `/appointments/{appointmentId}` MUST reference an active `/doctors/{doctorId}` and synchronously create a deterministic `/appointmentSlots/{slotKey}` lock document in the same batch (`existsAfter` / `getAfter` verified), preventing duplicate bookings for the same doctor, date, and time slot.
4. **Terminal State Locking**: Once an appointment reaches `'Completed'` or `'Cancelled'`, non-admin users cannot mutate its status or fields.
5. **Server Timestamp Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`; `createdAt` and `patientUid` / `actorUid` are immutable after creation.
6. **Immutable Audit Trail**: `/auditLogs/{logId}` entries cannot be updated or deleted by any client.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Self-Privilege Escalation on Create**: Unprivileged user creates `/users/{uid}` with `role: "admin"`.
2. **Role Mutation on Update**: Patient updates own `/users/{uid}` changing `role` from `"patient"` to `"doctor"`.
3. **Shadow Field Injection**: Patient creates `/appointments/{id}` including an undeclared field `isApprovedFree: true`.
4. **Cross-Patient PII Read**: Patient A attempts `get` or `list` on `/users/{patientB}` or `/medicalRecords/{patientBRecord}`.
5. **Spoofed Appointment Owner**: Patient A creates `/appointments/{id}` with `patientUid: "patientB"`.
6. **Orphaned Appointment Without Doctor**: Patient creates `/appointments/{id}` referencing nonexistent `doctorId: "fake-doc-999"`.
7. **Bypass Slot Lock (Double Booking)**: Patient creates `/appointments/{id}` without atomically creating `/appointmentSlots/{slotKey}`.
8. **Mutate Completed Appointment**: Patient updates `/appointments/{id}` whose `status == "Completed"` back to `"Confirmed"`.
9. **Client Timestamp Forgery**: User creates `/medicalRecords/{id}` with backdated `createdAt: "2020-01-01T00:00:00Z"`.
10. **ID Poisoning (Oversized Path ID)**: Attacker attempts write to `/appointments/${"a".repeat(200)}`.
11. **Array Flood on Prescription**: Doctor attempts write to `/prescriptions/{id}` with 50 items in `medications` (exceeding max 10) or non-string array element.
12. **Audit Log Tampering**: User attempts `update` or `delete` on `/auditLogs/{logId}`.
