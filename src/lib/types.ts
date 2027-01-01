export type UserRole = "ceo" | "director" | "accountant";
export type UserStatus = "pending" | "approved" | "rejected";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL?: string;
  role: UserRole | "pending";
  status: UserStatus;
  title: string;
  active: boolean;
  createdAt: string;
}

export type InquiryChannel = "whatsapp" | "website" | "email" | "facebook" | "referral";
export type InquiryStatus = "new" | "contacted" | "proposal" | "won" | "lost";

export interface Inquiry {
  id: string;
  prospectName: string;
  companyName: string;
  contact: string;
  channel: InquiryChannel;
  summary: string;
  estimatedBudget?: number;
  preferredLaunchDate?: string;
  status: InquiryStatus;
  notes?: string;
  createdAt: string;
  createdBy: string;
}

export interface Client {
  id: string;
  name: string;
  companyName: string;
  email: string;
  phone: string;
  address?: string;
  notes?: string;
  createdAt: string;
}

export type ProjectStage =
  | "discovery"
  | "prototyping"
  | "development"
  | "testing"
  | "handover"
  | "completed";

export type MilestoneStatus = "pending" | "in_progress" | "completed" | "invoiced" | "paid";

export interface Milestone {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  status: MilestoneStatus;
}

export interface ProjectDailyUpdate {
  id: string;
  date: string; // YYYY-MM-DD or ISO timestamp
  note: string;
  demoUrl?: string;
  authorName?: string;
  createdAt: string;
}

export type AppUpdateStatus = "planned" | "in_progress" | "testing" | "released";

export interface AppUpdateRelease {
  id: string;
  version: string; // e.g. "v1.1.0"
  title: string;
  notes?: string;
  status: AppUpdateStatus;
  progress: number; // 0-100
  targetDate?: string;
  releasedAt?: string;
  completionEmailSentAt?: string;
  completionEmailTo?: string;
  createdAt: string;
  createdBy?: string;
}

export type TrackableStage = Exclude<ProjectStage, "completed">;

export type StageProgressMap = Record<TrackableStage, number>;

export type PackageType = "web" | "mobile" | "ai" | "custom";

export type HostingPlanId =
  | "none"
  | "managed_monthly"
  | "managed_yearly"
  | "self_hosted"
  | "self_hosted_maint_monthly"
  | "self_hosted_maint_yearly";

export interface Project {
  id: string;
  /** Human-readable unique ID used internally & on client header (e.g. RDK-2027-001) */
  projectCode?: string;
  name: string;
  description?: string;
  clientId: string;
  clientName: string;
  stage: ProjectStage;
  /** Per-stage completion 0-100 across the 5 stages */
  stageProgress?: Partial<StageProgressMap>;
  /** Pricing selections aligned with rdksoftware.com/pricing */
  packageType?: PackageType;
  hostingPlan?: HostingPlanId;
  selfHostingFee?: number;
  maintenanceFee?: number;
  paymentPlan?: "40_30_30" | "custom" | "free";
  /** True when the project is provided free (e.g. family member / friend / internal) */
  isFree?: boolean;
  freeReason?: string;
  /** Recurring hosting/maintenance plan billing state (managed strictly in Invoices) */
  planStartDate?: string;
  planNextDueDate?: string;
  planLastPaidDate?: string;
  planPaymentsCount?: number;
  planTotalPaid?: number;
  totalBudget: number;
  startDate: string;
  targetLaunchDate?: string;
  /** Internal GitHub repository URL — visible strictly to CEO & Directors (never on client tracker) */
  githubUrl?: string;
  demoNotes?: string;
  milestones: Milestone[];
  /** Opaque random token for public client URL (/track/[token]) */
  trackerToken?: string;
  trackerEnabled?: boolean;
  /** Optional manual override (0-100); undefined = auto calculated */
  progressOverride?: number;
  dailyUpdates?: ProjectDailyUpdate[];
  /** Post-launch app update / version releases (v1.1, v1.2, bug fixes, etc.) */
  appUpdates?: AppUpdateRelease[];
  /** Tracks last client email notification sent via portal */
  lastEmailSentAt?: string;
  lastEmailTo?: string;
  /** Tracks last Project Completed email sent */
  lastCompletionEmailSentAt?: string;
  lastCompletionEmailTo?: string;
  createdAt: string;
}

/** Public client-safe projection stored at projectTrackers/{token}. Never includes payment data. */
export interface ProjectTrackerMilestone {
  id: string;
  title: string;
  dueDate: string;
  status: "pending" | "in_progress" | "completed";
}

