"use client";

import React, { useState } from "react";
import { Building2, Mail, MapPin, Phone, Plus, Trash2 } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { ExecutiveEmailModal } from "@/components/ExecutiveEmailModal";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { hasPermission, ROLE_LABELS } from "@/lib/rbac";

function ClientsContent() {
  const { user } = useAuth();
  const { clients, projects, addClient, deleteClient, logActivity } = useData();
  const canEdit = hasPermission(user?.role, "manage_clients");
  const canBroadcast = user?.role === "ceo" || user?.role === "director";

  const [open, setOpen] = useState(false);
  const [openBroadcast, setOpenBroadcast] = useState(false);
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await addClient({
      name: name.trim(),
      companyName: companyName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    setName("");
    setCompanyName("");
    setEmail("");
    setPhone("");
    setAddress("");
    setNotes("");
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Clients</h1>
          <p className="mt-1 text-sm text-slate-400">
            Client directory for project management and billing.
            {!canEdit && " (Read-only for Accountant role)"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canBroadcast && (
            <button
              type="button"
              onClick={() => setOpenBroadcast(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/25"
            >
              <Mail className="h-4 w-4" /> Email Clients
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" /> Add Client
            </button>
          )}
        </div>
      </div>

      {clients.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-10 text-center text-sm text-slate-400">
          No clients added yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {clients.map((c) => {
            const projectCount = projects.filter((p) => p.clientId === c.id).length;
            return (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-white">
                        {c.companyName || c.name}
                      </h2>
                      <p className="text-xs text-slate-400">{c.name}</p>
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete client "${c.companyName || c.name}"?`)) {
                          deleteClient(c.id);
                        }
                      }}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-300"
                      aria-label="Delete client"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-300">
                  {c.email && (
                    <p className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-slate-500" /> {c.email}
                    </p>
                  )}
                  {c.phone && (
                    <p className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-slate-500" /> {c.phone}
                    </p>
                  )}
                  {c.address && (
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-slate-500" /> {c.address}
                    </p>
                  )}
                </div>

                {c.notes && <p className="mt-3 text-xs text-slate-400">{c.notes}</p>}

                <div className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
                  {projectCount} project{projectCount === 1 ? "" : "s"}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add Client">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Company Name *</label>
              <input
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Contact Person *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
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
              Save Client
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Client Broadcast Email (CEO & Directors ONLY) */}
      {openBroadcast && canBroadcast && (
        <ExecutiveEmailModal
          key={`clients-broadcast-${clients.length}`}
          open
          onClose={() => setOpenBroadcast(false)}
          title="Email All Clients (Bulk Broadcast)"
          subtitle="CEO & Directors only · Sent privately via BCC so clients never see each other's emails."
          mode="bulk"
          recipients={clients.map((c) => ({
            id: c.id,
            name: c.companyName || c.name,
            email: c.email,
          }))}
          defaultGreeting="Dear Valued Client,"
          defaultSubject=""
          defaultBody=""
          senderName={user?.name ?? "RDK Software"}
          senderRole={
            user?.role && user.role !== "pending" ? ROLE_LABELS[user.role] : "Leadership"
          }
          senderEmail={user?.email}
          onSent={(count) =>
            void logActivity(
              "CLIENT_BROADCAST_EMAIL_SENT",
              "client",
              "broadcast",
              `Sent bulk email to ${count} client(s)`
            )
          }
        />
      )}
    </div>
  );
}

export default function ClientsPage() {
  return (
    <PortalShell requiredPermission="view_clients">
      <ClientsContent />
    </PortalShell>
  );
}
