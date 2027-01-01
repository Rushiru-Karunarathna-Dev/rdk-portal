import { COMPANY_INFO } from "./rbac";
import type {
  Project,
  ProjectStage,
  ProjectTracker,
  StageProgressMap,
  TrackableStage,
} from "./types";

const DEMO_TRACKERS_KEY = "rdk_portal_demo_trackers_v1";
const TESTING_TRACKERS_KEY = "rdk_portal_testing_trackers_v1";

export const TRACKER_STAGES: Array<{
  id: Exclude<ProjectStage, "completed">;
  label: string;
  subtitle: string;
}> = [
  { id: "discovery", label: "Discovery", subtitle: "Requirements & scope" },
  { id: "prototyping", label: "Design", subtitle: "UI & prototype" },
  { id: "development", label: "Development", subtitle: "Building features" },
  { id: "testing", label: "Testing & QA", subtitle: "Bugs & review" },
  { id: "handover", label: "Launch", subtitle: "Go-live & handoff" },
];

export const STAGE_LABEL: Record<ProjectStage, string> = {
  discovery: "Discovery & Scope",
  prototyping: "Design & Prototyping",
  development: "Development",
  testing: "Testing & QA",
  handover: "Launch & Handover",
  completed: "Completed",
};

const STAGE_DEFAULT_PROGRESS: Record<ProjectStage, number> = {
  discovery: 15,
  prototyping: 35,
  development: 60,
  testing: 82,
  handover: 95,
  completed: 100,
};

