"use client";

import React, { useMemo, useState } from "react";
import { Edit3, Mail, PieChart, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { ExecutiveEmailModal } from "@/components/ExecutiveEmailModal";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { formatDate, todayISO } from "@/lib/format";
import { hasPermission, ROLE_LABELS } from "@/lib/rbac";
import type { ShareAllocation } from "@/lib/types";

const BAR_COLORS = [
  "bg-sky-400",
  "bg-emerald-400",
  "bg-amber-400",
  "bg-violet-400",
  "bg-rose-400",
  "bg-cyan-300",
];

const ROLE_LABELS_SHARE: Record<ShareAllocation["holderRole"], string> = {
  ceo: "CEO",
  director: "Director",
  investor: "Investor",
  other: "Other",
};

function SharesContent() {
  const { user } = useAuth();
  const { shares, users, upsertShare, deleteShare, logActivity } = useData();
  const canManage = hasPermission(user?.role, "manage_shares");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ShareAllocation | null>(null);
  const [sourceMode, setSourceMode] = useState<"member" | "external">("member");
  const [holderUid, setHolderUid] = useState("");
  const [holderName, setHolderName] = useState("");
  const [holderEmail, setHolderEmail] = useState("");
  const [holderRole, setHolderRole] = useState<ShareAllocation["holderRole"]>("director");
  const [percentage, setPercentage] = useState("");
  const [shareCount, setShareCount] = useState("");
  const [certificateNo, setCertificateNo] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(todayISO());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [congratsTarget, setCongratsTarget] = useState<{
    holderName: string;
    holderEmail: string;
    percentage: number;
    shareCount?: number;
    certificateNo?: string;
    effectiveDate: string;
    isUpdate: boolean;
  } | null>(null);

  const sortedShares = useMemo(
    () => [...shares].sort((a, b) => b.percentage - a.percentage),
    [shares]
  );

  const totalAllocated = useMemo(
    () =>
      Math.round(
        shares.reduce((sum, s) => sum + (Number(s.percentage) || 0), 0) * 100
      ) / 100,
    [shares]
  );
  const remainingPercent = Math.max(0, Math.round((100 - totalAllocated) * 100) / 100);
  const totalShareCount = useMemo(
    () => shares.reduce((sum, s) => sum + (Number(s.shareCount) || 0), 0),
    [shares]
  );

  const approvedLeaders = useMemo(
    () =>
      users.filter(
        (u) =>
          u.status === "approved" &&
          (u.role === "ceo" || u.role === "director" || u.role === "accountant")
      ),
    [users]
  );

  const openNew = () => {
    setEditing(null);
    setSourceMode(approvedLeaders.length > 0 ? "member" : "external");
    const first = approvedLeaders[0];
    setHolderUid(first?.uid ?? "");
    setHolderName(first?.name ?? "");
    setHolderEmail(first?.email ?? "");
    setHolderRole(first?.role === "ceo" ? "ceo" : "director");
    setPercentage("");
    setShareCount("");
    setCertificateNo("");
    setEffectiveDate(todayISO());
    setNotes("");
    setError(null);
    setOpen(true);
  };

  const openEdit = (s: ShareAllocation) => {
    setEditing(s);
    setSourceMode(s.holderUid ? "member" : "external");
    setHolderUid(s.holderUid ?? "");
    setHolderName(s.holderName);
    setHolderEmail(s.holderEmail ?? "");
    setHolderRole(s.holderRole);
    setPercentage(String(s.percentage));
    setShareCount(s.shareCount ? String(s.shareCount) : "");
    setCertificateNo(s.certificateNo ?? "");
    setEffectiveDate(s.effectiveDate);
    setNotes(s.notes ?? "");
    setError(null);
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const pct = Number(percentage);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      setError("Enter a valid share percentage between 0.01% and 100%.");
      return;
    }

    const otherTotal = shares
      .filter((s) => s.id !== editing?.id)
      .reduce((sum, s) => sum + (Number(s.percentage) || 0), 0);
    if (otherTotal + pct > 100.001) {
      setError(
        `Total shares cannot exceed 100%. Remaining unallocated: ${Math.max(
          0,
          Math.round((100 - otherTotal) * 100) / 100
        )}%.`
      );
      return;
    }

    const member =
      sourceMode === "member" ? users.find((u) => u.uid === holderUid) : undefined;
    const finalName = member ? member.name : holderName.trim();
    if (!finalName) {
      setError("Shareholder name is required.");
      return;
    }

    const savedEmail = member ? member.email : holderEmail.trim();
    const savedPct = Math.round(pct * 100) / 100;
    const savedShareCount = shareCount.trim() ? Number(shareCount) : undefined;
    const savedCert = certificateNo.trim() || undefined;
    const isUpdate = Boolean(editing);

    try {
      await upsertShare(
        {
          holderUid: member?.uid,
          holderName: finalName,
          holderEmail: savedEmail || undefined,
          holderRole,
          percentage: savedPct,
          shareCount: savedShareCount,
          certificateNo: savedCert,
          effectiveDate,
          notes: notes.trim() || undefined,
        },
        editing?.id
      );
      setOpen(false);
      setCongratsTarget({
        holderName: finalName,
        holderEmail: savedEmail,
        percentage: savedPct,
        shareCount: savedShareCount,
        certificateNo: savedCert,
        effectiveDate,
        isUpdate,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save share allocation.";
      setError(
        msg.toLowerCase().includes("permission")
          ? "Missing Firestore permissions for 'shares'. Publish the updated firestore.rules in Firebase Console → Firestore Database → Rules."
          : msg
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-white">Company Shares &amp; Equity</h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
              <ShieldCheck className="h-3 w-3" /> Live Registry
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Official ownership &amp; share allocations for Directors and shareholders. Protected from Testing Mode.
            {!canManage && " (Read-only for Directors)"}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" /> Allocate Shares
          </button>
        )}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase text-slate-400">Allocated Equity</p>
            <PieChart className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">{totalAllocated}%</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs font-medium uppercase text-slate-400">Unallocated</p>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              remainingPercent === 0 ? "text-emerald-300" : "text-amber-300"
            }`}
          >
            {remainingPercent}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs font-medium uppercase text-slate-400">Shareholders</p>
          <p className="mt-2 text-2xl font-bold text-cyan-300 tabular-nums">{shares.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
          <p className="text-xs font-medium uppercase text-slate-400">Total Issued Shares</p>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {totalShareCount > 0 ? totalShareCount.toLocaleString() : "—"}
          </p>
        </div>
      </div>

      {/* Ownership visual stacked bar */}
      <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
        <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          Ownership Breakdown
        </p>
        <div className="mt-3 flex h-4 w-full overflow-hidden rounded-full bg-slate-800">
          {sortedShares.map((s, idx) => (
            <div
              key={s.id}
              title={`${s.holderName}: ${s.percentage}%`}
              className={`${BAR_COLORS[idx % BAR_COLORS.length]} h-full transition-all`}
              style={{ width: `${Math.min(100, s.percentage)}%` }}
            />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs">
          {sortedShares.map((s, idx) => (
            <span key={s.id} className="inline-flex items-center gap-1.5 text-slate-200">
              <span
                className={`h-2.5 w-2.5 rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
              />
              <strong>{s.holderName}</strong>
              <span className="text-slate-400 tabular-nums">{s.percentage}%</span>
            </span>
          ))}
          {remainingPercent > 0 && (
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
              Unallocated ({remainingPercent}%)
            </span>
          )}
        </div>
      </div>

      {/* Shareholders table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b162c]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#081224] text-slate-400 uppercase">
                <th className="px-4 py-3 font-medium">Shareholder</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium text-right">Ownership %</th>
                <th className="px-4 py-3 font-medium text-right">Shares</th>
                <th className="px-4 py-3 font-medium">Certificate #</th>
                <th className="px-4 py-3 font-medium">Effective Date</th>
                {canManage && <th className="px-4 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sortedShares.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    No share allocations recorded yet.
                  </td>
                </tr>
              ) : (
                sortedShares.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/20">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">{s.holderName}</p>
                      {s.holderEmail && <p className="text-[11px] text-slate-400">{s.holderEmail}</p>}
                      {s.notes && <p className="mt-0.5 text-[11px] text-slate-500">{s.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-sky-300">
                        {ROLE_LABELS_SHARE[s.holderRole]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-white tabular-nums">
                      {s.percentage}%
                    </td>
                    <td className="px-4 py-3 text-right text-slate-200 tabular-nums">
                      {s.shareCount ? s.shareCount.toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-amber-300">
                      {s.certificateNo || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-300 whitespace-nowrap">
                      {formatDate(s.effectiveDate)}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Send congratulations email"
                            onClick={() =>
                              setCongratsTarget({
                                holderName: s.holderName,
                                holderEmail: s.holderEmail ?? "",
                                percentage: s.percentage,
                                shareCount: s.shareCount,
                                certificateNo: s.certificateNo,
                                effectiveDate: s.effectiveDate,
                                isUpdate: false,
                              })
                            }
                            aria-label={`Email congratulations to ${s.holderName}`}
                            className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-1.5 text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <Mail className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label={`Edit shares for ${s.holderName}`}
                            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove official share allocation (${s.percentage}%) for ${s.holderName}? This is logged in the CEO Audit Log.`
                                )
                              ) {
                                void deleteShare(s.id);
                              }
                            }}
                            aria-label={`Remove shares for ${s.holderName}`}
                            className="rounded-lg border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Allocate / Edit Share Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit Shares — ${editing.holderName}` : "Allocate Company Shares"}
        subtitle="Official live record (never affected by Testing Mode)."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {!editing && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSourceMode("member")}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  sourceMode === "member"
                    ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                    : "border-slate-700 bg-[#060d1a] text-slate-400"
                }`}
              >
                Team Member / Director
              </button>
              <button
                type="button"
                onClick={() => setSourceMode("external")}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  sourceMode === "external"
                    ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                    : "border-slate-700 bg-[#060d1a] text-slate-400"
                }`}
              >
                Other Shareholder
              </button>
            </div>
          )}

          {sourceMode === "member" && !editing ? (
            <div>
              <label className="mb-1 block text-xs text-slate-300">Select Director / Member *</label>
              <select
                required
                value={holderUid}
                onChange={(e) => {
                  const m = approvedLeaders.find((u) => u.uid === e.target.value);
                  setHolderUid(e.target.value);
                  if (m) {
                    setHolderName(m.name);
                    setHolderEmail(m.email);
                    setHolderRole(m.role === "ceo" ? "ceo" : "director");
                  }
                }}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                {approvedLeaders.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.name} ({m.role.toUpperCase()} — {m.email})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Shareholder Name *</label>
                <input
                  required
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Email</label>
                <input
                  type="email"
                  value={holderEmail}
                  onChange={(e) => setHolderEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Role *</label>
              <select
                value={holderRole}
                onChange={(e) =>
                  setHolderRole(e.target.value as ShareAllocation["holderRole"])
                }
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="ceo">CEO</option>
                <option value="director">Director</option>
                <option value="investor">Investor</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Ownership % *</label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                max="100"
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
                placeholder={`Max ${editing ? Math.min(100, remainingPercent + editing.percentage) : remainingPercent}%`}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Share Count</label>
              <input
                type="number"
                min="1"
                value={shareCount}
                onChange={(e) => setShareCount(e.target.value)}
                placeholder="e.g. 1000"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Certificate / Resolution #</label>
              <input
                value={certificateNo}
                onChange={(e) => setCertificateNo(e.target.value)}
                placeholder="e.g. RDK-CERT-001"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Effective Date *</label>
              <input
                type="date"
                required
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Board Resolution / Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              {editing ? "Save Changes" : "Allocate Shares"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Congratulatory Share Allocation Email Modal (clean executive format, 3-leader footer) */}
      {congratsTarget && (
        <ExecutiveEmailModal
          key={`${congratsTarget.holderEmail}:${congratsTarget.percentage}:${congratsTarget.effectiveDate}`}
          open
          onClose={() => setCongratsTarget(null)}
          title="Send Share Allocation Congratulations Email"
          subtitle="Clean executive format with RDK Software leadership footer (no automated banners)."
          mode="single"
          recipients={[
            {
              id: "holder",
              name: congratsTarget.holderName,
              email: congratsTarget.holderEmail,
            },
          ]}
          defaultSubject={`Congratulations! Official Share Allocation — ${congratsTarget.percentage}% Equity in RDK Software`}
          defaultGreeting={`Dear ${congratsTarget.holderName},`}
          defaultBody={
            congratsTarget.isUpdate
              ? `Congratulations! We are pleased to confirm that your equity share allocation in RDK Software has been officially updated to ${congratsTarget.percentage}%.\n\nThank you for your continued dedication, trust, and leadership as we grow RDK Software together toward greater milestones.`
              : `Congratulations and a very warm welcome as an official shareholder of RDK Software!\n\nWe are delighted to confirm your allocation of ${congratsTarget.percentage}% equity ownership in RDK Software. Thank you for believing in our vision — we look forward to building an extraordinary future together.`
          }
          senderName={user?.name ?? "Rushiru Karunarathna"}
          senderRole={
            user?.role && user.role !== "pending" ? ROLE_LABELS[user.role] : "CEO"
          }
          senderEmail={user?.email}
          shareHighlight={{
            holderName: congratsTarget.holderName,
            percentage: congratsTarget.percentage,
            shareCount: congratsTarget.shareCount,
            certificateNo: congratsTarget.certificateNo,
            effectiveDate: congratsTarget.effectiveDate,
          }}
          onSent={(_, emails) =>
            void logActivity(
              "SHARE_CONGRATS_EMAIL_SENT",
              "share",
              congratsTarget.holderName,
              `Sent share congratulations email (${congratsTarget.percentage}%) to ${emails[0] ?? congratsTarget.holderName}`
            )
          }
        />
      )}
    </div>
  );
}

export default function SharesPage() {
  return (
    <PortalShell requiredPermission="view_shares">
      <SharesContent />
    </PortalShell>
  );
}
