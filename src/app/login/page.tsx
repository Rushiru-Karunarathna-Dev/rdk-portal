"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserPlus,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { loadDemoData } from "@/lib/demo-store";
import { COMPANY_INFO, ROLE_BADGE_STYLES, ROLE_LABELS } from "@/lib/rbac";
import type { UserProfile } from "@/lib/types";

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.3V6.6H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.4l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const {
    user,
    pendingProfile,
    loading,
    isDemo,
    error,
    signInWithGoogle,
    signInDemoCEO,
    signInDemoByEmail,
    signInDemo,
    refreshProfile,
    signOut,
  } = useAuth();
  const router = useRouter();

  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [testName, setTestName] = useState("");
  const [approvedLocalUsers, setApprovedLocalUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/");
    }
  }, [loading, router, user]);

  useEffect(() => {
    if (!isDemo) return;
    queueMicrotask(() => {
      const list = loadDemoData().users.filter(
        (u) =>
          u.status === "approved" &&
          u.active &&
          u.email.toLowerCase() !== COMPANY_INFO.ceoEmail.toLowerCase()
      );
      setApprovedLocalUsers(list);
    });
  }, [isDemo, pendingProfile, user]);

  const handleGoogle = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch {
      // Displayed via AuthContext error
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) return;
    signInDemoByEmail(testEmail, testName);
    setTestEmail("");
    setTestName("");
  };

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      await refreshProfile();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#060d1a] px-4 py-12">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[120px]" />

      <div className="relative z-10 w-full max-w-md">
        <div className="rounded-3xl border border-slate-800/90 bg-[#0b162c]/95 p-8 shadow-2xl shadow-cyan-950/30 backdrop-blur">
          <div className="flex flex-col items-center text-center">
            <div className="rounded-2xl bg-white px-5 py-3 shadow-lg shadow-cyan-500/15">
              <Image
                src="/rdk-logo.png"
                alt={COMPANY_INFO.brandName}
                width={185}
                height={40}
                className="h-8 w-auto object-contain"
                priority
              />
            </div>
            <h1 className="mt-6 text-xl font-bold text-white">Internal Management Portal</h1>
            <p className="mt-1 text-sm text-slate-400">
              {COMPANY_INFO.legalName} · {COMPANY_INFO.location}
            </p>
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Pending / Rejected / Deactivated screen */}
          {pendingProfile ? (
            <div className="mt-6 rounded-2xl border border-slate-800 bg-[#081224] p-6 text-center">
              {pendingProfile.status === "pending" ? (
                <Clock className="mx-auto h-10 w-10 text-amber-400" />
              ) : (
                <XCircle className="mx-auto h-10 w-10 text-rose-400" />
              )}

              <h2 className="mt-3 text-lg font-semibold text-white">
                {pendingProfile.status === "pending"
                  ? "Waiting for CEO Approval"
                  : pendingProfile.status === "rejected"
                    ? "Access Request Declined"
                    : "Account Deactivated"}
              </h2>

              <p className="mt-1.5 text-xs text-slate-300">{pendingProfile.name}</p>
              <p className="text-xs text-slate-400">{pendingProfile.email}</p>

              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                {pendingProfile.status === "pending"
                  ? "Your Google account sign-in request has been sent to the CEO. Once approved and assigned a role (Director or Accountant), you will automatically get access."
                  : "You currently do not have access to this portal. Please contact the CEO if you believe this is a mistake."}
              </p>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                {pendingProfile.status === "pending" && (
                  <button
                    type="button"
                    disabled={checking}
                    onClick={handleCheckStatus}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-300 ring-1 ring-cyan-500/30 hover:bg-cyan-500/25 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
                    Check Status
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : !isDemo ? (
            /* Live Firebase Google Sign-In */
            <div className="mt-7 space-y-4">
              <button
                type="button"
                disabled={submitting || loading}
                onClick={handleGoogle}
                className="flex w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-slate-100 disabled:opacity-60"
              >
                <GoogleIcon />
                {submitting ? "Signing in with Google…" : "Continue with Google"}
              </button>
              <p className="text-center text-xs text-slate-400">
                Sign in with your Gmail account. New team members must be approved and assigned a
                role by the CEO before entering.
              </p>
            </div>
          ) : (
            /* Local Mode (before Firebase .env.local is added) */
            <div className="mt-6 space-y-5">
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200">
                <strong className="font-semibold">Local Mode:</strong> Firebase keys are not added
                to <code className="rounded bg-black/30 px-1 py-0.5">.env.local</code> yet. All
                records start at <strong>0</strong>. Once you add Firebase keys and enable Google
                Sign-In, the real Google login button appears automatically.
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    signInDemoCEO();
                    router.replace("/");
                  }}
                  className="group flex w-full items-center justify-between rounded-xl border border-cyan-500/40 bg-white px-4 py-3 text-left text-slate-900 shadow transition hover:bg-slate-100"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <GoogleIcon />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">Continue as CEO</p>
                      <p className="truncate text-[11px] text-slate-600">
                        {COMPANY_INFO.ceoEmail}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5" />
                </button>

                {approvedLocalUsers.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => {
                      signInDemo(u.uid);
                      router.replace("/");
                    }}
                    className="group flex w-full items-center justify-between rounded-xl border border-slate-700/80 bg-[#081224] px-4 py-2.5 text-left transition hover:border-cyan-500/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{u.name}</p>
                      <p className="truncate text-[11px] text-slate-400">{u.email}</p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        ROLE_BADGE_STYLES[u.role]
                      }`}
                    >
                      {ROLE_LABELS[u.role]}
                    </span>
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleTestEmail}
                className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#081224] p-4"
              >
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <UserPlus className="h-3.5 w-3.5 text-cyan-400" />
                  Test another Gmail (Approval Flow)
                </p>
                <input
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  placeholder="Name (optional)"
                  className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="director@gmail.com"
                  className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-slate-800 py-1.5 text-xs font-medium text-cyan-300 transition hover:bg-slate-700"
                >
                  Simulate Google Sign-In
                </button>
              </form>
            </div>
          )}

          {(process.env.NEXT_PUBLIC_ANDROID_APK_URL || COMPANY_INFO.androidApkUrl) && (
            <div className="mt-5">
              <a
                href={process.env.NEXT_PUBLIC_ANDROID_APK_URL || COMPANY_INFO.androidApkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/25 bg-cyan-500/10 py-2.5 text-xs font-semibold text-cyan-200 transition hover:border-cyan-400/50 hover:bg-cyan-500/20"
              >
                <Smartphone className="h-4 w-4 text-cyan-400" />
                Download Android App (.apk)
              </a>
            </div>
          )}

          <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-slate-800/80 pt-4 text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-500/70" />
            <span>CEO-approved Google accounts only</span>
          </div>
        </div>
      </div>
    </div>
  );
}
