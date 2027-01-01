import { addDaysISO, generateId, todayISO } from "./format";
import type { HostingPlanId, Invoice, Milestone, PackageType, Project } from "./types";

export interface BuildPackageOption {
  id: PackageType;
  name: string;
  price: number;
  scopeNote: string;
  features: string[];
}

export interface HostingPlanOption {
  id: HostingPlanId;
  name: string;
  shortLabel: string;
  oneTimeFee: number;
  recurringFee: number;
  billingCycle: "monthly" | "yearly" | "none";
  badge?: string;
  note: string;
}

export const STANDARD_SCOPE_NOTE =
  "Includes up to 10 pages or screens and 2 rounds of revisions.";

export const BUILD_PACKAGES: BuildPackageOption[] = [
  {
    id: "web",
    name: "Web Development",
    price: 49900,
    scopeNote: STANDARD_SCOPE_NOTE,
    features: [
      "Business websites & e-commerce",
      "Management & booking systems",
      "Custom web applications & DB",
    ],
  },
  {
    id: "mobile",
    name: "Mobile Development",
    price: 69900,
    scopeNote: STANDARD_SCOPE_NOTE,
    features: [
      "Android & iOS cross-platform",
      "Backend API & admin dashboard",
      "Push notifications & store support",
    ],
  },
  {
    id: "ai",
    name: "AI Solutions",
    price: 79900,
    scopeNote: STANDARD_SCOPE_NOTE,
    features: [
      "AI chatbots & assistants",
      "Business workflow automation",
      "Document processing & API",
    ],
  },
  {
    id: "custom",
    name: "Custom Scope",
    price: 0,
    scopeNote: "Custom quote agreed before development begins.",
    features: ["Custom requirements & integrations"],
  },
];

export const HOSTING_PLANS: HostingPlanOption[] = [
  {
    id: "managed_yearly",
    name: "RDK Managed Hosting (Yearly)",
    shortLabel: "Managed Yearly · Rs. 54,900/yr",
    oneTimeFee: 0,
    recurringFee: 54900,
    billingCycle: "yearly",
    badge: "Best value · 1 mo free",
    note: "Rs. 4,575/month billed annually once upfront (save Rs. 4,980/yr).",
  },
  {
    id: "managed_monthly",
    name: "RDK Managed Hosting (Monthly)",
    shortLabel: "Managed Monthly · Rs. 4,990/mo",
    oneTimeFee: 0,
    recurringFee: 4990,
    billingCycle: "monthly",
    note: "AWS hosting, SSL, daily backups & support. Billed monthly.",
  },
  {
    id: "self_hosted",
    name: "Self-Hosting (No maintenance)",
    shortLabel: "Self-Hosting · +Rs. 20,000 once",
    oneTimeFee: 20000,
    recurringFee: 0,
    billingCycle: "none",
    note: "Client's own server. Full code ownership & 60-day bug warranty. No recurring plan.",
  },
  {
    id: "self_hosted_maint_yearly",
    name: "Self-Hosting + Maintenance (Yearly)",
    shortLabel: "Self-Hosting + Maint · +Rs. 20k + 38,400/yr",
    oneTimeFee: 20000,
    recurringFee: 38400,
    billingCycle: "yearly",
    note: "+Rs. 20,000 handover + Rs. 38,400/year software maintenance.",
  },
  {
    id: "self_hosted_maint_monthly",
    name: "Self-Hosting + Maintenance (Monthly)",
    shortLabel: "Self-Hosting + Maint · +Rs. 20k + 3,490/mo",
    oneTimeFee: 20000,
    recurringFee: 3490,
    billingCycle: "monthly",
    note: "+Rs. 20,000 handover + Rs. 3,490/month software maintenance.",
  },
  {
    id: "none",
    name: "No Plan Selected",
    shortLabel: "No Plan (Dev Fee Only)",
    oneTimeFee: 0,
    recurringFee: 0,
    billingCycle: "none",
    note: "No hosting or maintenance plan attached. Plan payment button stays disabled.",
  },
];

export const PAYMENT_SPLIT_STEPS = [
  {
    percent: 40,
    title: "Project Confirmation (40%)",
    desc: "We start building",
  },
  {
    percent: 30,
    title: "Working Demo (30%)",
    desc: "Review your working software",
  },
  {
    percent: 30,
    title: "Final Approval (30%)",
    desc: "Get ready to launch",
  },
] as const;

