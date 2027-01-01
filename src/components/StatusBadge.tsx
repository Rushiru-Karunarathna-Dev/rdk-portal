import React from "react";

const STYLES: Record<string, string> = {
  // Inquiry
  new: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  contacted: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  proposal: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  won: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  lost: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  // Project
  discovery: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  prototyping: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  development: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  testing: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  handover: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  completed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  // Milestone / Expense / Invoice
  pending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  in_progress: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  invoiced: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  approved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  rejected: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  draft: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  sent: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  partial: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  paid: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  overdue: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  inactive: "bg-slate-500/15 text-slate-400 border-slate-600/30",
  company: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  personal: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30",
  reimbursed: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  capital: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  investment: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  loan: "bg-amber-500/15 text-amber-300 border-amber-500/30",
};

const LABELS: Record<string, string> = {
  in_progress: "In Progress",
  testing: "Testing & QA",
  handover: "Launch & Handover",
  company: "Company Paid",
  personal: "Out-of-Pocket",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STYLES[status] ?? "bg-slate-700/50 text-slate-300 border-slate-600";
  const label = LABELS[status] ?? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  );
}
