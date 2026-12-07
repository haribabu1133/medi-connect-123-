import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  createUserProfile,
  getUserProfile,
  listNotifications,
  markNotificationRead,
  seedInitialHospitalDataIfNeeded,
  updateUserProfile,
  writeAuditLog,
} from '../services/firestoreService';
import type { NotificationItem, UserProfile, UserRole } from '../types/mediconnect';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  activePortal: UserRole;
  authReady: boolean;
  isAdminUser: boolean;
  isClinicalAuthorized: boolean;
  isScheduleAuthorized: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  signInWithGoogle: (intendedPortal?: UserRole) => Promise<UserRole>;
  signInWithEmail: (email: string, pass: string, intendedPortal?: UserRole) => Promise<UserRole>;
  registerPatient: (data: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    dateOfBirth?: string;
    gender?: string;
    bloodGroup?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
  }) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  changeUserPassword: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  setActivePortal: (portal: UserRole) => void;
  refreshProfile: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  updateOwnProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BOOTSTRAP_ADMIN_EMAIL = 'auvexa.technologies@gmail.com';

function resolveTargetPortal(
  userDoc: UserProfile,
  isBootstrapAdmin: boolean
): UserRole {
  return isBootstrapAdmin ? 'admin' : userDoc.role;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activePortal, setActivePortalState] = useState<UserRole>('patient');
  const [authReady, setAuthReady] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Deduplicates concurrent profile hydration between signInWithPopup & onAuthStateChanged
  const hydrationPromisesRef = useRef<Map<string, Promise<UserProfile>>>(new Map());
  const registeringRef = useRef<boolean>(false);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const isAdminUser = Boolean(
    profile?.role === 'admin' ||
      (firebaseUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
        firebaseUser?.emailVerified)
  );

  const isClinicalAuthorized = Boolean(profile?.role === 'doctor');

  const isScheduleAuthorized = Boolean(
    profile?.role === 'doctor' || (isAdminUser && profile?.scheduleManagementAuthorized === true)
  );

  const ensureHydratedProfile = useCallback(async (user: User): Promise<UserProfile> => {
    const existingPromise = hydrationPromisesRef.current.get(user.uid);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = (async () => {
      const normalizedEmail = (user.email || '').trim().toLowerCase();
      const isBootstrapAdmin =
        normalizedEmail === BOOTSTRAP_ADMIN_EMAIL && Boolean(user.emailVerified);

      let userDoc = await getUserProfile(user.uid);
      if (!userDoc) {
        const rawName = (user.displayName || '').trim();
        const fallbackName = isBootstrapAdmin ? 'Auvexa Hospital Admin' : 'MediConnect Patient';
        const safeFullName = rawName.length >= 2 ? rawName : fallbackName;
        userDoc = await createUserProfile({
          uid: user.uid,
          email: user.email || 'patient@mediconnect.local',
          fullName: safeFullName,
          role: isBootstrapAdmin ? 'admin' : 'patient',
          status: 'active',
          phone: user.phoneNumber || '',
          avatarUrl: user.photoURL || '',
        });
      } else if (isBootstrapAdmin && userDoc.role !== 'admin') {
        await updateUserProfile(user.uid, { role: 'admin', status: 'active' });
        userDoc = { ...userDoc, role: 'admin', status: 'active' };
      }

      if (isBootstrapAdmin) {
        await seedInitialHospitalDataIfNeeded(user.uid, userDoc.fullName);
      }

      return userDoc;
    })();

    hydrationPromisesRef.current.set(user.uid, promise);
    try {
      return await promise;
    } finally {
      hydrationPromisesRef.current.delete(user.uid);
    }
  }, []);

  const hydrateUser = useCallback(
    async (user: User, _intendedPortal?: UserRole): Promise<UserRole> => {
      const userDoc = await ensureHydratedProfile(user);
      const isBootstrapAdmin =
        (user.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
        Boolean(user.emailVerified);

      setProfile(userDoc);
      const targetPortal = resolveTargetPortal(userDoc, isBootstrapAdmin);
      setActivePortalState(targetPortal);

      try {
        const notifs = await listNotifications(user.uid, targetPortal === 'admin');
        setNotifications(notifs);
      } catch {
        setNotifications([]);
      }

      return targetPortal;
    },
    [ensureHydratedProfile]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        if (!registeringRef.current) {
          try {
            await hydrateUser(user);
          } catch (err) {
            console.error('Failed to hydrate user profile:', err);
          }
        }
      } else {
        setProfile(null);
        setNotifications([]);
        setActivePortalState('patient');
      }
      setAuthReady(true);
    });
    return unsub;
  }, [hydrateUser]);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    const updated = await getUserProfile(firebaseUser.uid);
    if (updated) setProfile(updated);
  }, [firebaseUser]);

  const refreshNotifications = useCallback(async () => {
    if (!firebaseUser) return;
    const list = await listNotifications(firebaseUser.uid, isAdminUser);
    setNotifications(list);
  }, [firebaseUser, isAdminUser]);

  const markNotificationAsRead = useCallback(async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }, []);

  const signInWithGoogle = useCallback(
    async (intendedPortal?: UserRole): Promise<UserRole> => {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const targetPortal = await hydrateUser(cred.user, intendedPortal);
      await writeAuditLog({
        actorUid: cred.user.uid,
        actorEmail: cred.user.email || undefined,
        actorRole: targetPortal,
        action: 'USER_LOGIN_GOOGLE',
        targetType: 'session',
        details: `Signed into ${targetPortal} portal`,
      });
      return targetPortal;
    },
    [hydrateUser]
  );

  const signInWithEmail = useCallback(
    async (email: string, pass: string, intendedPortal?: UserRole): Promise<UserRole> => {
      const cred = await signInWithEmailAndPassword(auth, email, pass);
      const targetPortal = await hydrateUser(cred.user, intendedPortal);
      return targetPortal;
    },
    [hydrateUser]
  );

  const registerPatient = useCallback(
    async (data: {
      email: string;
      password: string;
      fullName: string;
      phone: string;
      dateOfBirth?: string;
      gender?: string;
      bloodGroup?: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
    }) => {
      registeringRef.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, data.email, data.password);
        try {
          await updateProfile(cred.user, { displayName: data.fullName.trim().slice(0, 120) });
        } catch {
          // Non-critical Auth displayName sync
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Proceed cleanly even if verification email rate limit applies
        }
        const existing = await getUserProfile(cred.user.uid);
        const userDoc = existing
          ? existing
          : await createUserProfile({
              uid: cred.user.uid,
              email: data.email,
              fullName: data.fullName,
              role: 'patient',
              status: 'active',
              phone: data.phone,
              dateOfBirth: data.dateOfBirth,
              gender: data.gender,
              bloodGroup: data.bloodGroup,
              emergencyContactName: data.emergencyContactName,
              emergencyContactPhone: data.emergencyContactPhone,
            });
        setProfile(userDoc);
        setActivePortalState('patient');
        setNotifications([]);
      } finally {
        registeringRef.current = false;
      }
    },
    []
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  }, []);

  const changeUserPassword = useCallback(async (newPassword: string) => {
    if (!auth.currentUser) throw new Error('Please sign in again before changing your password.');
    await updatePassword(auth.currentUser, newPassword);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setNotifications([]);
    setActivePortalState('patient');
  }, []);

  const setActivePortal = useCallback(
    (_portal: UserRole) => {
      if (isAdminUser) {
        setActivePortalState('admin');
      } else if (profile?.role === 'doctor') {
        setActivePortalState('doctor');
      } else {
        setActivePortalState('patient');
      }
    },
    [isAdminUser, profile?.role]
  );

  const updateOwnProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!firebaseUser) return;
      const safeSelfUpdates: Partial<UserProfile> = {
        fullName: updates.fullName,
        phone: updates.phone,
        dateOfBirth: updates.dateOfBirth,
        gender: updates.gender,
        bloodGroup: updates.bloodGroup,
        address: updates.address,
        emergencyContactName: updates.emergencyContactName,
        emergencyContactPhone: updates.emergencyContactPhone,
        allergies: updates.allergies,
        chronicConditions: updates.chronicConditions,
        avatarUrl: updates.avatarUrl,
      };
      await updateUserProfile(firebaseUser.uid, safeSelfUpdates);
      if (typeof updates.fullName === 'string' && updates.fullName.trim().length >= 2 && auth.currentUser) {
        try {
          await updateProfile(auth.currentUser, {
            displayName: updates.fullName.trim().slice(0, 120),
          });
        } catch {
          // Non-critical Auth displayName sync
        }
      }
      await writeAuditLog({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || undefined,
        actorRole: profile?.role || 'patient',
        action: 'UPDATE_OWN_PROFILE',
        targetType: 'user',
        targetId: firebaseUser.uid,
        details: updates.fullName ? `Updated profile name to ${updates.fullName.trim()}` : 'Updated profile details',
      });
      await refreshProfile();
    },
    [firebaseUser, profile?.role, refreshProfile]
  );

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        activePortal,
        authReady,
        isAdminUser,
        isClinicalAuthorized,
        isScheduleAuthorized,
        notifications,
        unreadCount,
        toasts,
        pushToast,
        dismissToast,
        signInWithGoogle,
        signInWithEmail,
        registerPatient,
        requestPasswordReset,
        changeUserPassword,
        logout,
        setActivePortal,
        refreshProfile,
        refreshNotifications,
        markNotificationAsRead,
        updateOwnProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