export interface ProjectTracker {
  projectCode: string;
  name: string;
  clientName: string;
  description: string;
  stage: ProjectStage;
  /** Overall completion across all 5 stages (0-100) */
  progressPercent: number;
  /** Active stage completion (0-100) */
  currentStageProgress?: number;
  /** Per-stage completion map (0-100 each) */
  stageProgress?: StageProgressMap;
  startDate: string;
  targetLaunchDate?: string;
  milestones: ProjectTrackerMilestone[];
  dailyUpdates: ProjectDailyUpdate[];
  appUpdates?: AppUpdateRelease[];
  enabled: boolean;
  updatedAt: string;
}

export type InvoiceStatus = "draft" | "sent" | "partial" | "paid" | "overdue";

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  projectId?: string;
  projectName?: string;
  /** Distinguishes development budget invoices ("project") from recurring hosting/maintenance ("plan") */
  invoiceType?: "project" | "plan";
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  notes?: string;
  lastEmailSentAt?: string;
  lastEmailTo?: string;
  createdAt: string;
  createdBy: string;
}

export type ExpenseCategory =
  | "infrastructure"
  | "software"
  | "office"
  | "marketing"
  | "legal"
  | "salaries"
  | "travel"
  | "other";

export type ExpenseStatus = "pending" | "approved" | "rejected";
export type ExpensePaymentSource = "company" | "personal";

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  paymentSource: ExpensePaymentSource;
  paidByUid?: string;
  paidByName?: string;
  reimbursed?: boolean;
  reimbursedAt?: string;
  reimbursedByName?: string;
  projectId?: string;
  projectName?: string;
  vendor?: string;
  receiptUrl?: string;
  receiptRef?: string;
  notes?: string;
  status: ExpenseStatus;
  submittedByUid: string;
  submittedByName: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
}

export type InvestmentType = "capital" | "investment" | "loan";
export type PaymentMethod = "bank" | "cash" | "other";

export interface Investment {
  id: string;
  title: string;
  investorName: string;
  investorUid?: string;
  type: InvestmentType;
  amount: number;
  date: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export type DocumentType = "doc" | "sheet" | "other";
export type DocumentCategory =
  | "general"
  | "finance"
  | "project"
  | "legal"
  | "meeting"
  | "marketing";

export interface SharedDocument {
  id: string;
  title: string;
  type: DocumentType;
  url: string;
  category: DocumentCategory;
  projectId?: string;
  projectName?: string;
  notes?: string;
  addedByUid: string;
  addedByName: string;
  addedByRole: UserRole | "pending";
  createdAt: string;
}

export interface ShareAllocation {
  id: string;
  holderUid?: string;
  holderName: string;
  holderEmail?: string;
  holderRole: "ceo" | "director" | "investor" | "other";
  /** Percentage of company equity (e.g. 51, 24.5) */
  percentage: number;
  /** Optional number of ordinary shares */
  shareCount?: number;
  certificateNo?: string;
  effectiveDate: string;
  notes?: string;
  updatedBy: string;
  createdAt: string;
}

export interface ProductEntry {
  id: string;
  amount: number;
  note?: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export type ProductStatus = "building" | "live" | "paused";

export interface CompanyProduct {
  id: string;
  name: string;
  tagline?: string;
  /** Resized PNG/WebP data URL stored cleanly without requiring a separate Storage bucket */
  logoDataUrl?: string;
  status: ProductStatus;
  websiteUrl?: string;
  revenueEntries: ProductEntry[];
  expenseEntries: ProductEntry[];
  createdAt: string;
  createdBy: string;
}

export type RenewalCategory =
  | "domain"
  | "hosting"
  | "software"
  | "api"
  | "store"
  | "other";

export type RenewalBillingCycle = "yearly" | "quarterly" | "monthly" | "one_time";

export interface RenewalItem {
  id: string;
  title: string;
  category: RenewalCategory;
  vendor?: string;
  amount: number;
  billingCycle: RenewalBillingCycle;
  /** YYYY-MM-DD */
  nextDueDate: string;
  /** Days before due date to start alerting (default: 90 = 3 months) */
  reminderDays: number;
  productId?: string;
  productName?: string;
  notes?: string;
  /** Set true only when a one_time renewal is marked paid/done */
  completed?: boolean;
  lastRenewedAt?: string;
  lastRenewedBy?: string;
  createdAt: string;
  createdBy: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entity:
    | "inquiry"
    | "client"
    | "project"
    | "invoice"
    | "expense"
    | "investment"
    | "document"
    | "product"
    | "renewal"
    | "user"
    | "auth"
    | "settings"
    | "report"
    | "navigation"
    | "share";
  entityId: string;
  details: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole | "pending";
  createdAt: string;
}
