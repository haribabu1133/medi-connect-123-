import type {
  Appointment,
  Department,
  DoctorProfile,
  MedicalRecord,
  Prescription,
  SystemSettings,
} from '../types/mediconnect';

export const HERO_IMAGE_URL = '/src/assets/images/hero_hospital_care_1796629795751.jpg';
export const FACILITY_LAB_IMAGE_URL = '/src/assets/images/hospital_facility_lab_1796629797376.jpg';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  hospitalName: 'MediConnect Medical Center',
  tagline: 'Connecting Care. Simplifying Healthcare.',
  supportEmail: 'care@mediconnect.auvexa.tech',
  supportPhone: '+1 (800) 555-0194',
  address: '450 Meridian Health Plaza, Suite 300, San Francisco, CA',
  appointmentRemindersEnabled: true,
  allowVideoConsultations: true,
  sessionTimeoutMin: 60,
  requireEmailVerification: true,
};

export const INITIAL_DEPARTMENTS: Department[] = [
  {
    id: 'dept_cardiology',
    name: 'Cardiology',
    hospital: 'Auvexa Heart & Vascular Center',
    headDoctor: 'Dr. Simone Jenkins',
    description: 'Preventive cardiology, echocardiography, arrhythmia care, and cardiac rehabilitation.',
    baseFee: 180,
    isActive: true,
  },
  {
    id: 'dept_neurology',
    name: 'Neurology',
    hospital: 'Metropolitan Neurosciences Institute',
    headDoctor: 'Dr. Elias Thorne',
    description: 'Comprehensive diagnostics for migraines, stroke recovery, epilepsy, and movement disorders.',
    baseFee: 195,
    isActive: true,
  },
  {
    id: 'dept_pediatrics',
    name: 'Pediatrics',
    hospital: "St. Claire Children's Care",
    headDoctor: 'Dr. Priya Nair',
    description: 'Well-child developmental visits, immunizations, adolescent medicine, and acute care.',
    baseFee: 140,
    isActive: true,
  },
  {
    id: 'dept_orthopedics',
    name: 'Orthopedics',
    hospital: 'Auvexa Orthopedic & Spine Pavilion',
    headDoctor: 'Dr. Andrew Bennett',
    description: 'Sports injury reconstruction, joint preservation, spine care, and surgical follow-up.',
    baseFee: 175,
    isActive: true,
  },
  {
    id: 'dept_dermatology',
    name: 'Dermatology',
    hospital: 'MediConnect Medical Center',
    headDoctor: 'Dr. Hannah Cho',
    description: 'Clinical dermatology, skin screenings, and chronic dermatologic therapy.',
    baseFee: 150,
    isActive: true,
  },
  {
    id: 'dept_internal',
    name: 'Internal Medicine',
    hospital: 'MediConnect Medical Center',
    headDoctor: 'Dr. Robert Castellanos',
    description: 'Primary adult care, metabolic health, hypertension management, and annual physicals.',
    baseFee: 130,
    isActive: true,
  },
];

