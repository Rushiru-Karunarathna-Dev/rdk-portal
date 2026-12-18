import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "@react-native-firebase/firestore";
import { generateId, stripUndefined } from "../lib/format";
import { hasPermission } from "../lib/rbac";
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
} from "../lib/types";
import { useAuth } from "./AuthContext";

interface PortalData {
  users: UserProfile[];
  inquiries: Inquiry[];
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  expenses: Expense[];
  investments: Investment[];
  documents: SharedDocument[];
  auditLogs: AuditLog[];
}

const EMPTY: PortalData = {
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
  addInquiry: (input: Omit<Inquiry, "id" | "createdAt" | "createdBy">) => Promise<void>;
  updateInquiry: (id: string, patch: Partial<Inquiry>) => Promise<void>;
  convertInquiryToClient: (inquiry: Inquiry) => Promise<void>;
  addClient: (input: Omit<Client, "id" | "createdAt">) => Promise<string>;
  addProject: (input: Omit<Project, "id" | "createdAt">) => Promise<void>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  addMilestone: (projectId: string, milestone: Omit<Milestone, "id">) => Promise<void>;
  updateMilestoneStatus: (
    projectId: string,
    milestoneId: string,
    status: Milestone["status"]
  ) => Promise<void>;
  addInvoice: (input: Omit<Invoice, "id" | "createdAt" | "createdBy">) => Promise<void>;
  recordInvoicePayment: (invoice: Invoice, paymentAmount: number) => Promise<void>;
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
  addInvestment: (input: Omit<Investment, "id" | "createdAt" | "createdBy">) => Promise<void>;
  deleteInvestment: (id: string) => Promise<void>;
  addDocument: (
    input: Omit<SharedDocument, "id" | "addedByUid" | "addedByName" | "addedByRole" | "createdAt">
  ) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  approveUser: (profile: UserProfile, role: UserRole, title?: string) => Promise<void>;
  rejectUser: (profile: UserProfile) => Promise<void>;
  deleteUserProfile: (uid: string) => Promise<void>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user, firebaseReady } = useAuth();
  const [data, setData] = useState<PortalData>(EMPTY);
  const [loadingData, setLoadingData] = useState(true);

  const writeAudit = useCallback(
    async (action: string, entity: AuditLog["entity"], entityId: string, details: string) => {
      if (!user || !firebaseReady) return;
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
      await addDoc(collection(getFirestore(), "auditLogs"), entry);
    },
    [firebaseReady, user]
  );

  useEffect(() => {
    if (!user || !firebaseReady) {
      setLoadingData(false);
      return;
    }

    const db = getFirestore();
    const unsubs: (() => void)[] = [];

    const subscribeCol = <K extends keyof PortalData>(colName: K) => {
      const q = query(collection(db, colName), orderBy("createdAt", "desc"));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) =>
            colName === "users" ? { uid: d.id, ...d.data() } : { id: d.id, ...d.data() }
          ) as PortalData[K];
          setData((prev) => ({ ...prev, [colName]: items }));
          setLoadingData(false);
        },
        (err: Error) => {
          console.warn(`Firestore ${colName} error:`, err.message);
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

    if (hasPermission(user.role, "manage_inquiries")) subscribeCol("inquiries");
    if (hasPermission(user.role, "view_audit")) subscribeCol("auditLogs");

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseReady, user]);

  const addInquiry: DataContextValue["addInquiry"] = async (input) => {
    if (!user) return;
    const payload = stripUndefined({
      ...input,
      createdAt: new Date().toISOString(),
      createdBy: user.name,
    });
    const ref = await addDoc(collection(getFirestore(), "inquiries"), payload);
    await writeAudit(
      "INQUIRY_CREATED",
      "inquiry",
      ref.id,
      `Added inquiry from ${input.companyName || input.prospectName}`
    );
  };

  const updateInquiry: DataContextValue["updateInquiry"] = async (id, patch) => {
    await updateDoc(doc(getFirestore(), "inquiries", id), stripUndefined(patch as Record<string, unknown>));
    await writeAudit("INQUIRY_UPDATED", "inquiry", id, `Updated inquiry (${Object.keys(patch).join(", ")})`);
  };

  const addClient: DataContextValue["addClient"] = async (input) => {
    const payload = stripUndefined({ ...input, createdAt: new Date().toISOString() });
    const ref = await addDoc(collection(getFirestore(), "clients"), payload);
    await writeAudit("CLIENT_CREATED", "client", ref.id, `Added client ${input.companyName || input.name}`);
    return ref.id;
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

  const addProject: DataContextValue["addProject"] = async (input) => {
    const payload = stripUndefined({ ...input, createdAt: new Date().toISOString() });
    const ref = await addDoc(collection(getFirestore(), "projects"), payload);
    await writeAudit("PROJECT_CREATED", "project", ref.id, `Created project ${input.name}`);
  };

  const updateProject: DataContextValue["updateProject"] = async (id, patch) => {
    await updateDoc(doc(getFirestore(), "projects", id), stripUndefined(patch as Record<string, unknown>));
    await writeAudit("PROJECT_UPDATED", "project", id, `Updated project (${Object.keys(patch).join(", ")})`);
  };

  const addMilestone = async (projectId: string, milestone: Omit<Milestone, "id">) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    await updateProject(projectId, {
      milestones: [...project.milestones, { id: generateId("ms"), ...milestone }],
    });
  };

  const updateMilestoneStatus = async (
    projectId: string,
    milestoneId: string,
    status: Milestone["status"]
  ) => {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return;
    await updateProject(projectId, {
      milestones: project.milestones.map((m) => (m.id === milestoneId ? { ...m, status } : m)),
    });
  };

  const addInvoice: DataContextValue["addInvoice"] = async (input) => {
    if (!user) return;
    const payload = stripUndefined({
      ...input,
      createdAt: new Date().toISOString(),
      createdBy: user.name,
    });
    const ref = await addDoc(collection(getFirestore(), "invoices"), payload);
    await writeAudit(
      "INVOICE_CREATED",
      "invoice",
      ref.id,
      `Created invoice ${input.invoiceNumber} for ${input.clientName} (LKR ${input.total.toLocaleString()})`
    );
  };

  const recordInvoicePayment = async (invoice: Invoice, paymentAmount: number) => {
    const newPaid = Math.min(invoice.total, Math.max(0, invoice.amountPaid + paymentAmount));
    const status: Invoice["status"] =
      newPaid >= invoice.total ? "paid" : newPaid > 0 ? "partial" : invoice.status;
    await updateDoc(doc(getFirestore(), "invoices", invoice.id), { amountPaid: newPaid, status });
    await writeAudit(
      "PAYMENT_RECORDED",
      "invoice",
      invoice.id,
      `Recorded payment of LKR ${paymentAmount.toLocaleString()} on ${invoice.invoiceNumber} (${status})`
    );
  };

  const addExpense: DataContextValue["addExpense"] = async (input) => {
    if (!user) return;
    const payload = stripUndefined({
      ...input,
      reimbursed: input.paymentSource === "personal" ? false : undefined,
      status: "pending",
      submittedByUid: user.uid,
      submittedByName: user.name,
      createdAt: new Date().toISOString(),
    });
    const ref = await addDoc(collection(getFirestore(), "expenses"), payload);
    await writeAudit(
      "EXPENSE_SUBMITTED",
      "expense",
      ref.id,
      `Submitted expense "${input.title}" (LKR ${input.amount.toLocaleString()})`
    );
  };

  const reviewExpense: DataContextValue["reviewExpense"] = async (
    expense,
    decision,
    reviewNote
  ) => {
    if (!user) return;
    await updateDoc(doc(getFirestore(), "expenses", expense.id), {
      status: decision,
      reviewedByUid: user.uid,
      reviewedByName: user.name,
      reviewedAt: new Date().toISOString(),
      reviewNote: reviewNote?.trim() || "",
    });
    await writeAudit(
      decision === "approved" ? "EXPENSE_APPROVED" : "EXPENSE_REJECTED",
      "expense",
      expense.id,
      `${decision === "approved" ? "Approved" : "Rejected"} "${expense.title}" (LKR ${expense.amount.toLocaleString()})`
    );
  };

  const markExpenseReimbursed = async (expense: Expense, reimbursed: boolean) => {
    if (!user) return;
    await updateDoc(doc(getFirestore(), "expenses", expense.id), {
      reimbursed,
      reimbursedAt: reimbursed ? new Date().toISOString() : "",
      reimbursedByName: reimbursed ? user.name : "",
    });
    await writeAudit(
      reimbursed ? "EXPENSE_REIMBURSED" : "EXPENSE_REIMBURSEMENT_UNDONE",
      "expense",
      expense.id,
      `${reimbursed ? "Marked reimbursed" : "Reopened"} "${expense.title}" (LKR ${expense.amount.toLocaleString()})`
    );
  };

  const deleteExpense = async (id: string) => {
    await deleteDoc(doc(getFirestore(), "expenses", id));
    await writeAudit("EXPENSE_DELETED", "expense", id, "Deleted expense");
  };

  const addInvestment: DataContextValue["addInvestment"] = async (input) => {
    if (!user) return;
    const payload = stripUndefined({
      ...input,
      createdBy: user.name,
      createdAt: new Date().toISOString(),
    });
    const ref = await addDoc(collection(getFirestore(), "investments"), payload);
    await writeAudit(
      "INVESTMENT_ADDED",
      "investment",
      ref.id,
      `Recorded ${input.type} of LKR ${input.amount.toLocaleString()} from ${input.investorName}`
    );
  };

  const deleteInvestment = async (id: string) => {
    await deleteDoc(doc(getFirestore(), "investments", id));
    await writeAudit("INVESTMENT_DELETED", "investment", id, "Deleted investment entry");
  };

  const addDocument: DataContextValue["addDocument"] = async (input) => {
    if (!user) return;
    const payload = stripUndefined({
      ...input,
      addedByUid: user.uid,
      addedByName: user.name,
      addedByRole: user.role,
      createdAt: new Date().toISOString(),
    });
    const ref = await addDoc(collection(getFirestore(), "documents"), payload);
    await writeAudit("DOCUMENT_ADDED", "document", ref.id, `Added ${input.type}: ${input.title}`);
  };

  const deleteDocument = async (id: string) => {
    await deleteDoc(doc(getFirestore(), "documents", id));
    await writeAudit("DOCUMENT_DELETED", "document", id, "Removed document link");
  };

  const approveUser = async (profile: UserProfile, role: UserRole, title?: string) => {
    const cleanTitle =
      title?.trim() ||
      (role === "ceo"
        ? "Chief Executive Officer"
        : role === "director"
          ? "Director"
          : "Accountant");
    await updateDoc(doc(getFirestore(), "users", profile.uid), {
      role,
      status: "approved",
      active: true,
      title: cleanTitle,
    });
    await writeAudit(
      "USER_APPROVED",
      "user",
      profile.uid,
      `Approved ${profile.email} as ${role.toUpperCase()}`
    );
  };

  const rejectUser = async (profile: UserProfile) => {
    await updateDoc(doc(getFirestore(), "users", profile.uid), {
      role: "pending",
      status: "rejected",
      active: false,
      title: "Access Rejected",
    });
    await writeAudit("USER_REJECTED", "user", profile.uid, `Rejected access for ${profile.email}`);
  };

  const deleteUserProfile = async (uid: string) => {
    await deleteDoc(doc(getFirestore(), "users", uid));
    await writeAudit("USER_DELETED", "user", uid, "Removed user profile");
  };

  const exposed = user ? { ...EMPTY, ...data } : EMPTY;

  return (
    <DataContext.Provider
      value={{
        ...exposed,
        loadingData: user ? loadingData : false,
        addInquiry,
        updateInquiry,
        convertInquiryToClient,
        addClient,
        addProject,
        updateProject,
        addMilestone,
        updateMilestoneStatus,
        addInvoice,
        recordInvoicePayment,
        addExpense,
        reviewExpense,
        markExpenseReimbursed,
        deleteExpense,
        addInvestment,
        deleteInvestment,
        addDocument,
        deleteDocument,
        approveUser,
        rejectUser,
        deleteUserProfile,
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
