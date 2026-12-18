import type { Expense, UserProfile, UserRole } from "./types";

export const COMPANY_INFO = {
  brandName: "RDK Software",
  shortName: "RDK",
  legalName: "RDK Software (Pvt) Ltd",
  location: "Karandeniya, Sri Lanka",
  phone: "091 492 3812",
  phoneIntl: "+94 91 492 3812",
  email: "info.rdksoftware@gmail.com",
  ceoEmail: "rushiru.karunarathna.dev@gmail.com",
  googleSheetUrl:
    "https://docs.google.com/spreadsheets/d/1uevanvJ2z782r5fZR5lq-RR8_Z-Wm8qqDzKSNUA6AdM/edit",
  launchDate: "2027-01-01",
  currency: "LKR",
  ceoApprovalThreshold: 100000,
} as const;

export const ROLE_LABELS: Record<UserRole | "pending", string> = {
  ceo: "CEO",
  director: "Director",
  accountant: "Accountant",
  pending: "Pending",
};

export type Permission =
  | "view_dashboard"
  | "manage_inquiries"
  | "view_clients"
  | "manage_clients"
  | "view_projects"
  | "manage_projects"
  | "view_invoices"
  | "manage_invoices"
  | "view_expenses"
  | "submit_expenses"
  | "approve_expenses"
  | "view_investments"
  | "manage_investments"
  | "view_documents"
  | "view_reports"
  | "manage_team"
  | "view_audit";

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  ceo: [
    "view_dashboard",
    "manage_inquiries",
    "view_clients",
    "manage_clients",
    "view_projects",
    "manage_projects",
    "view_invoices",
    "manage_invoices",
    "view_expenses",
    "submit_expenses",
    "approve_expenses",
    "view_investments",
    "manage_investments",
    "view_documents",
    "view_reports",
    "manage_team",
    "view_audit",
  ],
  director: [
    "view_dashboard",
    "manage_inquiries",
    "view_clients",
    "manage_clients",
    "view_projects",
    "manage_projects",
    "view_invoices",
    "view_expenses",
    "submit_expenses",
    "approve_expenses",
    "view_investments",
    "view_documents",
    "view_reports",
  ],
  accountant: [
    "view_dashboard",
    "view_clients",
    "view_projects",
    "view_invoices",
    "manage_invoices",
    "view_expenses",
    "submit_expenses",
    "view_investments",
    "manage_investments",
    "view_documents",
    "view_reports",
  ],
};

export function hasPermission(
  role: UserRole | "pending" | undefined,
  permission: Permission
): boolean {
  if (!role || role === "pending") return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function canReviewExpense(
  user: UserProfile | null,
  expense: Expense
): { allowed: boolean; reason?: string } {
  if (!user || !hasPermission(user.role, "approve_expenses")) {
    return { allowed: false, reason: "Only CEO or Directors can approve." };
  }
  if (expense.status !== "pending") {
    return { allowed: false, reason: "Already reviewed." };
  }
  if (expense.submittedByUid === user.uid && user.role !== "ceo") {
    return { allowed: false, reason: "Cannot approve your own expense." };
  }
  if (expense.amount >= COMPANY_INFO.ceoApprovalThreshold && user.role !== "ceo") {
    return {
      allowed: false,
      reason: `LKR ${COMPANY_INFO.ceoApprovalThreshold.toLocaleString()}+ requires CEO approval.`,
    };
  }
  return { allowed: true };
}
