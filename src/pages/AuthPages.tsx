import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/mediconnect';
import { BrandLogo } from '../components/ui/BrandLogo';

type AuthMode = 'login' | 'register' | 'forgot' | 'sent';

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');

  // Handle structured FirestoreErrorInfo JSON errors cleanly
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Account setup could not complete database verification. Please sign in again or contact your hospital administrator.';
        }
        return parsed.error;
      }
    } catch {
      // fall through
    }
  }

  if (raw.includes('auth/popup-blocked')) {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and click "Continue with Google" again.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google Sign-In popup was closed before finishing. Click "Continue with Google" when ready to sign in.';
  }
  if (raw.includes('auth/cancelled-popup-request')) {
    return 'A previous sign-in popup was already open. Please use the active Google Sign-In window.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return `This preview domain (${window.location.hostname}) is not yet added to Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (raw.includes('auth/account-exists-with-different-credential')) {
    return 'An account already exists with this email using another sign-in method. Try signing in with Email/Password instead.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console → Authentication → Sign-in method. Use "Continue with Google" above for instant access.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Invalid email address or password. Please check your credentials and try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network connection error while contacting authentication servers. Please verify your internet connection.';
  }
  return raw || 'Authentication could not be completed. Please try again.';
}

export function AuthPages({
  initialMode = 'login',
  initialRole = 'patient',
  onNavigate,
}: {
  initialMode?: AuthMode;
  initialRole?: UserRole;
  onNavigate: (route: string) => void;
}) {
  const {
    firebaseUser,
    profile,
    activePortal,
    signInWithGoogle,
    signInWithEmail,
    registerPatient,
    requestPasswordReset,
    logout,
    pushToast,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [roleTab, setRoleTab] = useState<UserRole>(initialRole);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Registration form
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    gender: 'Prefer not to say',
    bloodGroup: 'O+',
    emergencyContactName: '',
    emergencyContactPhone: '',
    password: '',
    confirmPassword: '',
  });

  // Reset Password
  const [resetEmail, setResetEmail] = useState('');

  const redirectByRole = (role: UserRole) => {
    if (role === 'admin') onNavigate('/admin/dashboard');
    else if (role === 'doctor') onNavigate('/doctor/dashboard');
    else onNavigate('/patient/dashboard');
  };

  const handleGoogleAuth = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      const assignedPortal = await signInWithGoogle(roleTab);
      pushToast({
        type: 'success',
        title: 'Signed in to MediConnect',
        description:
          assignedPortal !== roleTab
            ? `Signed in with your verified ${assignedPortal} permissions.`
            : `Redirected to your ${assignedPortal} workspace.`,
      });
      redirectByRole(assignedPortal);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      const assignedPortal = await signInWithEmail(email.trim(), password, roleTab);
      pushToast({
        type: 'success',
        title: 'Welcome back',
        description:
          assignedPortal !== roleTab
            ? `Redirected to your verified ${assignedPortal} dashboard.`
            : `Loaded ${assignedPortal} dashboard.`,
      });
      redirectByRole(assignedPortal);
    } catch (err: unknown) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (regForm.fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (regForm.password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (regForm.password !== regForm.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await registerPatient({
        email: regForm.email.trim(),
        password: regForm.password,
        fullName: regForm.fullName.trim(),
        phone: regForm.phone.trim(),
        dateOfBirth: regForm.dateOfBirth,
        gender: regForm.gender,
        bloodGroup: regForm.bloodGroup,
        emergencyContactName: regForm.emergencyContactName.trim(),
        emergencyContactPhone: regForm.emergencyContactPhone.trim(),
      });
      pushToast({
        type: 'success',
        title: 'Patient account created',
        description: 'Verification email sent. Redirecting to your Patient Dashboard.',
      });
      onNavigate('/patient/dashboard');
    } catch (err: unknown) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      await requestPasswordReset(resetEmail.trim());
      setInfoMsg(
        `A password reset link has been sent to ${resetEmail.trim()}. Follow the link in your email inbox (or spam folder) to choose a new password.`
      );
      setMode('sent');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-3 focus:outline-none"
        >
          <BrandLogo />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-xl w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {/* Active Session Notice */}
          {firebaseUser && (
            <div className="mb-6 p-4 rounded-xl bg-[#2563EB]/[0.05] border border-[#2563EB]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#2563EB]">Active Session Detected</p>
                <p className="text-xs text-[#0F172A] truncate mt-0.5">
                  Signed in as {profile?.fullName || firebaseUser.email}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => redirectByRole(activePortal)}
                  className="px-3 py-1.5 bg-[#2563EB] text-white text-xs font-semibold rounded-lg hover:bg-[#1D4ED8]"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="px-3 py-1.5 border border-slate-200 bg-white text-xs font-medium text-[#64748B] rounded-lg hover:text-[#0F172A]"
                >
                  Switch Account
                </button>
              </div>
            </div>
          )}

          {/* Mode Tabs */}
          {(mode === 'login' || mode === 'register') && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setRoleTab('patient');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Patient Registration
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-[#DC2626]"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="mb-5 p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-xs sm:text-sm text-[#2563EB]">
              {infoMsg}
            </div>
          )}

          {/* LOGIN VIEW */}
          {mode === 'login' && (
            <div>
              <h1 className="text-xl sm:text-2xl font-display font-bold text-[#0F172A]">
                {roleTab === 'admin'
                  ? 'Hospital Administrator Sign In'
                  : roleTab === 'doctor'
                  ? 'Physician Portal Sign In'
                  : 'Patient Portal Sign In'}
              </h1>
              <p className="text-sm text-[#64748B] mt-1 mb-5">
                Select your role portal and sign in securely to MediConnect.
              </p>

              {/* Role Portal Selector */}
              <div className="grid grid-cols-3 gap-2 mb-6">
                {(
                  [
                    { id: 'patient', label: 'Patient', icon: <User className="w-4 h-4" /> },
                    { id: 'doctor', label: 'Doctor', icon: <Stethoscope className="w-4 h-4" /> },
                    {
                      id: 'admin',
                      label: 'Hospital Admin',
                      icon: <ShieldCheck className="w-4 h-4" />,
                    },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRoleTab(r.id)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      roleTab === r.id
                        ? 'border-[#2563EB] bg-[#2563EB]/5 text-[#2563EB]'
                        : 'border-slate-200 text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {r.icon}
                    {r.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleAuth}
                className="w-full py-2.5 px-4 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5"
              >
                <svg className="w-4 h-4 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {loading ? 'Signing in...' : 'Continue with Google'}
              </button>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-[#64748B]">or sign in with email</span>
                </div>
              </div>

              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@hospital.org"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-[#0F172A]">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg('');
                      }}
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
                >
                  {loading ? 'Verifying...' : 'Sign In'}
                </button>
              </form>
            </div>
          )}

          {/* REGISTRATION VIEW */}
          {mode === 'register' && (
            <div>
              <h1 className="text-xl sm:text-2xl font-display font-bold text-[#0F172A]">
                Create Patient Account
              </h1>
              <p className="text-sm text-[#64748B] mt-1 mb-5">
                Register to book specialists, access digital prescriptions, and store your medical reports.
              </p>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleAuth}
                className="w-full py-2.5 px-4 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors mb-5"
              >
                {loading ? 'Connecting Google...' : 'Register Instantly with Google'}
              </button>

              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={regForm.fullName}
                      onChange={(e) => setRegForm((p) => ({ ...p, fullName: e.target.value }))}
                      placeholder="Elena Rostova"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={regForm.email}
                      onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="elena@example.com"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">Phone</label>
                    <input
                      type="tel"
                      required
                      value={regForm.phone}
                      onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+1 415 555 0120"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={regForm.dateOfBirth}
                      onChange={(e) => setRegForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">
                      Blood Group
                    </label>
                    <select
                      value={regForm.bloodGroup}
                      onChange={(e) => setRegForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#2563EB]"
                    >
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">
                      Emergency Contact Name
                    </label>
                    <input
                      type="text"
                      value={regForm.emergencyContactName}
                      onChange={(e) =>
                        setRegForm((p) => ({ ...p, emergencyContactName: e.target.value }))
                      }
                      placeholder="Marcus Rostov"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">
                      Emergency Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={regForm.emergencyContactPhone}
                      onChange={(e) =>
                        setRegForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))
                      }
                      placeholder="+1 415 555 0199"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={regForm.password}
                      onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      value={regForm.confirmPassword}
                      onChange={(e) =>
                        setRegForm((p) => ({ ...p, confirmPassword: e.target.value }))
                      }
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#0F172A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
                >
                  {loading ? 'Creating account...' : 'Create Patient Account'}
                </button>
              </form>
            </div>
          )}

          {/* FORGOT PASSWORD */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div className="flex items-center gap-2 text-[#2563EB]">
                <KeyRound className="w-5 h-5" />
                <h1 className="text-xl font-display font-bold text-[#0F172A]">Forgot Password</h1>
              </div>
              <p className="text-sm text-[#64748B]">
                Enter the email address associated with your MediConnect account to receive an official password reset email.
              </p>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className="px-4 py-2.5 text-sm font-medium text-[#64748B] border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Back to Login
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {loading ? 'Sending Reset Email...' : 'Send Password Reset Email'}
                </button>
              </div>
            </form>
          )}

          {/* RESET EMAIL SENT */}
          {mode === 'sent' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#0D9488]">
                <CheckCircle2 className="w-5 h-5" />
                <h1 className="text-xl font-display font-bold text-[#0F172A]">Check Your Inbox</h1>
              </div>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Follow the secure password reset link sent to{' '}
                <span className="font-semibold text-[#0F172A]">{resetEmail}</span>. Once updated,
                return here to sign in with your new password.
              </p>
              <button
                type="button"
                onClick={() => {
                  setInfoMsg('');
                  setMode('login');
                }}
                className="w-full py-2.5 px-4 bg-[#2563EB] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8]"
              >
                Return to Sign In
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
