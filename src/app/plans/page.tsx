"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  Search,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { useData } from "@/context/DataContext";
import { formatDate, formatLKR } from "@/lib/format";
import {
  getProjectPlanPaid,
  getProjectPlanStatus,
  type ProjectPlanStatus,
} from "@/lib/pricing";
import { getProjectDisplayCode } from "@/lib/tracker";
import type { Project } from "@/lib/types";

type PlanFilter = "all" | "overdue" | "due_soon" | "on_time" | "monthly" | "yearly" | "none";

interface PlanRow {
  project: Project;
  code: string;
  plan: ProjectPlanStatus;
  totalPlanPaid: number;
}

const STATUS_RANK: Record<ProjectPlanStatus["status"], number> = {
  overdue: 0,
  due_soon: 1,
  on_time: 2,
  none: 3,
};

function OnePlanContent() {
  const { projects, invoices } = useData();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PlanFilter>("all");

  const rows: PlanRow[] = useMemo(() => {
    const list: PlanRow[] = projects.map((project) => ({
      project,
      code: getProjectDisplayCode(project),
      plan: getProjectPlanStatus(project),
      totalPlanPaid: getProjectPlanPaid(project, invoices),
    }));
    // Urgent plans float to the top: Overdue (most days first) → Due Soon → On Time → No Plan
    return list.sort((a, b) => {
      const rankDiff = STATUS_RANK[a.plan.status] - STATUS_RANK[b.plan.status];
      if (rankDiff !== 0) return rankDiff;
      if (a.plan.status === "overdue" && b.plan.status === "overdue") {
        return b.plan.overdueDays - a.plan.overdueDays;
      }
      return a.plan.daysDiff - b.plan.daysDiff;
    });
  }, [invoices, projects]);

  const stats = useMemo(() => {
    let active = 0;
    let overdue = 0;
    let dueSoon = 0;
    let monthlyEquivalent = 0;
    for (const r of rows) {
      if (!r.plan.hasPlan) continue;
      active++;
      if (r.plan.status === "overdue") overdue++;
      if (r.plan.status === "due_soon") dueSoon++;
      monthlyEquivalent +=
        r.plan.billingCycle === "yearly" ? r.plan.recurringFee / 12 : r.plan.recurringFee;
    }
    return { active, overdue, dueSoon, monthlyEquivalent: Math.round(monthlyEquivalent) };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "overdue" && r.plan.status !== "overdue") return false;
      if (filter === "due_soon" && r.plan.status !== "due_soon") return false;
      if (filter === "on_time" && r.plan.status !== "on_time") return false;
      if (filter === "monthly" && r.plan.billingCycle !== "monthly") return false;
      if (filter === "yearly" && r.plan.billingCycle !== "yearly") return false;
      if (filter === "none" && r.plan.hasPlan) return false;
      if (!q) return true;
      return (
        r.project.clientName.toLowerCase().includes(q) ||
        r.project.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q)
      );
    });
  }, [filter, rows, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">One Plan — Hosting &amp; Subscriptions</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track every client&apos;s monthly or yearly plan at a glance. Overdue &amp; upcoming
            payments automatically appear at the top.
          </p>
        </div>
        <Link
          href="/invoices"
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <CreditCard className="h-4 w-4" /> Open Invoices &amp; Payments
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-xs text-slate-400">Active Plans</p>
          <p className="mt-1 text-2xl font-bold text-white tabular-nums">{stats.active}</p>
        </div>
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/5 p-4">
          <p className="text-xs text-rose-300">Overdue</p>
          <p className="mt-1 text-2xl font-bold text-rose-300 tabular-nums">{stats.overdue}</p>
        </div>
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-4">
          <p className="text-xs text-amber-300">Due Within 7 Days</p>
          <p className="mt-1 text-2xl font-bold text-amber-300 tabular-nums">{stats.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="text-xs text-emerald-300">Est. Monthly Value (MRR)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300 tabular-nums">
            {formatLKR(stats.monthlyEquivalent)}
          </p>
        </div>
      </div>

      {/* Search & Filter Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, project, or ID…"
            className="w-full rounded-xl border border-slate-700 bg-[#0b162c] py-2 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["overdue", "Overdue"],
              ["due_soon", "Due Soon"],
              ["on_time", "On Time"],
              ["monthly", "Monthly"],
              ["yearly", "Yearly"],
              ["none", "No Plan"],
            ] as Array<[PlanFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                filter === key
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                  : "border-slate-700 bg-[#0b162c] text-slate-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0b162c] py-14 text-center text-sm text-slate-400">
          No matching client plans found.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ project, code, plan, totalPlanPaid }) => {
            const borderClass =
              plan.status === "overdue"
                ? "border-rose-500/50 bg-rose-500/5"
                : plan.status === "due_soon"
                  ? "border-amber-500/50 bg-amber-500/5"
                  : plan.status === "on_time"
                    ? "border-emerald-500/30 bg-[#0b162c]"
                    : "border-slate-800 bg-[#0b162c]/75";

            return (
              <div
                key={project.id}
                className={`flex flex-col rounded-2xl border p-5 transition ${borderClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                        {code}
                      </span>
                      {plan.hasPlan ? (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            plan.billingCycle === "yearly"
                              ? "border border-violet-500/40 bg-violet-500/15 text-violet-200"
                              : "border border-sky-500/40 bg-sky-500/15 text-sky-200"
                          }`}
                        >
                          {plan.billingCycle === "yearly" ? "Yearly" : "Monthly"}
                        </span>
                      ) : (
                        <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-400">
                          No Plan
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 truncate text-base font-bold text-white">
                      {project.clientName}
                    </h2>
                    <p className="truncate text-xs text-slate-400">{project.name}</p>
                  </div>

                  {/* Status Icon */}
                  <div className="shrink-0">
                    {plan.status === "overdue" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-300">
                        <AlertTriangle className="h-3.5 w-3.5" /> {plan.overdueDays}d late
                      </span>
                    ) : plan.status === "due_soon" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                        <Clock className="h-3.5 w-3.5" /> {plan.label}
                      </span>
                    ) : plan.status === "on_time" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" /> On time
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-[11px] text-slate-400">
                        <CalendarClock className="h-3.5 w-3.5" /> Dev only
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-slate-800/80 bg-[#060d1a]/80 p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Plan Rate</span>
                    <span className="font-bold text-white tabular-nums">
                      {plan.hasPlan
                        ? `${formatLKR(plan.recurringFee)} / ${
                            plan.billingCycle === "yearly" ? "yr" : "mo"
                          }`
                        : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Next Due Date</span>
                    <span
                      className={`font-semibold ${
                        plan.status === "overdue"
                          ? "text-rose-300"
                          : plan.status === "due_soon"
                            ? "text-amber-300"
                            : "text-slate-200"
                      }`}
                    >
                      {plan.nextDueDate ? formatDate(plan.nextDueDate) : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Last Paid</span>
                    <span className="text-slate-300">
                      {project.planLastPaidDate ? formatDate(project.planLastPaidDate) : "Not yet"}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-800 pt-1.5">
                    <span className="text-slate-400">Total Plan Paid</span>
                    <span className="font-bold text-emerald-300 tabular-nums">
                      {formatLKR(totalPlanPaid)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <Link
                    href={`/invoices?projectId=${encodeURIComponent(project.id)}&openCard=1`}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                      plan.status === "overdue"
                        ? "bg-rose-500 text-white hover:bg-rose-400"
                        : plan.hasPlan
                          ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/35 hover:bg-emerald-500/30"
                          : "border border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {plan.hasPlan ? "Pay / Change Plan" : "Assign Plan"}
                  </Link>
                  <Link
                    href={`/projects/${encodeURIComponent(project.id)}`}
                    className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    Project
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function OnePlanPage() {
  return (
    <PortalShell requiredPermission="view_invoices">
      <OnePlanContent />
    </PortalShell>
  );
}
