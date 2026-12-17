"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FilePlus2, Plus } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { formatDate, formatLKR, todayISO } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";
import type { MilestoneStatus, ProjectStage } from "@/lib/types";

const STAGES: ProjectStage[] = [
  "discovery",
  "prototyping",
  "development",
  "handover",
  "completed",
];

const MS_STATUSES: MilestoneStatus[] = [
  "pending",
  "in_progress",
  "completed",
  "invoiced",
  "paid",
];

function ProjectsContent() {
  const { user } = useAuth();
  const {
    projects,
    clients,
    invoices,
    expenses,
    addProject,
    updateProject,
    addMilestone,
    updateMilestoneStatus,
  } = useData();
  const canEdit = hasPermission(user?.role, "manage_projects");
  const canInvoice = hasPermission(user?.role, "manage_invoices");

  const [openProject, setOpenProject] = useState(false);
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState("");
  const [totalBudget, setTotalBudget] = useState("");
  const [startDate, setStartDate] = useState(todayISO());
  const [targetLaunchDate, setTargetLaunchDate] = useState("");
  const [demoNotes, setDemoNotes] = useState("");

  const [msProjectId, setMsProjectId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState("");
  const [msAmount, setMsAmount] = useState("");
  const [msDue, setMsDue] = useState(todayISO());

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;
    await addProject({
      name: name.trim(),
      clientId: client.id,
      clientName: client.companyName || client.name,
      stage: "discovery",
      totalBudget: Number(totalBudget) || 0,
      startDate,
      targetLaunchDate: targetLaunchDate || undefined,
      demoNotes: demoNotes.trim() || undefined,
      milestones: [],
    });
    setName("");
    setClientId("");
    setTotalBudget("");
    setTargetLaunchDate("");
    setDemoNotes("");
    setOpenProject(false);
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msProjectId) return;
    await addMilestone(msProjectId, {
      title: msTitle.trim(),
      amount: Number(msAmount) || 0,
      dueDate: msDue,
      status: "pending",
    });
    setMsTitle("");
    setMsAmount("");
    setMsProjectId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Projects & Milestones</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track delivery stages, bi-weekly demos, and milestone billing.
            {!canEdit && " (Read-only for Accountant role)"}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setOpenProject(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" /> New Project
          </button>
        )}
      </div>

      {projects.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-10 text-center text-sm text-slate-400">
          No projects created yet.
        </div>
      ) : (
        <div className="space-y-5">
          {projects.map((p) => {
            const received = invoices
              .filter((inv) => inv.projectId === p.id)
              .reduce((s, inv) => s + inv.amountPaid, 0);
            const projectExpenses = expenses
              .filter((exp) => exp.projectId === p.id && exp.status === "approved")
              .reduce((s, exp) => s + exp.amount, 0);
            const remaining = Math.max(0, p.totalBudget - received);
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-white">{p.name}</h2>
                      <StatusBadge status={p.stage} />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Client: <strong className="text-slate-200">{p.clientName}</strong> ·
                      Price: <strong className="text-white">{formatLKR(p.totalBudget)}</strong> ·
                      Received: <strong className="text-emerald-300">{formatLKR(received)}</strong>{" "}
                      · Remaining: <strong className="text-amber-300">{formatLKR(remaining)}</strong>{" "}
                      · Costs: <strong className="text-rose-300">{formatLKR(projectExpenses)}</strong>{" "}
                      · Target: {formatDate(p.targetLaunchDate)}
                    </p>
                    {p.demoNotes && (
                      <p className="mt-2 text-xs text-slate-300">
                        <span className="text-slate-500">Demo notes:</span> {p.demoNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canInvoice && (
                      <Link
                        href={`/invoices?projectId=${encodeURIComponent(p.id)}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" /> Create Invoice
                      </Link>
                    )}
                    {canEdit && (
                      <>
                        <select
                          value={p.stage}
                          onChange={(e) =>
                            updateProject(p.id, { stage: e.target.value as ProjectStage })
                          }
                          className="rounded-lg border border-slate-700 bg-[#060d1a] px-2.5 py-1.5 text-xs capitalize text-slate-200 focus:border-cyan-500 focus:outline-none"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st === "handover" ? "Launch & Handover" : st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setMsProjectId(p.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Milestone
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Milestones table */}
                <div className="mt-4 overflow-x-auto">
                  {p.milestones.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-800 py-4 text-center text-xs text-slate-500">
                      No milestones defined yet.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-4 font-medium">Milestone</th>
                          <th className="py-2 pr-4 font-medium">Due Date</th>
                          <th className="py-2 pr-4 font-medium text-right">Amount</th>
                          <th className="py-2 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {p.milestones.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2.5 pr-4 font-medium text-slate-200">{m.title}</td>
                            <td className="py-2.5 pr-4 text-slate-400">{formatDate(m.dueDate)}</td>
                            <td className="py-2.5 pr-4 text-right font-semibold text-white">
                              {formatLKR(m.amount)}
                            </td>
                            <td className="py-2.5 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                {canInvoice && m.status !== "paid" && m.status !== "invoiced" && (
                                  <Link
                                    href={`/invoices?projectId=${encodeURIComponent(p.id)}&milestoneId=${encodeURIComponent(m.id)}`}
                                    className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                                  >
                                    Invoice
                                  </Link>
                                )}
                                {canEdit ? (
                                  <select
                                    value={m.status}
                                    onChange={(e) =>
                                      updateMilestoneStatus(
                                        p.id,
                                        m.id,
                                        e.target.value as MilestoneStatus
                                      )
                                    }
                                    className="rounded-lg border border-slate-700 bg-[#060d1a] px-2 py-1 text-[11px] capitalize text-slate-200 focus:border-cyan-500 focus:outline-none"
                                  >
                                    {MS_STATUSES.map((s) => (
                                      <option key={s} value={s}>
                                        {s.replace("_", " ")}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <StatusBadge status={m.status} />
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Project Modal */}
      <Modal open={openProject} onClose={() => setOpenProject(false)} title="Create Project">
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Project Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">Client *</label>
            <select
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="">Select client…</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName || c.name}
                </option>
              ))}
            </select>
            {clients.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-300">
                Add a client first on the Clients page.
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Budget (LKR) *</label>
              <input
                type="number"
                required
                min="0"
                value={totalBudget}
                onChange={(e) => setTotalBudget(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Start Date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Target Launch</label>
              <input
                type="date"
                value={targetLaunchDate}
                onChange={(e) => setTargetLaunchDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">Scope / Bi-weekly Demo Notes</label>
            <textarea
              rows={2}
              value={demoNotes}
              onChange={(e) => setDemoNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpenProject(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Create Project
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Milestone Modal */}
      <Modal
        open={Boolean(msProjectId)}
        onClose={() => setMsProjectId(null)}
        title="Add Milestone"
      >
        <form onSubmit={handleAddMilestone} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Milestone Title *</label>
            <input
              required
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="e.g., Sprint 2 — Core API & Admin UI"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Amount (LKR) *</label>
              <input
                type="number"
                required
                min="0"
                value={msAmount}
                onChange={(e) => setMsAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Due Date *</label>
              <input
                type="date"
                required
                value={msDue}
                onChange={(e) => setMsDue(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMsProjectId(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Add Milestone
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <PortalShell requiredPermission="view_projects">
      <ProjectsContent />
    </PortalShell>
  );
}
