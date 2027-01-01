"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import {
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Mail,
  MessageSquare,
  Moon,
  Phone,
  ShieldAlert,
  Sun,
} from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { formatDate, formatDateTime } from "@/lib/format";
import { COMPANY_INFO } from "@/lib/rbac";
import {
  getCurrentStageProgress,
  getStageProgressMap,
  loadDemoTrackers,
  loadTestingTrackers,
  STAGE_LABEL,
  TRACKER_STAGES,
} from "@/lib/tracker";
import type { ProjectStage, ProjectTracker } from "@/lib/types";

type Theme = "dark" | "light";
const THEME_KEY = "rdk_tracker_theme";

function stageIndex(stage: ProjectStage): number {
  if (stage === "completed") return TRACKER_STAGES.length;
  const idx = TRACKER_STAGES.findIndex((s) => s.id === stage);
  return idx >= 0 ? idx : 0;
}

export function ClientTrackerView() {
  const params = useParams<{ token: string }>();
  const rawToken = typeof params?.token === "string" ? params.token : "";
  const token = decodeURIComponent(rawToken).trim();

  const [theme, setTheme] = useState<Theme>("dark");
  const [tracker, setTracker] = useState<ProjectTracker | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  // Hydrate saved client theme (or device preference).
  useEffect(() => {
    let resolved: Theme = "dark";
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") {
        resolved = saved;
      } else if (window.matchMedia("(prefers-color-scheme: light)").matches) {
        resolved = "light";
      }
    } catch {
      // ignore storage errors
    }
    const id = window.requestAnimationFrame(() => setTheme(resolved));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Subscribe live to the single public tracker doc (never touches private collections).
  useEffect(() => {
    if (!token) {
      const id = window.requestAnimationFrame(() => setStatus("unavailable"));
      return () => window.cancelAnimationFrame(id);
    }

    // First check if a Testing Mode tracker exists in this browser session (CEO/Director preview).
    const testingFound = loadTestingTrackers()[token];
    if (testingFound) {
      const id = window.requestAnimationFrame(() => {
        if (!testingFound.enabled) {
          setTracker(null);
          setStatus("unavailable");
        } else {
          setTracker(testingFound);
          setStatus("ready");
        }
      });
      return () => window.cancelAnimationFrame(id);
    }

    if (!isFirebaseConfigured || !db) {
      const loadLocal = () => {
        const found = loadDemoTrackers()[token];
        if (!found || !found.enabled) {
          setTracker(null);
          setStatus("unavailable");
        } else {
          setTracker(found);
          setStatus("ready");
        }
      };
      const id = window.requestAnimationFrame(loadLocal);
      const onStorage = (e: StorageEvent) => {
        if (!e.key || e.key === "rdk_portal_demo_trackers_v1") loadLocal();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        window.cancelAnimationFrame(id);
        window.removeEventListener("storage", onStorage);
      };
    }

    const unsub = onSnapshot(
      doc(db, "projectTrackers", token),
      (snap) => {
        if (!snap.exists()) {
          setTracker(null);
          setStatus("unavailable");
          return;
        }
        const data = snap.data() as ProjectTracker;
        if (!data.enabled) {
          setTracker(null);
          setStatus("unavailable");
          return;
        }
        setTracker(data);
        setStatus("ready");
      },
      () => {
        setTracker(null);
        setStatus("unavailable");
      }
    );

    return () => unsub();
  }, [token]);

  const isDark = theme === "dark";

  // Clean theme token maps (high-contrast in both Dark & Light modes)
  const pageCls = isDark
    ? "bg-[#0a141d] text-slate-100"
    : "bg-[#f8fafc] text-slate-900";
  const ambientStyle = isDark
    ? {
        backgroundImage:
          "radial-gradient(60rem 36rem at 12% 8%, rgba(56, 189, 248, 0.14), transparent 65%), radial-gradient(48rem 30rem at 88% 12%, rgba(224, 169, 109, 0.08), transparent 65%), radial-gradient(56rem 34rem at 82% 86%, rgba(14, 165, 233, 0.1), transparent 65%)",
      }
    : {
        backgroundImage:
          "radial-gradient(60rem 36rem at 12% 6%, rgba(2, 132, 199, 0.08), transparent 62%), radial-gradient(46rem 28rem at 88% 12%, rgba(217, 119, 6, 0.06), transparent 62%)",
      };
  const cardCls = isDark
    ? "border-white/10 bg-[#101e2a]/85 backdrop-blur-md"
    : "border-slate-200 bg-white shadow-sm";
  const subCardCls = isDark
    ? "border-white/10 bg-[#0a141d]/70"
    : "border-slate-200 bg-slate-50";
  const dividerCls = isDark ? "border-white/10" : "border-slate-200";
  const mutedCls = isDark ? "text-slate-400" : "text-slate-500";
  const bodyCls = isDark ? "text-slate-300" : "text-slate-600";
  const headingCls = isDark ? "text-white" : "text-slate-900";
  const accentTextCls = isDark ? "text-sky-300" : "text-sky-700";
  const warmTextCls = isDark ? "text-[#e0a96d]" : "text-amber-700";
  const idBadgeCls = isDark
    ? "border-[#e0a96d]/40 bg-[#e0a96d]/12 text-[#e0a96d]"
    : "border-amber-300 bg-amber-50 text-amber-800";
  const toggleBtnCls = isDark
    ? "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100";

  const themeToggle = (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${toggleBtnCls}`}
    >
      {isDark ? (
        <>
          <Sun className="h-3.5 w-3.5 text-[#e0a96d]" />
          <span>Light</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-sky-700" />
          <span>Dark</span>
        </>
      )}
    </button>
  );

  if (status === "loading") {
    return (
      <div className={`flex min-h-screen items-center justify-center ${pageCls}`} style={ambientStyle}>
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400/30 border-t-sky-400" />
          <p className={`text-sm ${bodyCls}`}>Loading live project status…</p>
        </div>
      </div>
    );
  }

  if (status === "unavailable" || !tracker) {
    return (
      <div className={`flex min-h-screen flex-col items-center justify-center px-6 py-16 ${pageCls}`} style={ambientStyle}>
        <div className={`w-full max-w-md rounded-3xl border p-8 text-center ${cardCls}`}>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className={`mt-5 text-xl font-bold ${headingCls}`}>Tracking Link Unavailable</h1>
          <p className={`mt-2 text-sm leading-relaxed ${bodyCls}`}>
            This project tracking link is invalid, expired, or has been disabled by RDK Software. Please request a fresh link from our team.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <a
              href="https://wa.me/94743821072?text=Hello%20RDK%20Software%2C%20my%20project%20tracking%20link%20is%20unavailable.%20Could%20you%20please%20send%20the%20updated%20link%3F"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-[#04121c] transition hover:opacity-90"
            >
              <MessageSquare className="h-4 w-4" />
              WhatsApp Support
            </a>
            {themeToggle}
          </div>
        </div>
      </div>
    );
  }

  const currentIdx = stageIndex(tracker.stage);
  const stageMap = getStageProgressMap(tracker);
  const pct = Math.min(100, Math.max(0, Math.round(tracker.progressPercent)));
  const currentStagePct =
    typeof tracker.currentStageProgress === "number"
      ? Math.min(100, Math.max(0, Math.round(tracker.currentStageProgress)))
      : getCurrentStageProgress(tracker.stage, stageMap);
  const whatsappMsg = `Hello RDK Software, I am checking on project ${tracker.projectCode} (${tracker.name}).`;

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${pageCls}`}
      style={{
        ...ambientStyle,
        colorScheme: isDark ? "dark" : "light",
      }}
    >
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
        {/* Top Brand Bar */}
        <header className={`flex flex-wrap items-center justify-between gap-4 border-b pb-5 ${dividerCls}`}>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-slate-200/80">
              <Image
                src="/rdk-logo.png"
                alt={COMPANY_INFO.brandName}
                width={120}
                height={26}
                className="h-5 w-auto object-contain"
                priority
              />
            </div>
            <span className={`hidden text-xs font-medium sm:inline ${mutedCls}`}>
              · Client Project Status
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                isDark
                  ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-300"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800"
              }`}
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              LIVE
              <span className={`hidden sm:inline ${isDark ? "text-emerald-200/80" : "text-emerald-700"}`}>
                · Updated {formatDateTime(tracker.updatedAt)}
              </span>
            </span>
            {themeToggle}
          </div>
        </header>

        {/* 1. Project ID + 2. Project Name + 3. Client / Company + 4. Description */}
        <section className="mt-7 grid gap-5 lg:grid-cols-[1fr_auto] lg:items-start">
          <div>
            <span
              className={`inline-flex items-center rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold tracking-wide ${idBadgeCls}`}
            >
              PROJECT ID: {tracker.projectCode}
            </span>
            <h1 className={`mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl ${headingCls}`}>
              {tracker.name}
            </h1>
            <p className={`mt-2 text-sm ${bodyCls}`}>
              Client / Company:{" "}
              <strong className={`font-semibold ${headingCls}`}>{tracker.clientName}</strong>
            </p>
          </div>

          <div className={`flex flex-wrap gap-4 rounded-2xl border p-4 sm:gap-6 ${cardCls}`}>
            <div>
              <p className={`flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase ${mutedCls}`}>
                <Calendar className="h-3.5 w-3.5" /> Start Date
              </p>
              <p className={`mt-1 text-sm font-bold ${headingCls}`}>
                {formatDate(tracker.startDate)}
              </p>
            </div>
            {tracker.targetLaunchDate && (
              <div className={`border-l pl-4 sm:pl-6 ${dividerCls}`}>
                <p className={`flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase ${warmTextCls}`}>
                  <Clock className="h-3.5 w-3.5" /> Target Launch
                </p>
                <p className={`mt-1 text-sm font-bold ${headingCls}`}>
                  {formatDate(tracker.targetLaunchDate)}
                </p>
              </div>
            )}
          </div>
        </section>

        {tracker.description && (
          <section className="mt-5">
            <p className={`text-[11px] font-semibold tracking-wider uppercase ${accentTextCls}`}>
              Project Description
            </p>
            <p className={`mt-1.5 max-w-3xl text-sm leading-relaxed whitespace-pre-line sm:text-base ${bodyCls}`}>
              {tracker.description}
            </p>
          </section>
        )}

        {/* 5. Dual Progress Bars: Overall Progress + Current Stage Progress */}
        <section className="mt-7 grid gap-4 md:grid-cols-2">
          {/* Overall Progress (all 5 stages) */}
          <div className={`rounded-3xl border p-6 sm:p-7 ${cardCls}`}>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className={`text-[11px] font-semibold tracking-wider uppercase ${accentTextCls}`}>
                  Overall Progress
                </p>
                <p className={`mt-1 text-3xl font-extrabold tabular-nums sm:text-4xl ${headingCls}`}>
                  {pct}% Complete
                </p>
              </div>
              <p className={`text-xs font-medium ${mutedCls}`}>
                {tracker.stage === "completed"
                  ? "All 5 stages done"
                  : `Stage ${Math.min(currentIdx + 1, TRACKER_STAGES.length)} of ${TRACKER_STAGES.length}`}
              </p>
            </div>
            <div
              role="progressbar"
              aria-label="Overall progress"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              className={`mt-5 h-3 w-full overflow-hidden rounded-full ${
                isDark ? "bg-white/10" : "bg-slate-200"
              }`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-[width] duration-700 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Current Stage / Project Progress */}
          <div className={`rounded-3xl border p-6 sm:p-7 ${cardCls}`}>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className={`text-[11px] font-semibold tracking-wider uppercase ${warmTextCls}`}>
                  Project Stage Progress
                </p>
                <p className={`mt-1 text-3xl font-extrabold tabular-nums sm:text-4xl ${headingCls}`}>
                  {currentStagePct}%
                </p>
              </div>
              <p className={`text-xs font-semibold ${warmTextCls}`}>
                {STAGE_LABEL[tracker.stage]}
              </p>
            </div>
            <div
              role="progressbar"
              aria-label={`${STAGE_LABEL[tracker.stage]} progress`}
              aria-valuenow={currentStagePct}
              aria-valuemin={0}
              aria-valuemax={100}
              className={`mt-5 h-3 w-full overflow-hidden rounded-full ${
                isDark ? "bg-white/10" : "bg-slate-200"
              }`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-[width] duration-700 ease-out"
                style={{ width: `${currentStagePct}%` }}
              />
            </div>
          </div>
        </section>

        {/* 6. 5-Step Stage Timeline */}
        <section className="mt-8">
          <p className={`mb-4 text-[11px] font-semibold tracking-wider uppercase ${mutedCls}`}>
            Project Stages
          </p>

          {/* Desktop horizontal stepper */}
          <div className="hidden sm:grid sm:grid-cols-5 sm:gap-2">
            {TRACKER_STAGES.map((stage, idx) => {
              const stPct = stageMap[stage.id] ?? 0;
              const done = stPct >= 100 || idx < currentIdx || tracker.stage === "completed";
              const active = idx === currentIdx && tracker.stage !== "completed";
              return (
                <div key={stage.id} className="relative flex flex-col items-center text-center">
                  {idx < TRACKER_STAGES.length - 1 && (
                    <div
                      aria-hidden="true"
                      className={`absolute top-5 left-[calc(50%+24px)] right-[calc(-50%+24px)] h-0.5 ${
                        done
                          ? "bg-emerald-500"
                          : active
                            ? isDark
                              ? "bg-sky-400/50"
                              : "bg-sky-300"
                            : isDark
                              ? "bg-white/15"
                              : "bg-slate-300"
                      }`}
                    />
                  )}
                  <div
                    className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-bold transition ${
                      done
                        ? isDark
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                          : "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : active
                          ? "border-sky-400 bg-sky-400 text-[#04121c] ring-4 ring-sky-400/20"
                          : isDark
                            ? "border-white/20 bg-[#101e2a] text-slate-400"
                            : "border-slate-300 bg-white text-slate-500"
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" strokeWidth={2.5} /> : idx + 1}
                  </div>
                  <p
                    className={`mt-3 text-sm font-bold ${
                      active ? accentTextCls : done ? headingCls : mutedCls
                    }`}
                  >
                    {stage.label}
                  </p>
                  <p className={`mt-0.5 text-xs ${mutedCls}`}>{stage.subtitle}</p>
                  <span
                    className={`mt-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      done
                        ? isDark
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-emerald-50 text-emerald-700"
                        : active
                          ? isDark
                            ? "bg-sky-400/15 text-sky-300"
                            : "bg-sky-50 text-sky-700"
                          : isDark
                            ? "bg-white/5 text-slate-400"
                            : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {stPct}%
                  </span>
                </div>
              );
            })}
          </div>

          {/* Mobile vertical stepper */}
          <div className="space-y-3 sm:hidden">
            {TRACKER_STAGES.map((stage, idx) => {
              const stPct = stageMap[stage.id] ?? 0;
              const done = stPct >= 100 || idx < currentIdx || tracker.stage === "completed";
              const active = idx === currentIdx && tracker.stage !== "completed";
              return (
                <div key={stage.id} className="flex items-center gap-3.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                      done
                        ? isDark
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                          : "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : active
                          ? "border-sky-400 bg-sky-400 text-[#04121c] ring-4 ring-sky-400/20"
                          : isDark
                            ? "border-white/20 bg-[#101e2a] text-slate-400"
                            : "border-slate-300 bg-white text-slate-500"
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-sm font-semibold ${
                          active ? accentTextCls : done ? headingCls : mutedCls
                        }`}
                      >
                        {stage.label}
                        {active ? " (Current)" : ""}
                      </p>
                      <span className={`font-mono text-xs font-bold tabular-nums ${done ? (isDark ? "text-emerald-300" : "text-emerald-700") : active ? accentTextCls : mutedCls}`}>
                        {stPct}%
                      </span>
                    </div>
                    <p className={`text-xs ${mutedCls}`}>{stage.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6b. Post-Launch App Updates & Releases (shown when updates exist; zero payment info) */}
        {(tracker.appUpdates ?? []).length > 0 && (
          <section className="mt-8">
            <div className={`rounded-3xl border p-6 ${cardCls}`}>
              <h2 className={`text-base font-bold ${headingCls}`}>App Updates &amp; Releases</h2>
              <p className={`mt-1 text-xs ${mutedCls}`}>
                Live progress for post-launch feature updates and version releases.
              </p>
              <div className="mt-4 space-y-3">
                {(tracker.appUpdates ?? []).map((rel) => {
                  const isReleased = rel.status === "released";
                  return (
                    <div key={rel.id} className={`rounded-2xl border p-4 ${subCardCls}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                              isDark
                                ? "bg-fuchsia-500/20 text-fuchsia-200 ring-1 ring-fuchsia-500/35"
                                : "bg-fuchsia-50 text-fuchsia-700 ring-1 ring-fuchsia-200"
                            }`}
                          >
                            {rel.version}
                          </span>
                          <span className={`text-sm font-bold ${headingCls}`}>{rel.title}</span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            isReleased
                              ? isDark
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : isDark
                                ? "bg-sky-500/20 text-sky-300"
                                : "bg-sky-50 text-sky-700 ring-1 ring-sky-200"
                          }`}
                        >
                          {isReleased ? "Released" : `${rel.status.replace("_", " ")} · ${rel.progress}%`}
                        </span>
                      </div>
                      {rel.notes && (
                        <p className={`mt-2 text-xs leading-relaxed whitespace-pre-line ${bodyCls}`}>
                          {rel.notes}
                        </p>
                      )}
                      {!isReleased && (
                        <div
                          className={`mt-3 h-2 w-full overflow-hidden rounded-full ${
                            isDark ? "bg-white/10" : "bg-slate-200"
                          }`}
                        >
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-fuchsia-400 transition-[width] duration-300"
                            style={{ width: `${rel.progress}%` }}
                          />
                        </div>
                      )}
                      <p className={`mt-2 text-[11px] ${mutedCls}`}>
                        {isReleased && rel.releasedAt
                          ? `Released on ${formatDate(rel.releasedAt)}`
                          : rel.targetDate
                            ? `Target release: ${formatDate(rel.targetDate)}`
                            : `Started ${formatDate(rel.createdAt)}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 7. Daily Progress Updates (full-width; Milestones/payment installments strictly excluded) */}
        <section className="mt-8">
          <div className={`rounded-3xl border p-6 ${cardCls}`}>
            <h2 className={`text-base font-bold ${headingCls}`}>Daily Progress Updates</h2>
            {tracker.dailyUpdates.length === 0 ? (
              <p className={`mt-4 rounded-2xl border border-dashed py-6 text-center text-xs ${dividerCls} ${mutedCls}`}>
                No daily updates posted yet. Check back soon!
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {tracker.dailyUpdates.map((upd, idx) => (
                  <li key={upd.id} className={`rounded-2xl border p-4 ${subCardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-bold tracking-wider uppercase ${
                          idx === 0 ? warmTextCls : mutedCls
                        }`}
                      >
                        {formatDateTime(upd.createdAt)}
                      </span>
                      {upd.demoUrl && (
                        <a
                          href={upd.demoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline ${accentTextCls}`}
                        >
                          Preview Demo
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <p className={`mt-1.5 text-sm leading-relaxed whitespace-pre-line ${bodyCls}`}>
                      {upd.note}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Support Footer */}
        <footer className={`mt-8 flex flex-col gap-4 border-t pt-6 sm:flex-row sm:items-center sm:justify-between ${dividerCls}`}>
          <div>
            <p className={`text-sm font-semibold ${headingCls}`}>
              Questions or feedback on your project?
            </p>
            <p className={`mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${mutedCls}`}>
              <a
                href={`mailto:${COMPANY_INFO.email}`}
                className="inline-flex items-center gap-1 hover:underline"
              >
                <Mail className="h-3.5 w-3.5" /> {COMPANY_INFO.email}
              </a>
              <span>·</span>
              <span>Karandeniya, Galle, Sri Lanka</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href={`https://wa.me/94743821072?text=${encodeURIComponent(whatsappMsg)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-[#04121c] transition hover:opacity-90"
            >
              <MessageSquare className="h-4 w-4" />
              WhatsApp Engineer
            </a>
            <a
              href="tel:+94914923812"
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${toggleBtnCls}`}
            >
              <Phone className="h-3.5 w-3.5" />
              Call {COMPANY_INFO.phone}
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
