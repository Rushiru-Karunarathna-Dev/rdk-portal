"use client";

import React, { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { useData } from "@/context/DataContext";
import { downloadCSV, formatDateTime, todayISO } from "@/lib/format";
import { ROLE_BADGE_STYLES, ROLE_LABELS } from "@/lib/rbac";

function actionBadgeStyle(action: string): string {
  if (/(DELETE|REJECT|FAILED)/.test(action)) {
    return "border-rose-500/30 bg-rose-500/10 text-rose-300";
  }
  if (/(APPROVED|CREATED|ADDED|PAID|LOGIN|REIMBURSED|RECORDED)/.test(action)) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  }
  if (/(EXPORT|SYNC|LINK|SENT|PRINTED|SETTINGS)/.test(action)) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  }
  if (/VIEWED/.test(action)) {
    return "border-slate-700 bg-slate-800/50 text-slate-300";
  }
  return "border-cyan-500/30 bg-cyan-500/10 text-cyan-300";
}

function AuditContent() {
  const { auditLogs, users } = useData();
  const [query, setQuery] = useState("");
  const [entity, setEntity] = useState("all");
  const [actorFilter, setActorFilter] = useState("all");
  const [range, setRange] = useState<"all" | "today" | "7d" | "30d">("all");
  const [hideViews, setHideViews] = useState(true);

  const actorOptions = useMemo(() => {
    const map = new Map<string, { uid: string; name: string }>();
    for (const u of users) {
      map.set(u.uid, { uid: u.uid, name: u.name });
    }
    for (const log of auditLogs) {
      if (!map.has(log.actorUid)) {
        map.set(log.actorUid, { uid: log.actorUid, name: log.actorName });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [auditLogs, users]);

  const today = todayISO();
  const stats = useMemo(() => {
    let total = 0;
    let todayCount = 0;
    let deletesCount = 0;
    const activeActors = new Set<string>();
    for (const log of auditLogs) {
      if (hideViews && log.action === "PAGE_VIEWED") continue;
      total++;
      if (log.createdAt.startsWith(today)) todayCount++;
      if (/(DELETE|REJECT|FAILED)/.test(log.action)) deletesCount++;
      activeActors.add(log.actorUid);
    }
    return {
      total,
      todayCount,
      activeUsers: activeActors.size,
      deletesCount,
    };
  }, [auditLogs, hideViews, today]);

  const filtered = auditLogs.filter((log) => {
    if (entity !== "all" && log.entity !== entity) return false;
    if (actorFilter !== "all" && log.actorUid !== actorFilter) return false;
    if (hideViews && log.action === "PAGE_VIEWED") return false;
    if (range !== "all") {
      if (range === "today" && !log.createdAt.startsWith(today)) return false;
      if (range === "7d" || range === "30d") {
        const days = range === "7d" ? 7 : 30;
        const todayMs = Date.parse(`${today}T23:59:59.999Z`);
        const ts = Date.parse(log.createdAt);
        if (todayMs - ts > days * 86400000) return false;
      }
    }
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      log.details.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.actorName.toLowerCase().includes(q)
    );
  });

  const handleExport = () => {
    downloadCSV(
      `rdk-audit-log-${todayISO()}.csv`,
      ["Timestamp", "Actor", "Role", "Action", "Entity", "Details"],
      filtered.map((l) => [
        l.createdAt,
        l.actorName,
        l.actorRole,
        l.action,
        l.entity,
        l.details,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Audit Log</h1>
          <p className="mt-1 text-sm text-slate-400">
            Full immutable activity trail — logins, adds, updates, deletes, exports, syncs &amp; links (CEO only).
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0b162c] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-xs text-slate-400">Total Events</p>
          <p className="mt-1 text-2xl font-bold text-white tabular-nums">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-xs text-slate-400">Today</p>
          <p className="mt-1 text-2xl font-bold text-cyan-300 tabular-nums">{stats.todayCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-xs text-slate-400">Tracked Users</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300 tabular-nums">{stats.activeUsers}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-4">
          <p className="text-xs text-slate-400">Deletes / Rejects</p>
          <p className="mt-1 text-2xl font-bold text-rose-300 tabular-nums">{stats.deletesCount}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search activity, user, or action…"
            className="w-full rounded-xl border border-slate-700 bg-[#0b162c] py-2 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <select
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-[#0b162c] px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">All users</option>
          {actorOptions.map((a) => (
            <option key={a.uid} value={a.uid}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          value={entity}
          onChange={(e) => setEntity(e.target.value)}
          className="rounded-xl border border-slate-700 bg-[#0b162c] px-3 py-2 text-sm capitalize text-slate-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">All modules</option>
          <option value="auth">Auth (Login / Logout)</option>
          <option value="inquiry">Inquiry</option>
          <option value="client">Client</option>
          <option value="project">Project &amp; Milestones</option>
          <option value="invoice">Invoice</option>
          <option value="expense">Expense</option>
          <option value="investment">Investment</option>
          <option value="product">Our Products</option>
          <option value="renewal">Renewals &amp; Reminders</option>
          <option value="share">Company Shares</option>
          <option value="document">Document</option>
          <option value="report">Reports &amp; Exports</option>
          <option value="settings">Settings</option>
          <option value="navigation">Navigation &amp; Links</option>
          <option value="user">Team / User</option>
        </select>
        <select
          value={range}
          onChange={(e) => setRange(e.target.value as "all" | "today" | "7d" | "30d")}
          className="rounded-xl border border-slate-700 bg-[#0b162c] px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">All time</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-[#0b162c] px-3 py-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={hideViews}
            onChange={(e) => setHideViews(e.target.checked)}
            className="accent-cyan-400"
          />
          Hide old page views
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b162c]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#081224] text-slate-400 uppercase">
                <th className="px-4 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-400">
                    No matching audit entries.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/20">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-white">{log.actorName}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            ROLE_BADGE_STYLES[log.actorRole]
                          }`}
                        >
                          {ROLE_LABELS[log.actorRole]}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${actionBadgeStyle(
                          log.action
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-200">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AuditPage() {
  return (
    <PortalShell requiredPermission="view_audit">
      <AuditContent />
    </PortalShell>
  );
}
