"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import {
  loadDemoData,
  resetDemoData as resetDemoStore,
  saveDemoData,
  type PortalData,
} from "@/lib/demo-store";
import { generateId } from "@/lib/format";
import { hasPermission, type Permission } from "@/lib/rbac";
import {
  buildTrackerPayload,
  deleteDemoTracker,
  deleteTestingTracker,
  generateProjectCode,
  generateTrackerToken,
  getProjectDisplayCode,
  getStageProgressMap,
  resolveStageFromProgress,
  saveDemoTracker,
  saveTestingTracker,
} from "@/lib/tracker";
import {
  clearTestingSession,
  createEmptyTestingData,
  loadTestingData,
  readTestingCookie,
  saveTestingData,
  setTestingCookie,
} from "@/lib/testing-mode";
import {
  advanceRenewalDate,
  DEFAULT_REMINDER_DAYS,
} from "@/lib/renewals";
import type {
  AppUpdateRelease,
  AuditLog,
  Client,
  CompanyProduct,
  Expense,
  Inquiry,
  Investment,
  Invoice,
  Milestone,
  ProductEntry,
  Project,
  ProjectDailyUpdate,
  RenewalItem,
  ShareAllocation,
  SharedDocument,
  StageProgressMap,
  TrackableStage,
  UserProfile,
  UserRole,
} from "@/lib/types";
import { useAuth } from "./AuthContext";

const EMPTY_DATA: PortalData = {
  users: [],
  inquiries: [],
  clients: [],
  projects: [],
  invoices: [],
  expenses: [],
  investments: [],
  documents: [],
  products: [],
  renewals: [],
  auditLogs: [],
};

interface DataContextValue extends PortalData {
  loadingData: boolean;
  /** True when CEO/Director has turned on cookie-guarded Testing Mode */
  testingMode: boolean;
  canUseTestingMode: boolean;
  setTestingMode: (enabled: boolean) => void;
  resetTestingData: () => void;
  /** CEO-controlled switch granting all Directors full portal access (OFF by default) */
  directorFullAccess: boolean;
  setDirectorFullAccess: (enabled: boolean) => Promise<void>;
  /** Role + directorFullAccess-aware permission checker */
  can: (permission: Permission) => boolean;
  /** Official Company Shares / Equity Registry (NEVER simulated in Testing Mode) */
  shares: ShareAllocation[];
  upsertShare: (
    input: Omit<ShareAllocation, "id" | "createdAt" | "updatedBy">,
    existingId?: string
  ) => Promise<void>;
  deleteShare: (id: string) => Promise<void>;
  /** Safe append-only activity logger for auth, navigation, exports, settings, and external links */
  logActivity: (
    action: string,
    entity: AuditLog["entity"],
    entityId: string,
    details: string
  ) => Promise<void>;
  // Inquiries
  addInquiry: (input: Omit<Inquiry, "id" | "createdAt" | "createdBy">) => Promise<void>;
  updateInquiry: (id: string, patch: Partial<Inquiry>) => Promise<void>;
  deleteInquiry: (id: string) => Promise<void>;
  convertInquiryToClient: (inquiry: Inquiry) => Promise<void>;
  // Clients
  addClient: (input: Omit<Client, "id" | "createdAt">) => Promise<string>;
  updateClient: (id: string, patch: Partial<Client>) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;
  // Projects
  addProject: (input: Omit<Project, "id" | "createdAt">) => Promise<Project | undefined>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  addMilestone: (projectId: string, milestone: Omit<Milestone, "id">) => Promise<void>;
  updateMilestoneStatus: (
    projectId: string,
    milestoneId: string,
    status: Milestone["status"]
  ) => Promise<void>;
  // Client live tracker
  updateStageProgress: (projectId: string, stage: TrackableStage, percent: number) => Promise<void>;
  enableProjectTracker: (projectId: string, regenerate?: boolean) => Promise<string | null>;
  setProjectTrackerEnabled: (projectId: string, enabled: boolean) => Promise<void>;
  addDailyUpdate: (projectId: string, note: string, demoUrl?: string) => Promise<void>;
  deleteDailyUpdate: (projectId: string, updateId: string) => Promise<void>;
  addAppUpdate: (
    projectId: string,
    input: Pick<AppUpdateRelease, "version" | "title" | "notes" | "targetDate">
  ) => Promise<void>;
  updateAppUpdate: (
    projectId: string,
    updateId: string,
    patch: Partial<
      Pick<
        AppUpdateRelease,
        | "version"
        | "title"
        | "notes"
        | "status"
        | "progress"
        | "targetDate"
        | "releasedAt"
        | "completionEmailSentAt"
        | "completionEmailTo"
      >
    >
  ) => Promise<void>;
  deleteAppUpdate: (projectId: string, updateId: string) => Promise<void>;
  // Invoices
  addInvoice: (input: Omit<Invoice, "id" | "createdAt" | "createdBy">) => Promise<string | undefined>;
  updateInvoice: (id: string, patch: Partial<Invoice>) => Promise<void>;
  recordInvoicePayment: (invoice: Invoice, paymentAmount: number) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  // Expenses
  addExpense: (
    input: Omit<
      Expense,
      | "id"
      | "status"
      | "submittedByUid"
      | "submittedByName"
      | "createdAt"
      | "reviewedByUid"
      | "reviewedByName"
      | "reviewedAt"
      | "reviewNote"
    >
  ) => Promise<void>;
  reviewExpense: (
    expense: Expense,
    decision: "approved" | "rejected",
    reviewNote?: string
  ) => Promise<void>;
  markExpenseReimbursed: (expense: Expense, reimbursed: boolean) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  // Investments / Capital
  addInvestment: (input: Omit<Investment, "id" | "createdAt" | "createdBy">) => Promise<void>;
  deleteInvestment: (id: string) => Promise<void>;
  // Shared Docs & Sheets
  addDocument: (
    input: Omit<SharedDocument, "id" | "addedByUid" | "addedByName" | "addedByRole" | "createdAt">
  ) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  // Our Products (income, expenses, profit/loss & logo)
  addCompanyProduct: (
    input: Pick<CompanyProduct, "name" | "tagline" | "logoDataUrl" | "status" | "websiteUrl">
  ) => Promise<void>;
  updateCompanyProduct: (
    id: string,
    patch: Partial<Pick<CompanyProduct, "name" | "tagline" | "logoDataUrl" | "status" | "websiteUrl">>
  ) => Promise<void>;
  deleteCompanyProduct: (id: string) => Promise<void>;
  addProductEntry: (
    productId: string,
    kind: "revenue" | "expense",
    entry: Omit<ProductEntry, "id" | "createdAt">
  ) => Promise<void>;
  deleteProductEntry: (
    productId: string,
    kind: "revenue" | "expense",
    entryId: string
  ) => Promise<void>;
  // Renewals & 3-Month Reminders
  addRenewal: (
    input: Omit<RenewalItem, "id" | "createdAt" | "createdBy" | "lastRenewedAt" | "lastRenewedBy" | "completed">
  ) => Promise<void>;
  updateRenewal: (
    id: string,
    patch: Partial<
      Omit<RenewalItem, "id" | "createdAt" | "createdBy">
    >
  ) => Promise<void>;
  markRenewalPaid: (id: string) => Promise<void>;
  deleteRenewal: (id: string) => Promise<void>;
  // Team (CEO only)
  upsertUserProfile: (profile: UserProfile) => Promise<void>;
  approveUser: (profile: UserProfile, role: UserRole, title?: string) => Promise<void>;
  rejectUser: (profile: UserProfile) => Promise<void>;
  deleteUserProfile: (uid: string) => Promise<void>;
  // Demo helper
  resetDemo: () => void;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

const DEMO_SHARES_KEY = "rdk_portal_demo_shares_v1";
const DEMO_DIRECTOR_ACCESS_KEY = "rdk_portal_director_full_access_v1";

function loadDemoShares(): ShareAllocation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DEMO_SHARES_KEY);
    return raw ? (JSON.parse(raw) as ShareAllocation[]) : [];
  } catch {
    return [];
  }
}

