import type { Expense, UserProfile, UserRole } from "./types";

export const COMPANY_INFO = {
  brandName: "RDK Software",
  shortName: "RDK",
  legalName: "RDK Software (Pvt) Ltd",
  location: "Karandeniya, Sri Lanka",
  phone: "091 492 3812",
  phoneIntl: "+94 91 492 3812",
  email: "info.rdksoftware@gmail.com",
  notificationsEmail: "notifications.rdksoftware@gmail.com",
  ceoEmail: "rushiru.karunarathna.dev@gmail.com",
  googleSheetUrl:
    "https://docs.google.com/spreadsheets/d/1uevanvJ2z782r5fZR5lq-RR8_Z-Wm8qqDzKSNUA6AdM/edit",
  androidApkUrl:
    "https://drive.google.com/file/d/1pnOt3MirRIk5pqTNlasQHCdBjvuWO0Zu/view?usp=sharing",
  websiteUrl: "https://rdksoftware.com",
  pricingUrl: "https://rdksoftware.com/pricing",
  portalUrl: "https://rdk-portal.vercel.app",
  launchDate: "2027-01-01",
  currency: "LKR",
  ceoApprovalThreshold: 100000, // Expenses >= LKR 100,000 require CEO approval
} as const;

export const ROLE_LABELS: Record<UserRole | "pending", string> = {
  ceo: "CEO",
  director: "Director",
  accountant: "Accountant",
  pending: "Pending",
};

export const ROLE_BADGE_STYLES: Record<UserRole | "pending", string> = {
  ceo: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  director: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  accountant: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  pending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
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
  | "view_shares"
  | "manage_shares"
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
    "view_shares",
    "manage_shares",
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
    "view_shares",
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
  permission: Permission,
  directorFullAccess = false
): boolean {
  if (!role || role === "pending") return false;
  if (role === "director" && directorFullAccess) return true;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function canReviewExpense(user: UserProfile | null, expense: Expense): {
  allowed: boolean;
  reason?: string;
} {
  if (!user || !hasPermission(user.role, "approve_expenses")) {
    return { allowed: false, reason: "Only CEO or Directors can approve expenses." };
  }
  if (expense.status !== "pending") {
    return { allowed: false, reason: "Already reviewed." };
  }
  if (expense.submittedByUid === user.uid && user.role !== "ceo") {
    return { allowed: false, reason: "Cannot approve your own expense request." };
  }
  if (expense.amount >= COMPANY_INFO.ceoApprovalThreshold && user.role !== "ceo") {
    return {
      allowed: false,
      reason: `Expenses ≥ LKR ${COMPANY_INFO.ceoApprovalThreshold.toLocaleString()} require CEO approval.`,
    };
  }
  return { allowed: true };
}
