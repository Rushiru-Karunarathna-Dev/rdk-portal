"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  FilePlus2,
  FolderGit2,
  Link2,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { addDaysISO, formatDate, formatDateTime, formatLKR, todayISO } from "@/lib/format";
import { COMPANY_INFO, hasPermission } from "@/lib/rbac";
import {
  computeProgressPercent,
  generateTrackerToken,
  getProjectDisplayCode,
  getTrackerUrl,
  STAGE_LABEL,
} from "@/lib/tracker";
import {
  buildProjectEmailHtml,
  buildProjectEmailSubject,
} from "@/lib/project-email-template";
import {
  buildWelcomeEmailHtml,
  buildWelcomeEmailSubject,
} from "@/lib/welcome-email-template";
import {
  buildStandardMilestones,
  BUILD_PACKAGES,
  calculateSuggestedBudget,
  computePaymentSplit,
  getHostingOption,
  getMilestoneEffectiveStatuses,
  getPackageOption,
  getProjectDevDueStatus,
  getProjectDevPaid,
  getProjectPlanStatus,
  HOSTING_PLANS,
  PAYMENT_SPLIT_STEPS,
} from "@/lib/pricing";
import type {
  HostingPlanId,
  PackageType,
  Project,
  ProjectStage,
} from "@/lib/types";

const STAGES: ProjectStage[] = [
  "discovery",
  "prototyping",
  "development",
  "testing",
  "handover",
  "completed",
];