/** Generates a 22-char URL-safe opaque random token (~132 bits of entropy). */
export function generateTrackerToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Generates the next sequential readable code (e.g. RDK-2027-001). */
export function generateProjectCode(existingProjects: Project[]): string {
  const year = new Date().getFullYear();
  const prefix = `RDK-${year}-`;
  let maxNum = 0;
  for (const p of existingProjects) {
    if (p.projectCode?.startsWith(prefix)) {
      const n = Number.parseInt(p.projectCode.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
}

export function getProjectDisplayCode(project: Project): string {
  if (project.projectCode) return project.projectCode;
  const fallback = project.id.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "0001";
  return `RDK-${fallback}`;
}

export function getStageProgressMap(project: {
  stage: ProjectStage;
  stageProgress?: Partial<StageProgressMap>;
}): StageProgressMap {
  const keys: TrackableStage[] = [
    "discovery",
    "prototyping",
    "development",
    "testing",
    "handover",
  ];
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

  if (project.stageProgress) {
    const curIdx =
      project.stage === "completed" ? keys.length : keys.indexOf(project.stage);
    return {
      discovery: clamp(project.stageProgress.discovery ?? (curIdx > 0 ? 100 : 0)),
      prototyping: clamp(project.stageProgress.prototyping ?? (curIdx > 1 ? 100 : 0)),
      development: clamp(project.stageProgress.development ?? (curIdx > 2 ? 100 : 0)),
      testing: clamp(project.stageProgress.testing ?? (curIdx > 3 ? 100 : 0)),
      handover: clamp(project.stageProgress.handover ?? (curIdx > 4 ? 100 : 0)),
    };
  }

  // Derive sensible defaults for older projects without explicit stageProgress yet
  if (project.stage === "completed") {
    return { discovery: 100, prototyping: 100, development: 100, testing: 100, handover: 100 };
  }
  const activeIdx = Math.max(0, keys.indexOf(project.stage));
  const map: StageProgressMap = {
    discovery: 0,
    prototyping: 0,
    development: 0,
    testing: 0,
    handover: 0,
  };
  keys.forEach((k, i) => {
    map[k] = i < activeIdx ? 100 : 0;
  });
  return map;
}

export function computeOverallFromStages(stageProgress: StageProgressMap): number {
  const total =
    stageProgress.discovery +
    stageProgress.prototyping +
    stageProgress.development +
    stageProgress.testing +
    stageProgress.handover;
  return Math.min(100, Math.max(0, Math.round(total / 5)));
}

/** Auto-selects the first incomplete stage; returns "completed" when all 5 are 100%. */
export function resolveStageFromProgress(stageProgress: StageProgressMap): ProjectStage {
  const order: TrackableStage[] = [
    "discovery",
    "prototyping",
    "development",
    "testing",
    "handover",
  ];
  for (const st of order) {
    if ((stageProgress[st] ?? 0) < 100) return st;
  }
  return "completed";
}

export function getCurrentStageProgress(
  stage: ProjectStage,
  stageProgress: StageProgressMap
): number {
  if (stage === "completed") return 100;
  return Math.min(100, Math.max(0, Math.round(stageProgress[stage] ?? 0)));
}

export function computeProgressPercent(project: Project): number {
  if (project.stage === "completed") return 100;
  if (typeof project.progressOverride === "number" && Number.isFinite(project.progressOverride)) {
    return Math.min(100, Math.max(0, Math.round(project.progressOverride)));
  }
  if (project.stageProgress) {
    return computeOverallFromStages(getStageProgressMap(project));
  }
  if (project.milestones.length > 0) {
    let score = 0;
    for (const m of project.milestones) {
      if (m.status === "completed" || m.status === "invoiced" || m.status === "paid") {
        score += 1;
      } else if (m.status === "in_progress") {
        score += 0.5;
      }
    }
    return Math.min(99, Math.round((score / project.milestones.length) * 100));
  }
  return STAGE_DEFAULT_PROGRESS[project.stage] ?? 0;
}

/** Strictly constructs the public client-safe tracker payload (zero payment/cost/installment data). */
export function buildTrackerPayload(project: Project): ProjectTracker {
  const updates = [...(project.dailyUpdates ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const appUpdates = [...(project.appUpdates ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  const stageProgress = getStageProgressMap(project);
  const overall = computeProgressPercent(project);
  const currentStagePct = getCurrentStageProgress(project.stage, stageProgress);

  return {
    projectCode: getProjectDisplayCode(project),
    name: project.name,
    clientName: project.clientName,
    description: project.description?.trim() || project.demoNotes?.trim() || "",
    stage: project.stage,
    progressPercent: overall,
    currentStageProgress: currentStagePct,
    stageProgress,
    startDate: project.startDate,
    ...(project.targetLaunchDate ? { targetLaunchDate: project.targetLaunchDate } : {}),
    // Never expose payment installment milestones (40%/30%/30%) on the public shareable link
    milestones: [],
    dailyUpdates: updates,
    appUpdates,
    enabled: Boolean(project.trackerEnabled),
    updatedAt: new Date().toISOString(),
  };
}

export function getTrackerUrl(token: string): string {
  const configured = process.env.NEXT_PUBLIC_PORTAL_URL?.trim();
  const base =
    configured ||
    (typeof window !== "undefined" && window.location.hostname === "localhost"
      ? window.location.origin
      : COMPANY_INFO.portalUrl);
  return `${base.replace(/\/$/, "")}/track/${encodeURIComponent(token)}`;
}

// Local Demo Mode tracker storage helpers (allows testing /track/[token] without Firebase)
export function loadDemoTrackers(): Record<string, ProjectTracker> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DEMO_TRACKERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ProjectTracker>) : {};
  } catch {
    return {};
  }
}

export function saveDemoTracker(token: string, tracker: ProjectTracker): void {
  if (typeof window === "undefined") return;
  try {
    const map = loadDemoTrackers();
    map[token] = tracker;
    window.localStorage.setItem(DEMO_TRACKERS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function deleteDemoTracker(token: string): void {
  if (typeof window === "undefined") return;
  try {
    const map = loadDemoTrackers();
    delete map[token];
    window.localStorage.setItem(DEMO_TRACKERS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

// Session-cookie-guarded Testing Mode tracker helpers (works across preview tabs,
// survives refresh, wipes automatically on logout or browser close)
export function loadTestingTrackers(): Record<string, ProjectTracker> {
  if (typeof window === "undefined") return {};
  if (!document.cookie.split(";").some((p) => p.trim() === "rdk_testing_mode=1")) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(TESTING_TRACKERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ProjectTracker>) : {};
  } catch {
    return {};
  }
}

export function saveTestingTracker(token: string, tracker: ProjectTracker): void {
  if (typeof window === "undefined") return;
  try {
    const map = loadTestingTrackers();
    map[token] = tracker;
    window.localStorage.setItem(TESTING_TRACKERS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function deleteTestingTracker(token: string): void {
  if (typeof window === "undefined") return;
  try {
    const map = loadTestingTrackers();
    delete map[token];
    window.localStorage.setItem(TESTING_TRACKERS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}
