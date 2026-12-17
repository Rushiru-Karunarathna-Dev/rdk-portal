"use client";

import React, { useState } from "react";
import { Download, Search } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { useData } from "@/context/DataContext";
import { downloadCSV, formatDateTime, todayISO } from "@/lib/format";
import { ROLE_BADGE_STYLES, ROLE_LABELS } from "@/lib/rbac";

function AuditContent() {
  const { auditLogs } = useData();
  const [query, setQuery] = useState("");
  const [entity, setEntity] = useState("all");

  const filtered = auditLogs.filter((log) => {
    if (entity !== "all" && log.entity !== entity) return false;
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
            Immutable, append-only activity trail (CEO only).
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

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search activity, user, or action…"
            className="w-full rounded-xl border border-slate-700 bg-[#0b162c] py-2 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <select
          value={entity}
          onChange={(e) => setEntity(e.target.value)}
          className="rounded-xl border border-slate-700 bg-[#0b162c] px-3 py-2 text-sm capitalize text-slate-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">All modules</option>
          <option value="inquiry">Inquiry</option>
          <option value="client">Client</option>
          <option value="project">Project</option>
          <option value="invoice">Invoice</option>
          <option value="expense">Expense</option>
          <option value="investment">Investment</option>
          <option value="document">Document</option>
          <option value="user">User</option>
        </select>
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
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-cyan-300">
                      {log.action}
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
