"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  FolderOpen,
  Globe,
  Inbox,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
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
  hasPermission,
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
  { href: "/invoices", label: "Invoices", icon: FileText, permission: "view_invoices" },
  { href: "/expenses", label: "Expenses", icon: Receipt, permission: "view_expenses" },
  { href: "/investments", label: "Investments", icon: Landmark, permission: "view_investments" },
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
  const { user, loading, isDemo, signInDemo, signOut } = useAuth();
  const { users, resetDemo, logActivity } = useData();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const lastLoggedPath = useRef<string>("");
  const [apkUrl, setApkUrl] = useState(
    process.env.NEXT_PUBLIC_ANDROID_APK_URL || COMPANY_INFO.androidApkUrl
  );

  // Track which portal pages each user opens (deduplicated per navigation).
  useEffect(() => {
    if (!user || !pathname) return;
    const key = `${user.uid}:${pathname}`;
    if (lastLoggedPath.current === key) return;
    lastLoggedPath.current = key;
    const match = NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    );
    const label = match ? match.label : pathname;
    void logActivity("PAGE_VIEWED", "navigation", pathname, `Opened ${label} page (${pathname})`);
  }, [logActivity, pathname, user]);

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

  const allowedNav = NAV_ITEMS.filter((item) => hasPermission(user.role, item.permission));
  const pendingAccessCount = users.filter((u) => u.status === "pending").length;
  const approvedUsers = users.filter((u) => u.status === "approved" && u.active);
  const unauthorized =
    requiredPermission && !hasPermission(user.role, requiredPermission);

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
        <a
          href={COMPANY_INFO.googleSheetUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            void logActivity("EXTERNAL_LINK_OPENED", "navigation", "google-sheet", "Clicked Open Google Sheet")
          }
          className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-xs font-medium text-emerald-300 transition hover:border-emerald-500/40 hover:bg-emerald-500/15"
        >
          <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="flex-1">Open Google Sheet</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
        {apkUrl.trim() && /^(https?:\/\/|\/)/i.test(apkUrl.trim()) ? (
          <a
            href={apkUrl.trim()}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              void logActivity("EXTERNAL_LINK_OPENED", "navigation", "android-apk", "Clicked Download Android App")
            }
            className="flex items-center gap-2.5 rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2 text-xs font-medium text-cyan-200 transition hover:border-cyan-400/50 hover:bg-cyan-500/20"
          >
            <Smartphone className="h-4 w-4 shrink-0 text-cyan-400" />
            <span className="flex-1">Download Android App</span>
            <Download className="h-3 w-3 opacity-80" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() =>
              window.alert(
                user.role === "ceo"
                  ? "Upload your APK to Google Drive or GitHub Releases, then paste the download link in Reports → Android App APK Link."
                  : "The Android APK download link has not been added yet. Please ask the CEO."
              )
            }
            className="flex w-full items-center gap-2.5 rounded-xl border border-slate-700/80 bg-slate-800/40 px-3.5 py-2 text-left text-xs font-medium text-slate-300 transition hover:border-cyan-500/30 hover:text-cyan-200"
          >
            <Smartphone className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="flex-1">Download Android App</span>
            <Download className="h-3 w-3 opacity-60" />
          </button>
        )}
        <a
          href={COMPANY_INFO.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            void logActivity("EXTERNAL_LINK_OPENED", "navigation", "website", "Clicked Open Website")
          }
          className="flex items-center gap-2.5 rounded-xl border border-blue-500/25 bg-blue-500/10 px-3.5 py-2 text-xs font-medium text-blue-200 transition hover:border-blue-400/50 hover:bg-blue-500/20"
        >
          <Globe className="h-4 w-4 shrink-0 text-blue-400" />
          <span className="flex-1">Open Website</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
        <a
          href={COMPANY_INFO.pricingUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            void logActivity("EXTERNAL_LINK_OPENED", "navigation", "pricing", "Clicked View Pricing")
          }
          className="flex items-center gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-200 transition hover:border-amber-400/50 hover:bg-amber-500/20"
        >
          <Tag className="h-4 w-4 shrink-0 text-amber-400" />
          <span className="flex-1">View Pricing</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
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

        {/* Local mode banner */}
        {isDemo && (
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
