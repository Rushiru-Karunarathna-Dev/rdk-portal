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

export interface Project {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  stage: ProjectStage;
  totalBudget: number;
  startDate: string;
  targetLaunchDate?: string;
  demoNotes?: string;
  milestones: Milestone[];
  createdAt: string;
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
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  notes?: string;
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
    | "user"
    | "auth"
    | "settings"
    | "report"
    | "navigation";
  entityId: string;
  details: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole | "pending";
  createdAt: string;
}