export function getPackageOption(id?: PackageType): BuildPackageOption | undefined {
  return BUILD_PACKAGES.find((p) => p.id === id);
}

export function getHostingOption(id?: HostingPlanId): HostingPlanOption | undefined {
  return HOSTING_PLANS.find((h) => h.id === id);
}

export function calculateSuggestedBudget(
  packageType: PackageType,
  hostingPlan: HostingPlanId
): number {
  const pkg = getPackageOption(packageType);
  const hosting = getHostingOption(hostingPlan);
  return (pkg?.price ?? 0) + (hosting?.oneTimeFee ?? 0);
}

/**
 * Splits a total budget into the exact 40% / 30% / 30% schedule from rdksoftware.com/pricing.
 * For Rs. 49,900 web projects this produces 19,960 / 14,970 / 14,970 (sum exact).
 */
export function computePaymentSplit(totalBudget: number): [number, number, number] {
  const safe = Math.max(0, Math.round(totalBudget || 0));
  const first = Math.round(safe * 0.4);
  const second = Math.round(safe * 0.3);
  const third = Math.max(0, safe - first - second);
  return [first, second, third];
}

export function buildStandardMilestones(
  totalBudget: number,
  startDate: string,
  targetLaunchDate?: string
): Milestone[] {
  const [a1, a2, a3] = computePaymentSplit(totalBudget);
  const d1 = startDate;
  const d2 = addDaysISO(startDate, 7) || startDate;
  const d3 = targetLaunchDate || addDaysISO(startDate, 14) || startDate;
  return [
    {
      id: generateId("ms"),
      title: PAYMENT_SPLIT_STEPS[0].title,
      amount: a1,
      dueDate: d1,
      status: "pending",
    },
    {
      id: generateId("ms"),
      title: PAYMENT_SPLIT_STEPS[1].title,
      amount: a2,
      dueDate: d2,
      status: "pending",
    },
    {
      id: generateId("ms"),
      title: PAYMENT_SPLIT_STEPS[2].title,
      amount: a3,
      dueDate: d3,
      status: "pending",
    },
  ];
}

/** Adds 1 month or 1 year to a YYYY-MM-DD date string using UTC math. */
export function addPlanCycleISO(isoDate: string, cycle: "monthly" | "yearly"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return todayISO();
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const d =
    cycle === "yearly"
      ? new Date(Date.UTC(year + 1, month, day))
      : new Date(Date.UTC(year, month + 1, day));
  return d.toISOString().slice(0, 10);
}

/** Returns integer days difference (target - today). Negative = overdue. */
export function daysUntilISO(targetISO: string, todayStr = todayISO()): number {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(targetISO);
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayStr);
  if (!a || !b) return 0;
  const targetMs = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const todayMs = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  return Math.round((targetMs - todayMs) / 86400000);
}

/** Sums development payments only (excludes recurring hosting/maintenance plan invoices). */
export function getProjectDevPaid(projectId: string, invoices: Invoice[]): number {
  return invoices
    .filter((inv) => inv.projectId === projectId && inv.invoiceType !== "plan")
    .reduce((sum, inv) => sum + inv.amountPaid, 0);
}

/** Sums recurring hosting/maintenance plan payments for a project. */
export function getProjectPlanPaid(project: Project, invoices: Invoice[]): number {
  const fromInvoices = invoices
    .filter((inv) => inv.projectId === project.id && inv.invoiceType === "plan")
    .reduce((sum, inv) => sum + inv.amountPaid, 0);
  return Math.max(project.planTotalPaid ?? 0, fromInvoices);
}

export interface ProjectPlanStatus {
  hasPlan: boolean;
  option: HostingPlanOption | undefined;
  billingCycle: "monthly" | "yearly" | "none";
  recurringFee: number;
  nextDueDate: string | null;
  daysDiff: number;
  overdueDays: number;
  status: "overdue" | "due_soon" | "on_time" | "none";
  label: string;
}

