import { COMPANY_INFO } from "./rbac";
import type {
  AuditLog,
  Client,
  CompanyProduct,
  Expense,
  Inquiry,
  Investment,
  Invoice,
  Project,
  RenewalItem,
  SharedDocument,
  UserProfile,
} from "./types";

const STORAGE_KEY = "rdk_portal_demo_v4";

export interface PortalData {
  users: UserProfile[];
  inquiries: Inquiry[];
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  expenses: Expense[];
  investments: Investment[];
  documents: SharedDocument[];
  products: CompanyProduct[];
  renewals: RenewalItem[];
  auditLogs: AuditLog[];
}

export const CEO_DEMO_USER: UserProfile = {
  uid: "demo-ceo-primary",
  name: "Rushiru Karunarathna",
  email: COMPANY_INFO.ceoEmail,
  role: "ceo",
  status: "approved",
  title: "Chief Executive Officer",
  active: true,
  createdAt: "2026-12-17T00:00:00.000Z",
};

export function createInitialDemoData(): PortalData {
  return {
    users: [CEO_DEMO_USER],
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
}

export function loadDemoData(): PortalData {
  if (typeof window === "undefined") return createInitialDemoData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<PortalData>;
    return { ...createInitialDemoData(), ...parsed };
  } catch {
    return createInitialDemoData();
  }
}

export function saveDemoData(data: PortalData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function resetDemoData(): PortalData {
  const initial = createInitialDemoData();
  saveDemoData(initial);
  return initial;
}

export function findOrCreateDemoUser(emailRaw: string, nameRaw?: string): UserProfile {
  const email = emailRaw.trim().toLowerCase();
  const data = loadDemoData();
  const existing = data.users.find((u) => u.email.toLowerCase() === email);
  if (existing) return existing;

  const isCeo = email === COMPANY_INFO.ceoEmail.toLowerCase();
  const fallbackName = email.split("@")[0].replace(/[._-]+/g, " ");
  const profile: UserProfile = {
    uid: isCeo ? CEO_DEMO_USER.uid : `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: nameRaw?.trim() || (isCeo ? CEO_DEMO_USER.name : fallbackName),
    email,
    role: isCeo ? "ceo" : "pending",
    status: isCeo ? "approved" : "pending",
    title: isCeo ? "Chief Executive Officer" : "Awaiting CEO Approval",
    active: isCeo,
    createdAt: new Date().toISOString(),
  };

  data.users = [...data.users, profile];
  saveDemoData(data);
  return profile;
}