function saveDemoShares(items: ShareAllocation[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_SHARES_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user, isDemo } = useAuth();
  const [data, setData] = useState<PortalData>(EMPTY_DATA);
  const [shares, setShares] = useState<ShareAllocation[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [testingFlag, setTestingFlag] = useState(false);
  const [directorFullAccess, setDirectorFullAccessState] = useState(false);

  const canUseTestingMode = Boolean(
    user && (user.role === "ceo" || user.role === "director")
  );
  const testingMode = canUseTestingMode && testingFlag;
  // When true, all operational CRUD routes into browser sandbox instead of Firestore.
  const useSandbox = isDemo || testingMode || !isFirebaseConfigured || !db;

  // Hydrate Testing Mode cookie once per load for CEO/Director only.
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (canUseTestingMode) {
        setTestingFlag(readTestingCookie());
      } else {
        setTestingFlag(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [canUseTestingMode]);

  const setTestingMode = useCallback(
    (enabled: boolean) => {
      if (!canUseTestingMode) return;
      setTestingCookie(enabled);
      setTestingFlag(enabled);
      if (enabled) {
        setData((prev) => loadTestingData(prev.users));
      } else if (isDemo || !isFirebaseConfigured || !db) {
        setData(loadDemoData());
      }
    },
    [canUseTestingMode, isDemo]
  );

  const resetTestingData = useCallback(() => {
    if (!canUseTestingMode) return;
    setData((prev) => {
      const empty = createEmptyTestingData(prev.users);
      saveTestingData(empty);
      return empty;
    });
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("rdk_portal_testing_trackers_v1");
      } catch {
        // ignore
      }
    }
  }, [canUseTestingMode]);

  const mutateDemo = useCallback(
    (updater: (prev: PortalData) => PortalData) => {
      setData((prev) => {
        const next = updater({ ...EMPTY_DATA, ...prev });
        if (testingMode) {
          saveTestingData(next);
        } else {
          saveDemoData(next);
        }
        return next;
      });
    },
    [testingMode]
  );

  const writeAudit = useCallback(
    async (
      action: string,
      entity: AuditLog["entity"],
      entityId: string,
      details: string
    ) => {
      if (!user) return;
      const entry: Omit<AuditLog, "id"> = {
        action,
        entity,
        entityId,
        details,
        actorUid: user.uid,
        actorName: user.name,
        actorRole: user.role,
        createdAt: new Date().toISOString(),
      };
      if (testingMode && entity !== "share") {
        mutateDemo((prev) => ({
          ...prev,
          auditLogs: [{ id: generateId("log"), ...entry }, ...prev.auditLogs],
        }));
      } else if (isDemo || !db) {
        const target = loadDemoData();
        const nextLogs = [{ id: generateId("log"), ...entry }, ...target.auditLogs];
        saveDemoData({ ...target, auditLogs: nextLogs });
        if (!testingMode) {
          setData((prev) => ({ ...prev, auditLogs: nextLogs }));
        }
      } else {
        await addDoc(collection(db, "auditLogs"), entry);
      }
    },
    [isDemo, mutateDemo, testingMode, user]
  );

  const logActivity: DataContextValue["logActivity"] = useCallback(
    async (action, entity, entityId, details) => {
      try {
        await writeAudit(action, entity, entityId, details);
      } catch (err) {
        console.error("Audit log error:", err);
      }
    },
    [writeAudit]
  );

  // Log login once per browser session for each signed-in user.
  useEffect(() => {
    if (!user || typeof window === "undefined") return;
    const key = `rdk_audit_login_${user.uid}`;
    try {
      if (window.sessionStorage.getItem(key) === "1") return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      void logActivity(
        "USER_LOGIN",
        "auth",
        user.uid,
        `${user.name} (${user.email}) signed in as ${user.role.toUpperCase()}`
      );
    });
    return () => {
      cancelled = true;
    };
  }, [logActivity, user]);

  // Always subscribe to REAL Company Shares (NEVER simulated in Testing Mode).
  useEffect(() => {
    if (!user || !hasPermission(user.role, "view_shares")) return;
    if (isDemo || !isFirebaseConfigured || !db) {
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled) setShares(loadDemoShares());
      });
      return () => {
        cancelled = true;
      };
    }
    const q = query(collection(db, "shares"), orderBy("createdAt", "desc"));
    return onSnapshot(
      q,
      (snap) => {
        setShares(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ShareAllocation, "id">),
          }))
        );
      },
      (err) => {
        console.error("Firestore listener error on shares:", err);
      }
    );
  }, [isDemo, user]);

  // Clear testing storage if logout happened outside DataProvider.
  useEffect(() => {
    if (!user && !readTestingCookie()) {
      clearTestingSession();
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;

    if (testingMode) {
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled) return;
        const usersFallback = isDemo || !db ? loadDemoData().users : [];
        setData((prev) =>
          loadTestingData(prev.users.length ? prev.users : usersFallback)
        );
        setLoadingData(false);
      });
      return () => {
        cancelled = true;
      };
    }

    if (isDemo || !isFirebaseConfigured || !db) {
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled) return;
        setData(loadDemoData());
        setLoadingData(false);
      });
      return () => {
        cancelled = true;
      };
    }

    const firestore = db;
    const unsubs: (() => void)[] = [];

    const subscribeCol = <K extends keyof PortalData>(
      colName: K,
      orderField = "createdAt"
    ) => {
      const q = query(collection(firestore, colName), orderBy(orderField, "desc"));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) =>
            colName === "users" ? { uid: d.id, ...d.data() } : { id: d.id, ...d.data() }
          ) as PortalData[K];
          setData((prev) => ({ ...prev, [colName]: items }));
          setLoadingData(false);
        },
        (err) => {
          console.error(`Firestore listener error on ${colName}:`, err);
          setLoadingData(false);
        }
      );
      unsubs.push(unsub);
    };

    subscribeCol("users");
    subscribeCol("clients");
    subscribeCol("projects");
    subscribeCol("invoices");
    subscribeCol("expenses");
    subscribeCol("investments");
    subscribeCol("documents");
    subscribeCol("products");
    subscribeCol("renewals");

    if (hasPermission(user.role, "manage_inquiries", directorFullAccess)) {
      subscribeCol("inquiries");
    }
    if (hasPermission(user.role, "view_audit", directorFullAccess)) {
      subscribeCol("auditLogs");
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [directorFullAccess, isDemo, testingMode, user]);

  // Live subscription to CEO-controlled Director Full Access flag (settings/permissions).
  useEffect(() => {
    if (!user) return;
    if (isDemo || !db) {
      queueMicrotask(() => {
        try {
          setDirectorFullAccessState(
            window.localStorage.getItem(DEMO_DIRECTOR_ACCESS_KEY) === "1"
          );
        } catch {
          setDirectorFullAccessState(false);
        }
      });
      return;
    }
    const unsub = onSnapshot(
      doc(db, "settings", "permissions"),
      (snap) => {
        const d = snap.data() as { directorFullAccess?: boolean } | undefined;
        setDirectorFullAccessState(Boolean(d?.directorFullAccess));
      },
      () => {
        setDirectorFullAccessState(false);
      }
    );
    return () => unsub();
  }, [isDemo, user]);

  const setDirectorFullAccess = useCallback(
    async (enabled: boolean) => {
      if (!user || user.role !== "ceo") return;
      setDirectorFullAccessState(enabled);
      if (isDemo || !db) {
        try {
          window.localStorage.setItem(DEMO_DIRECTOR_ACCESS_KEY, enabled ? "1" : "0");
        } catch {
          // ignore
        }
      } else {
        await setDoc(
          doc(db, "settings", "permissions"),
          { directorFullAccess: enabled, updatedAt: new Date().toISOString(), updatedBy: user.name },
          { merge: true }
        );
      }
      await writeAudit(
        enabled ? "DIRECTOR_FULL_ACCESS_ENABLED" : "DIRECTOR_FULL_ACCESS_DISABLED",
        "settings",
        "permissions",
        `CEO ${enabled ? "granted" : "revoked"} full access for Directors`
      );
    },
    [isDemo, user, writeAudit]
  );

  const can = useCallback(
    (permission: Permission) => hasPermission(user?.role, permission, directorFullAccess),
    [directorFullAccess, user?.role]
  );

  // Inquiries
  const addInquiry: DataContextValue["addInquiry"] = async (input) => {
    if (!user) return;
    const payload: Omit<Inquiry, "id"> = {
      ...input,
      createdAt: new Date().toISOString(),
      createdBy: user.name,
    };
    let id = generateId("inq");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, inquiries: [{ id, ...payload }, ...prev.inquiries] }));
    } else {
      const refDoc = await addDoc(collection(db, "inquiries"), payload);
      id = refDoc.id;
    }
    await writeAudit("INQUIRY_CREATED", "inquiry", id, `Added inquiry from ${input.companyName || input.prospectName}`);
  };

  const updateInquiry: DataContextValue["updateInquiry"] = async (id, patch) => {
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        inquiries: prev.inquiries.map((i) => (i.id === id ? { ...i, ...patch } : i)),
      }));
    } else {
      await updateDoc(doc(db, "inquiries", id), patch);
    }
    await writeAudit("INQUIRY_UPDATED", "inquiry", id, `Updated inquiry (${Object.keys(patch).join(", ")})`);
  };

  const deleteInquiry = async (id: string) => {
    const existing = data.inquiries.find((i) => i.id === id);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, inquiries: prev.inquiries.filter((i) => i.id !== id) }));
    } else {
      await deleteDoc(doc(db, "inquiries", id));
    }
    await writeAudit(
      "INQUIRY_DELETED",
      "inquiry",
      id,
      `Deleted inquiry${existing ? ` from ${existing.companyName || existing.prospectName}` : ""}`
    );
  };

  // Clients
  const addClient: DataContextValue["addClient"] = async (input) => {
    const payload: Omit<Client, "id"> = { ...input, createdAt: new Date().toISOString() };
    let id = generateId("cli");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, clients: [{ id, ...payload }, ...prev.clients] }));
    } else {
      const refDoc = await addDoc(collection(db, "clients"), payload);
      id = refDoc.id;
    }
    await writeAudit("CLIENT_CREATED", "client", id, `Added client ${input.companyName || input.name}`);
    return id;
  };

  const updateClient: DataContextValue["updateClient"] = async (id, patch) => {
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        clients: prev.clients.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
    } else {
      await updateDoc(doc(db, "clients", id), patch);
    }
    await writeAudit("CLIENT_UPDATED", "client", id, `Updated client (${Object.keys(patch).join(", ")})`);
  };

  const deleteClient = async (id: string) => {
    const existing = data.clients.find((c) => c.id === id);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, clients: prev.clients.filter((c) => c.id !== id) }));
    } else {
      await deleteDoc(doc(db, "clients", id));
    }
    await writeAudit(
      "CLIENT_DELETED",
      "client",
      id,
      `Deleted client${existing ? ` ${existing.companyName || existing.name}` : ""}`
    );
  };

  const convertInquiryToClient = async (inquiry: Inquiry) => {
    const isEmail = inquiry.contact.includes("@");
    await addClient({
      name: inquiry.prospectName,
      companyName: inquiry.companyName || inquiry.prospectName,
      email: isEmail ? inquiry.contact : "",
      phone: isEmail ? "" : inquiry.contact,
      notes: `Converted from ${inquiry.channel} inquiry: ${inquiry.summary}`,
    });
    await updateInquiry(inquiry.id, { status: "won" });
  };

  // Projects
  const syncTracker = useCallback(
    async (project: Project, previousToken?: string) => {
      if (previousToken && previousToken !== project.trackerToken) {
        if (testingMode) {
          deleteTestingTracker(previousToken);
        } else if (useSandbox || !db) {
          deleteDemoTracker(previousToken);
        } else {
          try {
            await deleteDoc(doc(db, "projectTrackers", previousToken));
          } catch {
            // ignore if already removed
          }
        }
      }
      if (!project.trackerToken) return;
      const safePayload = buildTrackerPayload(project);
      if (testingMode) {
        saveTestingTracker(project.trackerToken, safePayload);
      } else if (useSandbox || !db) {
        saveDemoTracker(project.trackerToken, safePayload);
      } else {
        await setDoc(doc(db, "projectTrackers", project.trackerToken), safePayload);
      }
    },
    [testingMode, useSandbox]
  );

  const addProject: DataContextValue["addProject"] = async (input) => {
    const projectCode = input.projectCode?.trim() || generateProjectCode(data.projects);
    const payload = Object.fromEntries(
      Object.entries({
        ...input,
        projectCode,
        createdAt: new Date().toISOString(),
      }).filter(([, value]) => value !== undefined)
    ) as Omit<Project, "id">;
    let id = generateId("prj");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, projects: [{ id, ...payload }, ...prev.projects] }));
    } else {
      const refDoc = await addDoc(collection(db, "projects"), payload);
      id = refDoc.id;
    }
    await writeAudit("PROJECT_CREATED", "project", id, `Created project ${projectCode} — ${input.name}`);
    const created: Project = { id, ...payload };
    if (created.trackerToken) {
      await syncTracker(created);
    }
    return created;
  };

  const updateProject: DataContextValue["updateProject"] = async (id, patch) => {
    const current = data.projects.find((p) => p.id === id);
    const cleanPatch = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined)
    ) as Partial<Project>;
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...cleanPatch } : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", id), cleanPatch);
    }
    if (current && (current.trackerToken || cleanPatch.trackerToken)) {
      await syncTracker({ ...current, ...cleanPatch }, current.trackerToken);
    }
    await writeAudit(
      "PROJECT_UPDATED",
      "project",
      id,
      `Updated project ${current ? getProjectDisplayCode(current) : id} (${Object.keys(cleanPatch).join(", ")})`
    );
  };

  const addMilestone = async (projectId: string, milestone: Omit<Milestone, "id">) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    const nextMilestones = [...project.milestones, { id: generateId("ms"), ...milestone }];
    const updated: Project = { ...project, milestones: nextMilestones };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { milestones: nextMilestones });
    }
    await syncTracker(updated);
    await writeAudit(
      "MILESTONE_ADDED",
      "project",
      projectId,
      `Added milestone "${milestone.title}" on project ${project.name}`
    );
  };

  const updateMilestoneStatus = async (
    projectId: string,
    milestoneId: string,
    status: Milestone["status"]
  ) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    const targetMilestone = project.milestones.find((m) => m.id === milestoneId);
    const nextMilestones = project.milestones.map((m) =>
      m.id === milestoneId ? { ...m, status } : m
    );
    const updated: Project = { ...project, milestones: nextMilestones };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { milestones: nextMilestones });
    }
    await syncTracker(updated);
    await writeAudit(
      "MILESTONE_UPDATED",
      "project",
      projectId,
      `Set milestone "${targetMilestone?.title ?? milestoneId}" to ${status} on project ${project.name}`
    );
  };

  const updateStageProgress: DataContextValue["updateStageProgress"] = async (
    projectId,
    stage,
    percent
  ) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    const clamped = Math.min(100, Math.max(0, Math.round(percent)));
    const nextMap: StageProgressMap = {
      ...getStageProgressMap(project),
      [stage]: clamped,
    };
    const nextStage = resolveStageFromProgress(nextMap);
    const stageChanged = nextStage !== project.stage;
    const patch: Partial<Project> = {
      stageProgress: nextMap,
      stage: nextStage,
    };
    const updated: Project = { ...project, ...patch };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), patch);
    }
    await syncTracker(updated);
    await writeAudit(
      stageChanged ? "STAGE_AUTO_ADVANCED" : "STAGE_PROGRESS_UPDATED",
      "project",
      projectId,
      stageChanged
        ? `${getProjectDisplayCode(project)}: ${stage} set to ${clamped}% — auto-advanced stage ${project.stage} → ${nextStage}`
        : `${getProjectDisplayCode(project)}: ${stage} progress set to ${clamped}%`
    );
  };

  const enableProjectTracker: DataContextValue["enableProjectTracker"] = async (
    projectId,
    regenerate = false
  ) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return null;
    const prevToken = project.trackerToken;
    const token = regenerate || !prevToken ? generateTrackerToken() : prevToken;
    const projectCode = project.projectCode || getProjectDisplayCode(project);
    const patch: Partial<Project> = {
      projectCode,
      trackerToken: token,
      trackerEnabled: true,
    };
    const updated: Project = { ...project, ...patch };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), patch);
    }
    await syncTracker(updated, regenerate ? prevToken : undefined);
    await writeAudit(
      regenerate ? "TRACKER_REGENERATED" : "TRACKER_ENABLED",
      "project",
      projectId,
      `${regenerate ? "Regenerated" : "Enabled"} client tracker link for ${projectCode} — ${project.name}`
    );
    return token;
  };

  const setProjectTrackerEnabled: DataContextValue["setProjectTrackerEnabled"] = async (
    projectId,
    enabled
  ) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project || !project.trackerToken) return;
    const updated: Project = { ...project, trackerEnabled: enabled };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { trackerEnabled: enabled });
    }
    await syncTracker(updated);
    await writeAudit(
      enabled ? "TRACKER_ENABLED" : "TRACKER_DISABLED",
      "project",
      projectId,
      `${enabled ? "Enabled" : "Disabled"} client tracker link for ${getProjectDisplayCode(project)}`
    );
  };

  const addDailyUpdate: DataContextValue["addDailyUpdate"] = async (
    projectId,
    note,
    demoUrl
  ) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project || !user) return;
    const cleanUrl = demoUrl?.trim();
    const safeDemoUrl =
      cleanUrl && /^https?:\/\//i.test(cleanUrl) ? cleanUrl : undefined;
    const now = new Date().toISOString();
    const entry: ProjectDailyUpdate = {
      id: generateId("upd"),
      date: now.slice(0, 10),
      note: note.trim(),
      ...(safeDemoUrl ? { demoUrl: safeDemoUrl } : {}),
      authorName: user.name,
      createdAt: now,
    };
    const nextUpdates = [entry, ...(project.dailyUpdates ?? [])];
    const updated: Project = { ...project, dailyUpdates: nextUpdates };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { dailyUpdates: nextUpdates });
    }
    await syncTracker(updated);
    await writeAudit(
      "DAILY_UPDATE_POSTED",
      "project",
      projectId,
      `Posted update on ${getProjectDisplayCode(project)}: "${entry.note.slice(0, 100)}"`
    );
  };

  const deleteDailyUpdate: DataContextValue["deleteDailyUpdate"] = async (
    projectId,
    updateId
  ) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    const nextUpdates = (project.dailyUpdates ?? []).filter((u) => u.id !== updateId);
    const updated: Project = { ...project, dailyUpdates: nextUpdates };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { dailyUpdates: nextUpdates });
    }
    await syncTracker(updated);
    await writeAudit(
      "DAILY_UPDATE_DELETED",
      "project",
      projectId,
      `Removed a daily update from ${getProjectDisplayCode(project)}`
    );
  };

  // Post-launch App Update / Version Releases
  const addAppUpdate: DataContextValue["addAppUpdate"] = async (projectId, input) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project || !user) return;
    const now = new Date().toISOString();
    const entry: AppUpdateRelease = {
      id: generateId("rel"),
      version: input.version.trim(),
      title: input.title.trim(),
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
      status: "in_progress",
      progress: 10,
      ...(input.targetDate ? { targetDate: input.targetDate } : {}),
      createdAt: now,
      createdBy: user.name,
    };
    const nextList = [entry, ...(project.appUpdates ?? [])];
    const updated: Project = { ...project, appUpdates: nextList };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { appUpdates: nextList });
    }
    await syncTracker(updated);
    await writeAudit(
      "APP_UPDATE_STARTED",
      "project",
      projectId,
      `Started app update ${entry.version} on ${getProjectDisplayCode(project)}: ${entry.title}`
    );
  };

  const updateAppUpdate: DataContextValue["updateAppUpdate"] = async (
    projectId,
    updateId,
    patch
  ) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    const existing = (project.appUpdates ?? []).find((u) => u.id === updateId);
    if (!existing) return;
    const nextStatus = patch.status ?? existing.status;
    const nextProgress =
      nextStatus === "released"
        ? 100
        : typeof patch.progress === "number"
          ? Math.min(100, Math.max(0, Math.round(patch.progress)))
          : existing.progress;
    const mergedRaw = {
      ...existing,
      ...patch,
      status: nextStatus,
      progress: nextProgress,
      ...(nextStatus === "released" && !existing.releasedAt && !patch.releasedAt
        ? { releasedAt: new Date().toISOString() }
        : {}),
    };
    const merged = Object.fromEntries(
      Object.entries(mergedRaw).filter(([, v]) => v !== undefined)
    ) as unknown as AppUpdateRelease;

    const nextList = (project.appUpdates ?? []).map((u) => (u.id === updateId ? merged : u));
    const updated: Project = { ...project, appUpdates: nextList };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { appUpdates: nextList });
    }
    await syncTracker(updated);
    await writeAudit(
      nextStatus === "released" ? "APP_UPDATE_RELEASED" : "APP_UPDATE_UPDATED",
      "project",
      projectId,
      `${nextStatus === "released" ? "Released" : "Updated"} ${merged.version} (${nextProgress}%) on ${getProjectDisplayCode(project)}`
    );
  };

  const deleteAppUpdate: DataContextValue["deleteAppUpdate"] = async (projectId, updateId) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    const target = (project.appUpdates ?? []).find((u) => u.id === updateId);
    const nextList = (project.appUpdates ?? []).filter((u) => u.id !== updateId);
    const updated: Project = { ...project, appUpdates: nextList };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { appUpdates: nextList });
    }
    await syncTracker(updated);
    await writeAudit(
      "APP_UPDATE_DELETED",
      "project",
      projectId,
      `Deleted app update ${target?.version ?? updateId} from ${getProjectDisplayCode(project)}`
    );
  };

  // Invoices
  const addInvoice: DataContextValue["addInvoice"] = async (input) => {
    if (!user) return;
    const payload = Object.fromEntries(
      Object.entries({
        ...input,
        createdAt: new Date().toISOString(),
        createdBy: user.name,
      }).filter(([, value]) => value !== undefined)
    ) as Omit<Invoice, "id">;
    let id = generateId("inv");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, invoices: [{ id, ...payload }, ...prev.invoices] }));
    } else {
      const refDoc = await addDoc(collection(db, "invoices"), payload);
      id = refDoc.id;
    }
    await writeAudit(
      "INVOICE_CREATED",
      "invoice",
      id,
      `Created invoice ${input.invoiceNumber} for ${input.clientName} (LKR ${input.total.toLocaleString()})`
    );
    return id;
  };

  const updateInvoice: DataContextValue["updateInvoice"] = async (id, patch) => {
    const cleanPatch = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined)
    ) as Partial<Invoice>;
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) => (inv.id === id ? { ...inv, ...cleanPatch } : inv)),
      }));
    } else {
      await updateDoc(doc(db, "invoices", id), cleanPatch);
    }
    await writeAudit("INVOICE_UPDATED", "invoice", id, `Updated invoice (${Object.keys(cleanPatch).join(", ")})`);
  };

  const recordInvoicePayment = async (invoice: Invoice, paymentAmount: number) => {
    const newPaid = Math.min(invoice.total, Math.max(0, invoice.amountPaid + paymentAmount));
    const status: Invoice["status"] =
      newPaid >= invoice.total ? "paid" : newPaid > 0 ? "partial" : invoice.status;

    if (useSandbox || !db) {
      let syncedProject: Project | null = null;
      mutateDemo((prev) => {
        const nextInvoices = prev.invoices.map((inv) =>
          inv.id === invoice.id ? { ...inv, amountPaid: newPaid, status } : inv
        );
        let nextProjects = prev.projects;
        if (invoice.projectId && invoice.invoiceType !== "plan") {
          const totalProjectPaid = nextInvoices
            .filter((inv) => inv.projectId === invoice.projectId && inv.invoiceType !== "plan")
            .reduce((sum, inv) => sum + inv.amountPaid, 0);
          nextProjects = prev.projects.map((p) => {
            if (p.id !== invoice.projectId || p.milestones.length === 0) return p;
            let cumulative = 0;
            let changed = false;
            const nextMilestones = p.milestones.map((ms) => {
              cumulative += Math.max(0, ms.amount || 0);
              if (totalProjectPaid >= cumulative && ms.amount > 0 && ms.status !== "paid") {
                changed = true;
                return { ...ms, status: "paid" as const };
              }
              return ms;
            });
            if (!changed) return p;
            const updated: Project = { ...p, milestones: nextMilestones };
            syncedProject = updated;
            return updated;
          });
        }
        return { ...prev, invoices: nextInvoices, projects: nextProjects };
      });
      if (syncedProject) {
        await syncTracker(syncedProject);
      }
    } else {
      await updateInvoice(invoice.id, { amountPaid: newPaid, status });
      if (invoice.projectId && invoice.invoiceType !== "plan") {
        const project = data.projects.find((p) => p.id === invoice.projectId);
        if (project && project.milestones.length > 0) {
          const totalProjectPaid = data.invoices.reduce(
            (sum, inv) =>
              sum +
              (inv.invoiceType === "plan"
                ? 0
                : inv.id === invoice.id
                  ? newPaid
                  : inv.projectId === project.id
                    ? inv.amountPaid
                    : 0),
            0
          );
          let cumulative = 0;
          let changed = false;
          const nextMilestones = project.milestones.map((ms) => {
            cumulative += Math.max(0, ms.amount || 0);
            if (totalProjectPaid >= cumulative && ms.amount > 0 && ms.status !== "paid") {
              changed = true;
              return { ...ms, status: "paid" as const };
            }
            return ms;
          });
          if (changed) {
            const updated: Project = { ...project, milestones: nextMilestones };
            await updateDoc(doc(db, "projects", project.id), { milestones: nextMilestones });
            await syncTracker(updated);
          }
        }
      }
    }

    await writeAudit(
      "PAYMENT_RECORDED",
      "invoice",
      invoice.id,
      `Recorded payment of LKR ${paymentAmount.toLocaleString()} on ${invoice.invoiceNumber} (status: ${status})`
    );
  };

  const deleteInvoice = async (id: string) => {
    const existing = data.invoices.find((i) => i.id === id);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, invoices: prev.invoices.filter((i) => i.id !== id) }));
    } else {
      await deleteDoc(doc(db, "invoices", id));
    }
    await writeAudit(
      "INVOICE_DELETED",
      "invoice",
      id,
      existing
        ? `Deleted invoice ${existing.invoiceNumber} (${existing.clientName}, LKR ${existing.total.toLocaleString()})`
        : "Deleted invoice"
    );
  };

  // Expenses
  const addExpense: DataContextValue["addExpense"] = async (input) => {
    if (!user) return;
    const payload: Omit<Expense, "id"> = {
      ...input,
      reimbursed: input.paymentSource === "personal" ? false : undefined,
      status: "pending",
      submittedByUid: user.uid,
      submittedByName: user.name,
      createdAt: new Date().toISOString(),
    };
    let id = generateId("exp");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, expenses: [{ id, ...payload }, ...prev.expenses] }));
    } else {
      const refDoc = await addDoc(collection(db, "expenses"), payload);
      id = refDoc.id;
    }
    await writeAudit(
      "EXPENSE_SUBMITTED",
      "expense",
      id,
      `Submitted expense "${input.title}" (LKR ${input.amount.toLocaleString()})`
    );
  };

  const reviewExpense: DataContextValue["reviewExpense"] = async (
    expense,
    decision,
    reviewNote
  ) => {
    if (!user) return;
    const patch: Partial<Expense> = {
      status: decision,
      reviewedByUid: user.uid,
      reviewedByName: user.name,
      reviewedAt: new Date().toISOString(),
      reviewNote: reviewNote?.trim() || "",
    };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === expense.id ? { ...e, ...patch } : e)),
      }));
    } else {
      await updateDoc(doc(db, "expenses", expense.id), patch);
    }
    await writeAudit(
      decision === "approved" ? "EXPENSE_APPROVED" : "EXPENSE_REJECTED",
      "expense",
      expense.id,
      `${decision === "approved" ? "Approved" : "Rejected"} "${expense.title}" (LKR ${expense.amount.toLocaleString()})${reviewNote ? ` — ${reviewNote}` : ""}`
    );
  };

  const markExpenseReimbursed = async (expense: Expense, reimbursed: boolean) => {
    if (!user) return;
    const patch: Partial<Expense> = {
      reimbursed,
      reimbursedAt: reimbursed ? new Date().toISOString() : "",
      reimbursedByName: reimbursed ? user.name : "",
    };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === expense.id ? { ...e, ...patch } : e)),
      }));
    } else {
      await updateDoc(doc(db, "expenses", expense.id), patch);
    }
    await writeAudit(
      reimbursed ? "EXPENSE_REIMBURSED" : "EXPENSE_REIMBURSEMENT_UNDONE",
      "expense",
      expense.id,
      `${reimbursed ? "Marked reimbursed" : "Reopened reimbursement"} for "${expense.title}" (paid by ${expense.paidByName || expense.submittedByName}, LKR ${expense.amount.toLocaleString()})`
    );
  };

  const deleteExpense = async (id: string) => {
    const existing = data.expenses.find((e) => e.id === id);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));
    } else {
      await deleteDoc(doc(db, "expenses", id));
    }
    await writeAudit(
      "EXPENSE_DELETED",
      "expense",
      id,
      existing
        ? `Deleted expense "${existing.title}" (LKR ${existing.amount.toLocaleString()})`
        : "Deleted expense"
    );
  };

  // Investments / Capital
  const addInvestment: DataContextValue["addInvestment"] = async (input) => {
    if (!user) return;
    const payload: Omit<Investment, "id"> = {
      ...input,
      createdBy: user.name,
      createdAt: new Date().toISOString(),
    };
    let id = generateId("invst");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        investments: [{ id, ...payload }, ...prev.investments],
      }));
    } else {
      const refDoc = await addDoc(collection(db, "investments"), payload);
      id = refDoc.id;
    }
    await writeAudit(
      "INVESTMENT_ADDED",
      "investment",
      id,
      `Recorded ${input.type} of LKR ${input.amount.toLocaleString()} from ${input.investorName} (${input.title})`
    );
  };

  const deleteInvestment = async (id: string) => {
    const existing = data.investments.find((i) => i.id === id);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        investments: prev.investments.filter((i) => i.id !== id),
      }));
    } else {
      await deleteDoc(doc(db, "investments", id));
    }
    await writeAudit(
      "INVESTMENT_DELETED",
      "investment",
      id,
      existing
        ? `Deleted ${existing.type} "${existing.title}" (${existing.investorName}, LKR ${existing.amount.toLocaleString()})`
        : "Deleted investment entry"
    );
  };

  // Our Products
  const addCompanyProduct: DataContextValue["addCompanyProduct"] = async (input) => {
    if (!user) return;
    const payload = Object.fromEntries(
      Object.entries({
        name: input.name.trim(),
        tagline: input.tagline?.trim() || undefined,
        logoDataUrl: input.logoDataUrl || undefined,
        status: input.status,
        websiteUrl: input.websiteUrl?.trim() || undefined,
        revenueEntries: [] as ProductEntry[],
        expenseEntries: [] as ProductEntry[],
        createdAt: new Date().toISOString(),
        createdBy: user.name,
      }).filter(([, v]) => v !== undefined)
    ) as Omit<CompanyProduct, "id">;
    let id = generateId("prd");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        products: [{ id, ...payload }, ...(prev.products ?? [])],
      }));
    } else {
      const refDoc = await addDoc(collection(db, "products"), payload);
      id = refDoc.id;
    }
    await writeAudit("PRODUCT_ADDED", "product", id, `Added product "${input.name.trim()}"`);
  };

  const updateCompanyProduct: DataContextValue["updateCompanyProduct"] = async (id, patch) => {
    const existing = (data.products ?? []).find((p) => p.id === id);
    const cleanPatch = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined)
    ) as Partial<CompanyProduct>;
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        products: (prev.products ?? []).map((p) => (p.id === id ? { ...p, ...cleanPatch } : p)),
      }));
    } else {
      await updateDoc(doc(db, "products", id), cleanPatch);
    }
    await writeAudit(
      "PRODUCT_UPDATED",
      "product",
      id,
      `Updated product "${existing?.name ?? id}"`
    );
  };

  const deleteCompanyProduct = async (id: string) => {
    const existing = (data.products ?? []).find((p) => p.id === id);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        products: (prev.products ?? []).filter((p) => p.id !== id),
      }));
    } else {
      await deleteDoc(doc(db, "products", id));
    }
    await writeAudit(
      "PRODUCT_DELETED",
      "product",
      id,
      `Deleted product "${existing?.name ?? id}"`
    );
  };

  const addProductEntry: DataContextValue["addProductEntry"] = async (productId, kind, entry) => {
    const product = (data.products ?? []).find((p) => p.id === productId);
    if (!product) return;
    const item: ProductEntry = {
      id: generateId(kind === "revenue" ? "rev" : "pexp"),
      amount: Math.max(0, Number(entry.amount) || 0),
      ...(entry.note?.trim() ? { note: entry.note.trim() } : {}),
      date: entry.date,
      createdAt: new Date().toISOString(),
    };
    const field = kind === "revenue" ? "revenueEntries" : "expenseEntries";
    const nextList = [item, ...(product[field] ?? [])];
    const updated: CompanyProduct = { ...product, [field]: nextList };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        products: (prev.products ?? []).map((p) => (p.id === productId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "products", productId), { [field]: nextList });
    }
    await writeAudit(
      kind === "revenue" ? "PRODUCT_INCOME_ADDED" : "PRODUCT_EXPENSE_ADDED",
      "product",
      productId,
      `Added ${kind === "revenue" ? "income" : "expense"} of LKR ${item.amount.toLocaleString()} on "${product.name}"${item.note ? ` (${item.note})` : ""}`
    );
  };

  const deleteProductEntry: DataContextValue["deleteProductEntry"] = async (
    productId,
    kind,
    entryId
  ) => {
    const product = (data.products ?? []).find((p) => p.id === productId);
    if (!product) return;
    const field = kind === "revenue" ? "revenueEntries" : "expenseEntries";
    const nextList = (product[field] ?? []).filter((e) => e.id !== entryId);
    const updated: CompanyProduct = { ...product, [field]: nextList };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        products: (prev.products ?? []).map((p) => (p.id === productId ? updated : p)),
      }));
    } else {
      await updateDoc(doc(db, "products", productId), { [field]: nextList });
    }
    await writeAudit(
      "PRODUCT_ENTRY_DELETED",
      "product",
      productId,
      `Removed ${kind} entry from "${product.name}"`
    );
  };

  // Renewals & 3-Month Payment Reminders
  const addRenewal: DataContextValue["addRenewal"] = async (input) => {
    if (!user) return;
    const payload = Object.fromEntries(
      Object.entries({
        title: input.title.trim(),
        category: input.category,
        vendor: input.vendor?.trim() || undefined,
        amount: Math.max(0, Number(input.amount) || 0),
        billingCycle: input.billingCycle,
        nextDueDate: input.nextDueDate,
        reminderDays:
          Number.isFinite(input.reminderDays) && input.reminderDays > 0
            ? Math.round(input.reminderDays)
            : DEFAULT_REMINDER_DAYS,
        productId: input.productId || undefined,
        productName: input.productName || undefined,
        notes: input.notes?.trim() || undefined,
        completed: false,
        createdAt: new Date().toISOString(),
        createdBy: user.name,
      }).filter(([, v]) => v !== undefined)
    ) as Omit<RenewalItem, "id">;

    let id = generateId("rnw");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        renewals: [{ id, ...payload }, ...(prev.renewals ?? [])],
      }));
    } else {
      const refDoc = await addDoc(collection(db, "renewals"), payload);
      id = refDoc.id;
    }
    await writeAudit(
      "RENEWAL_ADDED",
      "renewal",
      id,
      `Added renewal "${payload.title}" (due ${payload.nextDueDate}, alert ${payload.reminderDays}d prior)`
    );
  };

  const updateRenewal: DataContextValue["updateRenewal"] = async (id, patch) => {
    const existing = (data.renewals ?? []).find((r) => r.id === id);
    const cleanPatch = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined)
    ) as Partial<RenewalItem>;
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        renewals: (prev.renewals ?? []).map((r) => (r.id === id ? { ...r, ...cleanPatch } : r)),
      }));
    } else {
      await updateDoc(doc(db, "renewals", id), cleanPatch);
    }
    await writeAudit(
      "RENEWAL_UPDATED",
      "renewal",
      id,
      `Updated renewal "${existing?.title ?? id}"`
    );
  };

  const markRenewalPaid = async (id: string) => {
    if (!user) return;
    const existing = (data.renewals ?? []).find((r) => r.id === id);
    if (!existing) return;
    const now = new Date().toISOString();
    const isOneTime = existing.billingCycle === "one_time";
    const nextDueDate = isOneTime
      ? existing.nextDueDate
      : advanceRenewalDate(existing.nextDueDate, existing.billingCycle);
    const patch: Partial<RenewalItem> = {
      nextDueDate,
      completed: isOneTime ? true : false,
      lastRenewedAt: now,
      lastRenewedBy: user.name,
    };
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        renewals: (prev.renewals ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }));
    } else {
      await updateDoc(doc(db, "renewals", id), patch);
    }
    await writeAudit(
      "RENEWAL_PAID",
      "renewal",
      id,
      isOneTime
        ? `Marked one-time renewal "${existing.title}" as paid`
        : `Renewed "${existing.title}" — next due date ${nextDueDate}`
    );
  };

  const deleteRenewal = async (id: string) => {
    const existing = (data.renewals ?? []).find((r) => r.id === id);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        renewals: (prev.renewals ?? []).filter((r) => r.id !== id),
      }));
    } else {
      await deleteDoc(doc(db, "renewals", id));
    }
    await writeAudit(
      "RENEWAL_DELETED",
      "renewal",
      id,
      `Deleted renewal "${existing?.title ?? id}"`
    );
  };

  // Shared Docs & Sheets
  const addDocument: DataContextValue["addDocument"] = async (input) => {
    if (!user) return;
    const payload: Omit<SharedDocument, "id"> = {
      ...input,
      addedByUid: user.uid,
      addedByName: user.name,
      addedByRole: user.role,
      createdAt: new Date().toISOString(),
    };
    let id = generateId("doc");
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        documents: [{ id, ...payload }, ...prev.documents],
      }));
    } else {
      const refDoc = await addDoc(collection(db, "documents"), payload);
      id = refDoc.id;
    }
    await writeAudit(
      "DOCUMENT_ADDED",
      "document",
      id,
      `Added ${input.type === "sheet" ? "Google Sheet" : input.type === "doc" ? "Google Doc" : "link"}: ${input.title}`
    );
  };

  const deleteDocument = async (id: string) => {
    const existing = data.documents.find((d) => d.id === id);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== id),
      }));
    } else {
      await deleteDoc(doc(db, "documents", id));
    }
    await writeAudit(
      "DOCUMENT_DELETED",
      "document",
      id,
      existing ? `Removed shared document: ${existing.title}` : "Removed shared document link"
    );
  };

  // Team (CEO only)
  const upsertUserProfile = async (profile: UserProfile) => {
    if (useSandbox || !db) {
      mutateDemo((prev) => {
        const exists = prev.users.some((u) => u.uid === profile.uid);
        return {
          ...prev,
          users: exists
            ? prev.users.map((u) => (u.uid === profile.uid ? profile : u))
            : [...prev.users, profile],
        };
      });
    } else {
      const { uid, ...rest } = profile;
      await setDoc(doc(db, "users", uid), rest, { merge: true });
    }
    await writeAudit(
      "USER_UPDATED",
      "user",
      profile.uid,
      `Saved profile for ${profile.name} (${profile.role.toUpperCase()}, status=${profile.status}, active=${profile.active})`
    );
  };

  const approveUser = async (profile: UserProfile, role: UserRole, title?: string) => {
    const updated: UserProfile = {
      ...profile,
      role,
      status: "approved",
      active: true,
      title:
        title?.trim() ||
        (role === "ceo"
          ? "Chief Executive Officer"
          : role === "director"
            ? "Director"
            : "Accountant"),
    };
    await upsertUserProfile(updated);
    await writeAudit(
      "USER_APPROVED",
      "user",
      profile.uid,
      `Approved ${profile.email} as ${role.toUpperCase()}`
    );
  };

  const rejectUser = async (profile: UserProfile) => {
    const updated: UserProfile = {
      ...profile,
      role: "pending",
      status: "rejected",
      active: false,
      title: "Access Rejected",
    };
    await upsertUserProfile(updated);
    await writeAudit("USER_REJECTED", "user", profile.uid, `Rejected access for ${profile.email}`);
  };

  const deleteUserProfile = async (uid: string) => {
    const existing = data.users.find((u) => u.uid === uid);
    if (useSandbox || !db) {
      mutateDemo((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.uid !== uid),
      }));
    } else {
      await deleteDoc(doc(db, "users", uid));
    }
    await writeAudit(
      "USER_DELETED",
      "user",
      uid,
      existing ? `Removed user profile: ${existing.name} (${existing.email})` : "Removed user profile"
    );
  };

  // Official Company Shares (REAL Firestore — NEVER Testing Mode)
  const upsertShare: DataContextValue["upsertShare"] = async (input, existingId) => {
    if (!user) return;
    const now = new Date().toISOString();
    // Strip undefined fields because Firestore rejects undefined values on write.
    const cleanInput = Object.fromEntries(
      Object.entries(input).filter(([, v]) => v !== undefined)
    ) as typeof input;
    if (existingId) {
      const existing = shares.find((s) => s.id === existingId);
      const patch = { ...cleanInput, updatedBy: user.name };
      if (isDemo || !db) {
        const next = shares.map((s) =>
          s.id === existingId ? { ...s, ...patch } : s
        );
        setShares(next);
        saveDemoShares(next);
      } else {
        await updateDoc(doc(db, "shares", existingId), patch);
      }
      await writeAudit(
        "SHARE_UPDATED",
        "share",
        existingId,
        `Updated share allocation for ${input.holderName} (${existing?.percentage ?? 0}% → ${input.percentage}%)`
      );
      return;
    }

    const payload = {
      ...cleanInput,
      updatedBy: user.name,
      createdAt: now,
    };
    let id = generateId("shr");
    if (isDemo || !db) {
      const next = [{ id, ...payload }, ...shares];
      setShares(next);
      saveDemoShares(next);
    } else {
      const refDoc = await addDoc(collection(db, "shares"), payload);
      id = refDoc.id;
    }
    await writeAudit(
      "SHARE_ALLOCATED",
      "share",
      id,
      `Allocated ${input.percentage}% company shares to ${input.holderName}`
    );
  };

  const deleteShare = async (id: string) => {
    const existing = shares.find((s) => s.id === id);
    if (isDemo || !db) {
      const next = shares.filter((s) => s.id !== id);
      setShares(next);
      saveDemoShares(next);
    } else {
      await deleteDoc(doc(db, "shares", id));
    }
    await writeAudit(
      "SHARE_REVOKED",
      "share",
      id,
      existing
        ? `Removed share allocation for ${existing.holderName} (${existing.percentage}%)`
        : "Removed share allocation"
    );
  };

  const resetDemo = () => {
    if (!isDemo) return;
    setData(resetDemoStore());
  };

  const exposedData: PortalData = user ? { ...EMPTY_DATA, ...data } : EMPTY_DATA;

  return (
    <DataContext.Provider
      value={{
        ...exposedData,
        loadingData: user ? loadingData : false,
        testingMode,
        canUseTestingMode,
        setTestingMode,
        resetTestingData,
        directorFullAccess,
        setDirectorFullAccess,
        can,
        shares,
        upsertShare,
        deleteShare,
        logActivity,
        addInquiry,
        updateInquiry,
        deleteInquiry,
        convertInquiryToClient,
        addClient,
        updateClient,
        deleteClient,
        addProject,
        updateProject,
        addMilestone,
        updateMilestoneStatus,
        updateStageProgress,
        enableProjectTracker,
        setProjectTrackerEnabled,
        addDailyUpdate,
        deleteDailyUpdate,
        addAppUpdate,
        updateAppUpdate,
        deleteAppUpdate,
        addInvoice,
        updateInvoice,
        recordInvoicePayment,
        deleteInvoice,
        addExpense,
        reviewExpense,
        markExpenseReimbursed,
        deleteExpense,
        addInvestment,
        deleteInvestment,
        addDocument,
        deleteDocument,
        addCompanyProduct,
        updateCompanyProduct,
        deleteCompanyProduct,
        addProductEntry,
        deleteProductEntry,
        addRenewal,
        updateRenewal,
        markRenewalPaid,
        deleteRenewal,
        upsertUserProfile,
        approveUser,
        rejectUser,
        deleteUserProfile,
        resetDemo,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}