export const INITIAL_DOCTORS: DoctorProfile[] = [
  {
    id: 'doc_simone_jenkins',
    name: 'Dr. Simone Jenkins',
    specialization: 'Cardiology',
    departmentId: 'dept_cardiology',
    hospital: 'Auvexa Heart & Vascular Center',
    qualifications: 'MD, FACC · Johns Hopkins School of Medicine',
    experienceYears: 14,
    consultationFee: 180,
    bio: 'Board-certified interventional and preventive cardiologist focused on hypertension, lipid optimization, and non-invasive cardiac imaging.',
    avatarUrl: '/src/assets/images/doctor_cardiology_elena_1796629795796.jpg',
    rating: 4.9,
    reviewCount: 218,
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    startHour: '09:00',
    endHour: '17:00',
    breakStart: '12:30',
    breakEnd: '13:30',
    slotDurationMin: 30,
    maxDailyCapacity: 14,
    blockedDates: [],
    isActive: true,
  },
  {
    id: 'doc_elias_thorne',
    name: 'Dr. Elias Thorne',
    specialization: 'Neurology',
    departmentId: 'dept_neurology',
    hospital: 'Metropolitan Neurosciences Institute',
    qualifications: 'MD, PhD · UCSF Neurology Fellowship',
    experienceYears: 17,
    consultationFee: 195,
    bio: 'Specialist in cerebrovascular neurology, chronic migraine therapies, and longitudinal neurocognitive evaluation.',
    avatarUrl: '/src/assets/images/doctor_neurology_marcus_1796629796823.jpg',
    rating: 4.9,
    reviewCount: 184,
    availableDays: ['Mon', 'Tue', 'Thu', 'Fri'],
    startHour: '09:00',
    endHour: '16:30',
    breakStart: '12:00',
    breakEnd: '13:00',
    slotDurationMin: 30,
    maxDailyCapacity: 12,
    blockedDates: [],
    isActive: true,
  },
  {
    id: 'doc_priya_nair',
    name: 'Dr. Priya Nair',
    specialization: 'Pediatrics',
    departmentId: 'dept_pediatrics',
    hospital: "St. Claire Children's Care",
    qualifications: 'MD, FAAP · Stanford Pediatrics Residency',
    experienceYears: 11,
    consultationFee: 140,
    bio: 'Dedicated pediatrician guiding families through early childhood development, preventive immunizations, and respiratory care.',
    avatarUrl: '/src/assets/images/doctor_pediatrics_priya_1796629797495.jpg',
    rating: 5.0,
    reviewCount: 276,
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    startHour: '08:30',
    endHour: '16:00',
    breakStart: '12:00',
    breakEnd: '13:00',
    slotDurationMin: 30,
    maxDailyCapacity: 16,
    blockedDates: [],
    isActive: true,
  },
  {
    id: 'doc_andrew_bennett',
    name: 'Dr. Andrew Bennett',
    specialization: 'Orthopedics',
    departmentId: 'dept_orthopedics',
    hospital: 'Auvexa Orthopedic & Spine Pavilion',
    qualifications: 'MD, FAAOS · Hospital for Special Surgery',
    experienceYears: 13,
    consultationFee: 175,
    bio: 'Orthopedic surgeon specializing in minimally invasive arthroscopy, sports medicine recovery, and joint mobility.',
    avatarUrl: '/src/assets/images/doctor_orthopedics_david_1796629797238.jpg',
    rating: 4.8,
    reviewCount: 162,
    availableDays: ['Tue', 'Wed', 'Thu', 'Fri'],
    startHour: '09:30',
    endHour: '17:00',
    breakStart: '13:00',
    breakEnd: '14:00',
    slotDurationMin: 30,
    maxDailyCapacity: 12,
    blockedDates: [],
    isActive: true,
  },
  {
    id: 'doc_hannah_cho',
    name: 'Dr. Hannah Cho',
    specialization: 'Dermatology',
    departmentId: 'dept_dermatology',
    hospital: 'MediConnect Medical Center',
    qualifications: 'MD, FAAD · Harvard Medical School',
    experienceYears: 9,
    consultationFee: 150,
    bio: 'Clinical dermatologist focusing on digital dermoscopy screenings, eczema care, and evidence-based skin therapeutics.',
    rating: 4.9,
    reviewCount: 145,
    availableDays: ['Mon', 'Wed', 'Thu', 'Fri'],
    startHour: '09:00',
    endHour: '16:30',
    breakStart: '12:30',
    breakEnd: '13:30',
    slotDurationMin: 30,
    maxDailyCapacity: 14,
    blockedDates: [],
    isActive: true,
  },
  {
    id: 'doc_robert_castellanos',
    name: 'Dr. Robert Castellanos',
    specialization: 'Internal Medicine',
    departmentId: 'dept_internal',
    hospital: 'MediConnect Medical Center',
    qualifications: 'MD, FACP · Columbia University Vagelos',
    experienceYears: 16,
    consultationFee: 130,
    bio: 'Primary care internist coordinating chronic disease prevention, metabolic screenings, and continuity of hospital care.',
    rating: 4.8,
    reviewCount: 204,
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    startHour: '08:00',
    endHour: '16:00',
    breakStart: '12:00',
    breakEnd: '13:00',
    slotDurationMin: 30,
    maxDailyCapacity: 16,
    blockedDates: [],
    isActive: true,
  },
];

