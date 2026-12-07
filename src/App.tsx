import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ui/ToastContainer';
import { DashboardShell } from './components/layout/DashboardShell';
import { LandingPage } from './pages/LandingPage';
import { AuthPages } from './pages/AuthPages';
import { DoctorProfileView, FindDoctorsView } from './pages/DoctorsDirectoryPage';
import {
  BookAppointmentPage,
  MyAppointmentsPage,
  PatientOverviewPage,
} from './pages/patient/PatientPortalPages';
import {
  MedicalRecordsPage,
  MedicalReportsPage,
  PatientProfilePage,
  PrescriptionsPage,
} from './pages/patient/PatientClinicalPages';
import {
  DoctorAppointmentsPage,
  DoctorAvailabilityPage,
  DoctorOverviewPage,
  DoctorPatientsPage,
  DoctorPrescriptionsPage,
  DoctorProfilePage,
} from './pages/doctor/DoctorPortalPages';
import {
  AdminAppointmentsPage,
  AdminDoctorsPage,
  AdminOverviewPage,
  AdminPatientsPage,
} from './pages/admin/AdminPortalPages';
import {
  AdminAnalyticsPage,
  AdminDepartmentsPage,
  AdminSettingsPage,
  NotificationsCenterPage,
} from './pages/admin/AdminOperationsPages';
import {
  getSystemSettings,
  listAllAppointments,
  listAllUsers,
  listAppointmentsForDoctor,
  listAppointmentsForPatient,
  listAuditLogs,
  listCareRelationshipsForPatient,
  listDepartments,
  listDoctors,
  listDoctorsStrict,
  listMedicalRecordsForDoctor,
  listMedicalRecordsForPatient,
  listMedicalReportsByUploader,
  listMedicalReportsForDoctor,
  listMedicalReportsForPatient,
  listPrescriptionDraftsForDoctor,
  listPrescriptionsForDoctor,
  listPrescriptionsForPatient,
} from './services/firestoreService';
import { DEFAULT_SYSTEM_SETTINGS, INITIAL_DEPARTMENTS, INITIAL_DOCTORS } from './data/seedData';
import type {
  Appointment,
  AuditLogEntry,
  CareRelationship,
  Department,
  DoctorProfile,
  MedicalRecord,
  MedicalReport,
  Prescription,
  SystemSettings,
  UserProfile,
} from './types/mediconnect';

function parseHashRoute(): { path: string; query: URLSearchParams } {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = raw.split('?');
  return {
    path: pathPart || '/',
    query: new URLSearchParams(queryPart || ''),
  };
}

