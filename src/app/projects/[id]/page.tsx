"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  FilePlus2,
  FolderGit2,
  Link2,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Trash2,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { addDaysISO, formatDate, formatDateTime, formatLKR, todayISO } from "@/lib/format";
import {
  buildCompletionEmailHtml,
  buildCompletionEmailSubject,
  type CompletionEmailMode,
} from "@/lib/completion-email-template";
import {
  buildProjectEmailHtml,
  buildProjectEmailSubject,
} from "@/lib/project-email-template";
import {
  BUILD_PACKAGES,
  buildStandardMilestones,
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
import { hasPermission } from "@/lib/rbac";
import {
  computeOverallFromStages,
  getCurrentStageProgress,
  getProjectDisplayCode,
  getStageProgressMap,
  getTrackerUrl,
  resolveStageFromProgress,
  STAGE_LABEL,
  TRACKER_STAGES,
} from "@/lib/tracker";
import type {
  AppUpdateStatus,
  HostingPlanId,
  PackageType,
  Project,
  ProjectStage,
  TrackableStage,
} from "@/lib/types";

function ProjectWorkspaceInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const projectId = decodeURIComponent(typeof params?.id === "string" ? params.id : "");

  const { user } = useAuth();
  const {
    projects,
    clients,
    invoices,
    expenses,
    loadingData,
    updateProject,
    updateStageProgress,
    addMilestone,
    enableProjectTracker,
    setProjectTrackerEnabled,
    addDailyUpdate,
    deleteDailyUpdate,
    addAppUpdate,
    updateAppUpdate,
    deleteAppUpdate,
    logActivity,
  } = useData();

  const canEdit = hasPermission(user?.role, "manage_projects");
  const canInvoice = hasPermission(user?.role, "manage_invoices");
  const canViewGithub = user?.role === "ceo" || user?.role === "director";

  const project: Project | null = useMemo(
    () => projects.find((p) => p.id === projectId) ?? null,
    [projects, projectId]
  );

  const client = useMemo(
    () => (project ? clients.find((c) => c.id === project.clientId) ?? null : null),
    [clients, project]
  );

  const [copied, setCopied] = useState(false);
  const [updateNote, setUpdateNote] = useState("");
  const [updateDemoUrl, setUpdateDemoUrl] = useState("");
  const [descDraft, setDescDraft] = useState<string | null>(null);
  const [startDateDraft, setStartDateDraft] = useState<string | null>(null);
  const [targetDateDraft, setTargetDateDraft] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [previewEmail, setPreviewEmail] = useState<{
    isResend: boolean;
    subject: string;
  } | null>(null);

  const [openMs, setOpenMs] = useState(false);
  const [msTitle, setMsTitle] = useState("");
  const [msAmount, setMsAmount] = useState("");
  const [msDue, setMsDue] = useState(todayISO());

  // Full Edit Project Details modal state
  const [openEditProj, setOpenEditProj] = useState(false);
  const [epName, setEpName] = useState("");
  const [epClientId, setEpClientId] = useState("");
  const [epPackage, setEpPackage] = useState<PackageType>("web");
  const [epHosting, setEpHosting] = useState<HostingPlanId>("none");
  const [epBudget, setEpBudget] = useState("0");
  const [epIsFree, setEpIsFree] = useState(false);
  const [epFreeReason, setEpFreeReason] = useState("");
  const [epStage, setEpStage] = useState<ProjectStage>("discovery");
  const [epStartDate, setEpStartDate] = useState("");
  const [epTargetDate, setEpTargetDate] = useState("");
  const [epDesc, setEpDesc] = useState("");
  const [epGithubUrl, setEpGithubUrl] = useState("");
  const [epNotes, setEpNotes] = useState("");

  // Post-launch App Update / Version Release modal state
  const [openNewUpdate, setOpenNewUpdate] = useState(
    () => searchParams.get("startUpdate") === "1"
  );
  const [relVersion, setRelVersion] = useState("v1.1.0");
  const [relTitle, setRelTitle] = useState("");
  const [relNotes, setRelNotes] = useState("");
  const [relTargetDate, setRelTargetDate] = useState(() => addDaysISO(todayISO(), 7));
  const [draftRelPct, setDraftRelPct] = useState<Record<string, number>>({});

  // Project Completed / Update Completed custom email popup
  const [completionModal, setCompletionModal] = useState<{
    mode: CompletionEmailMode;
    isResend: boolean;
    releaseId?: string;
    version?: string;
    to: string;
    subject: string;
    liveUrl: string;
    body: string;
    showPreview: boolean;
  } | null>(null);
  const [sendingCompletion, setSendingCompletion] = useState(false);

  // Local slider drag state so dragging feels silky smooth before committing
  const [draftPercents, setDraftPercents] = useState<Partial<Record<TrackableStage, number>>>({});

  if (loadingData && !project) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-400">
        Loading project workspace…
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto mt-12 max-w-md rounded-2xl border border-slate-800 bg-[#0b162c] p-8 text-center">
        <p className="text-lg font-semibold text-white">Project not found</p>
        <p className="mt-2 text-sm text-slate-400">
          This project may have been removed or belongs to another session.
        </p>
        <Link
          href="/projects"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Projects
        </Link>
      </div>
    );
  }

  const code = getProjectDisplayCode(project);
  const stageMap = getStageProgressMap(project);
  const effectiveMap = { ...stageMap, ...draftPercents };
  const overallPct = computeOverallFromStages(effectiveMap);
  const currentStagePct = getCurrentStageProgress(project.stage, effectiveMap);
  const descValue = descDraft ?? project.description ?? project.demoNotes ?? "";
  const startDateValue = startDateDraft ?? project.startDate ?? "";
  const targetDateValue = targetDateDraft ?? project.targetLaunchDate ?? "";
  const clientEmailValue = emailInput ?? client?.email ?? project.lastEmailTo ?? "";

  const received = getProjectDevPaid(project.id, invoices);
  const projectExpenses = expenses
    .filter((exp) => exp.projectId === project.id && exp.status === "approved")
    .reduce((s, exp) => s + exp.amount, 0);
  const remaining = Math.max(0, project.totalBudget - received);
  const devDue = getProjectDevDueStatus(project, received);
  const planInfo = getProjectPlanStatus(project);

  const hasToken = Boolean(project.trackerToken);
  const trackerUrl = project.trackerToken ? getTrackerUrl(project.trackerToken) : "";
  const latestNote = (project.dailyUpdates ?? [])[0]?.note ?? "";
  const waText = `Hello ${project.clientName}, here is your live RDK Software progress link for *${project.name}* (${code}):\n\n${trackerUrl}\n\nOverall Progress: *${overallPct}%*\n${STAGE_LABEL[project.stage]}: *${currentStagePct}%*${latestNote ? `\nLatest update: ${latestNote}` : ""}`;
  const waPhone = (client?.phone ?? "").replace(/\D/g, "");
  const waHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}`
    : `https://wa.me/?text=${encodeURIComponent(waText)}`;
  const mailSubject = buildProjectEmailSubject(code, project.name, overallPct);
  const mailBody = `Hi ${project.clientName},\n\nHere is your live project link for ${project.name} (${code}):\n${trackerUrl}\n\nOverall progress: ${overallPct}%\nCurrent stage (${STAGE_LABEL[project.stage]}): ${currentStagePct}%${latestNote ? `\nLatest update: ${latestNote}` : ""}\n\nBest regards,\nRDK Software\n091 492 3812`;

  const commitStagePercent = async (stageId: TrackableStage, pct: number) => {
    setDraftPercents((prev) => {
      const next = { ...prev };
      delete next[stageId];
      return next;
    });
    const prevStage = project.stage;
    const nextMap = { ...stageMap, [stageId]: pct };
    const nextStage = resolveStageFromProgress(nextMap);
    await updateStageProgress(project.id, stageId, pct);
    if (nextStage === "completed" && prevStage !== "completed") {
      setStatusMsg({
        ok: true,
        text: "All 5 stages reached 100% — project marked Completed and synced to client link!",
      });
    } else if (nextStage !== prevStage) {
      setStatusMsg({
        ok: true,
        text: `${STAGE_LABEL[stageId]} reached ${pct}% — stage auto-advanced to ${STAGE_LABEL[nextStage]}!`,
      });
    } else {
      setStatusMsg({
        ok: true,
        text: `${STAGE_LABEL[stageId]} updated to ${pct}% — synced live!`,
      });
    }
  };

  const handleSaveDesc = async () => {
    await updateProject(project.id, { description: descValue.trim() });
    setDescDraft(null);
    setStatusMsg({ ok: true, text: "Client-visible description saved & synced!" });
  };

  const handleSaveDates = async () => {
    if (!startDateValue) return;
    await updateProject(project.id, {
      startDate: startDateValue,
      targetLaunchDate: targetDateValue || addDaysISO(startDateValue, 14),
    });
    setStartDateDraft(null);
    setTargetDateDraft(null);
    setStatusMsg({ ok: true, text: "Project dates saved & synced to client link!" });
  };

  const handlePostUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateNote.trim()) return;
    await addDailyUpdate(project.id, updateNote, updateDemoUrl);
    setUpdateNote("");
    setUpdateDemoUrl("");
    setStatusMsg({ ok: true, text: "Daily update posted live to client tracker!" });
  };

  const handleCopy = async () => {
    if (!trackerUrl) return;
    try {
      await navigator.clipboard.writeText(trackerUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      void logActivity("TRACKER_LINK_COPIED", "project", code, `Copied tracking link for ${code}`);
    } catch {
      window.prompt("Copy this private tracking link:", trackerUrl);
    }
  };

  const openEmailPreview = (isResend: boolean) => {
    if (!clientEmailValue.trim()) {
      setStatusMsg({ ok: false, text: "Enter the client's email address first." });
      return;
    }
    setStatusMsg(null);
    setPreviewEmail({
      isResend,
      subject: buildProjectEmailSubject(code, project.name, overallPct),
    });
  };

  const handleConfirmSendEmail = async () => {
    if (!previewEmail || !trackerUrl) return;
    const recipient = clientEmailValue.trim();
    if (!recipient) {
      setStatusMsg({ ok: false, text: "Enter the client's email address first." });
      return;
    }
    setSendingEmail(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/send-project-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: recipient,
          subject: previewEmail.subject.trim(),
          projectCode: code,
          projectName: project.name,
          clientName: project.clientName,
          stageLabel: STAGE_LABEL[project.stage],
          progressPercent: overallPct,
          latestNote,
          trackerUrl,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) {
        setStatusMsg({ ok: false, text: json.error ?? "Failed to send email." });
      } else {
        await updateProject(project.id, {
          lastEmailSentAt: new Date().toISOString(),
          lastEmailTo: recipient,
        });
        setPreviewEmail(null);
        setStatusMsg({
          ok: true,
          text: previewEmail.isResend
            ? `Email resent to ${recipient}!`
            : `Branded email sent to ${recipient}!`,
        });
        void logActivity(
          previewEmail.isResend ? "CLIENT_EMAIL_RESENT" : "CLIENT_EMAIL_SENT",
          "project",
          project.id,
          `${previewEmail.isResend ? "Resent" : "Sent"} tracker email for ${code} (${overallPct}%) to ${recipient}`
        );
      }
    } catch (err) {
      setStatusMsg({ ok: false, text: err instanceof Error ? err.message : "Network error." });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    await addMilestone(project.id, {
      title: msTitle.trim(),
      amount: Number(msAmount) || 0,
      dueDate: msDue,
      status: "pending",
    });
    setMsTitle("");
    setMsAmount("");
    setOpenMs(false);
  };

  const openEditProjectModal = () => {
    setEpName(project.name);
    setEpClientId(project.clientId);
    setEpPackage(project.packageType ?? "web");
    setEpHosting(project.hostingPlan ?? "none");
    setEpBudget(String(project.totalBudget));
    setEpIsFree(Boolean(project.isFree));
    setEpFreeReason(project.freeReason ?? "");
    setEpStage(project.stage);
    setEpStartDate(project.startDate);
    setEpTargetDate(project.targetLaunchDate ?? "");
    setEpDesc(project.description ?? "");
    setEpGithubUrl(project.githubUrl ?? "");
    setEpNotes(project.demoNotes ?? "");
    setOpenEditProj(true);
  };

  const handleSaveEditProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cl = clients.find((c) => c.id === epClientId);
    const hostingInfo = getHostingOption(epHosting);
    const hasRecurring = Boolean(
      hostingInfo && hostingInfo.billingCycle !== "none" && hostingInfo.recurringFee > 0
    );
    const finalBudget = epIsFree ? 0 : Math.max(0, Number(epBudget) || 0);
    await updateProject(project.id, {
      name: epName.trim(),
      clientId: cl?.id ?? project.clientId,
      clientName: cl ? cl.companyName || cl.name : project.clientName,
      packageType: epPackage,
      hostingPlan: epHosting,
      selfHostingFee:
        !epIsFree && hostingInfo && hostingInfo.oneTimeFee > 0 ? hostingInfo.oneTimeFee : 0,
      maintenanceFee: hasRecurring ? hostingInfo?.recurringFee : 0,
      planStartDate: hasRecurring
        ? project.planStartDate || epTargetDate || epStartDate
        : project.planStartDate,
      planNextDueDate: hasRecurring
        ? project.planNextDueDate || epTargetDate || epStartDate
        : project.planNextDueDate,
      isFree: epIsFree,
      freeReason: epIsFree ? epFreeReason.trim() || "Family / Complimentary" : "",
      paymentPlan: epIsFree ? "free" : project.paymentPlan === "free" ? "40_30_30" : project.paymentPlan,
      totalBudget: finalBudget,
      stage: epStage,
      ...(epStage === "completed"
        ? {
            stageProgress: {
              discovery: 100,
              prototyping: 100,
              development: 100,
              testing: 100,
              handover: 100,
            },
          }
        : {}),
      startDate: epStartDate,
      targetLaunchDate: epTargetDate || undefined,
      description: epDesc.trim(),
      githubUrl:
        epGithubUrl.trim() && /^https?:\/\//i.test(epGithubUrl.trim())
          ? epGithubUrl.trim()
          : "",
      demoNotes: epNotes.trim(),
    });
    setOpenEditProj(false);
    setStatusMsg({ ok: true, text: "Project details updated & synced!" });
  };

  const handleApplyStandardSplit = async () => {
    const generated = buildStandardMilestones(
      project.totalBudget,
      project.startDate,
      project.targetLaunchDate
    );
    await updateProject(project.id, {
      paymentPlan: "40_30_30",
      milestones: [...project.milestones, ...generated],
    });
    setStatusMsg({
      ok: true,
      text: "Added 40% / 30% / 30% standard payment milestones!",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Back link */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-cyan-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Projects
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-300">
              {code}
            </span>
            <h1 className="text-2xl font-bold text-white">{project.name}</h1>
            <StatusBadge status={project.stage} />
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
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
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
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
            {project.trackerToken && project.trackerEnabled && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Client Link Live
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Client: <strong className="text-slate-200">{project.clientName}</strong> · Start:{" "}
            {formatDate(project.startDate)} · Target: {formatDate(project.targetLaunchDate)}
          </p>
          {(project.packageType || project.hostingPlan) && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
              {project.packageType && (
                <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-medium text-cyan-200">
                  {getPackageOption(project.packageType)?.name ?? project.packageType}
                </span>
              )}
              {project.hostingPlan && (() => {
                const h = getHostingOption(project.hostingPlan);
                return h ? (
                  <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-slate-300">
                    {h.shortLabel}
                  </span>
                ) : null;
              })()}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (() => {
            const activeUpdate = (project.appUpdates ?? []).find((u) => u.status !== "released");
            const latestReleased = (project.appUpdates ?? []).find((u) => u.status === "released");
            const isProjectDone = project.stage === "completed";
            const isUpdateMode = Boolean(latestReleased);
            const isEnabled = isProjectDone && !activeUpdate;
            const alreadySent = isUpdateMode
              ? Boolean(latestReleased?.completionEmailSentAt)
              : Boolean(project.lastCompletionEmailSentAt);

            const openCompletionPopup = (isResend: boolean) => {
              const mode: CompletionEmailMode = isUpdateMode
                ? "update_completed"
                : "project_completed";
              const ver = isUpdateMode ? latestReleased?.version : undefined;
              const defaultBody = isUpdateMode
                ? `We are pleased to let you know that update ${ver ?? ""} for ${project.name} is now live!\n\n${
                    latestReleased?.notes?.trim() ||
                    latestReleased?.title ||
                    "New improvements and fixes are now available."
                  }`
                : `We are thrilled to inform you that your project "${project.name}" (${code}) is now completed and ready!\n\nYou can access your project using the link below.`;
              setCompletionModal({
                mode,
                isResend,
                releaseId: isUpdateMode ? latestReleased?.id : undefined,
                version: ver,
                to:
                  (isUpdateMode
                    ? latestReleased?.completionEmailTo
                    : project.lastCompletionEmailTo) ||
                  client?.email ||
                  project.lastEmailTo ||
                  "",
                subject: buildCompletionEmailSubject(mode, code, project.name, ver),
                liveUrl: "",
                body: defaultBody,
                showPreview: false,
              });
            };

            return (
              <>
                <button
                  type="button"
                  disabled={!isEnabled}
                  title={
                    !isProjectDone
                      ? "Complete all 5 stages first to enable this button"
                      : activeUpdate
                        ? `Disabled while update ${activeUpdate.version} is in progress — mark it Released first`
                        : isUpdateMode
                          ? "Send update completed email with custom message"
                          : "Send project completed email with custom message"
                  }
                  onClick={() => openCompletionPopup(false)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    !isEnabled
                      ? "border border-slate-700 bg-slate-800/70 text-slate-400"
                      : isUpdateMode
                        ? "cursor-pointer bg-fuchsia-500 text-white hover:bg-fuchsia-400"
                        : "cursor-pointer bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  {activeUpdate
                    ? `Updating ${activeUpdate.version} (${activeUpdate.progress}%)`
                    : isUpdateMode
                      ? "Update Completed Send"
                      : "Send Project Completed"}
                </button>
                {isEnabled && alreadySent && (
                  <button
                    type="button"
                    onClick={() => openCompletionPopup(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {isUpdateMode ? "Resend Update Email" : "Resend Completed Email"}
                  </button>
                )}
              </>
            );
          })()}
          {canEdit && (project.stage === "completed" || (project.appUpdates ?? []).length > 0) && (
            <button
              type="button"
              onClick={() => {
                const count = (project.appUpdates ?? []).length;
                setRelVersion(`v1.${count + 1}.0`);
                setRelTitle("");
                setRelNotes("");
                setRelTargetDate(addDaysISO(todayISO(), 7));
                setOpenNewUpdate(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/15 px-3.5 py-2 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
            >
              <Rocket className="h-3.5 w-3.5" /> Start App Update
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={openEditProjectModal}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-white"
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit Project
            </button>
          )}
          {canViewGithub &&
            project.githubUrl &&
            /^https?:\/\//i.test(project.githubUrl) && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-slate-400 hover:bg-slate-700"
              >
                <FolderGit2 className="h-3.5 w-3.5" /> GitHub Repo
              </a>
            )}
          {hasToken && (
            <a
              href={trackerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open Client View
            </a>
          )}
          {canInvoice && (
            <Link
              href={`/invoices?projectId=${encodeURIComponent(project.id)}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
            >
              <FilePlus2 className="h-3.5 w-3.5" /> Create Invoice
            </Link>
          )}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            statusMsg.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Dual Progress Summary (matches client view) */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-sky-500/30 bg-[#0b162c] p-5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-sky-300 uppercase">
                Overall Progress (All 5 Stages)
              </p>
              <p className="mt-1 text-3xl font-extrabold text-white tabular-nums">{overallPct}%</p>
            </div>
            <p className="text-xs text-slate-400">
              {project.stage === "completed" ? "All stages done" : "Auto-averaged across 5 stages"}
            </p>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-[width] duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-[#0b162c] p-5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-amber-300 uppercase">
                Current Stage Progress
              </p>
              <p className="mt-1 text-3xl font-extrabold text-white tabular-nums">
                {currentStagePct}%
              </p>
            </div>
            <p className="text-xs font-semibold text-amber-200">{STAGE_LABEL[project.stage]}</p>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-[width] duration-300"
              style={{ width: `${currentStagePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Internal Financial Summary (NEVER shown on client tracking link) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-[11px] text-slate-400 uppercase">Budget</p>
          <p className="mt-1 text-lg font-bold text-white">{formatLKR(project.totalBudget)}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-[11px] text-slate-400 uppercase">Received</p>
          <p className="mt-1 text-lg font-bold text-emerald-300">{formatLKR(received)}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-[11px] text-slate-400 uppercase">Remaining</p>
          <p className="mt-1 text-lg font-bold text-amber-300">{formatLKR(remaining)}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-[11px] text-slate-400 uppercase">Approved Costs</p>
          <p className="mt-1 text-lg font-bold text-rose-300">{formatLKR(projectExpenses)}</p>
        </div>
      </div>

      {/* One-Click 40% / 30% / 30% Payment Tracker */}
      {project.totalBudget > 0 && (() => {
        const splits = computePaymentSplit(project.totalBudget);
        const thresholds = [splits[0], splits[0] + splits[1], project.totalBudget];
        const paidPct = Math.min(100, Math.round((received / project.totalBudget) * 100));
        return (
          <section className="rounded-2xl border border-amber-500/30 bg-[#0b162c] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Project Payments (40% / 30% / 30%)
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Total{" "}
                  <strong className="text-white">{formatLKR(project.totalBudget)}</strong> − Paid{" "}
                  <strong className="text-emerald-300">{formatLKR(received)}</strong> ={" "}
                  <strong className={remaining <= 0 ? "text-emerald-300" : "text-amber-300"}>
                    {remaining <= 0
                      ? "LKR 0 (Paid in full)"
                      : `${formatLKR(remaining)} remaining`}
                  </strong>
                </p>
              </div>
              {canInvoice && (
                <Link
                  href={`/invoices?projectId=${encodeURIComponent(project.id)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
                >
                  <FilePlus2 className="h-3.5 w-3.5" /> Manage Payments in Invoices
                </Link>
              )}
            </div>

            {/* Proportional 40 / 30 / 30 bar */}
            <div className="grid grid-cols-10 gap-1.5">
              <div className="col-span-4 h-2.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-300"
                  style={{ width: `${Math.min(100, (received / Math.max(1, splits[0])) * 100)}%` }}
                />
              </div>
              <div className="col-span-3 h-2.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      (Math.max(0, received - splits[0]) / Math.max(1, splits[1])) * 100
                    )}%`,
                  }}
                />
              </div>
              <div className="col-span-3 h-2.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      (Math.max(0, received - splits[0] - splits[1]) /
                        Math.max(1, splits[2])) *
                        100
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {PAYMENT_SPLIT_STEPS.map((st, idx) => {
                const isPaid = received >= thresholds[idx];
                const prevThreshold = idx === 0 ? 0 : thresholds[idx - 1];
                const paidTowardThis = Math.max(
                  0,
                  Math.min(splits[idx], received - prevThreshold)
                );
                const leftForThis = Math.max(0, splits[idx] - paidTowardThis);
                return (
                  <div
                    key={st.title}
                    className={`rounded-xl border p-4 ${
                      isPaid
                        ? "border-emerald-500/35 bg-emerald-500/10"
                        : "border-slate-800 bg-[#081224]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-extrabold ${
                          isPaid ? "text-emerald-300" : "text-amber-300"
                        }`}
                      >
                        {st.percent}% · Step {idx + 1}
                      </span>
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> PAID
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-slate-400">
                          {paidTowardThis > 0
                            ? `${formatLKR(leftForThis)} left`
                            : "Pending"}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-white">
                      {st.title.replace(/\s*\(\d+%\)$/, "")}
                    </p>
                    <p className="text-[11px] text-slate-400">{st.desc}</p>
                    <p className="mt-2 text-lg font-extrabold text-white tabular-nums">
                      {formatLKR(splits[idx])}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
              <span>
                Overall paid: <strong className="text-emerald-300">{paidPct}%</strong> of{" "}
                {formatLKR(project.totalBudget)}
              </span>
              <span>
                Read-only summary — payments &amp; status updates are managed strictly in Invoices.
              </span>
            </div>
          </section>
        );
      })()}

      {/* Post-Launch App Updates & Release Tracker */}
      {(project.stage === "completed" || (project.appUpdates ?? []).length > 0) && (
        <section className="rounded-2xl border border-fuchsia-500/30 bg-[#0b162c] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                <Rocket className="h-4 w-4 text-fuchsia-300" /> App Updates &amp; Release Tracker
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Track post-launch version releases (v1.1, v1.2, bug fixes) live without altering the
                original launch status or payment history.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const count = (project.appUpdates ?? []).length;
                  setRelVersion(`v1.${count + 1}.0`);
                  setRelTitle("");
                  setRelNotes("");
                  setRelTargetDate(addDaysISO(todayISO(), 7));
                  setOpenNewUpdate(true);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-fuchsia-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-fuchsia-400"
              >
                <Plus className="h-3.5 w-3.5" /> New Update Release
              </button>
            )}
          </div>

          {(project.appUpdates ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
              No post-launch updates yet. Click <strong className="text-fuchsia-300">New Update Release</strong> to start tracking a new app update!
            </p>
          ) : (
            <div className="space-y-3">
              {(project.appUpdates ?? []).map((rel) => {
                const isReleased = rel.status === "released";
                const pct = draftRelPct[rel.id] ?? rel.progress;
                return (
                  <div
                    key={rel.id}
                    className={`rounded-xl border p-4 ${
                      isReleased
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-fuchsia-500/35 bg-fuchsia-500/5"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-fuchsia-300 ring-1 ring-fuchsia-500/30">
                            {rel.version}
                          </span>
                          <p className="text-sm font-bold text-white">{rel.title}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              isReleased
                                ? "bg-emerald-500/20 text-emerald-300"
                                : rel.status === "testing"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : rel.status === "in_progress"
                                    ? "bg-sky-500/20 text-sky-300"
                                    : "bg-slate-700 text-slate-300"
                            }`}
                          >
                            {rel.status.replace("_", " ")}
                          </span>
                        </div>
                        {rel.notes && (
                          <p className="mt-1 text-xs text-slate-300 whitespace-pre-line">{rel.notes}</p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-400">
                          {isReleased && rel.releasedAt
                            ? `Released on ${formatDate(rel.releasedAt)}`
                            : rel.targetDate
                              ? `Target: ${formatDate(rel.targetDate)}`
                              : `Started ${formatDate(rel.createdAt)}`}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-white tabular-nums">
                          {pct}%
                        </span>
                        {canEdit && (
                          <select
                            value={rel.status}
                            onChange={(e) =>
                              void updateAppUpdate(project.id, rel.id, {
                                status: e.target.value as AppUpdateStatus,
                              })
                            }
                            className="rounded-lg border border-slate-700 bg-[#060d1a] px-2 py-1 text-[11px] text-slate-200 focus:border-fuchsia-400 focus:outline-none"
                          >
                            <option value="planned">Planned</option>
                            <option value="in_progress">In Progress</option>
                            <option value="testing">Testing &amp; QA</option>
                            <option value="released">Released</option>
                          </select>
                        )}
                        {canEdit && !isReleased && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateAppUpdate(project.id, rel.id, {
                                status: "released",
                                progress: 100,
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Mark Released
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            aria-label="Delete app update"
                            onClick={() => {
                              if (window.confirm(`Delete update ${rel.version}?`)) {
                                void deleteAppUpdate(project.id, rel.id);
                              }
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {canEdit && !isReleased && (
                      <div className="mt-3 flex items-center gap-3">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={pct}
                          aria-label={`${rel.version} progress`}
                          onChange={(e) =>
                            setDraftRelPct((prev) => ({
                              ...prev,
                              [rel.id]: Number(e.target.value),
                            }))
                          }
                          onMouseUp={(e) => {
                            const v = Number((e.target as HTMLInputElement).value);
                            setDraftRelPct((prev) => {
                              const n = { ...prev };
                              delete n[rel.id];
                              return n;
                            });
                            void updateAppUpdate(project.id, rel.id, {
                              progress: v,
                              ...(v >= 100 ? { status: "released" } : {}),
                            });
                          }}
                          onTouchEnd={(e) => {
                            const v = Number((e.target as HTMLInputElement).value);
                            setDraftRelPct((prev) => {
                              const n = { ...prev };
                              delete n[rel.id];
                              return n;
                            });
                            void updateAppUpdate(project.id, rel.id, {
                              progress: v,
                              ...(v >= 100 ? { status: "released" } : {}),
                            });
                          }}
                          className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-800 accent-fuchsia-400"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 5-Stage Progress Controls (Auto-advance on 100%) */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">5-Stage Progress Controller</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Setting any stage to <strong className="text-emerald-300">100%</strong> automatically
              advances the project to the next incomplete stage and syncs live to the client link.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {TRACKER_STAGES.map((st, idx) => {
            const val = effectiveMap[st.id];
            const isActive = project.stage === st.id;
            const isDone = val >= 100;
            return (
              <div
                key={st.id}
                className={`rounded-xl border p-4 transition ${
                  isDone
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : isActive
                      ? "border-sky-500/40 bg-sky-500/5"
                      : "border-slate-800 bg-[#081224]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                        isDone
                          ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                          : isActive
                            ? "bg-sky-400 text-[#04121c]"
                            : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {st.label}
                        {isActive && (
                          <span className="ml-2 rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300 uppercase">
                            Active Stage
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400">{st.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="w-12 text-right font-mono text-sm font-bold text-white tabular-nums">
                      {val}%
                    </span>
                    {canEdit && !isDone && (
                      <button
                        type="button"
                        onClick={() => void commitStagePercent(st.id, 100)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Mark 100%
                      </button>
                    )}
                    {canEdit && isDone && (
                      <button
                        type="button"
                        onClick={() => void commitStagePercent(st.id, 50)}
                        className="cursor-pointer rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>

                {canEdit && (
                  <div className="mt-3 flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={val}
                      aria-label={`${st.label} progress percentage`}
                      onChange={(e) =>
                        setDraftPercents((prev) => ({
                          ...prev,
                          [st.id]: Number(e.target.value),
                        }))
                      }
                      onMouseUp={(e) =>
                        void commitStagePercent(
                          st.id,
                          Number((e.target as HTMLInputElement).value)
                        )
                      }
                      onTouchEnd={(e) =>
                        void commitStagePercent(
                          st.id,
                          Number((e.target as HTMLInputElement).value)
                        )
                      }
                      onKeyUp={(e) =>
                        void commitStagePercent(
                          st.id,
                          Number((e.target as HTMLInputElement).value)
                        )
                      }
                      className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-800 accent-sky-400"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Column Workspace: Daily Updates + Tracker Link/Email */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Daily Updates */}
        <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5 space-y-4">
          <h2 className="text-base font-semibold text-white">Daily Progress Updates</h2>

          {canEdit && (
            <form onSubmit={(e) => void handlePostUpdate(e)} className="space-y-2.5">
              <textarea
                rows={3}
                required
                value={updateNote}
                onChange={(e) => setUpdateNote(e.target.value)}
                placeholder="Write today's progress update for the client…"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={updateDemoUrl}
                  onChange={(e) => setUpdateDemoUrl(e.target.value)}
                  placeholder="Optional demo URL (https://…)"
                  className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  <Send className="h-3.5 w-3.5" /> Post Update
                </button>
              </div>
            </form>
          )}

          {(project.dailyUpdates ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
              No daily updates posted yet.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {(project.dailyUpdates ?? []).map((u) => (
                <li
                  key={u.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-[#081224] p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-amber-300">
                      {formatDateTime(u.createdAt)} · {u.authorName}
                    </p>
                    <p className="mt-1 text-sm text-slate-200 whitespace-pre-line">{u.note}</p>
                    {u.demoUrl && (
                      <a
                        href={u.demoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:underline"
                      >
                        Preview Demo <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => void deleteDailyUpdate(project.id, u.id)}
                      aria-label="Delete update"
                      className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Client Link, Description & Email/WhatsApp */}
        <section className="space-y-4">
          {/* Private Link */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">Private Client Tracking Link</h2>
                <p className="text-[11px] text-slate-400">
                  Random opaque URL · Zero payment/invoice data visible.
                </p>
              </div>
              {canEdit && hasToken && (
                <button
                  type="button"
                  onClick={() =>
                    void setProjectTrackerEnabled(project.id, !project.trackerEnabled)
                  }
                  className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold ${
                    project.trackerEnabled
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-600 bg-slate-800 text-slate-300"
                  }`}
                >
                  {project.trackerEnabled ? "Active (Disable)" : "Disabled (Enable)"}
                </button>
              )}
            </div>

            {!hasToken ? (
              canEdit ? (
                <button
                  type="button"
                  onClick={() => void enableProjectTracker(project.id, false)}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Link2 className="h-4 w-4" /> Generate Private Tracking Link
                </button>
              ) : (
                <p className="text-xs text-slate-400">Tracking link not generated yet.</p>
              )
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <input
                    readOnly
                    value={trackerUrl}
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 font-mono text-[11px] text-sky-300"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Generate a new random link? The old link will stop working immediately."
                        )
                      ) {
                        void enableProjectTracker(project.id, true);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-amber-300 hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Regenerate token (revokes old link)
                  </button>
                )}
              </>
            )}
          </div>

          {/* Project Timeline (Start Date & Target Launch) */}
          {canEdit && (
            <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">Project Dates</h2>
                {startDateValue && (
                  <button
                    type="button"
                    onClick={() => setTargetDateDraft(addDaysISO(startDateValue, 14))}
                    className="cursor-pointer text-[11px] font-medium text-cyan-400 hover:underline"
                  >
                    Set Target +2 weeks
                  </button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Start Date</label>
                  <input
                    type="date"
                    value={startDateValue}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartDateDraft(nextStart);
                      if (nextStart) {
                        setTargetDateDraft(addDaysISO(nextStart, 14));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Target Launch</label>
                  <input
                    type="date"
                    value={targetDateValue}
                    onChange={(e) => setTargetDateDraft(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-500">
                  Changing Start Date auto-sets Target Launch to +2 weeks (editable).
                </span>
                <button
                  type="button"
                  onClick={() => void handleSaveDates()}
                  className="cursor-pointer rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  Save Dates
                </button>
              </div>
            </div>
          )}

          {/* Client-visible Description */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Client-Visible Description</h2>
            <textarea
              rows={2}
              readOnly={!canEdit}
              value={descValue}
              onChange={(e) => setDescDraft(e.target.value)}
              placeholder="Short scope summary shown on the client tracker…"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
            {canEdit && (
              <button
                type="button"
                onClick={() => void handleSaveDesc()}
                className="cursor-pointer rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                Save Description
              </button>
            )}
          </div>

          {/* Send / Resend Email & WhatsApp */}
          {canEdit && hasToken && (
            <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">Notify Client</h2>
                {project.lastEmailSentAt && (
                  <span className="text-[10px] font-medium text-emerald-300">
                    Last sent: {formatDateTime(project.lastEmailSentAt)}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="email"
                  value={clientEmailValue}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="client@company.com"
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => openEmailPreview(false)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-400 px-3.5 py-2 text-xs font-bold text-[#04121c] hover:bg-sky-300"
                >
                  <Mail className="h-3.5 w-3.5" /> Send Email
                </button>
                {project.lastEmailSentAt && (
                  <button
                    type="button"
                    onClick={() => openEmailPreview(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Resend Email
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
                      project.id,
                      `Opened WhatsApp tracker share for ${code}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3.5 py-2 text-xs font-bold text-[#04121c] hover:opacity-90"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Share on WhatsApp
                </a>
                <a
                  href={`mailto:${encodeURIComponent(clientEmailValue.trim())}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  <Mail className="h-3.5 w-3.5" /> Email Draft
                </a>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Milestones Table */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Milestones &amp; Billing</h2>
            <p className="text-[11px] text-slate-400">
              Standard RDK schedule: 40% Confirmation · 30% Working Demo · 30% Final Approval
            </p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              {project.milestones.length === 0 && project.totalBudget > 0 && (
                <button
                  type="button"
                  onClick={() => void handleApplyStandardSplit()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                >
                  Apply 40/30/30 Split
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenMs(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
              >
                <Plus className="h-3.5 w-3.5" /> Add Milestone
              </button>
            </div>
          )}
        </div>
        <div className="mt-4 overflow-x-auto">
          {project.milestones.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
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
                    project.milestones,
                    received
                  );
                  return project.milestones.map((m, idx) => (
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
      </section>

      {/* Email Template Preview Popup */}
      <Modal
        open={Boolean(previewEmail)}
        onClose={() => {
          if (!sendingEmail) setPreviewEmail(null);
        }}
        title={previewEmail?.isResend ? "Preview & Resend Client Email" : "Preview & Send Client Email"}
        maxWidthClass="max-w-3xl"
      >
        {previewEmail && (() => {
          const origin = typeof window !== "undefined" ? window.location.origin : "";
          const previewHtml = buildProjectEmailHtml({
            projectCode: code,
            projectName: project.name,
            clientName: project.clientName,
            stageLabel: STAGE_LABEL[project.stage],
            progressPercent: overallPct,
            latestNote,
            trackerUrl,
            headerImageSrc: `${origin}/email/email-header.png`,
            footerImageSrc: `${origin}/email/email-footer.png`,
          });
          return (
            <div className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">From (Reply-To: info.rdksoftware@gmail.com)</label>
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
                    value={clientEmailValue}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Subject</label>
                <input
                  type="text"
                  value={previewEmail.subject}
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
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => setPreviewEmail(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => void handleConfirmSendEmail()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-50 ${
                    previewEmail.isResend
                      ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                      : "bg-sky-400 text-[#04121c] hover:bg-sky-300"
                  }`}
                >
                  {previewEmail.isResend ? <RefreshCw className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
                  {sendingEmail
                    ? "Sending…"
                    : previewEmail.isResend
                      ? "Confirm & Resend Email"
                      : "Confirm & Send Email"}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Add Milestone Modal */}
      <Modal open={openMs} onClose={() => setOpenMs(false)} title="Add Milestone">
        <form onSubmit={(e) => void handleAddMilestone(e)} className="space-y-4">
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
              onClick={() => setOpenMs(false)}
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

      {/* Edit Project Details Modal */}
      <Modal
        open={openEditProj}
        onClose={() => setOpenEditProj(false)}
        title={`Edit Project — ${code}`}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSaveEditProject(e)} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-300">Project Name *</label>
              <input
                required
                value={epName}
                onChange={(e) => setEpName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Client *</label>
              <select
                required
                value={epClientId}
                onChange={(e) => setEpClientId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName || c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-slate-300">Package</label>
              <select
                value={epPackage}
                onChange={(e) => {
                  const next = e.target.value as PackageType;
                  setEpPackage(next);
                  if (!epIsFree && next !== "custom") {
                    setEpBudget(String(calculateSuggestedBudget(next, epHosting)));
                  }
                }}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                {BUILD_PACKAGES.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Hosting Plan</label>
              <select
                value={epHosting}
                onChange={(e) => setEpHosting(e.target.value as HostingPlanId)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                {HOSTING_PLANS.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Stage</label>
              <select
                value={epStage}
                onChange={(e) => setEpStage(e.target.value as ProjectStage)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                {(["discovery", "prototyping", "development", "testing", "handover", "completed"] as ProjectStage[]).map((st) => (
                  <option key={st} value={st}>
                    {STAGE_LABEL[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-teal-500/30 bg-teal-500/10 p-3 space-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-teal-200">
              <input
                type="checkbox"
                checked={epIsFree}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setEpIsFree(checked);
                  if (checked) setEpBudget("0");
                }}
                className="accent-teal-400"
              />
              <span><strong>Free / Complimentary Project</strong> (Family Member / Friend / Internal)</span>
            </label>
            {epIsFree && (
              <input
                type="text"
                value={epFreeReason}
                onChange={(e) => setEpFreeReason(e.target.value)}
                placeholder="Reason (e.g., Family Member, Friend)"
                className="w-full rounded-lg border border-teal-500/35 bg-[#060d1a] px-3 py-1.5 text-xs text-white focus:border-teal-400 focus:outline-none"
              />
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-slate-300">
                Budget (LKR) {epIsFree ? "(Free)" : "*"}
              </label>
              <input
                type="number"
                min="0"
                disabled={epIsFree}
                value={epIsFree ? "0" : epBudget}
                onChange={(e) => setEpBudget(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none disabled:opacity-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Start Date *</label>
              <input
                type="date"
                required
                value={epStartDate}
                onChange={(e) => setEpStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Target / Completed Date</label>
              <input
                type="date"
                value={epTargetDate}
                onChange={(e) => setEpTargetDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-slate-300">Client-Visible Description</label>
            <textarea
              rows={2}
              value={epDesc}
              onChange={(e) => setEpDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          {canViewGithub && (
            <div>
              <label className="mb-1 block text-slate-300">
                GitHub Repository URL (CEO &amp; Directors only)
              </label>
              <input
                type="url"
                value={epGithubUrl}
                onChange={(e) => setEpGithubUrl(e.target.value)}
                placeholder="https://github.com/org/repo"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-slate-300">Internal Notes</label>
            <textarea
              rows={2}
              value={epNotes}
              onChange={(e) => setEpNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpenEditProj(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-cyan-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              Save Project Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Start New App Update Modal */}
      <Modal
        open={openNewUpdate}
        onClose={() => setOpenNewUpdate(false)}
        title="Start App Update / New Release"
        subtitle={`${code} — ${project.name}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!relVersion.trim() || !relTitle.trim()) return;
            void addAppUpdate(project.id, {
              version: relVersion,
              title: relTitle,
              notes: relNotes,
              targetDate: relTargetDate || undefined,
            });
            setOpenNewUpdate(false);
            setStatusMsg({
              ok: true,
              text: `Started tracking app update ${relVersion.trim()} — synced live to client link!`,
            });
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-300">Version *</label>
              <input
                required
                value={relVersion}
                onChange={(e) => setRelVersion(e.target.value)}
                placeholder="e.g., v1.2.0"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 font-mono text-sm text-white focus:border-fuchsia-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Target Release Date</label>
              <input
                type="date"
                value={relTargetDate}
                onChange={(e) => setRelTargetDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-fuchsia-400 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Update Title *</label>
            <input
              required
              value={relTitle}
              onChange={(e) => setRelTitle(e.target.value)}
              placeholder="e.g., Offline sync, dark mode & bug fixes"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-fuchsia-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Release Notes (visible to client)</label>
            <textarea
              rows={3}
              value={relNotes}
              onChange={(e) => setRelNotes(e.target.value)}
              placeholder="List the new features, improvements, or fixes included in this update…"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-fuchsia-400 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpenNewUpdate(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-fuchsia-500 px-5 py-2 text-xs font-bold text-white hover:bg-fuchsia-400"
            >
              <Rocket className="h-3.5 w-3.5" /> Start Update
            </button>
          </div>
        </form>
      </Modal>

      {/* Project Completed / Update Completed Custom Message Email Popup */}
      <Modal
        open={Boolean(completionModal)}
        onClose={() => {
          if (!sendingCompletion) setCompletionModal(null);
        }}
        title={
          completionModal?.mode === "update_completed"
            ? completionModal.isResend
              ? `Resend Update Completed Email${completionModal.version ? ` (${completionModal.version})` : ""}`
              : `Send Update Completed Email${completionModal.version ? ` (${completionModal.version})` : ""}`
            : completionModal?.isResend
              ? "Resend Project Completed Email"
              : "Send Project Completed Email"
        }
        subtitle={`${code} — ${project.name}`}
        maxWidthClass="max-w-3xl"
      >
        {completionModal && (() => {
          const origin = typeof window !== "undefined" ? window.location.origin : "";
          const previewHtml = buildCompletionEmailHtml({
            mode: completionModal.mode,
            projectCode: code,
            projectName: project.name,
            clientName: project.clientName,
            version: completionModal.version,
            messageBody: completionModal.body || "Write your custom message…",
            liveUrl: completionModal.liveUrl.trim() || undefined,
            trackerUrl: hasToken && project.trackerEnabled ? trackerUrl : undefined,
            headerImageSrc: `${origin}/email/email-header.png`,
            footerImageSrc: `${origin}/email/email-footer.png`,
          });

          const handleSendCompletion = async (e: React.FormEvent) => {
            e.preventDefault();
            const recipient = completionModal.to.trim();
            if (!recipient || !completionModal.body.trim()) {
              setStatusMsg({ ok: false, text: "Client email and message body are required." });
              return;
            }
            setSendingCompletion(true);
            try {
              const res = await fetch("/api/send-completion-email", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  to: recipient,
                  subject: completionModal.subject.trim(),
                  mode: completionModal.mode,
                  projectCode: code,
                  projectName: project.name,
                  clientName: project.clientName,
                  version: completionModal.version,
                  messageBody: completionModal.body.trim(),
                  liveUrl: completionModal.liveUrl.trim() || undefined,
                  trackerUrl: hasToken && project.trackerEnabled ? trackerUrl : undefined,
                }),
              });
              const json = (await res.json()) as { ok: boolean; error?: string };
              if (!json.ok) {
                setStatusMsg({ ok: false, text: json.error ?? "Failed to send email." });
              } else {
                const nowIso = new Date().toISOString();
                if (completionModal.mode === "update_completed" && completionModal.releaseId) {
                  await updateAppUpdate(project.id, completionModal.releaseId, {
                    completionEmailSentAt: nowIso,
                    completionEmailTo: recipient,
                  });
                } else {
                  await updateProject(project.id, {
                    lastCompletionEmailSentAt: nowIso,
                    lastCompletionEmailTo: recipient,
                  });
                }
                setCompletionModal(null);
                setStatusMsg({
                  ok: true,
                  text: `${
                    completionModal.mode === "update_completed"
                      ? `Update completed email${completionModal.version ? ` (${completionModal.version})` : ""}`
                      : "Project completed email"
                  } ${completionModal.isResend ? "resent" : "sent"} to ${recipient}!`,
                });
                void logActivity(
                  completionModal.mode === "update_completed"
                    ? "UPDATE_COMPLETED_EMAIL_SENT"
                    : "PROJECT_COMPLETED_EMAIL_SENT",
                  "project",
                  project.id,
                  `${completionModal.isResend ? "Resent" : "Sent"} ${completionModal.mode} email for ${code} to ${recipient}`
                );
              }
            } catch (err) {
              setStatusMsg({
                ok: false,
                text: err instanceof Error ? err.message : "Network error.",
              });
            } finally {
              setSendingCompletion(false);
            }
          };

          return (
            <form onSubmit={(e) => void handleSendCompletion(e)} className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    To (Client Email) *
                  </label>
                  <input
                    type="email"
                    required
                    value={completionModal.to}
                    onChange={(e) =>
                      setCompletionModal((prev) =>
                        prev ? { ...prev, to: e.target.value } : null
                      )
                    }
                    placeholder="client@company.com"
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Live Project / App Link (optional)
                  </label>
                  <input
                    type="url"
                    value={completionModal.liveUrl}
                    onChange={(e) =>
                      setCompletionModal((prev) =>
                        prev ? { ...prev, liveUrl: e.target.value } : null
                      )
                    }
                    placeholder="https://client-project.com"
                    className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Subject *</label>
                <input
                  type="text"
                  required
                  value={completionModal.subject}
                  onChange={(e) =>
                    setCompletionModal((prev) =>
                      prev ? { ...prev, subject: e.target.value } : null
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Write a custom message for this client (white email + header/footer banners + red disclaimer).
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCompletionModal((prev) =>
                      prev ? { ...prev, showPreview: !prev.showPreview } : null
                    )
                  }
                  className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-slate-800"
                >
                  {completionModal.showPreview ? "Back to Edit" : "Preview Email"}
                </button>
              </div>

              {completionModal.showPreview ? (
                <div className="overflow-hidden rounded-2xl border border-slate-700 bg-white">
                  <iframe
                    title="Completion Email Preview"
                    srcDoc={previewHtml}
                    sandbox=""
                    className="h-[460px] w-full border-0 bg-white"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Custom Message Body *
                  </label>
                  <textarea
                    rows={7}
                    required
                    value={completionModal.body}
                    onChange={(e) =>
                      setCompletionModal((prev) =>
                        prev ? { ...prev, body: e.target.value } : null
                      )
                    }
                    placeholder="Type the exact message you want to send to this client…"
                    className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2.5 text-sm leading-relaxed text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={sendingCompletion}
                  onClick={() => setCompletionModal(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingCompletion}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-50 ${
                    completionModal.mode === "update_completed"
                      ? "bg-fuchsia-500 text-white hover:bg-fuchsia-400"
                      : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  {sendingCompletion
                    ? "Sending…"
                    : completionModal.isResend
                      ? "Confirm & Resend"
                      : completionModal.mode === "update_completed"
                        ? "Confirm & Send Update Email"
                        : "Confirm & Send Completed Email"}
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>
    </div>
  );
}

export default function ProjectWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#060d1a] text-sm text-slate-400">
          Loading project…
        </div>
      }
    >
      <PortalShell requiredPermission="view_projects">
        <ProjectWorkspaceInner />
      </PortalShell>
    </Suspense>
  );
}
