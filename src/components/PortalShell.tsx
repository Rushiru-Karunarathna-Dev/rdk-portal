"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  CalendarClock,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  FolderKanban,
  FolderOpen,
  Globe,
  Inbox,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PieChart,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Tag,
  Users,
  X,
} from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { db } from "@/lib/firebase";
import {
  COMPANY_INFO,
  ROLE_BADGE_STYLES,
  ROLE_LABELS,
  type Permission,
} from "@/lib/rbac";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, permission: "view_dashboard" },
  { href: "/inquiries", label: "Inquiries", icon: Inbox, permission: "manage_inquiries" },
  { href: "/clients", label: "Clients", icon: Building2, permission: "view_clients" },
  { href: "/projects", label: "Projects", icon: FolderKanban, permission: "view_projects" },
  { href: "/invoices", label: "Invoices & Payments", icon: FileText, permission: "view_invoices" },
  { href: "/plans", label: "One Plan", icon: CalendarClock, permission: "view_invoices" },
  { href: "/products", label: "Our Products", icon: Package, permission: "view_dashboard" },
  { href: "/expenses", label: "Expenses", icon: Receipt, permission: "view_expenses" },
  { href: "/investments", label: "Investments", icon: Landmark, permission: "view_investments" },
  { href: "/shares", label: "Company Shares", icon: PieChart, permission: "view_shares" },
  { href: "/documents", label: "Docs & Sheets", icon: FolderOpen, permission: "view_documents" },
  { href: "/reports", label: "Reports", icon: BarChart3, permission: "view_reports" },
  { href: "/team", label: "Team & Roles", icon: Users, permission: "manage_team" },
  { href: "/audit", label: "Audit Log", icon: ShieldCheck, permission: "view_audit" },
];

