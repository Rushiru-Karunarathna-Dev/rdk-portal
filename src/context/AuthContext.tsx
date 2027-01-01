"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase";
import {
  CEO_DEMO_USER,
  findOrCreateDemoUser,
  loadDemoData,
} from "@/lib/demo-store";
import { COMPANY_INFO } from "@/lib/rbac";
import { clearTestingSession } from "@/lib/testing-mode";
import type { UserProfile, UserRole } from "@/lib/types";

const DEMO_SESSION_KEY = "rdk_portal_demo_uid_v4";

interface AuthContextValue {
  /** Approved & active portal user (role reflects previewRole when CEO is previewing another role) */
  user: UserProfile | null;
  /** True authenticated role before any CEO preview switch */
  realRole: UserRole | "pending" | null;
  /** Active preview role when CEO views as Director or Accountant (null = own CEO view) */
  previewRole: "director" | "accountant" | null;
  /** Strictly true only when the real signed-in user is CEO */
  canSwitchView: boolean;
  setPreviewRole: (role: "ceo" | "director" | "accountant" | null) => void;
  /** Signed-in profile when waiting for CEO approval, rejected, or deactivated */
  pendingProfile: UserProfile | null;
  loading: boolean;
  isDemo: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signInDemoCEO: () => void;
  signInDemoByEmail: (email: string, name?: string) => void;
  signInDemo: (uid: string) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isApprovedActive(p: UserProfile | null): p is UserProfile {
  return Boolean(p && p.active && p.status === "approved" && p.role !== "pending");
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [previewRole, setPreviewRoleState] = useState<"director" | "accountant" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDemoSession = useCallback(() => {
    const savedUid =
      typeof window !== "undefined" ? window.localStorage.getItem(DEMO_SESSION_KEY) : null;
    if (!savedUid) {
      setProfile(null);
      return;
    }
    const users = loadDemoData().users;
    const found = users.find((u) => u.uid === savedUid) ?? null;
    setProfile(found);
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled) return;
        loadDemoSession();
        setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    const firestore = db;
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!fbUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const userRef = doc(firestore, "users", fbUser.uid);
        const snap = await getDoc(userRef);

        if (!snap.exists()) {
          const email = (fbUser.email ?? "").trim();
          const isCeo =
            email.toLowerCase() === COMPANY_INFO.ceoEmail.toLowerCase() &&
            Boolean(fbUser.emailVerified);

          const newProfile: Omit<UserProfile, "uid"> = {
            name: fbUser.displayName || email.split("@")[0] || "User",
            email,
            photoURL: fbUser.photoURL ?? undefined,
            role: isCeo ? "ceo" : "pending",
            status: isCeo ? "approved" : "pending",
            title: isCeo ? "Chief Executive Officer" : "Awaiting CEO Approval",
            active: isCeo,
            createdAt: new Date().toISOString(),
          };
          await setDoc(userRef, newProfile);
        }

        // Subscribe in real time so approval takes effect immediately
        unsubProfile = onSnapshot(
          userRef,
          (docSnap) => {
            if (docSnap.exists()) {
              setProfile({ uid: fbUser.uid, ...(docSnap.data() as Omit<UserProfile, "uid">) });
            } else {
              setProfile(null);
            }
            setLoading(false);
          },
          (err) => {
            setError(err.message);
            setLoading(false);
          }
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to initialize user profile.");
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, [loadDemoSession]);

  const signInWithGoogle = async () => {
    if (!auth) {
      setError("Firebase is not configured yet. Add keys in .env.local or use Local Mode below.");
      return;
    }
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, provider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google sign-in failed.";
      setError(msg.replace("Firebase: ", ""));
      throw err;
    }
  };

  const signInDemoCEO = () => {
    const ceo = findOrCreateDemoUser(CEO_DEMO_USER.email, CEO_DEMO_USER.name);
    window.localStorage.setItem(DEMO_SESSION_KEY, ceo.uid);
    setError(null);
    setProfile(ceo);
  };

  const signInDemoByEmail = (email: string, name?: string) => {
    if (!email.trim()) return;
    const p = findOrCreateDemoUser(email, name);
    window.localStorage.setItem(DEMO_SESSION_KEY, p.uid);
    setError(null);
    setProfile(p);
  };

  const signInDemo = (uid: string) => {
    const users = loadDemoData().users;
    const found = users.find((u) => u.uid === uid) ?? null;
    if (!found) return;
    window.localStorage.setItem(DEMO_SESSION_KEY, found.uid);
    setError(null);
    setProfile(found);
  };

  const refreshProfile = async () => {
    if (!isFirebaseConfigured || !auth || !db) {
      loadDemoSession();
      return;
    }
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    const snap = await getDoc(doc(db, "users", fbUser.uid));
    if (snap.exists()) {
      setProfile({ uid: fbUser.uid, ...(snap.data() as Omit<UserProfile, "uid">) });
    }
  };

  const signOut = async () => {
    setError(null);
    setPreviewRoleState(null);
    clearTestingSession();
    if (isFirebaseConfigured && auth) {
      await firebaseSignOut(auth);
    } else if (typeof window !== "undefined") {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    }
    setProfile(null);
  };

  const baseUser = isApprovedActive(profile) ? profile : null;
  const realRole = baseUser ? baseUser.role : null;
  const canSwitchView = realRole === "ceo";
  const activePreview = canSwitchView ? previewRole : null;
  const user: UserProfile | null =
    baseUser && activePreview
      ? {
          ...baseUser,
          role: activePreview,
          title:
            activePreview === "director"
              ? "Director (CEO Preview)"
              : "Accountant (CEO Preview)",
        }
      : baseUser;
  const pendingProfile = profile && !isApprovedActive(profile) ? profile : null;

  const setPreviewRole = (role: "ceo" | "director" | "accountant" | null) => {
    if (!canSwitchView) return;
    if (!role || role === "ceo") {
      setPreviewRoleState(null);
    } else {
      setPreviewRoleState(role);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        realRole,
        previewRole: activePreview,
        canSwitchView,
        setPreviewRole,
        pendingProfile,
        loading,
        isDemo: !isFirebaseConfigured,
        error,
        signInWithGoogle,
        signInDemoCEO,
        signInDemoByEmail,
        signInDemo,
        refreshProfile,
        signOut,
        clearError: () => setError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
