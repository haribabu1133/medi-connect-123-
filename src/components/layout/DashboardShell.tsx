import React, { useState } from 'react';
import {
  Bell,
  Building2,
  Calendar,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  FileText,
  FolderUp,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Search,
  Settings,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';

export interface NavItem {
  label: string;
  route: string;
  icon: React.ReactNode;
}

const PATIENT_NAV: NavItem[] = [
  { label: 'Overview', route: '/patient/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { label: 'Find Doctors', route: '/patient/doctors', icon: <Stethoscope className="w-4 h-4" /> },
  { label: 'Book Appointment', route: '/patient/book', icon: <Calendar className="w-4 h-4" /> },
  { label: 'My Appointments', route: '/patient/appointments', icon: <CalendarClock className="w-4 h-4" /> },
  { label: 'Medical Records', route: '/patient/records', icon: <ClipboardList className="w-4 h-4" /> },
  { label: 'Prescriptions', route: '/patient/prescriptions', icon: <Pill className="w-4 h-4" /> },
  { label: 'Medical Reports', route: '/patient/reports', icon: <FolderUp className="w-4 h-4" /> },
  { label: 'Profile & Security', route: '/patient/profile', icon: <User className="w-4 h-4" /> },
];

const DOCTOR_NAV: NavItem[] = [
  { label: 'Overview', route: '/doctor/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { label: 'Appointments', route: '/doctor/appointments', icon: <CalendarClock className="w-4 h-4" /> },
  { label: 'Availability', route: '/doctor/availability', icon: <Calendar className="w-4 h-4" /> },
  { label: 'Patients', route: '/doctor/patients', icon: <Users className="w-4 h-4" /> },
  { label: 'Prescriptions', route: '/doctor/prescriptions', icon: <Pill className="w-4 h-4" /> },
  { label: 'My Profile', route: '/doctor/profile', icon: <User className="w-4 h-4" /> },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Overview', route: '/admin/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { label: 'Patients', route: '/admin/patients', icon: <Users className="w-4 h-4" /> },
  { label: 'Doctors', route: '/admin/doctors', icon: <Stethoscope className="w-4 h-4" /> },
  { label: 'Appointments', route: '/admin/appointments', icon: <CalendarClock className="w-4 h-4" /> },
  { label: 'Departments', route: '/admin/departments', icon: <Building2 className="w-4 h-4" /> },
  { label: 'Analytics', route: '/admin/analytics', icon: <ClipboardList className="w-4 h-4" /> },
  { label: 'Settings & Access', route: '/admin/settings', icon: <Settings className="w-4 h-4" /> },
];

export function DashboardShell({
  currentRoute,
  onNavigate,
  breadcrumb,
  globalSearch,
  onGlobalSearchChange,
  children,
}: {
  currentRoute: string;
  onNavigate: (route: string) => void;
  breadcrumb: string;
  globalSearch?: string;
  onGlobalSearchChange?: (q: string) => void;
  children: React.ReactNode;
}) {
  const {
    profile,
    activePortal,
    notifications,
    unreadCount,
    markNotificationAsRead,
    logout,
  } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const navItems =
    activePortal === 'admin'
      ? ADMIN_NAV
      : activePortal === 'doctor'
      ? DOCTOR_NAV
      : PATIENT_NAV;

  const portalLabel =
    activePortal === 'admin'
      ? 'Hospital Administration'
      : activePortal === 'doctor'
      ? 'Physician Portal'
      : 'Patient Portal';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
          >
            <BrandLogo />
          </button>
        </div>

        <div className="px-4 py-4 border-b border-slate-100">
          <p className="text-xs font-medium text-[#64748B] px-2">{portalLabel}</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Portal Navigation">
          {navItems.map((item) => {
            const active =
              currentRoute === item.route ||
              (item.route !== '/' && currentRoute.startsWith(`${item.route}/`));
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2563EB]/10 text-[#2563EB]'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('/notifications')}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                currentRoute === '/notifications'
                  ? 'bg-[#2563EB]/10 text-[#2563EB]'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-3">
                <Bell className="w-4 h-4" />
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="text-xs font-mono tabular-nums font-semibold text-[#2563EB]">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              Public Website
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="text-xs text-[#64748B]">
            <p className="font-medium text-[#0F172A] truncate">{profile?.fullName || 'Account'}</p>
            <p className="truncate mt-0.5">{profile?.email}</p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <BrandLogo />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 text-[#64748B] hover:text-[#0F172A]"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = currentRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => {
                      onNavigate(item.route);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-[#2563EB]/10 text-[#2563EB]'
                        : 'text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  onNavigate('/notifications');
                  setMobileOpen(false);
                }}
                className="w-full flex items-center justify-between px-3 py-3 text-sm font-medium text-[#64748B] hover:bg-slate-50 rounded-lg"
              >
                <span className="flex items-center gap-3">
                  <Bell className="w-4 h-4" />
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#2563EB]">
                    {unreadCount}
                  </span>
                )}
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#64748B] hover:text-[#0F172A] rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#64748B] truncate">
                {portalLabel} <span aria-hidden="true">/</span>{' '}
                <span className="text-[#0F172A] font-medium">{breadcrumb}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {onGlobalSearchChange && (
              <div className="hidden md:flex items-center relative w-64">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={globalSearch || ''}
                  onChange={(e) => onGlobalSearchChange(e.target.value)}
                  placeholder="Search doctors, records, IDs..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
                />
              </div>
            )}

            {/* Notification Bell Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                className="relative p-2 text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50 rounded-lg transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#2563EB]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0F172A]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate('/notifications');
                      }}
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#64748B] text-center">No recent notifications.</p>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.isRead) markNotificationAsRead(n.id);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !n.isRead ? 'bg-[#2563EB]/[0.03]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#0F172A] truncate">{n.title}</p>
                            {!n.isRead && (
                              <span className="text-[11px] font-medium text-[#2563EB] shrink-0">New</span>
                            )}
                          </div>
                          <p className="text-xs text-[#64748B] mt-0.5 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Role Switcher Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <span className="w-7 h-7 rounded-md bg-[#2563EB] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {(profile?.fullName || 'U').slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:block text-left">
                  <span className="block text-xs font-semibold text-[#0F172A] max-w-[120px] truncate">
                    {profile?.fullName || 'Account'}
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-40 py-2">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-[#0F172A] truncate">
                      {profile?.fullName}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">{profile?.email}</p>
                    <p className="text-[11px] text-[#0D9488] font-medium mt-1 capitalize">
                      Role: {profile?.role || 'patient'}
                    </p>
                  </div>

                  <div className="px-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        if (activePortal === 'doctor') onNavigate('/doctor/profile');
                        else if (activePortal === 'admin') onNavigate('/admin/settings');
                        else onNavigate('/patient/profile');
                      }}
                      className="w-full flex items-center gap-2 px-2 py-2 text-xs text-[#0F172A] hover:bg-slate-50 rounded-md"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#64748B]" />
                      {activePortal === 'admin' ? 'Settings & Access' : 'Profile & Password'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setProfileMenuOpen(false);
                        await logout();
                        onNavigate('/');
                      }}
                      className="w-full flex items-center gap-2 px-2 py-2 text-xs text-[#DC2626] hover:bg-red-50 rounded-md"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
