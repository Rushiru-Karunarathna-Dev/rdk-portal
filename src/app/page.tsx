"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  Inbox,
  Receipt,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { computeCompanyFinance } from "@/lib/finance";
import { formatDate, formatDateTime, formatLKR } from "@/lib/format";
import {
  formatRenewalCountdown,
  getRenewalUrgency,
  isRenewalAlertActive,
  sortRenewalsByUrgency,
} from "@/lib/renewals";
import { canReviewExpense, COMPANY_INFO, hasPermission, ROLE_LABELS } from "@/lib/rbac";

function DashboardContent() {
  const { user } = useAuth();
  const {
    inquiries,
    projects,
    invoices,
    expenses,
    investments,
    renewals = [],
    users,
    auditLogs,
    reviewExpense,
  } = useData();
  const [daysToLaunch] = useState(() => {
    const launchMs = new Date(`${COMPANY_INFO.launchDate}T00:00:00`).getTime();
    return Math.ceil((launchMs - Date.now()) / (1000 * 60 * 60 * 24));
  });

  if (!user) return null;

  const activeProjects = projects.filter((p) => p.stage !== "completed");
  const openInquiries = inquiries.filter(
    (i) => i.status === "new" || i.status === "contacted" || i.status === "proposal"
  );
  const finance = computeCompanyFinance(investments, invoices, expenses);
  const pendingExpenses = expenses.filter((e) => e.status === "pending");
  const unpaidInvoices = invoices.filter(
    (inv) => inv.status !== "paid" && inv.status !== "draft"
  );
  const activeProjectsValue = activeProjects.reduce((sum, p) => sum + p.totalBudget, 0);

  const isLeadership = hasPermission(user.role, "manage_inquiries");
  const isCEO = user.role === "ceo";
  const pendingAccessCount = users.filter((u) => u.status === "pending").length;
  const upcomingRenewals = sortRenewalsByUrgency(renewals.filter(isRenewalAlertActive));
  const overdueRenewalCount = upcomingRenewals.filter(
    (r) => getRenewalUrgency(r).status === "overdue"
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Welcome, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {ROLE_LABELS[user.role]} Dashboard · {COMPANY_INFO.legalName}
          </p>
        </div>

        {daysToLaunch >= 0 && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-xs font-medium text-cyan-200">
            <CalendarClock className="h-4 w-4 text-cyan-400" />
            <span>
              Official Launch: <strong>Jan 1, 2027</strong>{" "}
              {daysToLaunch === 0
                ? "(Today!)"
                : `(${daysToLaunch} day${daysToLaunch === 1 ? "" : "s"} left)`}
            </span>
          </div>
        )}
      </div>

      {/* Pending team access banner (CEO only) */}
      {isCEO && pendingAccessCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-5 py-3.5 text-sm text-amber-100">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-amber-400" />
            <span>
              <strong>{pendingAccessCount}</strong> new Google sign-in request
              {pendingAccessCount === 1 ? "" : "s"} waiting for your approval &amp; role assignment.
            </span>
          </div>
          <Link
            href="/team"
            className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
          >
            Review in Team <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* 3-Month Renewal Reminder Banner */}
      {upcomingRenewals.length > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 text-sm ${
            overdueRenewalCount > 0
              ? "border-rose-500/40 bg-rose-500/10 text-rose-100"
              : "border-amber-500/40 bg-amber-500/10 text-amber-100"
          }`}
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <BellRing
                className={`h-5 w-5 shrink-0 ${
                  overdueRenewalCount > 0 ? "text-rose-400" : "text-amber-400"
                }`}
              />
              <span className="font-semibold">
                {overdueRenewalCount > 0
                  ? `${overdueRenewalCount} overdue & ${upcomingRenewals.length - overdueRenewalCount} upcoming renewal${upcomingRenewals.length - overdueRenewalCount === 1 ? "" : "s"}`
                  : `${upcomingRenewals.length} renewal${upcomingRenewals.length === 1 ? "" : "s"} due within 3 months`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {upcomingRenewals.slice(0, 3).map((r) => {
                const { status, daysLeft } = getRenewalUrgency(r);
                return (
                  <span
                    key={r.id}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      status === "overdue"
                        ? "border-rose-400/40 bg-rose-950/50 text-rose-200"
                        : "border-amber-400/40 bg-amber-950/40 text-amber-200"
                    }`}
                  >
                    <strong>{r.title}</strong>
                    <span className="opacity-80">· {formatRenewalCountdown(daysLeft)}</span>
                    <span className="tabular-nums opacity-80">· {formatLKR(r.amount)}</span>
                  </span>
                );
              })}
              {upcomingRenewals.length > 3 && (
                <span className="self-center text-xs opacity-80">
                  +{upcomingRenewals.length - 3} more
                </span>
              )}
            </div>
          </div>
          <Link
            href="/renewals"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              overdueRenewalCount > 0
                ? "bg-rose-400 text-slate-950 hover:bg-rose-300"
                : "bg-amber-400 text-slate-950 hover:bg-amber-300"
            }`}
          >
            View Renewals <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-cyan-500/30 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Company Balance
            </p>
            <Wallet className="h-4 w-4 text-cyan-400" />
          </div>
          <p
            className={`mt-3 text-2xl font-bold ${
              finance.companyBalance >= 0 ? "text-cyan-300" : "text-rose-400"
            }`}
          >
            {formatLKR(finance.companyBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Inv: {formatLKR(finance.totalInvestments)} + In: {formatLKR(finance.totalCollected)} −
            Out: {formatLKR(finance.companyPaidExpenses + finance.reimbursedPersonalExpenses)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Revenue / Receivable
            </p>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-white">{formatLKR(finance.totalCollected)}</p>
          <p className="mt-1 text-xs text-slate-400">
            Receivable: {formatLKR(finance.totalReceivable)} ({unpaidInvoices.length} unpaid)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Expenses (Co. / Personal)
            </p>
            <Receipt className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-white">
            {formatLKR(finance.approvedExpenses)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Co: {formatLKR(finance.companyPaidExpenses)} · Team:{" "}
            {formatLKR(finance.personalApprovedExpenses)}
            {finance.unreimbursedPersonalExpenses > 0 ? (
              <span className="text-amber-300">
                {" "}
                ({formatLKR(finance.unreimbursedPersonalExpenses)} owed)
              </span>
            ) : null}
          </p>
        </div>

        {isLeadership ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                Active Projects
              </p>
              <FolderKanban className="h-4 w-4 text-blue-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-white">
              {activeProjects.length}{" "}
              <span className="text-sm font-normal text-cyan-300">
                ({formatLKR(activeProjectsValue)})
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {openInquiries.length} open lead{openInquiries.length === 1 ? "" : "s"} ·{" "}
              {pendingExpenses.length} pending approval{pendingExpenses.length === 1 ? "" : "s"}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                Owed / Pending
              </p>
              <Clock className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-amber-300">
              {formatLKR(finance.unreimbursedPersonalExpenses)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {pendingExpenses.length} pending expense approval
              {pendingExpenses.length === 1 ? "" : "s"}
            </p>
          </div>
        )}
      </div>

      {/* Main grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Expense Approvals */}
        <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Pending Expense Approvals</h2>
            <Link
              href="/expenses"
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pendingExpenses.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-400">
              No pending expenses right now.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {pendingExpenses.slice(0, 5).map((exp) => {
                const check = canReviewExpense(user, exp);
                return (
                  <div
                    key={exp.id}
                    className="rounded-xl border border-slate-800 bg-[#081224] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{exp.title}</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {exp.submittedByName} · {formatDate(exp.date)} ·{" "}
                          <span className="capitalize">{exp.category}</span>
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-bold text-amber-300">
                        {formatLKR(exp.amount)}
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      {check.allowed ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => reviewExpense(exp, "approved")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewExpense(exp, "rejected")}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30 transition hover:bg-rose-500/25"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">{check.reason}</p>
                      )}
                      {exp.amount >= COMPANY_INFO.ceoApprovalThreshold && (
                        <span className="rounded-md bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
                          CEO Required
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Unpaid Invoices (Accountant / CEO) or Open Inquiries (Director) */}
        {user.role === "director" ? (
          <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Open Inquiries</h2>
              <Link
                href="/inquiries"
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {openInquiries.length === 0 ? (
              <p className="mt-6 text-center text-sm text-slate-400">No open inquiries.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {openInquiries.slice(0, 5).map((inq) => (
                  <div
                    key={inq.id}
                    className="rounded-xl border border-slate-800 bg-[#081224] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-white">
                        {inq.companyName || inq.prospectName}
                      </p>
                      <StatusBadge status={inq.status} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">{inq.summary}</p>
                    <p className="mt-2 text-[11px] text-slate-500 capitalize">
                      via {inq.channel} ·{" "}
                      {inq.estimatedBudget ? formatLKR(inq.estimatedBudget) : "Budget TBD"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Unpaid Invoices</h2>
              <Link
                href="/invoices"
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {unpaidInvoices.length === 0 ? (
              <p className="mt-6 text-center text-sm text-slate-400">
                All issued invoices are paid.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {unpaidInvoices.slice(0, 5).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#081224] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">
                        {inv.invoiceNumber}{" "}
                        <span className="font-normal text-slate-400">· {inv.clientName}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Due {formatDate(inv.dueDate)} · Paid {formatLKR(inv.amountPaid)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <p className="text-sm font-bold text-white">
                        {formatLKR(inv.total - inv.amountPaid)}
                      </p>
                      <StatusBadge status={inv.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Bottom row: Active Projects + CEO Audit Feed */}
      <div className={`grid gap-6 ${isCEO ? "lg:grid-cols-2" : ""}`}>
        <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Active Projects</h2>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {activeProjects.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-400">No active projects yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {activeProjects.map((p) => {
                const done = p.milestones.filter(
                  (m) => m.status === "completed" || m.status === "paid"
                ).length;
                const total = p.milestones.length;
                const pct = total ? Math.round((done / total) * 100) : 0;
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-800 bg-[#081224] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{p.name}</p>
                        <p className="text-xs text-slate-400">
                          {p.clientName} · {formatLKR(p.totalBudget)}
                        </p>
                      </div>
                      <StatusBadge status={p.stage} />
                    </div>
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                        <span>
                          Milestones: {done}/{total}
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-cyan-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {isCEO && (
          <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Recent Audit Activity</h2>
              <Link
                href="/audit"
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                Full log <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {auditLogs.length === 0 ? (
              <p className="mt-6 text-center text-sm text-slate-400">No activity recorded yet.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {auditLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-800/80 bg-[#081224] px-3.5 py-2.5"
                  >
                    <Inbox className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400/70" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-200">{log.details}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {log.actorName} ({ROLE_LABELS[log.actorRole]}) ·{" "}
                        {formatDateTime(log.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <PortalShell requiredPermission="view_dashboard">
      <DashboardContent />
    </PortalShell>
  );
}