export const PATIENT_TESTIMONIALS = [
  {
    name: 'claire_henderson',
    displayName: 'Claire Henderson',
    role: 'Cardiology Patient · San Francisco',
    outcome: 'Booked same-week cardiology follow-up and downloaded echocardiogram reports in 3 minutes.',
    quote:
      'Previously I waited days for faxed lab sheets and called multiple clinics to confirm times. With MediConnect I selected an open slot with Dr. Jenkins and had my updated prescription PDF ready before leaving the lobby.',
  },
  {
    name: 'david_okonkwo',
    displayName: 'David Okonkwo',
    role: 'Parent of Pediatric Patient · Oakland',
    outcome: 'Consolidated 4 pediatric immunization records into one shared family portal.',
    quote:
      'Dr. Nair’s clinic team sends visit summaries and dosage schedules straight to our MediConnect dashboard. Rescheduling when our travel plans shifted took two clicks with zero phone hold time.',
  },
  {
    name: 'miriam_alvarez',
    displayName: 'Miriam Alvarez',
    role: 'Orthopedic Rehabilitation Patient · San Jose',
    outcome: 'Cut post-op check-in prep time by 60% with uploaded MRI reports.',
    quote:
      'Uploading my radiology files prior to my orthopedic consultation meant Dr. Bennett reviewed the scans before I even walked in. Every visit note and prescription stays organized in one timeline.',
  },
];

export const LANDING_FAQS = [
  {
    question: 'How does MediConnect prevent double-booked appointment slots?',
    answer:
      'Every time slot is locked atomically in the database when a patient confirms a booking. Doctor availability rules—including consultation hours, break windows, daily capacity, and blocked dates—are enforced in real time.',
  },
  {
    question: 'Can I access and download my prescriptions and medical reports anytime?',
    answer:
      'Yes. All digital prescriptions and clinical visit summaries issued by your physician can be viewed inside your Patient Dashboard and exported as formatted PDF documents at any time.',
  },
  {
    question: 'How are patient records and medical reports protected?',
    answer:
      'MediConnect enforces strict role-based access control. Patients can view only their own medical history and uploaded files, physicians see clinical records for their assigned consultations, and every administrative action is logged in an immutable audit trail.',
  },
  {
    question: 'Can doctors manage their own schedules and issue digital prescriptions?',
    answer:
      'Yes. The dedicated Doctor Dashboard includes weekly availability configuration, break and holiday blocking, appointment approval workflows, patient history review, and instant digital prescription generation.',
  },
  {
    question: 'What controls do Hospital Administrators have?',
    answer:
      'Hospital administrators oversee department management, doctor onboarding and activation, hospital-wide appointment approvals, user role permissions, operational analytics exports, and system-wide notification and security policies.',
  },
];