export function getProjectPlanStatus(project: Project, todayStr = todayISO()): ProjectPlanStatus {
  const option = getHostingOption(project.hostingPlan);
  const hasPlan = Boolean(option && option.billingCycle !== "none" && option.recurringFee > 0);
  if (!hasPlan || !option) {
    return {
      hasPlan: false,
      option,
      billingCycle: "none",
      recurringFee: 0,
      nextDueDate: null,
      daysDiff: 9999,
      overdueDays: 0,
      status: "none",
      label: "No active plan",
    };
  }
  const nextDue =
    project.planNextDueDate ||
    project.planStartDate ||
    project.targetLaunchDate ||
    project.startDate ||
    todayStr;
  const diff = daysUntilISO(nextDue, todayStr);
  if (diff < 0) {
    const overdue = Math.abs(diff);
    return {
      hasPlan: true,
      option,
      billingCycle: option.billingCycle,
      recurringFee: option.recurringFee,
      nextDueDate: nextDue,
      daysDiff: diff,
      overdueDays: overdue,
      status: "overdue",
      label: `${overdue} day${overdue === 1 ? "" : "s"} overdue`,
    };
  }
  if (diff <= 7) {
    return {
      hasPlan: true,
      option,
      billingCycle: option.billingCycle,
      recurringFee: option.recurringFee,
      nextDueDate: nextDue,
      daysDiff: diff,
      overdueDays: 0,
      status: "due_soon",
      label: diff === 0 ? "Due today" : `Due in ${diff} day${diff === 1 ? "" : "s"}`,
    };
  }
  return {
    hasPlan: true,
    option,
    billingCycle: option.billingCycle,
    recurringFee: option.recurringFee,
    nextDueDate: nextDue,
    daysDiff: diff,
    overdueDays: 0,
    status: "on_time",
    label: `On time · ${diff}d left`,
  };
}

export interface ProjectDevDueStatus {
  status: "free" | "paid" | "overdue" | "due_soon" | "upcoming";
  overdueDays: number;
  label: string;
}

/**
 * Computes each milestone's live payment status from actual dev payments recorded in Invoices.
 * Guarantees milestone badges and overdue pills are NEVER stale even before a Firestore resync.
 */
export function getMilestoneEffectiveStatuses(
  milestones: Milestone[],
  devPaid: number
): Milestone["status"][] {
  let cumulative = 0;
  return milestones.map((m) => {
    const amt = Math.max(0, m.amount || 0);
    cumulative += amt;
    if (amt > 0 && devPaid >= cumulative) return "paid";
    return m.status;
  });
}

export function getProjectDevDueStatus(
  project: Project,
  devPaid: number,
  todayStr = todayISO()
): ProjectDevDueStatus {
  if (project.isFree) {
    return {
      status: "free",
      overdueDays: 0,
      label: project.freeReason ? `FREE · ${project.freeReason}` : "FREE Project",
    };
  }
  const remaining = Math.max(0, project.totalBudget - devPaid);
  if (project.totalBudget <= 0 || remaining <= 0) {
    return { status: "paid", overdueDays: 0, label: "Dev Paid in Full" };
  }
  const effectiveStatuses = getMilestoneEffectiveStatuses(project.milestones, devPaid);
  const unpaid = project.milestones.filter(
    (m, idx) => effectiveStatuses[idx] !== "paid" && Boolean(m.dueDate)
  );
  if (unpaid.length > 0) {
    const earliest = [...unpaid].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
    const diff = daysUntilISO(earliest.dueDate, todayStr);
    if (diff < 0) {
      const ov = Math.abs(diff);
      return { status: "overdue", overdueDays: ov, label: `${ov} day${ov === 1 ? "" : "s"} overdue` };
    }
    if (diff <= 7) {
      return {
        status: "due_soon",
        overdueDays: 0,
        label: diff === 0 ? "Payment due today" : `Due in ${diff} day${diff === 1 ? "" : "s"}`,
      };
    }
    return { status: "upcoming", overdueDays: 0, label: `Next due in ${diff}d` };
  }
  if (project.targetLaunchDate) {
    const diff = daysUntilISO(project.targetLaunchDate, todayStr);
    if (diff < 0) {
      const ov = Math.abs(diff);
      return { status: "overdue", overdueDays: ov, label: `${ov} day${ov === 1 ? "" : "s"} overdue` };
    }
  }
  return { status: "upcoming", overdueDays: 0, label: "Pending payment" };
}