function MediConnectRouter() {
  const {
    firebaseUser,
    profile,
    activePortal,
    authReady,
    isAdminUser,
    isScheduleAuthorized,
    refreshNotifications,
  } = useAuth();

  const [routeState, setRouteState] = useState(parseHashRoute);
  const [globalSearch, setGlobalSearch] = useState('');

  // Public & Shared Directory
  const [doctors, setDoctors] = useState<DoctorProfile[]>(INITIAL_DOCTORS);
  const [departments, setDepartments] = useState<Department[]>(INITIAL_DEPARTMENTS);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);

  // Patient Data
  const [patientAppointments, setPatientAppointments] = useState<Appointment[]>([]);
  const [patientRecords, setPatientRecords] = useState<MedicalRecord[]>([]);
  const [patientPrescriptions, setPatientPrescriptions] = useState<Prescription[]>([]);
  const [patientReports, setPatientReports] = useState<MedicalReport[]>([]);
  const [patientCareRels, setPatientCareRels] = useState<CareRelationship[]>([]);

  // Doctor Data
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(INITIAL_DOCTORS[0].id);
  const [doctorAppointments, setDoctorAppointments] = useState<Appointment[]>([]);
  const [doctorRecords, setDoctorRecords] = useState<MedicalRecord[]>([]);
  const [doctorPrescriptions, setDoctorPrescriptions] = useState<Prescription[]>([]);
  const [doctorDrafts, setDoctorDrafts] = useState<Prescription[]>([]);
  const [doctorReports, setDoctorReports] = useState<MedicalReport[]>([]);

  // Admin Data
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminAppointments, setAdminAppointments] = useState<Appointment[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AuditLogEntry[]>([]);

  const [loadingData, setLoadingData] = useState(false);

  const navigate = useCallback((to: string) => {
    const normalized = to.startsWith('/') ? to : `/${to}`;
    window.location.hash = `#${normalized}`;
    setRouteState(parseHashRoute());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHash = () => setRouteState(parseHashRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Load public directory on startup
  const loadPublicDirectory = useCallback(async () => {
    const [docs, depts, sys] = await Promise.all([
      isAdminUser ? listDoctorsStrict(true).catch(() => INITIAL_DOCTORS) : listDoctors(false),
      listDepartments(isAdminUser),
      getSystemSettings(),
    ]);
    if (docs.length > 0) setDoctors(docs);
    if (depts.length > 0) setDepartments(depts);
    setSettings(sys);
  }, [isAdminUser]);

  useEffect(() => {
    loadPublicDirectory();
  }, [loadPublicDirectory]);

  const matchedDoctorByUid = useMemo(
    () => doctors.find((d) => d.uid && d.uid === firebaseUser?.uid),
    [doctors, firebaseUser?.uid]
  );
  const effectiveDoctorId = profile?.doctorId || matchedDoctorByUid?.id || '';
  const activeDoctor = useMemo(
    () => (effectiveDoctorId ? doctors.find((d) => d.id === effectiveDoctorId) : undefined),
    [doctors, effectiveDoctorId]
  );

  // Load role-scoped data
  const loadPortalData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingData(true);
    try {
      await loadPublicDirectory();
      if (activePortal === 'admin' && isAdminUser) {
        const [usersList, allAppts, logs] = await Promise.all([
          listAllUsers(),
          listAllAppointments(),
          listAuditLogs(),
        ]);
        setAdminUsers(usersList);
        setAdminAppointments(allAppts);
        setAdminAuditLogs(logs);
      } else if (activePortal === 'doctor' && profile?.role === 'doctor') {
        if (effectiveDoctorId) {
          const [appts, recs, rxs, drafts, reps] = await Promise.all([
            listAppointmentsForDoctor(effectiveDoctorId, firebaseUser.uid),
            listMedicalRecordsForDoctor(effectiveDoctorId),
            listPrescriptionsForDoctor(effectiveDoctorId),
            listPrescriptionDraftsForDoctor(effectiveDoctorId).catch(() => []),
            listMedicalReportsForDoctor(effectiveDoctorId).catch(() =>
              listMedicalReportsByUploader(firebaseUser.uid)
            ),
          ]);
          setDoctorAppointments(appts);
          setDoctorRecords(recs);
          setDoctorPrescriptions(rxs);
          setDoctorDrafts(drafts);
          setDoctorReports(reps);
        } else {
          setDoctorAppointments([]);
          setDoctorRecords([]);
          setDoctorPrescriptions([]);
          setDoctorDrafts([]);
          setDoctorReports([]);
        }
      } else if (activePortal === 'patient' && !isAdminUser && profile?.role !== 'doctor') {
        const [appts, recs, rxs, reps, rels] = await Promise.all([
          listAppointmentsForPatient(firebaseUser.uid),
          listMedicalRecordsForPatient(firebaseUser.uid),
          listPrescriptionsForPatient(firebaseUser.uid),
          listMedicalReportsForPatient(firebaseUser.uid),
          listCareRelationshipsForPatient(firebaseUser.uid).catch(() => []),
        ]);
        setPatientAppointments(appts);
        setPatientRecords(recs);
        setPatientPrescriptions(rxs);
        setPatientReports(reps);
        setPatientCareRels(rels);
      }
      await refreshNotifications();
    } catch (err) {
      console.error('Portal data load error:', err);
    } finally {
      setLoadingData(false);
    }
  }, [
    firebaseUser,
    activePortal,
    effectiveDoctorId,
    isAdminUser,
    profile?.role,
    loadPublicDirectory,
    refreshNotifications,
  ]);

  useEffect(() => {
    if (authReady && firebaseUser) {
      loadPortalData();
    }
  }, [authReady, firebaseUser, activePortal, effectiveDoctorId, loadPortalData]);

  // Search filter banner inside portal
  const searchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;
    const matchedDocs = doctors.filter(
      (d) => d.name.toLowerCase().includes(q) || d.specialization.toLowerCase().includes(q)
    );
    const poolAppts =
      activePortal === 'admin'
        ? adminAppointments
        : activePortal === 'doctor'
        ? doctorAppointments
        : patientAppointments;
    const matchedAppts = poolAppts.filter(
      (a) =>
        a.bookingCode.toLowerCase().includes(q) ||
        a.doctorName.toLowerCase().includes(q) ||
        a.patientName.toLowerCase().includes(q)
    );
    return { matchedDocs, matchedAppts };
  }, [globalSearch, doctors, activePortal, adminAppointments, doctorAppointments, patientAppointments]);

  const { path, query } = routeState;

  // Auth loading state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#64748B]">Loading MediConnect...</p>
        </div>
      </div>
    );
  }

  // Public Routes
  if (path === '/' || path === '') {
    return <LandingPage doctors={doctors} departments={departments} onNavigate={navigate} />;
  }

  if (path === '/login') {
    return <AuthPages initialMode="login" initialRole="patient" onNavigate={navigate} />;
  }
  if (path === '/login/doctor') {
    return <AuthPages initialMode="login" initialRole="doctor" onNavigate={navigate} />;
  }
  if (path === '/login/admin') {
    return <AuthPages initialMode="login" initialRole="admin" onNavigate={navigate} />;
  }
  if (path === '/register') {
    return <AuthPages initialMode="register" initialRole="patient" onNavigate={navigate} />;
  }
  if (path === '/forgot-password') {
    return <AuthPages initialMode="forgot" initialRole="patient" onNavigate={navigate} />;
  }

  if (path === '/doctors') {
    return (
      <FindDoctorsView
        doctors={doctors}
        initialSpec={query.get('spec') || ''}
        inPortal={false}
        onNavigate={navigate}
      />
    );
  }

  if (path.startsWith('/doctors/')) {
    const id = path.replace('/doctors/', '');
    const docMatch = doctors.find((d) => d.id === id);
    return <DoctorProfileView doctor={docMatch} inPortal={false} onNavigate={navigate} />;
  }

  // Protected Portal Guard
  if (!firebaseUser) {
    const intendedRole = path.startsWith('/admin')
      ? 'admin'
      : path.startsWith('/doctor')
      ? 'doctor'
      : 'patient';
    return <AuthPages initialMode="login" initialRole={intendedRole} onNavigate={navigate} />;
  }

  // Enforce Strict Single-Portal Separation for Admin, Doctor, and Patient Routes
  if ((path === '/admin' || path.startsWith('/admin/')) && !isAdminUser) {
    const fallbackRoute = profile?.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard';
    return (
      <DashboardShell
        currentRoute={path}
        onNavigate={navigate}
        breadcrumb="Access Restricted"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-lg mx-auto text-center">
          <h2 className="text-lg font-semibold text-[#0F172A]">Administrator Access Required</h2>
          <p className="text-sm text-[#64748B] mt-2 mb-5">
            Hospital administration controls are restricted to authorized administrator accounts.
          </p>
          <button
            type="button"
            onClick={() => navigate(fallbackRoute)}
            className="px-4 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-lg"
          >
            Return to Your Dashboard
          </button>
        </div>
      </DashboardShell>
    );
  }

  if ((path === '/doctor' || path.startsWith('/doctor/')) && (isAdminUser || profile?.role !== 'doctor')) {
    const fallbackRoute = isAdminUser ? '/admin/dashboard' : '/patient/dashboard';
    return (
      <DashboardShell
        currentRoute={path}
        onNavigate={navigate}
        breadcrumb="Access Restricted"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-lg mx-auto text-center">
          <h2 className="text-lg font-semibold text-[#0F172A]">
            {isAdminUser ? 'Admin Portal Scope' : 'Physician Account Required'}
          </h2>
          <p className="text-sm text-[#64748B] mt-2 mb-5">
            {isAdminUser
              ? 'Hospital Administrator accounts operate exclusively within the Admin Portal.'
              : 'This clinical workspace is restricted to verified hospital physicians.'}
          </p>
          <button
            type="button"
            onClick={() => navigate(fallbackRoute)}
            className="px-4 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-lg"
          >
            Return to Your Dashboard
          </button>
        </div>
      </DashboardShell>
    );
  }

  if ((path === '/patient' || path.startsWith('/patient/')) && (isAdminUser || profile?.role === 'doctor')) {
    const fallbackRoute = isAdminUser ? '/admin/dashboard' : '/doctor/dashboard';
    return (
      <DashboardShell
        currentRoute={path}
        onNavigate={navigate}
        breadcrumb="Access Restricted"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-lg mx-auto text-center">
          <h2 className="text-lg font-semibold text-[#0F172A]">
            {isAdminUser ? 'Admin Portal Scope' : 'Physician Account Scope'}
          </h2>
          <p className="text-sm text-[#64748B] mt-2 mb-5">
            {isAdminUser
              ? 'Hospital Administrator accounts have access only to the Admin Portal.'
              : 'Your account is assigned to the Physician Portal. Patient portal pages are separated for patient accounts.'}
          </p>
          <button
            type="button"
            onClick={() => navigate(fallbackRoute)}
            className="px-4 py-2 bg-[#2563EB] text-white text-sm font-semibold rounded-lg"
          >
            {isAdminUser ? 'Go to Admin Dashboard' : 'Go to Physician Dashboard'}
          </button>
        </div>
      </DashboardShell>
    );
  }

  // Breadcrumb map
  const breadcrumbMap: Record<string, string> = {
    '/patient/dashboard': 'Overview',
    '/patient/doctors': 'Find Doctors',
    '/patient/book': 'Book Appointment',
    '/patient/appointments': 'My Appointments',
    '/patient/records': 'Medical Records',
    '/patient/prescriptions': 'Prescriptions',
    '/patient/reports': 'Medical Reports',
    '/patient/profile': 'Profile & Security',
    '/doctor/dashboard': 'Overview',
    '/doctor/appointments': 'Appointment Management',
    '/doctor/availability': 'Availability & Hours',
    '/doctor/patients': 'Patient Management',
    '/doctor/prescriptions': 'Create Prescription',
    '/doctor/profile': 'My Profile',
    '/admin/dashboard': 'Overview',
    '/admin/patients': 'Patient Management',
    '/admin/doctors': 'Doctor Management',
    '/admin/appointments': 'Appointment Management',
    '/admin/departments': 'Departments & Specialties',
    '/admin/analytics': 'Reports & Analytics',
    '/admin/settings': 'Settings & Access Control',
    '/notifications': 'Notification Center',
  };

  const breadcrumb =
    breadcrumbMap[path] ||
    (path.startsWith('/patient/book/') ? 'Book Appointment' : 'Workspace');

  const renderPortalPage = () => {
    if (path === '/notifications') {
      return <NotificationsCenterPage />;
    }

    // Patient Routes
    if (path === '/patient/dashboard') {
      return (
        <PatientOverviewPage
          appointments={patientAppointments}
          prescriptions={patientPrescriptions}
          records={patientRecords}
          doctors={doctors}
          loading={loadingData}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/patient/doctors') {
      return <FindDoctorsView doctors={doctors} inPortal onNavigate={navigate} />;
    }
    if (path === '/patient/book' || path.startsWith('/patient/book/')) {
      const docId = path.startsWith('/patient/book/')
        ? path.replace('/patient/book/', '')
        : undefined;
      return (
        <BookAppointmentPage
          doctors={doctors}
          initialDoctorId={docId}
          initialDate={query.get('date') || undefined}
          onAppointmentCreated={(appt) => {
            setPatientAppointments((prev) => [appt, ...prev]);
            loadPortalData();
          }}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/patient/appointments') {
      return (
        <MyAppointmentsPage
          appointments={patientAppointments}
          doctors={doctors}
          loading={loadingData}
          onReload={loadPortalData}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/patient/records') {
      return (
        <MedicalRecordsPage
          records={patientRecords}
          reports={patientReports}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/patient/prescriptions') {
      return <PrescriptionsPage prescriptions={patientPrescriptions} />;
    }
    if (path === '/patient/reports') {
      return (
        <MedicalReportsPage
          reports={patientReports}
          authorizedDoctorIds={patientCareRels.map((r) => r.doctorId)}
          onReload={loadPortalData}
        />
      );
    }
    if (path === '/patient/profile') {
      return <PatientProfilePage />;
    }

    // Doctor Routes
    if (path === '/doctor/dashboard') {
      return (
        <DoctorOverviewPage
          activeDoctor={activeDoctor}
          allDoctors={doctors}
          onSelectDoctorId={setSelectedDoctorId}
          appointments={doctorAppointments}
          onReload={loadPortalData}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/doctor/appointments') {
      return (
        <DoctorAppointmentsPage
          activeDoctor={activeDoctor}
          appointments={doctorAppointments}
          onReload={loadPortalData}
        />
      );
    }
    if (path === '/doctor/availability') {
      return <DoctorAvailabilityPage activeDoctor={activeDoctor} onReload={loadPortalData} />;
    }
    if (path === '/doctor/patients') {
      return (
        <DoctorPatientsPage
          activeDoctor={activeDoctor}
          appointments={doctorAppointments}
          records={doctorRecords}
          prescriptions={doctorPrescriptions}
          reports={doctorReports}
          onReload={loadPortalData}
        />
      );
    }
    if (path === '/doctor/prescriptions') {
      return (
        <DoctorPrescriptionsPage
          activeDoctor={activeDoctor}
          appointments={doctorAppointments}
          prescriptions={doctorPrescriptions}
          drafts={doctorDrafts}
          onReload={loadPortalData}
        />
      );
    }
    if (path === '/doctor/profile') {
      return <DoctorProfilePage activeDoctor={activeDoctor} onReload={loadPortalData} />;
    }

    // Admin Routes
    if (path === '/admin/dashboard') {
      return (
        <AdminOverviewPage
          users={adminUsers}
          doctors={doctors}
          appointments={adminAppointments}
          departments={departments}
          auditLogs={adminAuditLogs}
          onReload={loadPortalData}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/admin/patients') {
      return (
        <AdminPatientsPage
          users={adminUsers}
          doctors={doctors}
          onReload={loadPortalData}
        />
      );
    }
    if (path === '/admin/doctors') {
      return (
        <AdminDoctorsPage
          doctors={doctors}
          departments={departments}
          isScheduleAuthorized={isScheduleAuthorized}
          onReload={loadPortalData}
        />
      );
    }
    if (path === '/admin/appointments') {
      return (
        <AdminAppointmentsPage
          appointments={adminAppointments}
          doctors={doctors}
          users={adminUsers}
          onReload={loadPortalData}
        />
      );
    }
    if (path === '/admin/departments') {
      return <AdminDepartmentsPage departments={departments} onReload={loadPortalData} />;
    }
    if (path === '/admin/analytics') {
      return (
        <AdminAnalyticsPage
          users={adminUsers}
          doctors={doctors}
          appointments={adminAppointments}
          departments={departments}
          settings={settings}
        />
      );
    }
    if (path === '/admin/settings') {
      return (
        <AdminSettingsPage
          settings={settings}
          users={adminUsers}
          doctors={doctors}
          auditLogs={adminAuditLogs}
          onReload={loadPortalData}
        />
      );
    }

    // Default fallback based on active portal
    if (activePortal === 'admin' && isAdminUser) {
      return (
        <AdminOverviewPage
          users={adminUsers}
          doctors={doctors}
          appointments={adminAppointments}
          departments={departments}
          auditLogs={adminAuditLogs}
          onReload={loadPortalData}
          onNavigate={navigate}
        />
      );
    }
    if (activePortal === 'doctor' && profile?.role === 'doctor') {
      return (
        <DoctorOverviewPage
          activeDoctor={activeDoctor}
          allDoctors={doctors}
          onSelectDoctorId={setSelectedDoctorId}
          appointments={doctorAppointments}
          onReload={loadPortalData}
          onNavigate={navigate}
        />
      );
    }
    return (
      <PatientOverviewPage
        appointments={patientAppointments}
        prescriptions={patientPrescriptions}
        records={patientRecords}
        doctors={doctors}
        loading={loadingData}
        onNavigate={navigate}
      />
    );
  };

  return (
    <DashboardShell
      currentRoute={path}
      onNavigate={(to) => {
        setGlobalSearch('');
        navigate(to);
      }}
      breadcrumb={breadcrumb}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
    >
      {searchMatches && (
        <div className="mb-6 bg-white border border-[#2563EB]/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#2563EB]">
              Global Search Results for “{globalSearch}”
            </p>
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              className="text-xs text-[#64748B] hover:text-[#0F172A]"
            >
              Clear
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-semibold text-[#0F172A] mb-1.5">
                Specialists ({searchMatches.matchedDocs.length})
              </p>
              {searchMatches.matchedDocs.slice(0, 3).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setGlobalSearch('');
                    navigate(
                      activePortal === 'admin'
                        ? '/admin/doctors'
                        : activePortal === 'doctor'
                        ? `/doctors/${d.id}`
                        : `/patient/book/${d.id}`
                    );
                  }}
                  className="block w-full text-left py-1.5 px-2 rounded hover:bg-slate-50 text-[#0F172A]"
                >
                  {d.name} · <span className="text-[#0D9488]">{d.specialization}</span>
                </button>
              ))}
            </div>
            <div>
              <p className="font-semibold text-[#0F172A] mb-1.5">
                Appointments ({searchMatches.matchedAppts.length})
              </p>
              {searchMatches.matchedAppts.slice(0, 3).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setGlobalSearch('');
                    navigate(
                      activePortal === 'admin'
                        ? '/admin/appointments'
                        : activePortal === 'doctor'
                        ? '/doctor/appointments'
                        : '/patient/appointments'
                    );
                  }}
                  className="block w-full text-left py-1.5 px-2 rounded hover:bg-slate-50 text-[#0F172A] font-mono"
                >
                  {a.bookingCode} · {a.patientName} ({a.date})
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {renderPortalPage()}
    </DashboardShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MediConnectRouter />
        <ToastContainer />
      </AuthProvider>
    </ErrorBoundary>
  );
}
