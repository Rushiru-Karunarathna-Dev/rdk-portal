"use client";

import React, { useState } from "react";
import { Plus, Trash2, UserPlus } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { useData } from "@/context/DataContext";
import { formatDate, formatLKR } from "@/lib/format";
import type { Inquiry, InquiryChannel, InquiryStatus } from "@/lib/types";

const STATUSES: InquiryStatus[] = ["new", "contacted", "proposal", "won", "lost"];
const CHANNELS: InquiryChannel[] = ["whatsapp", "website", "email", "facebook", "referral"];

function InquiriesContent() {
  const { inquiries, addInquiry, updateInquiry, deleteInquiry, convertInquiryToClient } =
    useData();
  const [filter, setFilter] = useState<string>("all");
  const [open, setOpen] = useState(false);

  const [prospectName, setProspectName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [contact, setContact] = useState("");
  const [channel, setChannel] = useState<InquiryChannel>("whatsapp");
  const [summary, setSummary] = useState("");
  const [estimatedBudget, setEstimatedBudget] = useState("");
  const [preferredLaunchDate, setPreferredLaunchDate] = useState("");
  const [notes, setNotes] = useState("");

  const visible =
    filter === "all" ? inquiries : inquiries.filter((i) => i.status === filter);

  const resetForm = () => {
    setProspectName("");
    setCompanyName("");
    setContact("");
    setChannel("whatsapp");
    setSummary("");
    setEstimatedBudget("");
    setPreferredLaunchDate("");
    setNotes("");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await addInquiry({
      prospectName: prospectName.trim(),
      companyName: companyName.trim(),
      contact: contact.trim(),
      channel,
      summary: summary.trim(),
      estimatedBudget: estimatedBudget ? Number(estimatedBudget) : undefined,
      preferredLaunchDate: preferredLaunchDate || undefined,
      status: "new",
      notes: notes.trim() || undefined,
    });
    resetForm();
    setOpen(false);
  };

  const handleConvert = async (inq: Inquiry) => {
    if (window.confirm(`Convert "${inq.companyName || inq.prospectName}" into a Client and mark Won?`)) {
      await convertInquiryToClient(inq);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Inquiries & Leads</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track new project leads from WhatsApp, website, email, and Facebook.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" /> New Inquiry
        </button>
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-2">
        {["all", ...STATUSES].map((st) => {
          const count =
            st === "all" ? inquiries.length : inquiries.filter((i) => i.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition ${
                filter === st
                  ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                  : "border-slate-800 bg-[#0b162c] text-slate-400 hover:text-white"
              }`}
            >
              {st} ({count})
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-10 text-center text-sm text-slate-400">
            No inquiries in this view.
          </div>
        ) : (
          visible.map((inq) => (
            <div
              key={inq.id}
              className="rounded-2xl border border-slate-800 bg-[#0b162c] p-5 transition hover:border-slate-700"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-white">
                      {inq.companyName || inq.prospectName}
                    </h2>
                    <StatusBadge status={inq.status} />
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] capitalize text-slate-300">
                      {inq.channel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Contact: {inq.prospectName} ({inq.contact}) · Added {formatDate(inq.createdAt)}{" "}
                    by {inq.createdBy}
                  </p>
                  <p className="mt-2.5 text-sm text-slate-200">{inq.summary}</p>
                  {inq.notes && <p className="mt-1.5 text-xs text-slate-400">Note: {inq.notes}</p>}
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
                    <span>
                      Est. Budget:{" "}
                      <strong className="text-slate-200">
                        {inq.estimatedBudget ? formatLKR(inq.estimatedBudget) : "TBD"}
                      </strong>
                    </span>
                    <span>
                      Target Launch:{" "}
                      <strong className="text-slate-200">
                        {formatDate(inq.preferredLaunchDate)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={inq.status}
                    onChange={(e) =>
                      updateInquiry(inq.id, { status: e.target.value as InquiryStatus })
                    }
                    className="rounded-lg border border-slate-700 bg-[#060d1a] px-2.5 py-1.5 text-xs capitalize text-slate-200 focus:border-cyan-500 focus:outline-none"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  {inq.status !== "won" && (
                    <button
                      type="button"
                      onClick={() => handleConvert(inq)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25"
                    >
                      <UserPlus className="h-3.5 w-3.5" /> Convert to Client
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("Delete this inquiry?")) deleteInquiry(inq.id);
                    }}
                    className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                    aria-label="Delete inquiry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add New Inquiry">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Prospect Name *</label>
              <input
                required
                value={prospectName}
                onChange={(e) => setProspectName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Company / Business</label>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Phone / Email *</label>
              <input
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Channel</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as InquiryChannel)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm capitalize text-white focus:border-cyan-500 focus:outline-none"
              >
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Business Problem / Project Summary *
            </label>
            <textarea
              required
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Estimated Budget (LKR)</label>
              <input
                type="number"
                min="0"
                value={estimatedBudget}
                onChange={(e) => setEstimatedBudget(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Preferred Launch Date</label>
              <input
                type="date"
                value={preferredLaunchDate}
                onChange={(e) => setPreferredLaunchDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Internal Notes</label>
            <input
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
              Save Inquiry
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function InquiriesPage() {
  return (
    <PortalShell requiredPermission="manage_inquiries">
      <InquiriesContent />
    </PortalShell>
  );
}
