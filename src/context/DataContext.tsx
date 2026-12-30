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
import { hasPermission } from "@/lib/rbac";
import type {
  AuditLog,
  Client,
  Expense,
  Inquiry,
  Investment,
  Invoice,
  Milestone,
  Project,
  SharedDocument,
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
  auditLogs: [],
};

interface DataContextValue extends PortalData {
  loadingData: boolean;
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
  addProject: (input: Omit<Project, "id" | "createdAt">) => Promise<void>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  addMilestone: (projectId: string, milestone: Omit<Milestone, "id">) => Promise<void>;
  updateMilestoneStatus: (
    projectId: string,
    milestoneId: string,
    status: Milestone["status"]
  ) => Promise<void>;
  // Invoices
  addInvoice: (input: Omit<Invoice, "id" | "createdAt" | "createdBy">) => Promise<void>;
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
  // Team (CEO only)
  upsertUserProfile: (profile: UserProfile) => Promise<void>;
  approveUser: (profile: UserProfile, role: UserRole, title?: string) => Promise<void>;
  rejectUser: (profile: UserProfile) => Promise<void>;
  deleteUserProfile: (uid: string) => Promise<void>;
  // Demo helper
  resetDemo: () => void;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user, isDemo } = useAuth();
  const [data, setData] = useState<PortalData>(EMPTY_DATA);
  const [loadingData, setLoadingData] = useState(true);

  const mutateDemo = useCallback((updater: (prev: PortalData) => PortalData) => {
    setData((prev) => {
      const next = updater({ ...EMPTY_DATA, ...prev });
      saveDemoData(next);
      return next;
    });
  }, []);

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
      if (isDemo || !db) {
        mutateDemo((prev) => ({
          ...prev,
          auditLogs: [{ id: generateId("log"), ...entry }, ...prev.auditLogs],
        }));
      } else {
        await addDoc(collection(db, "auditLogs"), entry);
      }
    },
    [isDemo, mutateDemo, user]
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

  useEffect(() => {
    if (!user) return;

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

    if (hasPermission(user.role, "manage_inquiries")) {
      subscribeCol("inquiries");
    }
    if (hasPermission(user.role, "view_audit")) {
      subscribeCol("auditLogs");
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isDemo, user]);

  // Inquiries
  const addInquiry: DataContextValue["addInquiry"] = async (input) => {
    if (!user) return;
    const payload: Omit<Inquiry, "id"> = {
      ...input,
      createdAt: new Date().toISOString(),
      createdBy: user.name,
    };
    let id = generateId("inq");
    if (isDemo || !db) {
      mutateDemo((prev) => ({ ...prev, inquiries: [{ id, ...payload }, ...prev.inquiries] }));
    } else {
      const refDoc = await addDoc(collection(db, "inquiries"), payload);
      id = refDoc.id;
    }
    await writeAudit("INQUIRY_CREATED", "inquiry", id, `Added inquiry from ${input.companyName || input.prospectName}`);
  };

  const updateInquiry: DataContextValue["updateInquiry"] = async (id, patch) => {
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
      mutateDemo((prev) => ({ ...prev, clients: [{ id, ...payload }, ...prev.clients] }));
    } else {
      const refDoc = await addDoc(collection(db, "clients"), payload);
      id = refDoc.id;
    }
    await writeAudit("CLIENT_CREATED", "client", id, `Added client ${input.companyName || input.name}`);
    return id;
  };

  const updateClient: DataContextValue["updateClient"] = async (id, patch) => {
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
  const addProject: DataContextValue["addProject"] = async (input) => {
    const payload: Omit<Project, "id"> = { ...input, createdAt: new Date().toISOString() };
    let id = generateId("prj");
    if (isDemo || !db) {
      mutateDemo((prev) => ({ ...prev, projects: [{ id, ...payload }, ...prev.projects] }));
    } else {
      const refDoc = await addDoc(collection(db, "projects"), payload);
      id = refDoc.id;
    }
    await writeAudit("PROJECT_CREATED", "project", id, `Created project ${input.name}`);
  };

  const updateProject: DataContextValue["updateProject"] = async (id, patch) => {
    if (isDemo || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));
    } else {
      await updateDoc(doc(db, "projects", id), patch);
    }
    await writeAudit("PROJECT_UPDATED", "project", id, `Updated project (${Object.keys(patch).join(", ")})`);
  };

  const addMilestone = async (projectId: string, milestone: Omit<Milestone, "id">) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    const nextMilestones = [...project.milestones, { id: generateId("ms"), ...milestone }];
    if (isDemo || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, milestones: nextMilestones } : p
        ),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { milestones: nextMilestones });
    }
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
    if (isDemo || !db) {
      mutateDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, milestones: nextMilestones } : p
        ),
      }));
    } else {
      await updateDoc(doc(db, "projects", projectId), { milestones: nextMilestones });
    }
    await writeAudit(
      "MILESTONE_UPDATED",
      "project",
      projectId,
      `Set milestone "${targetMilestone?.title ?? milestoneId}" to ${status} on project ${project.name}`
    );
  };

  // Invoices
  const addInvoice: DataContextValue["addInvoice"] = async (input) => {
    if (!user) return;
    const payload: Omit<Invoice, "id"> = {
      ...input,
      createdAt: new Date().toISOString(),
      createdBy: user.name,
    };
    let id = generateId("inv");
    if (isDemo || !db) {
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
  };

  const updateInvoice: DataContextValue["updateInvoice"] = async (id, patch) => {
    if (isDemo || !db) {
      mutateDemo((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) => (inv.id === id ? { ...inv, ...patch } : inv)),
      }));
    } else {
      await updateDoc(doc(db, "invoices", id), patch);
    }
    await writeAudit("INVOICE_UPDATED", "invoice", id, `Updated invoice (${Object.keys(patch).join(", ")})`);
  };

  const recordInvoicePayment = async (invoice: Invoice, paymentAmount: number) => {
    const newPaid = Math.min(invoice.total, Math.max(0, invoice.amountPaid + paymentAmount));
    const status: Invoice["status"] =
      newPaid >= invoice.total ? "paid" : newPaid > 0 ? "partial" : invoice.status;
    await updateInvoice(invoice.id, { amountPaid: newPaid, status });
    await writeAudit(
      "PAYMENT_RECORDED",
      "invoice",
      invoice.id,
      `Recorded payment of LKR ${paymentAmount.toLocaleString()} on ${invoice.invoiceNumber} (status: ${status})`
    );
  };

  const deleteInvoice = async (id: string) => {
    const existing = data.invoices.find((i) => i.id === id);
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
    if (isDemo || !db) {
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