export function PortalShell({
  children,
  requiredPermission,
}: {
  children: React.ReactNode;
  requiredPermission?: Permission;
}) {
  const {
    user,
    loading,
    isDemo,
    signInDemo,
    signOut,
    canSwitchView,
    previewRole,
    setPreviewRole,
  } = useAuth();
  const {
    users,
    resetDemo,
    logActivity,
    testingMode,
    canUseTestingMode,
    setTestingMode,
    resetTestingData,
    can,
  } = useData();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apkUrl, setApkUrl] = useState(
    process.env.NEXT_PUBLIC_ANDROID_APK_URL || COMPANY_INFO.androidApkUrl
  );

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const loadApk = async () => {
      if (isDemo || !db) {
        const stored =
          typeof window !== "undefined"
            ? window.localStorage.getItem("rdk_portal_android_apk_url")
            : null;
        if (!cancelled && stored) setApkUrl(stored);
        return;
      }
      try {
        const snap = await getDoc(doc(db, "settings", "integrations"));
        if (!cancelled && snap.exists()) {
          const d = snap.data() as { androidApkUrl?: string };
          if (d.androidApkUrl) setApkUrl(d.androidApkUrl);
        }
      } catch {
        // Ignore if not configured
      }
    };
    loadApk();
    return () => {
      cancelled = true;
    };
  }, [isDemo, user]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, router, user]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060d1a]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-cyan-500/30 border-t-cyan-400" />
          <p className="text-sm text-slate-400">Loading {COMPANY_INFO.brandName} portal…</p>
        </div>
      </div>
    );
  }

  const allowedNav = NAV_ITEMS.filter((item) => can(item.permission));
  const pendingAccessCount = users.filter((u) => u.status === "pending").length;
  const approvedUsers = users.filter((u) => u.status === "approved" && u.active);
  const unauthorized =
    requiredPermission && !can(requiredPermission);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
        <Link href="/" className="block" onClick={() => setMobileOpen(false)}>
          <div className="rounded-xl bg-white px-3 py-2 shadow-sm shadow-cyan-500/20">
            <Image
              src="/rdk-logo.png"
              alt={COMPANY_INFO.brandName}
              width={148}
              height={32}
              className="h-6 w-auto object-contain"
              priority
            />
          </div>
          <p className="mt-2 text-[11px] font-medium tracking-wider text-slate-400 uppercase">
            Internal Portal
          </p>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {allowedNav.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30"
                  : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-cyan-400" : "text-slate-400"}`} />
              <span className="flex-1">{item.label}</span>
              {item.href === "/products" && (
                <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                  Soon
                </span>
              )}
              {item.href === "/team" && pendingAccessCount > 0 && (
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                  {pendingAccessCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1.5 px-3 pb-2">
        {canUseTestingMode && (
          <button
            type="button"
            onClick={() => {
              const next = !testingMode;
              setTestingMode(next);
              void logActivity(
                next ? "TESTING_MODE_ON" : "TESTING_MODE_OFF",
                "settings",
                "testing-mode",
                `${next ? "Enabled" : "Disabled"} Testing Mode sandbox`
              );
            }}
            className={`flex w-full cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition ${
              testingMode
                ? "border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                : "border-slate-700/80 bg-slate-800/40 text-slate-300 hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-200"
            }`}
          >
            <FlaskConical className={`h-3.5 w-3.5 shrink-0 ${testingMode ? "text-amber-300" : "text-slate-400"}`} />
            <span className="flex-1 text-left">Testing Mode</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                testingMode ? "bg-amber-400 text-slate-950" : "bg-slate-700 text-slate-300"
              }`}
            >
              {testingMode ? "ON" : "OFF"}
            </span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <a
            href={COMPANY_INFO.googleSheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open Google Sheet"
            onClick={() =>
              void logActivity("EXTERNAL_LINK_OPENED", "navigation", "google-sheet", "Clicked Open Google Sheet")
            }
            className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-2 py-1.5 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-500/45 hover:bg-emerald-500/15"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>Sheet</span>
          </a>

          {apkUrl.trim() && /^(https?:\/\/|\/)/i.test(apkUrl.trim()) ? (
            <a
              href={apkUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              title="Download Android App"
              onClick={() =>
                void logActivity("EXTERNAL_LINK_OPENED", "navigation", "android-apk", "Clicked Download Android App")
              }
              className="flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-2 py-1.5 text-[11px] font-medium text-cyan-200 transition hover:border-cyan-400/50 hover:bg-cyan-500/20"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span>App</span>
            </a>
          ) : (
            <button
              type="button"
              title="Download Android App"
              onClick={() =>
                window.alert(
                  user.role === "ceo"
                    ? "Upload your APK to Google Drive or GitHub Releases, then paste the download link in Reports → Android App APK Link."
                    : "The Android APK download link has not been added yet. Please ask the CEO."
                )
              }
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/40 px-2 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-cyan-500/30 hover:text-cyan-200"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>App</span>
            </button>
          )}

          <a
            href={COMPANY_INFO.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open Website"
            onClick={() =>
              void logActivity("EXTERNAL_LINK_OPENED", "navigation", "website", "Clicked Open Website")
            }
            className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-500/25 bg-blue-500/10 px-2 py-1.5 text-[11px] font-medium text-blue-200 transition hover:border-blue-400/50 hover:bg-blue-500/20"
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-blue-400" />
            <span>Website</span>
          </a>

          <a
            href={COMPANY_INFO.pricingUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="View Pricing"
            onClick={() =>
              void logActivity("EXTERNAL_LINK_OPENED", "navigation", "pricing", "Clicked View Pricing")
            }
            className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2 py-1.5 text-[11px] font-medium text-amber-200 transition hover:border-amber-400/50 hover:bg-amber-500/20"
          >
            <Tag className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>Pricing</span>
          </a>
        </div>
      </div>

      <div className="border-t border-slate-800/80 p-4">
        <div className="rounded-xl border border-slate-800 bg-[#081224] p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                ROLE_BADGE_STYLES[user.role]
              }`}
            >
              {ROLE_LABELS[user.role]}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-400">{user.title}</p>
          {canSwitchView && (
            <div className="mt-3 border-t border-slate-800 pt-2.5">
              <label className="mb-1.5 block text-[10px] font-semibold tracking-wider text-cyan-300/90 uppercase">
                CEO View As
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ["ceo", "CEO"],
                    ["director", "Director"],
                    ["accountant", "Accountant"],
                  ] as const
                ).map(([roleKey, label]) => {
                  const active = (previewRole ?? "ceo") === roleKey;
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => setPreviewRole(roleKey)}
                      className={`cursor-pointer rounded-lg border px-1.5 py-1 text-[10px] font-bold transition ${
                        active
                          ? roleKey === "ceo"
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                            : "border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200"
                          : "border-slate-700 bg-[#0b162c] text-slate-400 hover:border-slate-500 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {isDemo && approvedUsers.length > 1 && (
            <div className="mt-3 border-t border-slate-800 pt-2.5">
              <label className="mb-1 block text-[10px] font-semibold tracking-wider text-amber-300/90 uppercase">
                Switch Local User
              </label>
              <select
                value={user.uid}
                onChange={(e) => signInDemo(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0b162c] px-2 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                {approvedUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.name} ({ROLE_LABELS[u.role]})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={async () => {
            await logActivity("USER_LOGOUT", "auth", user.uid, `${user.name} (${user.email}) signed out`);
            try {
              window.sessionStorage.removeItem(`rdk_audit_login_${user.uid}`);
            } catch {
              // ignore storage errors
            }
            await signOut();
            router.replace("/login");
          }}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
        <p className="mt-3 text-center text-[10px] text-slate-500">
          {COMPANY_INFO.legalName}
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#060d1a]">
      {/* Desktop sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-slate-800/80 bg-[#0b162c] lg:fixed lg:inset-y-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-slate-800 bg-[#0b162c]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top bar (mobile) */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#060d1a]/90 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-800 p-2 text-slate-200 hover:bg-slate-800"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="rounded-lg bg-white px-2.5 py-1">
            <Image
              src="/rdk-logo.png"
              alt={COMPANY_INFO.brandName}
              width={110}
              height={24}
              className="h-5 w-auto object-contain"
            />
          </div>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
              ROLE_BADGE_STYLES[user.role]
            }`}
          >
            {ROLE_LABELS[user.role]}
          </span>
        </header>

        {/* CEO Role Preview Banner */}
        {canSwitchView && previewRole && (
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-fuchsia-400/40 bg-fuchsia-500/15 px-4 py-2 text-xs text-fuchsia-100 sm:px-8">
            <p>
              <strong className="font-bold text-fuchsia-200">
                CEO Preview Mode:
              </strong>{" "}
              You are viewing the portal as{" "}
              <strong className="capitalize text-white">{previewRole}</strong>.
            </p>
            <button
              type="button"
              onClick={() => setPreviewRole("ceo")}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-fuchsia-400 px-3 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-fuchsia-300"
            >
              Back to CEO View
            </button>
          </div>
        )}

        {/* Testing Mode Banner (CEO & Directors only) */}
        {testingMode && (
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-100 sm:px-8">
            <div className="flex items-start gap-2.5">
              <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <p>
                <strong className="font-bold text-amber-200">TESTING MODE ACTIVE:</strong>{" "}
                Clients, Projects, Invoices &amp; Trackers stay only in your browser session (kept on refresh,{" "}
                <strong>wiped on logout</strong>). Real client emails still send.{" "}
                <span className="text-amber-200/90">Company Shares always uses live data.</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Clear all Testing Mode data back to 0? Live data is untouched.")) {
                    resetTestingData();
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/35"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Test Data
              </button>
              <button
                type="button"
                onClick={() => setTestingMode(false)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-amber-300"
              >
                Exit Testing Mode
              </button>
            </div>
          </div>
        )}

        {/* Local mode banner */}
        {isDemo && !testingMode && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-200 sm:px-8">
            <p>
              <strong className="font-semibold">Local Mode:</strong> Data is saved only in this
              browser. Add Firebase keys in{" "}
              <code className="rounded bg-black/30 px-1 py-0.5 text-[11px]">.env.local</code>{" "}
              to enable live Google Sign-In &amp; Firestore (see{" "}
              <code className="rounded bg-black/30 px-1 py-0.5 text-[11px]">
                FIREBASE_SETUP.md
              </code>
              ).
            </p>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Reset all local records back to 0?")) resetDemo();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/20"
            >
              <RotateCcw className="h-3 w-3" />
              Reset All to 0
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {unauthorized ? (
            <div className="mx-auto mt-16 max-w-md rounded-2xl border border-rose-500/30 bg-[#0b162c] p-8 text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-rose-400" />
              <h1 className="mt-4 text-lg font-semibold text-white">Access Restricted</h1>
              <p className="mt-2 text-sm text-slate-400">
                Your current role (<strong>{ROLE_LABELS[user.role]}</strong>) does not have
                permission to view this page.
              </p>
              <Link
                href="/"
                className="mt-5 inline-flex rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Back to Dashboard
              </Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