function ProjectsContent() {
  const { user } = useAuth();
  const {
    projects,
    clients,
    invoices,
    expenses,
    addProject,
    updateProject,
    addMilestone,
    enableProjectTracker,
    setProjectTrackerEnabled,
    addDailyUpdate,
    deleteDailyUpdate,
    logActivity,
  } = useData();
  const canEdit = hasPermission(user?.role, "manage_projects");
  const canInvoice = hasPermission(user?.role, "manage_invoices");
  const canViewGithub = user?.role === "ceo" || user?.role === "director";

  const [search, setSearch] = useState("");
  const [openProject, setOpenProject] = useState(false);
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState("");
  const [description, setDescription] = useState("");
  const [packageType, setPackageType] = useState<PackageType>("web");
  const [hostingPlan, setHostingPlan] = useState<HostingPlanId>("managed_yearly");
  const [applyStandardSplit, setApplyStandardSplit] = useState(true);
  const [totalBudget, setTotalBudget] = useState(() =>
    String(calculateSuggestedBudget("web", "managed_yearly"))
  );
  const [isFreeProject, setIsFreeProject] = useState(false);
  const [freeReason, setFreeReason] = useState("");
  const [isPastProject, setIsPastProject] = useState(false);
  const [markPastPaid, setMarkPastPaid] = useState(true);
  const [startDate, setStartDate] = useState(todayISO);
  const [targetLaunchDate, setTargetLaunchDate] = useState(() => addDaysISO(todayISO(), 14));
  const [targetLaunchManual, setTargetLaunchManual] = useState(false);
  const [githubUrl, setGithubUrl] = useState("");
  const [demoNotes, setDemoNotes] = useState("");

  const [msProjectId, setMsProjectId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState("");
  const [msAmount, setMsAmount] = useState("");
  const [msDue, setMsDue] = useState(todayISO());

  // Client Tracker modal state
  const [trackerProjectId, setTrackerProjectId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [updateNote, setUpdateNote] = useState("");
  const [updateDemoUrl, setUpdateDemoUrl] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [editDesc, setEditDesc] = useState("");
  const [editProgress, setEditProgress] = useState<string>("");
  const [previewEmail, setPreviewEmail] = useState<{
    project: Project;
    trackerUrl: string;
    isResend: boolean;
    subject: string;
  } | null>(null);

  // Welcome email popup opened right after creating a project
  const [welcomePreview, setWelcomePreview] = useState<{
    project: Project;
    to: string;
    subject: string;
  } | null>(null);
  const [sendingWelcome, setSendingWelcome] = useState(false);
  const [welcomeStatus, setWelcomeStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const activeTrackerProject: Project | null = useMemo(
    () => projects.find((p) => p.id === trackerProjectId) ?? null,
    [projects, trackerProjectId]
  );

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const code = getProjectDisplayCode(p).toLowerCase();
      return (
        code.includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q)
      );
    });
  }, [projects, search]);

  const openTrackerModal = (p: Project) => {
    const client = clients.find((c) => c.id === p.clientId);
    setTrackerProjectId(p.id);
    setClientEmail(client?.email ?? "");
    setEditDesc(p.description ?? p.demoNotes ?? "");
    setEditProgress(typeof p.progressOverride === "number" ? String(p.progressOverride) : "");
    setEmailStatus(null);
    setCopied(false);
    setUpdateNote("");
    setUpdateDemoUrl("");
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;
    const numericBudget = isFreeProject ? 0 : Number(totalBudget) || 0;
    const hostingInfo = getHostingOption(hostingPlan);
    const launchDate = targetLaunchDate || addDaysISO(startDate, 14) || undefined;
    const hasRecurringPlan = Boolean(
      hostingInfo && hostingInfo.billingCycle !== "none" && hostingInfo.recurringFee > 0
    );
    const trackerToken = generateTrackerToken();
    const baseMilestones =
      isFreeProject || !applyStandardSplit
        ? []
        : buildStandardMilestones(numericBudget, startDate, launchDate).map((m) =>
            isPastProject && markPastPaid ? { ...m, status: "paid" as const } : m
          );
    const created = await addProject({
      name: name.trim(),
      description: description.trim() || undefined,
      clientId: client.id,
      clientName: client.companyName || client.name,
      stage: isPastProject ? "completed" : "discovery",
      stageProgress: isPastProject
        ? { discovery: 100, prototyping: 100, development: 100, testing: 100, handover: 100 }
        : undefined,
      packageType,
      hostingPlan,
      selfHostingFee:
        !isFreeProject && hostingInfo && hostingInfo.oneTimeFee > 0
          ? hostingInfo.oneTimeFee
          : undefined,
      maintenanceFee: hasRecurringPlan ? hostingInfo?.recurringFee : undefined,
      planStartDate: hasRecurringPlan ? launchDate || startDate : undefined,
      planNextDueDate: hasRecurringPlan ? launchDate || startDate : undefined,
      planPaymentsCount: hasRecurringPlan ? 0 : undefined,
      planTotalPaid: hasRecurringPlan ? 0 : undefined,
      paymentPlan: isFreeProject ? "free" : applyStandardSplit ? "40_30_30" : "custom",
      isFree: isFreeProject || undefined,
      freeReason: isFreeProject ? freeReason.trim() || "Family / Complimentary" : undefined,
      totalBudget: numericBudget,
      startDate,
      targetLaunchDate: launchDate,
      trackerToken,
      trackerEnabled: !isPastProject,
      githubUrl:
        githubUrl.trim() && /^https?:\/\//i.test(githubUrl.trim())
          ? githubUrl.trim()
          : undefined,
      demoNotes: demoNotes.trim() || undefined,
      milestones: baseMilestones,
      dailyUpdates: [],
    });
    const wasPast = isPastProject;
    setName("");
    setDescription("");
    setClientId("");
    setPackageType("web");
    setHostingPlan("managed_yearly");
    setApplyStandardSplit(true);
    setIsFreeProject(false);
    setFreeReason("");
    setIsPastProject(false);
    setMarkPastPaid(true);
    setTotalBudget(String(calculateSuggestedBudget("web", "managed_yearly")));
    const nextToday = todayISO();
    setStartDate(nextToday);
    setTargetLaunchDate(addDaysISO(nextToday, 14));
    setTargetLaunchManual(false);
    setGithubUrl("");
    setDemoNotes("");
    setOpenProject(false);
    // Only auto-open Welcome Email popup for brand-new active projects (not historical backfill)
    if (created && !wasPast) {
      setWelcomeStatus(null);
      setWelcomePreview({
        project: created,
        to: client.email ?? "",
        subject: buildWelcomeEmailSubject(getProjectDisplayCode(created), created.name),
      });
    }
  };

  const handleConfirmSendWelcome = async () => {
    if (!welcomePreview) return;
    const recipient = welcomePreview.to.trim();
    if (!recipient) {
      setWelcomeStatus({ ok: false, text: "Enter the client's email address first." });
      return;
    }
    const p = welcomePreview.project;
    const pkg = getPackageOption(p.packageType);
    const hosting = getHostingOption(p.hostingPlan);
    const cycleLabel =
      hosting?.billingCycle === "yearly"
        ? "per year"
        : hosting?.billingCycle === "monthly"
          ? "per month"
          : "";
    setSendingWelcome(true);
    setWelcomeStatus(null);
    try {
      const res = await fetch("/api/send-welcome-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: recipient,
          subject: welcomePreview.subject.trim(),
          projectCode: getProjectDisplayCode(p),
          projectName: p.name,
          clientName: p.clientName,
          packageName: pkg?.name ?? "Custom Software",
          hostingPlanName: hosting?.name ?? "No Plan Selected",
          hostingCycleLabel: cycleLabel,
          hostingRecurringFee: hosting?.recurringFee ?? 0,
          projectBudget: p.totalBudget,
          startDate: p.startDate,
          targetLaunchDate: p.targetLaunchDate,
          trackerUrl: p.trackerToken ? getTrackerUrl(p.trackerToken) : undefined,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) {
        setWelcomeStatus({ ok: false, text: json.error ?? "Failed to send welcome email." });
      } else {
        await updateProject(p.id, {
          lastEmailSentAt: new Date().toISOString(),
          lastEmailTo: recipient,
        });
        setWelcomePreview(null);
        void logActivity(
          "PROJECT_WELCOME_EMAIL_SENT",
          "project",
          p.id,
          `Sent welcome email for ${getProjectDisplayCode(p)} to ${recipient}`
        );
      }
    } catch (err) {
      setWelcomeStatus({ ok: false, text: err instanceof Error ? err.message : "Network error." });
    } finally {
      setSendingWelcome(false);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msProjectId) return;
    await addMilestone(msProjectId, {
      title: msTitle.trim(),
      amount: Number(msAmount) || 0,
      dueDate: msDue,
      status: "pending",
    });
    setMsTitle("");
    setMsAmount("");
    setMsProjectId(null);
  };

  const handleCopyTrackerLink = async (url: string, code: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      void logActivity("TRACKER_LINK_COPIED", "project", code, `Copied tracking link for ${code}`);
    } catch {
      window.prompt("Copy this private tracking link:", url);
    }
  };

  const handleSaveTrackerMeta = async (p: Project) => {
    const trimmed = editProgress.trim();
    const num = trimmed === "" ? undefined : Math.min(100, Math.max(0, Math.round(Number(trimmed))));
    await updateProject(p.id, {
      description: editDesc.trim(),
      progressOverride: Number.isFinite(num as number) ? num : undefined,
    });
    setEmailStatus({ ok: true, text: "Saved description & progress % — synced live to client link." });
  };

  const handlePostUpdate = async (e: React.FormEvent, p: Project) => {
    e.preventDefault();
    if (!updateNote.trim()) return;
    await addDailyUpdate(p.id, updateNote, updateDemoUrl);
    setUpdateNote("");
    setUpdateDemoUrl("");
    setEmailStatus({ ok: true, text: "Daily update posted live!" });
  };

  const openEmailPreview = (p: Project, trackerUrl: string, isResend = false) => {
    if (!clientEmail.trim()) {
      setEmailStatus({ ok: false, text: "Enter the client's email address first." });
      return;
    }
    const code = getProjectDisplayCode(p);
    const pct = computeProgressPercent(p);
    setEmailStatus(null);
    setPreviewEmail({
      project: p,
      trackerUrl,
      isResend,
      subject: buildProjectEmailSubject(code, p.name, pct),
    });
  };

  const handleConfirmSendEmail = async () => {
    if (!previewEmail) return;
    const { project: p, trackerUrl, isResend, subject } = previewEmail;
    const recipient = clientEmail.trim();
    if (!recipient) {
      setEmailStatus({ ok: false, text: "Enter the client's email address first." });
      return;
    }
    setSendingEmail(true);
    setEmailStatus(null);
    const code = getProjectDisplayCode(p);
    const pct = computeProgressPercent(p);
    const latestNote = (p.dailyUpdates ?? [])[0]?.note ?? "";
    try {
      const res = await fetch("/api/send-project-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: recipient,
          subject: subject.trim(),
          projectCode: code,
          projectName: p.name,
          clientName: p.clientName,
          stageLabel: STAGE_LABEL[p.stage],
          progressPercent: pct,
          latestNote,
          trackerUrl,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) {
        setEmailStatus({ ok: false, text: json.error ?? "Failed to send email." });
      } else {
        const sentAt = new Date().toISOString();
        await updateProject(p.id, { lastEmailSentAt: sentAt, lastEmailTo: recipient });
        setPreviewEmail(null);
        setEmailStatus({
          ok: true,
          text: isResend
            ? `Email resent to ${recipient}!`
            : `Branded update email sent to ${recipient}!`,
        });
        void logActivity(
          isResend ? "CLIENT_EMAIL_RESENT" : "CLIENT_EMAIL_SENT",
          "project",
          p.id,
          `${isResend ? "Resent" : "Sent"} live tracker email for ${code} (${pct}%) to ${recipient}`
        );
      }
    } catch (err) {
      setEmailStatus({ ok: false, text: err instanceof Error ? err.message : "Network error." });
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Projects &amp; Milestones</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track delivery stages, milestone billing, and live private client tracking links.
            {!canEdit && " (Read-only for Accountant role)"}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setOpenProject(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" /> New Project
          </button>
        )}
      </div>

      {/* Search by unique Project ID, name, or client */}
      {projects.length > 0 && (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Project ID (e.g. RDK-2027-001), name, or client…"
            className="w-full rounded-xl border border-slate-700 bg-[#0b162c] py-2 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      )}

      {filteredProjects.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-10 text-center text-sm text-slate-400">
          {projects.length === 0 ? "No projects created yet." : "No matching projects found."}
        </div>
      ) : (
        <div className="space-y-5">
          {filteredProjects.map((p) => {
            const code = getProjectDisplayCode(p);
            const pct = computeProgressPercent(p);
            const received = getProjectDevPaid(p.id, invoices);
            const projectExpenses = expenses
              .filter((exp) => exp.projectId === p.id && exp.status === "approved")
              .reduce((s, exp) => s + exp.amount, 0);
            const remaining = Math.max(0, p.totalBudget - received);
            const devDue = getProjectDevDueStatus(p, received);
            const planInfo = getProjectPlanStatus(p);
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        {code}
                      </span>
                      <Link
                        href={`/projects/${encodeURIComponent(p.id)}`}
                        className="text-lg font-semibold text-white transition hover:text-sky-300"
                      >
                        {p.name}
                      </Link>
                      <StatusBadge status={p.stage} />
                      <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-300 tabular-nums">
                        {pct}%
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          devDue.status === "free"
                            ? "border-teal-500/40 bg-teal-500/15 text-teal-200"
                            : devDue.status === "paid"
                              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                              : devDue.status === "overdue"
                                ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                                : devDue.status === "due_soon"
                                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                  : "border-slate-700 bg-slate-800/70 text-slate-300"
                        }`}
                      >
                        {devDue.label}
                      </span>
                      {planInfo.hasPlan && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            planInfo.status === "overdue"
                              ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                              : planInfo.status === "due_soon"
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                : "border-violet-500/35 bg-violet-500/10 text-violet-200"
                          }`}
                        >
                          {planInfo.billingCycle === "yearly" ? "Yearly Plan" : "Monthly Plan"} ·{" "}
                          {planInfo.label}
                        </span>
                      )}
                      {p.stage === "completed" && (() => {
                        const activeRel = (p.appUpdates ?? []).find((u) => u.status !== "released");
                        return activeRel ? (
                          <span className="rounded-full border border-fuchsia-500/40 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 tabular-nums">
                            Update {activeRel.version} · {activeRel.progress}%
                          </span>
                        ) : null;
                      })()}
                      {p.trackerToken && p.trackerEnabled && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          Client Link Live
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Client: <strong className="text-slate-200">{p.clientName}</strong> ·{" "}
                      {p.isFree ? (
                        <>
                          Dev Fee: <strong className="text-teal-300">FREE (LKR 0)</strong> ·{" "}
                        </>
                      ) : (
                        <>
                          Dev Fee: <strong className="text-white">{formatLKR(p.totalBudget)}</strong> ·{" "}
                          Paid: <strong className="text-emerald-300">{formatLKR(received)}</strong> ·{" "}
                          Remaining: <strong className="text-amber-300">{formatLKR(remaining)}</strong> ·{" "}
                        </>
                      )}
                      Costs: <strong className="text-rose-300">{formatLKR(projectExpenses)}</strong> ·{" "}
                      {p.stage === "completed" ? "Completed" : "Target"}: {formatDate(p.targetLaunchDate)}
                    </p>
                    {(p.description || p.demoNotes) && (
                      <p className="mt-2 text-xs text-slate-300">
                        <span className="text-slate-500">Scope:</span> {p.description || p.demoNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/projects/${encodeURIComponent(p.id)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 ring-1 ring-cyan-500/35 hover:bg-cyan-500/25"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open Workspace
                    </Link>
                    {canEdit && p.stage === "completed" && (
                      <Link
                        href={`/projects/${encodeURIComponent(p.id)}?startUpdate=1`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/15 px-3 py-1.5 text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25"
                      >
                        <Rocket className="h-3.5 w-3.5" /> Update App
                      </Link>
                    )}
                    {canViewGithub &&
                      p.githubUrl &&
                      /^https?:\/\//i.test(p.githubUrl) && (
                        <a
                          href={p.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-slate-400 hover:bg-slate-700"
                        >
                          <FolderGit2 className="h-3.5 w-3.5" /> GitHub
                        </a>
                      )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openTrackerModal(p)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
                      >
                        <Link2 className="h-3.5 w-3.5" /> Client Tracker
                      </button>
                    )}
                    {canInvoice && (
                      <Link
                        href={`/invoices?projectId=${encodeURIComponent(p.id)}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" /> Create Invoice
                      </Link>
                    )}
                    {canEdit && (
                      <>
                        <select
                          value={p.stage}
                          onChange={(e) =>
                            updateProject(p.id, { stage: e.target.value as ProjectStage })
                          }
                          className="rounded-lg border border-slate-700 bg-[#060d1a] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>
                              {STAGE_LABEL[st]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setMsProjectId(p.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Milestone
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Milestones table */}
                <div className="mt-4 overflow-x-auto">
                  {p.milestones.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-800 py-4 text-center text-xs text-slate-500">
                      No milestones defined yet.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-4 font-medium">Milestone</th>
                          <th className="py-2 pr-4 font-medium">Due Date</th>
                          <th className="py-2 pr-4 font-medium text-right">Amount</th>
                          <th className="py-2 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {(() => {
                          const effectiveStatuses = getMilestoneEffectiveStatuses(
                            p.milestones,
                            received
                          );
                          return p.milestones.map((m, idx) => (
                            <tr key={m.id}>
                              <td className="py-2.5 pr-4 font-medium text-slate-200">{m.title}</td>
                              <td className="py-2.5 pr-4 text-slate-400">{formatDate(m.dueDate)}</td>
                              <td className="py-2.5 pr-4 text-right font-semibold text-white">
                                {formatLKR(m.amount)}
                              </td>
                              <td className="py-2.5 text-right">
                                <StatusBadge status={effectiveStatuses[idx]} />
                              </td>
                            </tr>
                          ));
                        })()}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Client Live Tracker & Daily Updates Modal */}
      <Modal
        open={Boolean(activeTrackerProject)}
        onClose={() => setTrackerProjectId(null)}
        maxWidthClass="max-w-2xl"
        title={
          activeTrackerProject
            ? `Client Tracker — ${getProjectDisplayCode(activeTrackerProject)}`
            : "Client Tracker"
        }
      >
        {activeTrackerProject && (() => {
          const p = activeTrackerProject;
          const code = getProjectDisplayCode(p);
          const pct = computeProgressPercent(p);
          const hasToken = Boolean(p.trackerToken);
          const trackerUrl = p.trackerToken ? getTrackerUrl(p.trackerToken) : "";
          const latestNote = (p.dailyUpdates ?? [])[0]?.note ?? "";
          const mailSubject = `${code} — ${p.name} Progress Update (${pct}%)`;
          const mailBody = `Hi ${p.clientName},\n\nHere is your live project progress link for ${p.name} (${code}):\n${trackerUrl}\n\nCurrent status: ${pct}% complete (${STAGE_LABEL[p.stage]})${latestNote ? `\nLatest update: ${latestNote}` : ""}\n\nBest regards,\nRDK Software\n091 492 3812`;
          const waText = `Hello ${p.clientName}, here is your live RDK Software progress link for *${p.name}* (${code}):\n\n${trackerUrl}\n\nProgress: *${pct}%* · ${STAGE_LABEL[p.stage]}${latestNote ? `\nLatest update: ${latestNote}` : ""}`;
          const client = clients.find((c) => c.id === p.clientId);
          const waPhone = (client?.phone ?? "").replace(/\D/g, "");
          const waHref = waPhone
            ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}`
            : `https://wa.me/?text=${encodeURIComponent(waText)}`;

          return (
            <div className="space-y-5 text-xs">
              {/* Share link controls */}
              <div className="rounded-xl border border-slate-700/80 bg-[#060d1a] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">Private Tracking Link (Zero payments shown)</p>
                    <p className="text-[11px] text-slate-400">
                      Opaque random token — revocable anytime without changing {code}.
                    </p>
                  </div>
                  {hasToken && (
                    <button
                      type="button"
                      onClick={() => setProjectTrackerEnabled(p.id, !p.trackerEnabled)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        p.trackerEnabled
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                          : "border-slate-600 bg-slate-800 text-slate-300"
                      }`}
                    >
                      {p.trackerEnabled ? "Link Active (Click to Disable)" : "Link Disabled (Click to Enable)"}
                    </button>
                  )}
                </div>

                {!hasToken ? (
                  <button
                    type="button"
                    onClick={() => void enableProjectTracker(p.id, false)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    <Link2 className="h-4 w-4" />
                    Generate Private Tracking Link
                  </button>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        readOnly
                        value={trackerUrl}
                        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#0b162c] px-3 py-2 font-mono text-[11px] text-sky-300"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCopyTrackerLink(trackerUrl, code)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Copied" : "Copy"}
                      </button>
                      <a
                        href={trackerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Preview
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("Generate a new random link? The old link will stop working immediately.")) {
                          void enableProjectTracker(p.id, true);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:underline"
                    >
                      <RefreshCw className="h-3 w-3" /> Regenerate token (revokes old link)
                    </button>
                  </>
                )}
              </div>

              {/* Client-visible Description & Progress % */}
              <div className="rounded-xl border border-slate-800 bg-[#081224] p-4 space-y-3">
                <p className="font-semibold text-white">Client-Visible Details</p>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Project Description</label>
                  <textarea
                    rows={2}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Short client-friendly scope summary…"
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-40">
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Progress % (blank = auto {pct}%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={editProgress}
                      onChange={(e) => setEditProgress(e.target.value)}
                      placeholder="Auto"
                      className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveTrackerMeta(p)}
                    className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    Save &amp; Sync
                  </button>
                </div>
              </div>

              {/* Post Daily Update */}
              <form
                onSubmit={(e) => void handlePostUpdate(e, p)}
                className="rounded-xl border border-slate-800 bg-[#081224] p-4 space-y-2.5"
              >
                <p className="font-semibold text-white">Post Daily Update</p>
                <textarea
                  rows={2}
                  required
                  value={updateNote}
                  onChange={(e) => setUpdateNote(e.target.value)}
                  placeholder="e.g., Finished booking calendar & admin UI. Starting testing tomorrow."
                  className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  <input
                    type="url"
                    value={updateDemoUrl}
                    onChange={(e) => setUpdateDemoUrl(e.target.value)}
                    placeholder="Optional demo preview URL (https://…)"
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    <Send className="h-3.5 w-3.5" /> Post Update
                  </button>
                </div>

                {(p.dailyUpdates ?? []).length > 0 && (
                  <ul className="mt-3 max-h-40 space-y-2 overflow-y-auto pt-2 border-t border-slate-800">
                    {(p.dailyUpdates ?? []).map((u) => (
                      <li key={u.id} className="flex items-start justify-between gap-2 rounded-lg bg-[#060d1a] p-2.5">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold text-amber-300">
                            {formatDateTime(u.createdAt)} · {u.authorName}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-200 whitespace-pre-line">{u.note}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteDailyUpdate(p.id, u.id)}
                          aria-label="Delete update"
                          className="shrink-0 rounded-md p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </form>

              {/* Email & WhatsApp Share */}
              {hasToken && (
                <div className="rounded-xl border border-slate-800 bg-[#081224] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-white">Send to Client</p>
                    {p.lastEmailSentAt && (
                      <span className="text-[10px] font-medium text-emerald-300">
                        Last sent: {formatDateTime(p.lastEmailSentAt)}
                        {p.lastEmailTo ? ` → ${p.lastEmailTo}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="client@company.com"
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={sendingEmail}
                      onClick={() => openEmailPreview(p, trackerUrl, false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-3.5 py-2 text-xs font-bold text-[#04121c] hover:bg-sky-300 disabled:opacity-50"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Send Email
                    </button>
                    {p.lastEmailSentAt && (
                      <button
                        type="button"
                        disabled={sendingEmail}
                        onClick={() => openEmailPreview(p, trackerUrl, true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Resend Email
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        void logActivity(
                          "CLIENT_WHATSAPP_SHARED",
                          "project",
                          p.id,
                          `Opened WhatsApp tracker share for ${code}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3.5 py-2 text-xs font-bold text-[#04121c] hover:opacity-90"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Share on WhatsApp
                    </a>
                    <a
                      href={`mailto:${encodeURIComponent(clientEmail.trim())}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`}
                      onClick={() =>
                        void logActivity(
                          "CLIENT_EMAIL_DRAFTED",
                          "project",
                          p.id,
                          `Opened email draft for ${code}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <Mail className="h-3.5 w-3.5" /> Email Draft (mailto)
                    </a>
                  </div>
                </div>
              )}

              {emailStatus && (
                <p
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    emailStatus.ok
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {emailStatus.text}
                </p>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Email Template Preview Popup (Confirm before sending) */}
      <Modal
        open={Boolean(previewEmail)}
        onClose={() => {
          if (!sendingEmail) setPreviewEmail(null);
        }}
        title={previewEmail?.isResend ? "Preview & Resend Client Email" : "Preview & Send Client Email"}
        maxWidthClass="max-w-3xl"
      >
        {previewEmail && (() => {
          const { project: p, trackerUrl, isResend, subject } = previewEmail;
          const code = getProjectDisplayCode(p);
          const pct = computeProgressPercent(p);
          const latestNote = (p.dailyUpdates ?? [])[0]?.note ?? "";
          const origin = typeof window !== "undefined" ? window.location.origin : "";
          const previewHtml = buildProjectEmailHtml({
            projectCode: code,
            projectName: p.name,
            clientName: p.clientName,
            stageLabel: STAGE_LABEL[p.stage],
            progressPercent: pct,
            latestNote,
            trackerUrl,
            headerImageSrc: `${origin}/email/email-header.png`,
            footerImageSrc: `${origin}/email/email-footer.png`,
          });

          return (
            <div className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">From</label>
                  <input
                    readOnly
                    value="RDK Software <notifications.rdksoftware@gmail.com>"
                    className="w-full rounded-lg border border-slate-700 bg-[#081224] px-3 py-2 text-xs text-slate-300"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">To (Client Email)</label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) =>
                    setPreviewEmail((prev) =>
                      prev ? { ...prev, subject: e.target.value } : null
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-700 bg-white">
                <iframe
                  title="Client Email Template Preview"
                  srcDoc={previewHtml}
                  sandbox=""
                  className="h-[520px] w-full border-0 bg-white"
                />
              </div>

              {emailStatus && !emailStatus.ok && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {emailStatus.text}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => setPreviewEmail(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => void handleConfirmSendEmail()}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-50 ${
                    isResend
                      ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                      : "bg-sky-400 text-[#04121c] hover:bg-sky-300"
                  }`}
                >
                  {isResend ? <RefreshCw className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
                  {sendingEmail
                    ? "Sending…"
                    : isResend
                      ? "Confirm & Resend Email"
                      : "Confirm & Send Email"}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* New Project Modal */}
      <Modal
        open={openProject}
        onClose={() => setOpenProject(false)}
        title="Create Project"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Project Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Client *</label>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="">Select client…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName || c.name}
                  </option>
                ))}
              </select>
              {clients.length === 0 && (
                <p className="mt-1 text-[11px] text-amber-300">
                  Add a client first on the Clients page.
                </p>
              )}
            </div>
          </div>

          {/* Pricing Package Selection (from rdksoftware.com/pricing) */}
          <div className="rounded-xl border border-slate-800 bg-[#081224] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-cyan-300">
                RDK Pricing Package (Launch Offer)
              </p>
              <span className="text-[10px] text-slate-400">
                Up to 10 pages/screens · 2 revisions
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {BUILD_PACKAGES.map((pkg) => {
                const active = packageType === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setPackageType(pkg.id);
                      if (pkg.id !== "custom") {
                        setTotalBudget(String(calculateSuggestedBudget(pkg.id, hostingPlan)));
                      }
                    }}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? "border-cyan-400 bg-cyan-500/15 text-white"
                        : "border-slate-700 bg-[#060d1a] text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <p className="text-xs font-semibold">{pkg.name.replace(" Development", "")}</p>
                    <p className="mt-0.5 text-[11px] font-bold text-cyan-300 tabular-nums">
                      {pkg.price > 0 ? formatLKR(pkg.price) : "Custom quote"}
                    </p>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-300">
                Hosting &amp; Maintenance Plan
              </label>
              <select
                value={hostingPlan}
                onChange={(e) => {
                  const nextPlan = e.target.value as HostingPlanId;
                  setHostingPlan(nextPlan);
                  if (packageType !== "custom") {
                    setTotalBudget(String(calculateSuggestedBudget(packageType, nextPlan)));
                  }
                }}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                {HOSTING_PLANS.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.shortLabel}
                    {plan.badge ? ` (${plan.badge})` : ""}
                  </option>
                ))}
              </select>
              {(() => {
                const info = getHostingOption(hostingPlan);
                return info ? (
                  <p className="mt-1 text-[10px] text-slate-400">{info.note}</p>
                ) : null;
              })()}
            </div>

            {/* Special Project Modes: Free / Complimentary & Previous Completed Work */}
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-xs text-teal-200">
                <input
                  type="checkbox"
                  checked={isFreeProject}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsFreeProject(checked);
                    if (checked) {
                      setTotalBudget("0");
                      setApplyStandardSplit(false);
                    } else {
                      setTotalBudget(String(calculateSuggestedBudget(packageType, hostingPlan)));
                      setApplyStandardSplit(true);
                    }
                  }}
                  className="accent-teal-400"
                />
                <span><strong>Free / Complimentary</strong> (Family / Friend)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs text-violet-200">
                <input
                  type="checkbox"
                  checked={isPastProject}
                  onChange={(e) => {
                    setIsPastProject(e.target.checked);
                    if (e.target.checked) setTargetLaunchManual(true);
                  }}
                  className="accent-violet-400"
                />
                <span><strong>Previous Completed Project</strong> (Past work)</span>
              </label>
            </div>

            {isFreeProject && (
              <input
                type="text"
                value={freeReason}
                onChange={(e) => setFreeReason(e.target.value)}
                placeholder="Reason (e.g., Family Member, Close Friend, Internal Demo)"
                className="w-full rounded-xl border border-teal-500/35 bg-[#060d1a] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-teal-400 focus:outline-none"
              />
            )}

            {isPastProject && !isFreeProject && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-violet-200">
                <input
                  type="checkbox"
                  checked={markPastPaid}
                  onChange={(e) => setMarkPastPaid(e.target.checked)}
                  className="accent-violet-400"
                />
                Mark milestones as <strong>Already Paid in Full</strong>
              </label>
            )}

            {/* 40/30/30 Standard Payment Schedule */}
            {!isFreeProject && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={applyStandardSplit}
                  onChange={(e) => setApplyStandardSplit(e.target.checked)}
                  className="accent-cyan-400"
                />
                Auto-create standard <strong>40% / 30% / 30%</strong> payment milestones
              </label>
            )}
            {!isFreeProject && applyStandardSplit && (Number(totalBudget) || 0) > 0 && (() => {
              const devFee = Number(totalBudget) || 0;
              const [a1, a2, a3] = computePaymentSplit(devFee);
              const amounts = [a1, a2, a3];
              const hInfo = getHostingOption(hostingPlan);
              const planFee = hInfo?.recurringFee ?? 0;
              const isYearly = hInfo?.billingCycle === "yearly";
              const isMonthly = hInfo?.billingCycle === "monthly";
              return (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_SPLIT_STEPS.map((st, idx) => (
                      <div
                        key={st.title}
                        className="rounded-lg border border-slate-800 bg-[#060d1a] px-2.5 py-2"
                      >
                        <p className="text-[10px] font-semibold text-amber-300">{st.percent}%</p>
                        <p className="text-xs font-bold text-white tabular-nums">
                          {formatLKR(amounts[idx])}
                        </p>
                        <p className="truncate text-[10px] text-slate-400">{st.desc}</p>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg border border-cyan-500/25 bg-[#060d1a] px-3 py-2 text-[11px] space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>Development Budget (40/30/30)</span>
                      <span className="font-bold text-white tabular-nums">{formatLKR(devFee)}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>
                        Plan Fee ({isYearly ? "Yearly — once upfront" : isMonthly ? "Monthly" : "None"})
                      </span>
                      <span className="font-semibold text-cyan-300 tabular-nums">
                        {planFee > 0
                          ? `${formatLKR(planFee)}${isYearly ? " / yr" : " / mo"}`
                          : "Rs. 0"}
                      </span>
                    </div>
                    {isYearly && planFee > 0 && (
                      <div className="flex justify-between border-t border-slate-800 pt-1 text-amber-300 font-bold">
                        <span>Combined Total (Dev + 1st Year Plan)</span>
                        <span className="tabular-nums">{formatLKR(devFee + planFee)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Project Description (shown to client on tracking link)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of what we are building…"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Budget (LKR) {isFreeProject ? "(Free)" : "*"}
              </label>
              <input
                type="number"
                required={!isFreeProject}
                disabled={isFreeProject}
                min="0"
                value={isFreeProject ? "0" : totalBudget}
                onChange={(e) => setTotalBudget(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none disabled:opacity-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Start Date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setStartDate(nextStart);
                  if (!targetLaunchManual && nextStart) {
                    setTargetLaunchDate(addDaysISO(nextStart, 14));
                  }
                }}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs text-slate-300">Target Launch</label>
                {targetLaunchManual && startDate && (
                  <button
                    type="button"
                    onClick={() => {
                      setTargetLaunchDate(addDaysISO(startDate, 14));
                      setTargetLaunchManual(false);
                    }}
                    className="cursor-pointer text-[10px] font-medium text-cyan-400 hover:underline"
                  >
                    Reset +2w
                  </button>
                )}
              </div>
              <input
                type="date"
                value={targetLaunchDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setTargetLaunchDate(val);
                  setTargetLaunchManual(Boolean(val));
                }}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
              {!targetLaunchManual && startDate && (
                <p className="mt-1 text-[10px] text-slate-500">Auto-set to +2 weeks from start</p>
              )}
            </div>
          </div>
          {canViewGithub && (
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                GitHub Repository URL (CEO &amp; Directors only)
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/org/repo"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs text-slate-300">Internal Demo / Sprint Notes</label>
            <textarea
              rows={2}
              value={demoNotes}
              onChange={(e) => setDemoNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpenProject(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              {isPastProject ? "Save Completed Project" : "Create Project & Send Email"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Milestone Modal */}
      <Modal
        open={Boolean(msProjectId)}
        onClose={() => setMsProjectId(null)}
        title="Add Milestone"
      >
        <form onSubmit={handleAddMilestone} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Milestone Title *</label>
            <input
              required
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="e.g., Sprint 2 — Core API & Admin UI"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Amount (LKR) *</label>
              <input
                type="number"
                required
                min="0"
                value={msAmount}
                onChange={(e) => setMsAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Due Date *</label>
              <input
                type="date"
                required
                value={msDue}
                onChange={(e) => setMsDue(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMsProjectId(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Add Milestone
            </button>
          </div>
        </form>
      </Modal>

      {/* Welcome Email Preview Popup (auto-opens after Create Project) */}
      <Modal
        open={Boolean(welcomePreview)}
        onClose={() => {
          if (!sendingWelcome) setWelcomePreview(null);
        }}
        title="Project Created — Send Welcome Email"
        maxWidthClass="max-w-3xl"
      >
        {welcomePreview && (() => {
          const p = welcomePreview.project;
          const pkg = getPackageOption(p.packageType);
          const hosting = getHostingOption(p.hostingPlan);
          const cycleLabel =
            hosting?.billingCycle === "yearly"
              ? "per year"
              : hosting?.billingCycle === "monthly"
                ? "per month"
                : "";
          const origin = typeof window !== "undefined" ? window.location.origin : "";
          const html = buildWelcomeEmailHtml({
            projectCode: getProjectDisplayCode(p),
            projectName: p.name,
            clientName: p.clientName,
            packageName: pkg?.name ?? "Custom Software",
            hostingPlanName: hosting?.name ?? "No Plan Selected",
            hostingCycleLabel: cycleLabel,
            hostingRecurringFee: hosting?.recurringFee ?? 0,
            projectBudget: p.totalBudget,
            startDate: p.startDate,
            targetLaunchDate: p.targetLaunchDate,
            trackerUrl: p.trackerToken ? getTrackerUrl(p.trackerToken) : undefined,
            headerImageSrc: `${origin}/email/email-header.png`,
            footerImageSrc: `${origin}/email/email-footer.png`,
          });
          return (
            <div className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    From (Reply-To: {COMPANY_INFO.email})
                  </label>
                  <input
                    readOnly
                    value={`RDK Software <${COMPANY_INFO.notificationsEmail}>`}
                    className="w-full rounded-lg border border-slate-700 bg-[#081224] px-3 py-2 text-xs text-slate-300"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">To (Client Email)</label>
                  <input
                    type="email"
                    required
                    value={welcomePreview.to}
                    onChange={(e) =>
                      setWelcomePreview((prev) =>
                        prev ? { ...prev, to: e.target.value } : null
                      )
                    }
                    placeholder="client@company.com"
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Subject</label>
                <input
                  type="text"
                  value={welcomePreview.subject}
                  onChange={(e) =>
                    setWelcomePreview((prev) =>
                      prev ? { ...prev, subject: e.target.value } : null
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              {welcomeStatus && !welcomeStatus.ok && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {welcomeStatus.text}
                </p>
              )}
              <div className="overflow-hidden rounded-2xl border border-slate-700 bg-white">
                <iframe
                  title="Project Welcome Email Preview"
                  srcDoc={html}
                  sandbox=""
                  className="h-[520px] w-full border-0 bg-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={sendingWelcome}
                  onClick={() => setWelcomePreview(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Skip for Now
                </button>
                <button
                  type="button"
                  disabled={sendingWelcome}
                  onClick={() => void handleConfirmSendWelcome()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-sky-400 px-5 py-2 text-xs font-bold text-[#04121c] hover:bg-sky-300 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sendingWelcome ? "Sending…" : "Confirm & Send Welcome Email"}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <PortalShell requiredPermission="view_projects">
      <ProjectsContent />
    </PortalShell>
  );
}
