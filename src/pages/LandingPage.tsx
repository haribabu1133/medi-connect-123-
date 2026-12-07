import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  Clock,
  FileText,
  Mail,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  FACILITY_LAB_IMAGE_URL,
  HERO_IMAGE_URL,
  LANDING_FAQS,
  PATIENT_TESTIMONIALS,
} from '../data/seedData';
import type { Department, DoctorProfile } from '../types/mediconnect';
import { submitContactInquiry } from '../services/firestoreService';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/ui/BrandLogo';
import { DoctorAvatar } from '../components/DoctorAvatar';

export function LandingPage({
  doctors,
  departments,
  onNavigate,
}: {
  doctors: DoctorProfile[];
  departments: Department[];
  onNavigate: (route: string) => void;
}) {
  const { firebaseUser, activePortal, pushToast } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [submittingContact, setSubmittingContact] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const portalRoute =
    activePortal === 'admin'
      ? '/admin/dashboard'
      : activePortal === 'doctor'
      ? '/doctor/dashboard'
      : '/patient/dashboard';

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      pushToast({
        type: 'error',
        title: 'Missing fields',
        description: 'Please enter your name, email address, and inquiry message.',
      });
      return;
    }
    setSubmittingContact(true);
    try {
      await submitContactInquiry({
        name: contactForm.name,
        email: contactForm.email,
        subject: contactForm.subject || 'General Hospital Inquiry',
        message: contactForm.message,
      });
      setContactSubmitted(true);
      setContactForm({ name: '', email: '', subject: '', message: '' });
      pushToast({
        type: 'success',
        title: 'Inquiry sent',
        description: 'Our hospital coordination team will respond within one business day.',
      });
    } catch {
      pushToast({
        type: 'error',
        title: 'Unable to send inquiry',
        description: 'Please check your input and try again.',
      });
    } finally {
      setSubmittingContact(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar Contract: [Brand] — [4-5 nav links] — [1 primary action] */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => scrollToSection('hero')}
            className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
          >
            <BrandLogo />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#64748B]" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('services')}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/doctors')}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Find Doctors
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(firebaseUser ? portalRoute : '/login')}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] text-white text-sm font-medium rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              {firebaseUser
                ? activePortal === 'admin'
                  ? 'Admin Portal'
                  : activePortal === 'doctor'
                  ? 'Doctor Dashboard'
                  : 'Patient Portal'
                : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-[#64748B] hover:text-[#0F172A] rounded-lg"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="block w-full text-left py-2.5 px-3 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-slate-50"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('services')}
              className="block w-full text-left py-2.5 px-3 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-slate-50"
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('/doctors');
              }}
              className="block w-full text-left py-2.5 px-3 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-slate-50"
            >
              Find Doctors
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className="block w-full text-left py-2.5 px-3 text-sm font-medium text-[#0F172A] rounded-lg hover:bg-slate-50"
            >
              Contact
            </button>
            <div className="pt-2 border-t border-slate-100 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(firebaseUser ? portalRoute : '/login');
                }}
                className="flex-1 py-2.5 px-4 bg-[#2563EB] text-white text-sm font-medium rounded-lg"
              >
                {firebaseUser ? 'Open Portal' : 'Sign In'}
              </button>
              {!firebaseUser && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('/register');
                  }}
                  className="flex-1 py-2.5 px-4 border border-slate-200 text-[#0F172A] text-sm font-medium rounded-lg"
                >
                  Register
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="hero" className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#0D9488] mb-3 tracking-wide">
                Auvexa Technologies · Smart Hospital & Patient Platform
              </p>
              <h1
                className="font-display font-bold text-[#0F172A] tracking-tight leading-[1.1] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Your Healthcare, Connected in One Place.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#64748B] leading-relaxed max-w-xl">
                Book appointments, connect with doctors, manage prescriptions, and access your medical records securely.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      firebaseUser
                        ? activePortal === 'admin'
                          ? '/admin/appointments'
                          : activePortal === 'doctor'
                          ? '/doctor/appointments'
                          : '/patient/book'
                        : '/login'
                    )
                  }
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
                >
                  {firebaseUser && activePortal === 'doctor'
                    ? 'Open Doctor Schedule'
                    : firebaseUser && activePortal === 'admin'
                    ? 'Manage Appointments'
                    : 'Book an Appointment'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/doctors')}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-[#0F172A] text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Doctors
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#64748B]">
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="font-medium text-[#2563EB] hover:underline"
                >
                  Register as a Patient
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/login/doctor')}
                  className="hover:text-[#0F172A] transition-colors"
                >
                  Doctor Portal
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/login/admin')}
                  className="hover:text-[#0F172A] transition-colors"
                >
                  Hospital Admin
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={HERO_IMAGE_URL}
                  alt="Physician consulting with a patient inside a bright modern MediConnect hospital atrium"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-column full-width metrics strip below hero */}
          <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tabular-nums">
                120+
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                Board-certified specialists across partner clinics
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tabular-nums">
                {departments.length || 6}
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                Integrated hospital clinical departments
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-display font-bold text-[#0D9488] tabular-nums">
                Zero
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                Double-booked slots with atomic schedule locks
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tabular-nums">
                24/7
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                Access to prescriptions and medical reports
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How MediConnect Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-[#2563EB] mb-2">Care Workflow</p>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tracking-tight text-balance">
            How MediConnect Works
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] mt-3">
            From specialist discovery to digital prescriptions, every step syncs across patient, physician, and hospital operations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01. Find a Specialist',
              desc: 'Filter physicians by specialty, hospital location, experience, and transparent consultation fees.',
            },
            {
              step: '02. Pick a Live Slot',
              desc: 'View real-time consultation windows governed by each physician’s availability and break schedule.',
            },
            {
              step: '03. Confirm & Consult',
              desc: 'Receive an instant booking confirmation code for either In-Person or Video Consultation.',
            },
            {
              step: '04. Access Records & Rx',
              desc: 'Download digital prescriptions as PDF and upload or retrieve lab reports anytime.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <h3 className="text-base font-semibold text-[#0F172A] mb-2">{item.step}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Our Healthcare Services (Asymmetric Bento Grid) */}
      <section id="services" className="bg-white border-y border-slate-200 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#0D9488] mb-2">Clinical Specialties</p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tracking-tight text-balance">
                Our Healthcare Services
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/doctors')}
              className="text-sm font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              Browse all specialists
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#F8FAFC] border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                <img
                  src={FACILITY_LAB_IMAGE_URL}
                  alt="MediConnect diagnostic imaging and clinical coordination suite"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-[#0F172A]">
                    Integrated Diagnostics & Digital Charting
                  </h3>
                  <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
                    Lab panels, radiology reports, allergies, and clinical notes stay linked directly to your longitudinal patient profile.
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-[#64748B]">
                  <span>PDF & Image Uploads</span>
                  <span className="font-mono tabular-nums text-[#0F172A] font-medium">Instant Access</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {departments.slice(0, 4).map((dept) => (
                <div
                  key={dept.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] mb-2">
                      <span className="truncate">{dept.hospital}</span>
                      <span className="font-mono tabular-nums text-[#0F172A] font-medium shrink-0">
                        From ${dept.baseFee}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#0F172A]">{dept.name}</h3>
                    <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
                      {dept.description}
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-[#64748B]">Lead: {dept.headDoctor || 'Senior Staff'}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/doctors?spec=${encodeURIComponent(dept.name)}`)}
                      className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                    >
                      View Doctors
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Doctors */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-[#2563EB] mb-2">Medical Staff</p>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tracking-tight text-balance">
              Featured Doctors
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/doctors')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
          >
            Find all doctors
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {doctors.slice(0, 4).map((doc) => (
            <div
              key={doc.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start gap-4">
                  <DoctorAvatar name={doc.name} avatarUrl={doc.avatarUrl} size="lg" />
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-[#0F172A] truncate">{doc.name}</h3>
                    <p className="text-xs font-medium text-[#0D9488] mt-0.5">{doc.specialization}</p>
                    <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                      {doc.experienceYears} yrs exp · ${doc.consultationFee}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[#64748B] mt-4 line-clamp-2 leading-relaxed">
                  {doc.qualifications}
                </p>
                <p className="text-xs text-[#64748B] mt-1.5 truncate">{doc.hospital}</p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate(`/doctors/${doc.id}`)}
                  className="flex-1 py-2 px-3 text-xs font-medium text-[#0F172A] border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      firebaseUser
                        ? activePortal === 'admin'
                          ? '/admin/appointments'
                          : activePortal === 'doctor'
                          ? `/doctors/${doc.id}`
                          : `/patient/book/${doc.id}`
                        : '/login'
                    )
                  }
                  className="flex-1 py-2 px-3 text-xs font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                >
                  {firebaseUser && activePortal === 'doctor'
                    ? 'View Details'
                    : firebaseUser && activePortal === 'admin'
                    ? 'Schedule'
                    : 'Book Visit'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose MediConnect & Testimonials (Claim-to-Proof Adjacent) */}
      <section id="about" className="bg-white border-y border-slate-200 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#0D9488] mb-2">About MediConnect & Auvexa Technologies</p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tracking-tight text-balance">
                Why Choose MediConnect
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] mt-4 leading-relaxed">
                Developed by Auvexa Technologies, MediConnect replaces fragmented phone scheduling, paper prescriptions, and scattered lab folders with one role-verified clinical hub.
              </p>

              <div className="mt-8 space-y-5">
                {[
                  {
                    icon: <Calendar className="w-5 h-5 text-[#2563EB]" />,
                    title: 'Real-Time Slot Integrity',
                    text: 'Availability windows and break blocks sync directly from physician schedules with atomic slot locks.',
                  },
                  {
                    icon: <FileText className="w-5 h-5 text-[#0D9488]" />,
                    title: 'Instant PDF Prescriptions & Records',
                    text: 'Every issued prescription and consultation summary can be exported as a formatted clinical PDF.',
                  },
                  {
                    icon: <ShieldCheck className="w-5 h-5 text-[#2563EB]" />,
                    title: 'Role-Based Access & Audit Trail',
                    text: 'Strict permission boundaries separate patient, physician, and administrator workflows.',
                  },
                ].map((feature) => (
                  <div key={feature.title} className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-center shrink-0">
                      {feature.icon}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F172A]">{feature.title}</h3>
                      <p className="text-xs sm:text-sm text-[#64748B] mt-1 leading-relaxed">
                        {feature.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-medium text-[#64748B]">Patient Outcomes</p>
              {PATIENT_TESTIMONIALS.map((t) => (
                <div
                  key={t.name}
                  className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6"
                >
                  <p className="text-xs font-semibold text-[#0D9488] mb-2">{t.outcome}</p>
                  <p className="text-sm text-[#0F172A] leading-relaxed">“{t.quote}”</p>
                  <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-[#64748B]">
                    <span className="font-semibold text-[#0F172A]">{t.displayName}</span>
                    <span>{t.role}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="text-center mb-10">
          <p className="text-xs font-medium text-[#2563EB] mb-2">Support & Clarity</p>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden">
          {LANDING_FAQS.map((faq, idx) => {
            const open = openFaq === idx;
            return (
              <div key={faq.question}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                  aria-expanded={open}
                >
                  <span className="text-sm font-semibold text-[#0F172A]">{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <div className="px-6 pb-5 text-sm text-[#64748B] leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact Information & Form */}
      <section id="contact" className="bg-white border-t border-slate-200 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#2563EB] mb-2">Contact Information</p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0F172A] tracking-tight">
                Reach MediConnect Care Coordination
              </h2>
              <p className="text-sm text-[#64748B] mt-3 leading-relaxed">
                Have questions about hospital onboarding, patient accounts, or specialist scheduling? Send us a message directly.
              </p>

              <div className="mt-8 space-y-4 text-sm text-[#0F172A]">
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span>450 Meridian Health Plaza, Suite 300, San Francisco, CA</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span className="font-mono tabular-nums">+1 (800) 555-0194</span>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span>care@mediconnect.auvexa.tech</span>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-[#0D9488] shrink-0" />
                  <span>Mon–Sat · 08:00 AM – 07:00 PM PT</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <form
                onSubmit={handleContactSubmit}
                className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4"
              >
                {contactSubmitted && (
                  <div className="p-3.5 rounded-lg bg-[#16A34A]/10 text-[#16A34A] text-sm font-medium flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 shrink-0" />
                    Inquiry received. Thank you for contacting MediConnect.
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={contactForm.name}
                      onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Jordan Taylor"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={contactForm.email}
                      onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="jordan@example.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={contactForm.subject}
                    onChange={(e) => setContactForm((p) => ({ ...p, subject: e.target.value }))}
                    placeholder="Appointment scheduling or clinic onboarding"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                    Message
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={contactForm.message}
                    onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                    placeholder="How can our clinical support team assist you?"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingContact}
                  className="px-5 py-2.5 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
                >
                  {submittingContact ? 'Sending...' : 'Send Inquiry'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0F172A] text-slate-300 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                <Stethoscope className="w-5 h-5 text-[#2563EB]" />
                <span className="font-display font-bold text-lg text-white">MediConnect</span>
              </div>
              <p className="text-sm text-slate-400 mt-3 max-w-md">
                Connecting Care. Simplifying Healthcare. Built by Auvexa Technologies for patients, physicians, and hospital administrators.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-white mb-3">Platform</p>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button type="button" onClick={() => onNavigate('/doctors')} className="hover:text-white">
                    Find Doctors
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('/register')} className="hover:text-white">
                    Patient Registration
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('/forgot-password')} className="hover:text-white">
                    Reset Password
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-white mb-3">Role Portals</p>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <button type="button" onClick={() => onNavigate('/login')} className="hover:text-white">
                    Patient Login
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('/login/doctor')} className="hover:text-white">
                    Doctor Login
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('/login/admin')} className="hover:text-white">
                    Admin Login
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} MediConnect · Auvexa Technologies. All rights reserved.</p>
            <p>Connecting Care. Simplifying Healthcare.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
