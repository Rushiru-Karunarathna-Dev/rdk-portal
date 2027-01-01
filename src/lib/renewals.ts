import type { RenewalBillingCycle, RenewalCategory, RenewalItem } from "./types";

export const DEFAULT_REMINDER_DAYS = 90; // 3 months

export const RENEWAL_CATEGORY_LABELS: Record<RenewalCategory, string> = {
  domain: "Domain",
  hosting: "Hosting / Server",
  software: "Software / SaaS",
  api: "API / Cloud",
  store: "App Store / Play",
  other: "Other",
};

export const RENEWAL_CYCLE_LABELS: Record<RenewalBillingCycle, string> = {
  yearly: "Yearly",
  quarterly: "Quarterly (3 mo)",
  monthly: "Monthly",
  one_time: "One-Time",
};

export type RenewalUrgency = "overdue" | "urgent" | "soon" | "ok" | "completed";

export function parseUTCDate(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return Number.NaN;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function getRenewalDaysLeft(isoDate: string): number {
  const targetMs = parseUTCDate(isoDate);
  if (Number.isNaN(targetMs)) return 0;
  const now = new Date();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((targetMs - todayMs) / 86400000);
}

export function getRenewalUrgency(item: RenewalItem): {
  status: RenewalUrgency;
  daysLeft: number;
  reminderDays: number;
} {
  const reminderDays =
    Number.isFinite(item.reminderDays) && item.reminderDays > 0
      ? item.reminderDays
      : DEFAULT_REMINDER_DAYS;
  const daysLeft = getRenewalDaysLeft(item.nextDueDate);

  if (item.completed) {
    return { status: "completed", daysLeft, reminderDays };
  }
  if (daysLeft < 0) {
    return { status: "overdue", daysLeft, reminderDays };
  }
  if (daysLeft <= 30) {
    return { status: "urgent", daysLeft, reminderDays };
  }
  if (daysLeft <= reminderDays) {
    return { status: "soon", daysLeft, reminderDays };
  }
  return { status: "ok", daysLeft, reminderDays };
}

/** True when a renewal is overdue or inside its reminder window (default: 90 days / 3 months). */
export function isRenewalAlertActive(item: RenewalItem): boolean {
  const { status } = getRenewalUrgency(item);
  return status === "overdue" || status === "urgent" || status === "soon";
}

export function formatRenewalCountdown(daysLeft: number): string {
  if (daysLeft < 0) {
    const abs = Math.abs(daysLeft);
    return `Overdue by ${abs} day${abs === 1 ? "" : "s"}`;
  }
  if (daysLeft === 0) return "Due today";
  if (daysLeft < 30) return `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
  const months = Math.floor(daysLeft / 30);
  const rem = daysLeft % 30;
  if (rem === 0) return `${months} mo left`;
  return `${months} mo ${rem}d left`;
}

/** Advances YYYY-MM-DD by the billing cycle using UTC calendar math (clamps month-end safely). */
export function advanceRenewalDate(isoDate: string, cycle: RenewalBillingCycle): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);

  const monthsToAdd = cycle === "yearly" ? 12 : cycle === "quarterly" ? 3 : cycle === "monthly" ? 1 : 0;
  if (monthsToAdd === 0) return isoDate;

  const targetMonthDate = new Date(Date.UTC(y, m + monthsToAdd, 1));
  const maxDayInMonth = new Date(
    Date.UTC(targetMonthDate.getUTCFullYear(), targetMonthDate.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const safeDay = Math.min(d, maxDayInMonth);
  return new Date(
    Date.UTC(targetMonthDate.getUTCFullYear(), targetMonthDate.getUTCMonth(), safeDay)
  )
    .toISOString()
    .slice(0, 10);
}

export function sortRenewalsByUrgency(list: RenewalItem[]): RenewalItem[] {
  const rank: Record<RenewalUrgency, number> = {
    overdue: 0,
    urgent: 1,
    soon: 2,
    ok: 3,
    completed: 4,
  };
  return [...list].sort((a, b) => {
    const ua = getRenewalUrgency(a);
    const ub = getRenewalUrgency(b);
    if (rank[ua.status] !== rank[ub.status]) return rank[ua.status] - rank[ub.status];
    return ua.daysLeft - ub.daysLeft;
  });
}

export function getAnnualizedRenewalCost(item: RenewalItem): number {
  if (item.completed) return 0;
  const amt = Number(item.amount) || 0;
  if (item.billingCycle === "monthly") return amt * 12;
  if (item.billingCycle === "quarterly") return amt * 4;
  return amt;
}