export function buildSampleAppointments(patientUid: string, patientName: string): Appointment[] {
  const today = new Date();
  const fmt = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };
  return [
    {
      id: `appt_seed_1_${patientUid.slice(0, 6)}`,
      bookingCode: 'MC-2026-4108',
      slotKey: `doc_simone_jenkins_${fmt(2)}_1000`,
      patientUid,
      patientName,
      doctorId: 'doc_simone_jenkins',
      doctorName: 'Dr. Simone Jenkins',
      specialization: 'Cardiology',
      hospital: 'Auvexa Heart & Vascular Center',
      date: fmt(2),
      timeSlot: '10:00',
      type: 'In-Person',
      status: 'Confirmed',
      reason: 'Annual preventive cardiology review and blood pressure trend evaluation.',
      fee: 180,
    },
    {
      id: `appt_seed_2_${patientUid.slice(0, 6)}`,
      bookingCode: 'MC-2026-4192',
      slotKey: `doc_elias_thorne_${fmt(5)}_1430`,
      patientUid,
      patientName,
      doctorId: 'doc_elias_thorne',
      doctorName: 'Dr. Elias Thorne',
      specialization: 'Neurology',
      hospital: 'Metropolitan Neurosciences Institute',
      date: fmt(5),
      timeSlot: '14:30',
      type: 'Video Consultation',
      status: 'Pending',
      reason: 'Follow-up consultation on tension headache prevention plan.',
      fee: 195,
    },
    {
      id: `appt_seed_3_${patientUid.slice(0, 6)}`,
      bookingCode: 'MC-2026-3890',
      slotKey: `doc_robert_castellanos_${fmt(-12)}_0930`,
      patientUid,
      patientName,
      doctorId: 'doc_robert_castellanos',
      doctorName: 'Dr. Robert Castellanos',
      specialization: 'Internal Medicine',
      hospital: 'MediConnect Medical Center',
      date: fmt(-12),
      timeSlot: '09:30',
      type: 'In-Person',
      status: 'Completed',
      reason: 'Comprehensive metabolic panel review and annual wellness physical.',
      notes: 'Vitals stable. Continue regular exercise and repeat lipid panel in 6 months.',
      fee: 130,
    },
  ];
}

export function buildSampleMedicalRecords(patientUid: string, patientName: string): MedicalRecord[] {
  const today = new Date();
  const fmt = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };
  return [
    {
      id: `rec_seed_1_${patientUid.slice(0, 6)}`,
      patientUid,
      patientName,
      doctorId: 'doc_robert_castellanos',
      doctorName: 'Dr. Robert Castellanos',
      recordDate: fmt(-12),
      diagnosis: 'Essential Hypertension (Well Controlled)',
      allergies: 'Penicillin (mild rash)',
      conditions: 'Stage 1 Hypertension, Mild Seasonal Allergic Rhinitis',
      vitalsSummary: 'BP 118/76 mmHg · HR 68 bpm · SpO2 99% · BMI 23.4',
      clinicalNotes:
        'Patient reports consistent home blood pressure readings below 122/78 mmHg. Adherent to lifestyle sodium reduction and daily morning medication.',
    },
    {
      id: `rec_seed_2_${patientUid.slice(0, 6)}`,
      patientUid,
      patientName,
      doctorId: 'doc_simone_jenkins',
      doctorName: 'Dr. Simone Jenkins',
      recordDate: fmt(-45),
      diagnosis: 'Baseline Resting ECG — Normal Sinus Rhythm',
      allergies: 'Penicillin (mild rash)',
      conditions: 'Routine Preventive Screening',
      vitalsSummary: 'BP 120/78 mmHg · HR 66 bpm · LDL 94 mg/dL',
      clinicalNotes:
        '12-lead ECG demonstrates normal sinus rhythm with no ischemic ST-T changes. Continue annual preventive follow-up.',
    },
  ];
}

export function buildSamplePrescriptions(patientUid: string, patientName: string): Prescription[] {
  const today = new Date();
  const fmt = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };
  return [
    {
      id: `rx_seed_1_${patientUid.slice(0, 6)}`,
      patientUid,
      patientName,
      doctorId: 'doc_robert_castellanos',
      doctorName: 'Dr. Robert Castellanos',
      specialization: 'Internal Medicine',
      diagnosis: 'Essential Hypertension (Well Controlled)',
      medicationName: 'Lisinopril 10 mg Oral Tablet',
      dosage: '10 mg',
      frequency: 'Once daily (morning)',
      duration: '90 days',
      medications: [
        'Lisinopril 10 mg — Take 1 tablet by mouth every morning with water',
        'Vitamin D3 1000 IU — Take 1 softgel daily with breakfast',
      ],
      instructions:
        'Monitor home blood pressure 3 times weekly. Avoid potassium-based salt substitutes. Schedule routine metabolic panel prior to refill.',
      issuedDate: fmt(-12),
    },
  ];
}
