import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getApps } from "@react-native-firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut as fbSignOut,
} from "@react-native-firebase/auth";
import {
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  setDoc,
} from "@react-native-firebase/firestore";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { GOOGLE_WEB_CLIENT_ID, isGoogleWebClientConfigured } from "../config/firebase";
import { stripUndefined } from "../lib/format";
import { COMPANY_INFO } from "../lib/rbac";
import type { UserProfile } from "../lib/types";

interface AuthContextValue {
  user: UserProfile | null;
  pendingProfile: UserProfile | null;
  loading: boolean;
  firebaseReady: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isApprovedActive(p: UserProfile | null): p is UserProfile {
  return Boolean(p && p.active && p.status === "approved" && p.role !== "pending");
}

function hasNativeFirebaseApp(): boolean {
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ready = hasNativeFirebaseApp();
    setFirebaseReady(ready);

    if (isGoogleWebClientConfigured()) {
      GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
      });
    }

    if (!ready) {
      setLoading(false);
      return;
    }

    const auth = getAuth();
    const db = getFirestore();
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
        const userRef = doc(db, "users", fbUser.uid);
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
          await setDoc(userRef, stripUndefined(newProfile as unknown as Record<string, unknown>));
        }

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
          (err: Error) => {
            setError(err.message);
            setLoading(false);
          }
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load user profile.");
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!hasNativeFirebaseApp()) {
      setError("Add android/app/google-services.json and rebuild (see MOBILE_FIREBASE_SETUP.md).");
      return;
    }
    if (!isGoogleWebClientConfigured()) {
      setError(
        "Set GOOGLE_WEB_CLIENT_ID in src/config/firebase.ts (copy from Firebase Console → Authentication → Google → Web SDK configuration)."
      );
      return;
    }
    setError(null);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      await GoogleSignin.signOut().catch(() => {});
      const signInResult = await GoogleSignin.signIn();
      const idToken = signInResult.data?.idToken;
      if (!idToken) {
        throw new Error("No Google ID token returned. Check SHA-1 and Web Client ID.");
      }
      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(getAuth(), credential);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google sign-in failed.";
      if (!msg.toLowerCase().includes("cancel")) {
        setError(msg);
      }
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!hasNativeFirebaseApp()) return;
    const fbUser = getAuth().currentUser;
    if (!fbUser) return;
    const snap = await getDoc(doc(getFirestore(), "users", fbUser.uid));
    if (snap.exists()) {
      setProfile({ uid: fbUser.uid, ...(snap.data() as Omit<UserProfile, "uid">) });
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await GoogleSignin.signOut().catch(() => {});
      if (hasNativeFirebaseApp()) {
        await fbSignOut(getAuth());
      }
    } finally {
      setProfile(null);
    }
  }, []);

  const user = isApprovedActive(profile) ? profile : null;
  const pendingProfile = profile && !isApprovedActive(profile) ? profile : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        pendingProfile,
        loading,
        firebaseReady,
        error,
        signInWithGoogle,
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
