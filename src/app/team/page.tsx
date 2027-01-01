"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, Edit3, Mail, Shield, Trash2, XCircle } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { ExecutiveEmailModal } from "@/components/ExecutiveEmailModal";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { formatDateTime } from "@/lib/format";
import { ROLE_BADGE_STYLES, ROLE_LABELS } from "@/lib/rbac";
import type { UserProfile, UserRole } from "@/lib/types";

function PendingRequestCard({
  profile,
  onApprove,
  onReject,
}: {
  profile: UserProfile;
  onApprove: (role: UserRole, title: string) => void;
  onReject: () => void;
}) {
  const [role, setRole] = useState<UserRole>("director");
  const [title, setTitle] = useState("");

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-[#081224] p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-white">{profile.name}</p>
            <StatusBadge status="pending" />
          </div>
          <p className="mt-0.5 text-xs text-slate-300">{profile.email}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Requested: {formatDateTime(profile.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            aria-label="Assign role"
            className="rounded-lg border border-slate-700 bg-[#060d1a] px-2.5 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
          >
            <option value="director">Director</option>
            <option value="accountant">Accountant</option>
            <option value="ceo">CEO</option>
          </select>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (optional)"
            className="w-40 rounded-lg border border-slate-700 bg-[#060d1a] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onApprove(role, title)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
          </button>
          <button
            type="button"
            onClick={onReject}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/25"
          >
            <XCircle className="h-3.5 w-3.5" /> Reject
          </button>
        </div>
      </div>
    </div>
  );
}

function TeamContent() {
  const { user: currentUser } = useAuth();
  const {
    users,
    approveUser,
    rejectUser,
    upsertUserProfile,
    deleteUserProfile,
    logActivity,
    directorFullAccess,
    setDirectorFullAccess,
  } = useData();
  const isCeo = currentUser?.role === "ceo";
  const [togglingAccess, setTogglingAccess] = useState(false);

  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [openTeamEmail, setOpenTeamEmail] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [role, setRole] = useState<UserRole>("director");
  const [active, setActive] = useState(true);

  const pendingUsers = users.filter((u) => u.status === "pending");
  const approvedUsers = users.filter((u) => u.status === "approved");
  const rejectedUsers = users.filter((u) => u.status === "rejected");

  const openEdit = (u: UserProfile) => {
    setEditing(u);
    setName(u.name);
    setTitle(u.title);
    setRole(u.role === "pending" ? "director" : u.role);
    setActive(u.active);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await upsertUserProfile({
      ...editing,
      name: name.trim(),
      title: title.trim() || ROLE_LABELS[role],
      role,
      active,
      status: active ? "approved" : editing.status,
    });
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Team &amp; Access Approvals</h1>
          <p className="mt-1 text-sm text-slate-400">
            When a Director or Accountant signs in with Google, their request appears here. Assign
            their role and click Approve.
          </p>
        </div>
        {isCeo && (
          <button
            type="button"
            onClick={() => setOpenTeamEmail(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/25"
          >
            <Mail className="h-4 w-4" /> Email Team
          </button>
        )}
      </div>

      {/* CEO-Only Director Full Access Toggle (OFF by default) */}
      {isCeo && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 transition ${
            directorFullAccess
              ? "border-emerald-500/45 bg-emerald-500/10"
              : "border-slate-800 bg-[#0b162c]"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                directorFullAccess
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Director Full Access{" "}
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    directorFullAccess
                      ? "bg-emerald-500/25 text-emerald-200"
                      : "bg-slate-700 text-slate-300"
                  }`}
                >
                  {directorFullAccess ? "ON" : "OFF (Default)"}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                When <strong className="text-slate-200">OFF (default)</strong>, Directors have
                standard Director permissions. Turn <strong className="text-emerald-300">ON</strong>{" "}
                to grant all Directors full CEO-level access across the portal.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={togglingAccess}
            onClick={async () => {
              setTogglingAccess(true);
              try {
                await setDirectorFullAccess(!directorFullAccess);
              } finally {
                setTogglingAccess(false);
              }
            }}
            aria-pressed={directorFullAccess}
            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border transition disabled:opacity-50 ${
              directorFullAccess
                ? "border-emerald-400 bg-emerald-500"
                : "border-slate-600 bg-slate-800"
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                directorFullAccess ? "translate-x-7" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      )}

      {/* Pending requests */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">
            Pending Sign-In Requests ({pendingUsers.length})
          </h2>
        </div>

        {pendingUsers.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">
            No pending requests. Ask your Directors (2) and Accountant (1) to open the portal and
            click <strong>Continue with Google</strong>.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {pendingUsers.map((u) => (
              <PendingRequestCard
                key={u.uid}
                profile={u}
                onApprove={(r, t) => approveUser(u, r, t)}
                onReject={() => rejectUser(u)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Approved team */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">
          Approved Members ({approvedUsers.length})
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {approvedUsers.map((u) => {
            const isSelf = u.uid === currentUser?.uid;
            return (
              <div
                key={u.uid}
                className="flex items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0b162c] p-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-semibold text-white">{u.name}</h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        ROLE_BADGE_STYLES[u.role]
                      }`}
                    >
                      {ROLE_LABELS[u.role]}
                    </span>
                    <StatusBadge status={u.active ? "active" : "inactive"} />
                    {isSelf && (
                      <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        You
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{u.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{u.email}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300"
                    aria-label="Edit member"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove ${u.email} from the portal?`)) {
                          deleteUserProfile(u.uid);
                        }
                      }}
                      className="rounded-lg border border-slate-800 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                      aria-label="Remove member"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rejected */}
      {rejectedUsers.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-400">
            Declined Requests ({rejectedUsers.length})
          </h2>
          <div className="space-y-2">
            {rejectedUsers.map((u) => (
              <div
                key={u.uid}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#081224] px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-200">{u.name}</span>{" "}
                  <span className="text-slate-400">({u.email})</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => approveUser(u, "director", "Director")}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Approve as Director
                  </button>
                  <button
                    type="button"
                    onClick={() => approveUser(u, "accountant", "Accountant")}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Approve as Accountant
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteUserProfile(u.uid)}
                    className="rounded-lg border border-slate-700 px-2 py-1 text-slate-400 hover:text-rose-300"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Permission reference card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Role Permissions Matrix</h2>
        </div>
        <div className="mt-3 overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4">Module</th>
                <th className="py-2 px-3">CEO</th>
                <th className="py-2 px-3">Director (×2)</th>
                <th className="py-2 px-3">Accountant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-slate-300">
              <tr>
                <td className="py-2 pr-4">Inquiries / Leads</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
                <td className="py-2 px-3 text-slate-500">No access</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Clients &amp; Projects</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
                <td className="py-2 px-3 text-amber-300">Read-only</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Invoices &amp; Payments</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
                <td className="py-2 px-3 text-amber-300">Read-only</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Expenses</td>
                <td className="py-2 px-3 text-emerald-300">Submit + Approve all + Delete</td>
                <td className="py-2 px-3 text-cyan-300">Submit + Approve &lt; 100k (others)</td>
                <td className="py-2 px-3 text-amber-300">Submit + Reimburse</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Investments / Capital</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
                <td className="py-2 px-3 text-amber-300">Read-only</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Docs &amp; Sheets Library</td>
                <td className="py-2 px-3 text-emerald-300">Add + View + Edit + Delete all</td>
                <td className="py-2 px-3 text-cyan-300">Add + View + Delete own</td>
                <td className="py-2 px-3 text-cyan-300">Add + View + Delete own</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Reports &amp; Main Sheet Sync</td>
                <td className="py-2 px-3 text-emerald-300">View + Edit + Sync + URLs</td>
                <td className="py-2 px-3 text-amber-300">View only</td>
                <td className="py-2 px-3 text-cyan-300">View + Update/Sync</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Team &amp; Audit Log</td>
                <td className="py-2 px-3 text-emerald-300">Full</td>
                <td className="py-2 px-3 text-slate-500">No access</td>
                <td className="py-2 px-3 text-slate-500">No access</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Team Member"
        subtitle={editing?.email}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Full Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Role *</label>
              <select
                value={role}
                disabled={editing?.uid === currentUser?.uid}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none disabled:opacity-50"
              >
                <option value="ceo">CEO</option>
                <option value="director">Director</option>
                <option value="accountant">Accountant</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Title / Label</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Director — Engineering"
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={active}
              disabled={editing?.uid === currentUser?.uid}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-[#060d1a] accent-cyan-500"
            />
            Active account (unchecked blocks portal access)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* CEO-Only Internal Team Email Modal */}
      {openTeamEmail && isCeo && (
        <ExecutiveEmailModal
          key={`team-email-${approvedUsers.length}`}
          open
          onClose={() => setOpenTeamEmail(false)}
          title="Email Internal Team (CEO Only)"
          subtitle="Send announcements or updates to RDK Software team members with the leadership footer."
          mode="bulk"
          recipients={approvedUsers.map((u) => ({
            id: u.uid,
            name: `${u.name} (${u.role === "pending" ? "Pending" : ROLE_LABELS[u.role]})`,
            email: u.email,
          }))}
          defaultGreeting="Dear Team,"
          defaultSubject=""
          defaultBody=""
          senderName={currentUser?.name ?? "Rushiru Karunarathna"}
          senderRole="Chief Executive Officer (CEO)"
          senderEmail={currentUser?.email}
          onSent={(count) =>
            void logActivity(
              "TEAM_EMAIL_SENT",
              "user",
              "team-broadcast",
              `CEO sent internal email to ${count} team member(s)`
            )
          }
        />
      )}
    </div>
  );
}

export default function TeamPage() {
  return (
    <PortalShell requiredPermission="manage_team">
      <TeamContent />
    </PortalShell>
  );
}
