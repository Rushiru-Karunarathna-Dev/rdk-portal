"use client";

import React, { useMemo, useState } from "react";
import { Check, Send } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  buildExecutiveEmailHtml,
  type ShareHighlight,
} from "@/lib/executive-email-template";

export interface RecipientOption {
  id: string;
  name: string;
  email: string;
  subtitle?: string;
}

interface ExecutiveEmailModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  mode: "single" | "bulk";
  recipients: RecipientOption[];
  defaultSelectedIds?: string[];
  defaultSubject?: string;
  defaultGreeting?: string;
  defaultBody?: string;
  senderName: string;
  senderRole: string;
  senderEmail?: string;
  shareHighlight?: ShareHighlight;
  onSent?: (count: number, emails: string[]) => void;
}

export function ExecutiveEmailModal({
  open,
  onClose,
  title,
  subtitle,
  mode,
  recipients,
  defaultSelectedIds,
  defaultSubject = "",
  defaultGreeting = "Dear Valued Partner,",
  defaultBody = "",
  senderName,
  senderRole,
  senderEmail,
  shareHighlight,
  onSent,
}: ExecutiveEmailModalProps) {
  const validRecipients = useMemo(
    () => recipients.filter((r) => Boolean(r.email && r.email.includes("@"))),
    [recipients]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    defaultSelectedIds && defaultSelectedIds.length > 0
      ? defaultSelectedIds
      : validRecipients.map((r) => r.id)
  );
  const [singleEmail, setSingleEmail] = useState(validRecipients[0]?.email ?? "");
  const [subject, setSubject] = useState(defaultSubject);
  const [greeting, setGreeting] = useState(defaultGreeting);
  const [body, setBody] = useState(defaultBody);
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedEmails = useMemo(() => {
    if (mode === "single") {
      return singleEmail.trim() ? [singleEmail.trim()] : [];
    }
    return validRecipients
      .filter((r) => selectedIds.includes(r.id))
      .map((r) => r.email.trim());
  }, [mode, selectedIds, singleEmail, validRecipients]);

  const previewHtml = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return buildExecutiveEmailHtml({
      greeting: greeting.trim(),
      subject: subject.trim() || "Message from RDK Software",
      body: body.trim() || "Your message will appear here.",
      senderName,
      senderRole,
      senderEmail,
      shareHighlight,
      logoSrc: `${origin}/email/rdk-letterhead-logo.png`,
    });
  }, [body, greeting, senderEmail, senderName, senderRole, shareHighlight, subject]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEmails.length === 0) {
      setStatus({ ok: false, text: "Select at least one recipient with a valid email." });
      return;
    }
    if (!subject.trim() || !body.trim()) {
      setStatus({ ok: false, text: "Subject and message body are required." });
      return;
    }
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch("/api/send-executive-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(mode === "single" ? { to: selectedEmails[0] } : { bcc: selectedEmails }),
          subject: subject.trim(),
          greeting: greeting.trim(),
          body: body.trim(),
          senderName,
          senderRole,
          senderEmail,
          shareHighlight,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string; sentCount?: number };
      if (!json.ok) {
        setStatus({ ok: false, text: json.error ?? "Failed to send email." });
      } else {
        setStatus({
          ok: true,
          text: `Email sent successfully to ${json.sentCount ?? selectedEmails.length} recipient(s)!`,
        });
        onSent?.(json.sentCount ?? selectedEmails.length, selectedEmails);
        setTimeout(() => {
          onClose();
        }, 900);
      }
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : "Network error." });
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={() => !sending && onClose()} title={title} subtitle={subtitle} maxWidthClass="max-w-3xl">
      <form onSubmit={(e) => void handleSend(e)} className="space-y-4 text-xs">
        {/* Recipients */}
        {mode === "single" ? (
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">To (Recipient Email)</label>
            <input
              type="email"
              required
              value={singleEmail}
              onChange={(e) => setSingleEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800 bg-[#081224] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-200">
                Recipients ({selectedEmails.length} / {validRecipients.length} selected · sent via BCC for privacy)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(validRecipients.map((r) => r.id))}
                  className="cursor-pointer text-[11px] font-medium text-cyan-400 hover:underline"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="cursor-pointer text-[11px] text-slate-400 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>
            {validRecipients.length === 0 ? (
              <p className="py-2 text-[11px] text-amber-300">
                No recipients with email addresses found.
              </p>
            ) : (
              <div className="max-h-36 overflow-y-auto grid gap-1.5 sm:grid-cols-2 pr-1">
                {validRecipients.map((r) => {
                  const checked = selectedIds.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => toggleId(r.id)}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                        checked
                          ? "border-cyan-500/40 bg-cyan-500/10 text-white"
                          : "border-slate-800 bg-[#060d1a] text-slate-400 hover:border-slate-600"
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? "border-cyan-400 bg-cyan-400 text-slate-950"
                            : "border-slate-600"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] font-semibold">{r.name}</span>
                        <span className="block truncate text-[10px] text-slate-400">{r.email}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Subject & Greeting */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Subject *</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Important Announcement from RDK Software"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Greeting</label>
            <input
              type="text"
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              placeholder="Dear Valued Partner,"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Toggle Compose / Preview */}
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Clean executive format · Includes 3-leader footer (CEO + Directors), no automated banners.
          </span>
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-slate-800"
          >
            {showPreview ? "Back to Edit" : "Preview Email"}
          </button>
        </div>

        {showPreview ? (
          <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#f8fafc]">
            <iframe
              title="Executive Email Preview"
              srcDoc={previewHtml}
              sandbox=""
              className="h-[430px] w-full border-0 bg-[#f8fafc]"
            />
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Message *</label>
            <textarea
              rows={7}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message…"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2.5 text-sm leading-relaxed text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
        )}

        {status && (
          <p
            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
              status.ok
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            {status.text}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending || selectedEmails.length === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-sky-400 px-5 py-2 text-xs font-bold text-[#04121c] hover:bg-sky-300 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {sending
              ? "Sending…"
              : mode === "bulk"
                ? `Send to ${selectedEmails.length} Recipient(s)`
                : "Send Email"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
